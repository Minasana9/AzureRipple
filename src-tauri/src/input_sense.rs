use serde::{Deserialize, Serialize};
use std::collections::{HashSet, VecDeque};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, State};

pub const TYPING_PULSE_EVENT: &str = "typing-pulse";
pub const IDLE_SLEEP_CHANGE_EVENT: &str = "idle-sleep-change";
pub const CLIPBOARD_SHORTCUT_EVENT: &str = "clipboard-shortcut";

const VK_C: u16 = 0x43;
const VK_V: u16 = 0x56;

const SPEED_WINDOW: Duration = Duration::from_secs(2);
const LATE_NIGHT_IDLE_THRESHOLD_SECS: u64 = 180;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedTypingStats {
    pub date: String,
    pub today_count: u64,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TypingPulsePayload {
    pub side: &'static str,
    pub speed: f32,
    pub today_count: u64,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TypingStatsSnapshot {
    pub date: String,
    pub today_count: u64,
    pub sleepy: bool,
}

/// Returns true iff local time is within 00:00–05:30 and system idle duration >= 3 minutes.
pub fn is_late_night_sleepy(hour: u16, minute: u16, idle_secs: u64) -> bool {
    let is_late_night = hour < 5 || (hour == 5 && minute <= 30);
    is_late_night && idle_secs >= LATE_NIGHT_IDLE_THRESHOLD_SECS
}

/// Tracks currently pressed physical keys purely in volatile memory to ignore
/// OS auto-repeat events while a key is held down. Key tokens are never logged,
/// persisted, or transmitted.
#[derive(Debug, Default)]
pub struct PressedKeyFilter {
    held: HashSet<u32>,
}

impl PressedKeyFilter {
    pub fn new() -> Self {
        Self {
            held: HashSet::with_capacity(16),
        }
    }

    /// Returns `true` only on the initial key-down transition (first press).
    /// Repeated key-down packets while held return `false`. Key-up clears the key.
    pub fn on_key_event(&mut self, key_token: u32, is_key_down: bool) -> bool {
        if is_key_down {
            self.held.insert(key_token)
        } else {
            self.held.remove(&key_token);
            false
        }
    }

    /// Clears any stale held keys (e.g. if a key-up was missed during UAC/lock).
    pub fn clear(&mut self) {
        self.held.clear();
    }

    pub fn held_len(&self) -> usize {
        self.held.len()
    }
}

/// Builds a volatile hardware key token from Raw Input keyboard fields without
/// storing or translating character content.
pub fn raw_key_token(make_code: u16, flags: u16, vkey: u16) -> u32 {
    if make_code != 0 {
        u32::from(make_code) | (u32::from(flags & 0x06) << 16)
    } else {
        0x8000_0000 | u32::from(vkey)
    }
}

/// Detects passive global Ctrl+C ("copy") and Ctrl+V ("paste") shortcuts
/// without inspecting or storing any other key content. Ignores Ctrl+Alt combos.
pub fn detect_clipboard_shortcut(vkey: u16, ctrl_down: bool, alt_down: bool) -> Option<&'static str> {
    if !ctrl_down || alt_down {
        return None;
    }
    match vkey {
        VK_C => Some("copy"),
        VK_V => Some("paste"),
        _ => None,
    }
}

/// Alternates hand side purely by parity of the monotonic counter — never inspects any key code.
pub fn side_for_count(count: u64) -> &'static str {
    if count % 2 == 1 {
        "left"
    } else {
        "right"
    }
}

/// Records a key-down timestamp and returns the instantaneous CPS over the last 2 seconds.
pub fn compute_typing_speed_cps(timestamps: &mut VecDeque<Instant>, now: Instant) -> f32 {
    timestamps.push_back(now);
    while let Some(&front) = timestamps.front() {
        if now.saturating_duration_since(front) > SPEED_WINDOW {
            timestamps.pop_front();
        } else {
            break;
        }
    }
    timestamps.len() as f32 / SPEED_WINDOW.as_secs_f32()
}

pub fn load_typing_stats_from_path(path: &Path, today: &str) -> PersistedTypingStats {
    if let Ok(bytes) = fs::read(path) {
        if let Ok(parsed) = serde_json::from_slice::<PersistedTypingStats>(&bytes) {
            if parsed.date == today {
                return parsed;
            }
        }
    }
    PersistedTypingStats {
        date: today.to_string(),
        today_count: 0,
    }
}

pub fn save_typing_stats_to_path(path: &Path, stats: &PersistedTypingStats) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let bytes = serde_json::to_vec_pretty(stats).map_err(|e| e.to_string())?;
    fs::write(path, bytes).map_err(|e| e.to_string())
}

fn default_stats_path() -> PathBuf {
    dirs::home_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join(".azureripple")
        .join("typing-stats.json")
}

#[cfg(target_os = "windows")]
fn local_date_and_time() -> (String, u16, u16) {
    use windows::Win32::System::SystemInformation::GetLocalTime;
    // SAFETY: Standard Win32 local time query returning value by copy.
    let st = unsafe { GetLocalTime() };
    let date = format!("{:04}-{:02}-{:02}", st.wYear, st.wMonth, st.wDay);
    (date, st.wHour, st.wMinute)
}

#[cfg(not(target_os = "windows"))]
fn local_date_and_time() -> (String, u16, u16) {
    ("1970-01-01".to_string(), 12, 0)
}

pub struct InputSenseState {
    stats: Arc<Mutex<PersistedTypingStats>>,
    dirty: Arc<AtomicBool>,
    sleepy: Arc<AtomicBool>,
    stats_path: PathBuf,
}

impl InputSenseState {
    fn new(stats_path: PathBuf) -> Self {
        let (today, _, _) = local_date_and_time();
        let initial = load_typing_stats_from_path(&stats_path, &today);
        Self {
            stats: Arc::new(Mutex::new(initial)),
            dirty: Arc::new(AtomicBool::new(false)),
            sleepy: Arc::new(AtomicBool::new(false)),
            stats_path,
        }
    }

    pub fn snapshot(&self) -> TypingStatsSnapshot {
        let (today, _, _) = local_date_and_time();
        let (date, today_count) = match self.stats.lock() {
            Ok(mut guard) => {
                if guard.date != today {
                    guard.date = today;
                    guard.today_count = 0;
                    self.dirty.store(true, Ordering::SeqCst);
                }
                (guard.date.clone(), guard.today_count)
            }
            Err(_) => (today, 0),
        };
        TypingStatsSnapshot {
            date,
            today_count,
            sleepy: self.sleepy.load(Ordering::SeqCst),
        }
    }

    pub fn reset_today(&self) -> Result<u64, String> {
        let (today, _, _) = local_date_and_time();
        let updated = PersistedTypingStats {
            date: today,
            today_count: 0,
        };
        if let Ok(mut guard) = self.stats.lock() {
            *guard = updated.clone();
        }
        self.dirty.store(false, Ordering::SeqCst);
        save_typing_stats_to_path(&self.stats_path, &updated)?;
        Ok(0)
    }
}

#[tauri::command]
pub fn get_typing_stats(state: State<'_, InputSenseState>) -> Result<TypingStatsSnapshot, String> {
    Ok(state.snapshot())
}

#[tauri::command]
pub fn reset_today_typing_count(state: State<'_, InputSenseState>) -> Result<u64, String> {
    state.reset_today()
}

#[cfg(not(target_os = "windows"))]
pub fn start_monitor(app: AppHandle) {
    app.manage(InputSenseState::new(default_stats_path()));
}

#[cfg(target_os = "windows")]
pub fn start_monitor(app: AppHandle) {
    let stats_path = default_stats_path();
    let state = InputSenseState::new(stats_path.clone());
    let stats = Arc::clone(&state.stats);
    let dirty = Arc::clone(&state.dirty);
    let sleepy = Arc::clone(&state.sleepy);

    app.manage(state);

    let _ = std::thread::Builder::new()
        .name("azureripple-input-sense".to_string())
        .spawn(move || {
            win_input::run_message_loop(app, stats, dirty, sleepy, stats_path);
        });
}

#[cfg(target_os = "windows")]
mod win_input {
    use super::{
        compute_typing_speed_cps, detect_clipboard_shortcut, is_late_night_sleepy,
        local_date_and_time, raw_key_token, save_typing_stats_to_path, side_for_count,
        PersistedTypingStats, PressedKeyFilter, TypingPulsePayload, CLIPBOARD_SHORTCUT_EVENT,
        IDLE_SLEEP_CHANGE_EVENT, TYPING_PULSE_EVENT,
    };
    use std::cell::RefCell;
    use std::collections::VecDeque;
    use std::path::PathBuf;
    use std::sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    };
    use std::time::{Duration, Instant};
    use tauri::{AppHandle, Emitter, EventTarget};
    use windows::core::PCWSTR;
    use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
    use windows::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows::Win32::System::SystemInformation::GetTickCount;
    use windows::Win32::UI::Input::KeyboardAndMouse::{
        GetAsyncKeyState, GetLastInputInfo, LASTINPUTINFO,
    };
    use windows::Win32::UI::Input::{
        GetRawInputData, RegisterRawInputDevices, HRAWINPUT, RAWINPUT, RAWINPUTDEVICE,
        RAWINPUTHEADER, RIDEV_INPUTSINK, RID_INPUT, RIM_TYPEKEYBOARD,
    };
    use windows::Win32::UI::WindowsAndMessaging::{
        CreateWindowExW, DefWindowProcW, DestroyWindow, DispatchMessageW, GetMessageW, KillTimer,
        PostQuitMessage, RegisterClassW, SetTimer, TranslateMessage, HWND_MESSAGE, MSG,
        RI_KEY_BREAK, WINDOW_EX_STYLE, WINDOW_STYLE, WM_INPUT, WM_TIMER, WNDCLASSW,
    };

    const TIMER_IDLE_CHECK_ID: usize = 1;
    const TIMER_PERSIST_ID: usize = 2;
    const TIMER_EXIT_CHECK_ID: usize = 3;

    const IDLE_CHECK_MS: u32 = 5_000;
    const PERSIST_INTERVAL_MS: u32 = 30_000;
    const EXIT_CHECK_MS: u32 = 500;
    const EMIT_THROTTLE: Duration = Duration::from_millis(16);

    struct LoopContext {
        app: AppHandle,
        stats: Arc<Mutex<PersistedTypingStats>>,
        dirty: Arc<AtomicBool>,
        sleepy: Arc<AtomicBool>,
        stats_path: PathBuf,
        timestamps: VecDeque<Instant>,
        last_emit: Option<Instant>,
        pressed_keys: PressedKeyFilter,
    }

    thread_local! {
        static CONTEXT: RefCell<Option<LoopContext>> = const { RefCell::new(None) };
    }

    fn flush_if_dirty(ctx: &LoopContext) {
        if !ctx.dirty.swap(false, Ordering::SeqCst) {
            return;
        }
        if let Ok(guard) = ctx.stats.lock() {
            let _ = save_typing_stats_to_path(&ctx.stats_path, &guard);
        }
    }

    fn system_idle_secs() -> u64 {
        let mut lii = LASTINPUTINFO {
            cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32,
            dwTime: 0,
        };
        // SAFETY: Valid LASTINPUTINFO with cbSize initialized.
        let ok = unsafe { GetLastInputInfo(&mut lii) };
        if !ok.as_bool() {
            return 0;
        }
        // SAFETY: Standard Win32 tick count query.
        let now_ticks = unsafe { GetTickCount() };
        let idle_ms = now_ticks.wrapping_sub(lii.dwTime);
        u64::from(idle_ms / 1000)
    }

    fn handle_key_down_pulse(ctx: &mut LoopContext) {
        let now = Instant::now();
        let (today, _, _) = local_date_and_time();

        let count = match ctx.stats.lock() {
            Ok(mut guard) => {
                if guard.date != today {
                    guard.date = today;
                    guard.today_count = 0;
                }
                guard.today_count = guard.today_count.saturating_add(1);
                ctx.dirty.store(true, Ordering::SeqCst);
                guard.today_count
            }
            Err(_) => return,
        };

        let speed = compute_typing_speed_cps(&mut ctx.timestamps, now);

        // If the user was marked sleepy, wake immediately on any key pulse.
        if ctx.sleepy.swap(false, Ordering::SeqCst) {
            let _ = ctx.app.emit_to(
                EventTarget::webview_window("pet"),
                IDLE_SLEEP_CHANGE_EVENT,
                false,
            );
        }

        let should_emit = match ctx.last_emit {
            Some(prev) => now.saturating_duration_since(prev) >= EMIT_THROTTLE,
            None => true,
        };
        if !should_emit {
            return;
        }
        ctx.last_emit = Some(now);

        let payload = TypingPulsePayload {
            side: side_for_count(count),
            speed,
            today_count: count,
        };
        #[cfg(debug_assertions)]
        eprintln!(
            "[input-sense] typing-pulse side={} speed={:.2} today={}",
            payload.side, payload.speed, payload.today_count
        );
        let _ = ctx.app.emit_to(
            EventTarget::webview_window("pet"),
            TYPING_PULSE_EVENT,
            &payload,
        );
    }

    fn handle_idle_check(ctx: &mut LoopContext) {
        let (today, hour, minute) = local_date_and_time();
        if let Ok(mut guard) = ctx.stats.lock() {
            if guard.date != today {
                guard.date = today;
                guard.today_count = 0;
                ctx.dirty.store(true, Ordering::SeqCst);
            }
        }
        let idle_secs = system_idle_secs();
        // If no input occurred for >= 3s, clear any orphaned held-key state
        // (e.g. from UAC prompts or screen lock dropping a key-up event).
        if idle_secs >= 3 && ctx.pressed_keys.held_len() > 0 {
            ctx.pressed_keys.clear();
        }
        let next_sleepy = is_late_night_sleepy(hour, minute, idle_secs);
        let prev_sleepy = ctx.sleepy.swap(next_sleepy, Ordering::SeqCst);
        if prev_sleepy != next_sleepy {
            #[cfg(debug_assertions)]
            eprintln!(
                "[input-sense] idle-sleep-change sleepy={} (time={:02}:{:02}, idle={}s)",
                next_sleepy, hour, minute, idle_secs
            );
            let _ = ctx.app.emit_to(
                EventTarget::webview_window("pet"),
                IDLE_SLEEP_CHANGE_EVENT,
                next_sleepy,
            );
        }
    }

    unsafe extern "system" fn wnd_proc(
        hwnd: HWND,
        msg: u32,
        wparam: WPARAM,
        lparam: LPARAM,
    ) -> LRESULT {
        match msg {
            WM_INPUT => {
                let mut raw = RAWINPUT::default();
                let mut size = std::mem::size_of::<RAWINPUT>() as u32;
                let res = GetRawInputData(
                    HRAWINPUT(lparam.0 as *mut _),
                    RID_INPUT,
                    Some((&mut raw as *mut RAWINPUT).cast()),
                    &mut size,
                    std::mem::size_of::<RAWINPUTHEADER>() as u32,
                );
                // Privacy guarantee: only use volatile hardware scan token to
                // deduplicate key-hold auto-repeat; never log, store, or transmit key content.
                if res != u32::MAX && raw.header.dwType == RIM_TYPEKEYBOARD.0 {
                    let kb = raw.data.keyboard;
                    let flags = kb.Flags;
                    let is_key_down = (flags & (RI_KEY_BREAK as u16)) == 0;
                    let token = raw_key_token(kb.MakeCode, flags, kb.VKey);
                    CONTEXT.with(|cell| {
                        if let Some(ctx) = cell.borrow_mut().as_mut() {
                            if ctx.pressed_keys.on_key_event(token, is_key_down) {
                                let ctrl_down =
                                    (GetAsyncKeyState(0x11) as u16 & 0x8000) != 0;
                                let alt_down =
                                    (GetAsyncKeyState(0x12) as u16 & 0x8000) != 0;
                                if let Some(action) =
                                    detect_clipboard_shortcut(kb.VKey, ctrl_down, alt_down)
                                {
                                    #[cfg(debug_assertions)]
                                    eprintln!("[input-sense] clipboard-shortcut action={action}");
                                    let _ = ctx.app.emit_to(
                                        EventTarget::webview_window("pet"),
                                        CLIPBOARD_SHORTCUT_EVENT,
                                        action,
                                    );
                                } else {
                                    handle_key_down_pulse(ctx);
                                }
                            }
                        }
                    });
                }
                LRESULT(0)
            }
            WM_TIMER => {
                match wparam.0 {
                    TIMER_IDLE_CHECK_ID => {
                        CONTEXT.with(|cell| {
                            if let Some(ctx) = cell.borrow_mut().as_mut() {
                                handle_idle_check(ctx);
                            }
                        });
                    }
                    TIMER_PERSIST_ID => {
                        CONTEXT.with(|cell| {
                            if let Some(ctx) = cell.borrow().as_ref() {
                                flush_if_dirty(ctx);
                            }
                        });
                    }
                    TIMER_EXIT_CHECK_ID => {
                        if crate::is_exiting() {
                            CONTEXT.with(|cell| {
                                if let Some(ctx) = cell.borrow().as_ref() {
                                    flush_if_dirty(ctx);
                                }
                            });
                            PostQuitMessage(0);
                        }
                    }
                    _ => {}
                }
                LRESULT(0)
            }
            _ => DefWindowProcW(hwnd, msg, wparam, lparam),
        }
    }

    pub fn run_message_loop(
        app: AppHandle,
        stats: Arc<Mutex<PersistedTypingStats>>,
        dirty: Arc<AtomicBool>,
        sleepy: Arc<AtomicBool>,
        stats_path: PathBuf,
    ) {
        CONTEXT.with(|cell| {
            *cell.borrow_mut() = Some(LoopContext {
                app,
                stats,
                dirty,
                sleepy,
                stats_path,
                timestamps: VecDeque::with_capacity(64),
                last_emit: None,
                pressed_keys: PressedKeyFilter::new(),
            });
        });

        let class_name: Vec<u16> = "AzureRippleInputSenseWnd\0".encode_utf16().collect();
        // SAFETY: Runs on our dedicated background thread with its own HWND_MESSAGE window.
        unsafe {
            let hinstance = match GetModuleHandleW(None) {
                Ok(h) => h,
                Err(_) => return,
            };

            let wc = WNDCLASSW {
                lpfnWndProc: Some(wnd_proc),
                hInstance: hinstance.into(),
                lpszClassName: PCWSTR(class_name.as_ptr()),
                ..Default::default()
            };
            let _ = RegisterClassW(&wc);

            let hwnd = match CreateWindowExW(
                WINDOW_EX_STYLE(0),
                PCWSTR(class_name.as_ptr()),
                PCWSTR(class_name.as_ptr()),
                WINDOW_STYLE(0),
                0,
                0,
                0,
                0,
                Some(HWND_MESSAGE),
                None,
                Some(hinstance.into()),
                None,
            ) {
                Ok(h) => h,
                Err(error) => {
                    eprintln!("[input-sense] failed to create message window: {error}");
                    return;
                }
            };

            // Register for asynchronous global keyboard Raw Input notifications (RIDEV_INPUTSINK).
            let rid = RAWINPUTDEVICE {
                usUsagePage: 0x01, // HID_USAGE_PAGE_GENERIC
                usUsage: 0x06,     // HID_USAGE_GENERIC_KEYBOARD
                dwFlags: RIDEV_INPUTSINK,
                hwndTarget: hwnd,
            };
            if let Err(error) =
                RegisterRawInputDevices(&[rid], std::mem::size_of::<RAWINPUTDEVICE>() as u32)
            {
                eprintln!("[input-sense] RegisterRawInputDevices failed: {error}");
            }

            let _ = SetTimer(Some(hwnd), TIMER_IDLE_CHECK_ID, IDLE_CHECK_MS, None);
            let _ = SetTimer(Some(hwnd), TIMER_PERSIST_ID, PERSIST_INTERVAL_MS, None);
            let _ = SetTimer(Some(hwnd), TIMER_EXIT_CHECK_ID, EXIT_CHECK_MS, None);

            let mut msg = MSG::default();
            while GetMessageW(&mut msg, None, 0, 0).as_bool() {
                let _ = TranslateMessage(&msg);
                DispatchMessageW(&msg);
            }

            let _ = KillTimer(Some(hwnd), TIMER_IDLE_CHECK_ID);
            let _ = KillTimer(Some(hwnd), TIMER_PERSIST_ID);
            let _ = KillTimer(Some(hwnd), TIMER_EXIT_CHECK_ID);
            let _ = DestroyWindow(hwnd);
        }

        CONTEXT.with(|cell| {
            if let Some(ctx) = cell.borrow().as_ref() {
                flush_if_dirty(ctx);
            }
            *cell.borrow_mut() = None;
        });
    }
}
