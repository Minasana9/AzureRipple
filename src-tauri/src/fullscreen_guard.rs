use crate::app_state::FullscreenAvoidMode;
use serde::Serialize;
use std::sync::{
    atomic::{AtomicBool, AtomicU8, Ordering},
    Mutex,
};
use tauri::AppHandle;

static ENABLED: AtomicBool = AtomicBool::new(true);
static MODE: AtomicU8 = AtomicU8::new(0); // 0 = Hide, 1 = Peek
static HIDDEN_BY_FULLSCREEN: AtomicBool = AtomicBool::new(false);
static PEEKING_AT_EDGE: AtomicBool = AtomicBool::new(false);
static PEEK_DISMISSED_FOR_SESSION: AtomicBool = AtomicBool::new(false);
static PRE_PEEK_POSITION: Mutex<Option<(i32, i32)>> = Mutex::new(None);

pub const FULLSCREEN_PEEK_EVENT: &str = "azureripple-fullscreen-peek";

#[derive(Debug, Clone, Copy, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FullscreenPeekPayload {
    pub hidden: bool,
    pub peeking: bool,
}

fn mode_to_u8(mode: FullscreenAvoidMode) -> u8 {
    match mode {
        FullscreenAvoidMode::Hide => 0,
        FullscreenAvoidMode::Peek => 1,
    }
}

pub fn is_enabled() -> bool {
    ENABLED.load(Ordering::SeqCst)
}

pub fn is_hidden_by_fullscreen() -> bool {
    HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst)
}

pub fn clear_hidden_by_fullscreen() {
    HIDDEN_BY_FULLSCREEN.store(false, Ordering::SeqCst);
    crate::window_placement::set_hidden_by_fullscreen(false);
}

pub fn dismiss_peek(app: &AppHandle) {
    let was_peeking = PEEKING_AT_EDGE.swap(false, Ordering::SeqCst);
    PEEK_DISMISSED_FOR_SESSION.store(true, Ordering::SeqCst);
    if let Ok(mut guard) = PRE_PEEK_POSITION.lock() {
        *guard = None;
    }
    if was_peeking {
        emit_fullscreen_state(app, false, false);
    }
}

pub fn set_mode(app: &AppHandle, mode: FullscreenAvoidMode) {
    let next = mode_to_u8(mode);
    let prev = MODE.swap(next, Ordering::SeqCst);
    if prev != next {
        PEEK_DISMISSED_FOR_SESSION.store(false, Ordering::SeqCst);
        if PEEKING_AT_EDGE.load(Ordering::SeqCst) {
            restore_from_peek(app);
        }
        if HIDDEN_BY_FULLSCREEN.swap(false, Ordering::SeqCst) {
            crate::window_placement::set_hidden_by_fullscreen(false);
            restore_pet_window(app);
        }
    }
}

pub fn set_enabled(app: &AppHandle, enabled: bool) {
    ENABLED.store(enabled, Ordering::SeqCst);
    if !enabled {
        PEEK_DISMISSED_FOR_SESSION.store(false, Ordering::SeqCst);
        if PEEKING_AT_EDGE.load(Ordering::SeqCst) {
            restore_from_peek(app);
        }
        if HIDDEN_BY_FULLSCREEN.swap(false, Ordering::SeqCst) {
            crate::window_placement::set_hidden_by_fullscreen(false);
            restore_pet_window(app);
        }
    }
}

fn emit_fullscreen_state(app: &AppHandle, hidden: bool, peeking: bool) {
    use tauri::{Emitter, EventTarget};
    let _ = app.emit_to(
        EventTarget::webview_window("pet"),
        FULLSCREEN_PEEK_EVENT,
        FullscreenPeekPayload { hidden, peeking },
    );
}

fn restore_pet_window(app: &AppHandle) {
    let app_for_task = app.clone();
    let _ = app.run_on_main_thread(move || {
        use tauri::Manager;
        if let Some(window) = app_for_task.get_webview_window("pet") {
            let _ = crate::window_placement::keep_pet_window_on_top(&window);
            emit_fullscreen_state(&app_for_task, false, false);
            crate::window_placement::schedule_pet_window_z_order_reassertions(&app_for_task);
        }
    });
}

#[cfg(windows)]
fn animate_hwnd_x(hwnd_raw: isize, from_x: i32, to_x: i32, y: i32) {
    use std::{thread, time::Duration};
    use windows::Win32::Foundation::HWND;
    use windows::Win32::UI::WindowsAndMessaging::{
        SetWindowPos, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER,
    };

    const STEPS: i32 = 15; // ~240ms at 16ms per frame
    let hwnd = HWND(hwnd_raw as *mut _);
    for step in 1..=STEPS {
        if crate::is_exiting() {
            break;
        }
        let t = step as f64 / STEPS as f64;
        // Cubic ease-out for silky slide
        let eased = 1.0 - (1.0 - t).powi(3);
        let cur_x = (from_x as f64 + (to_x - from_x) as f64 * eased).round() as i32;
        unsafe {
            let _ = SetWindowPos(
                hwnd,
                None,
                cur_x,
                y,
                0,
                0,
                SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
            );
        }
        if step < STEPS {
            thread::sleep(Duration::from_millis(16));
        }
    }
}

#[cfg(windows)]
fn restore_from_peek(app: &AppHandle) {
    use tauri::Manager;
    if !PEEKING_AT_EDGE.swap(false, Ordering::SeqCst) {
        return;
    }
    let saved = PRE_PEEK_POSITION.lock().ok().and_then(|mut g| g.take());
    emit_fullscreen_state(app, false, false);
    if let (Some((target_x, target_y)), Some(win)) = (saved, app.get_webview_window("pet")) {
        if let (Ok(hwnd), Ok(cur_pos)) = (win.hwnd(), win.outer_position()) {
            let hwnd_raw = hwnd.0 as isize;
            let from_x = cur_pos.x;
            std::thread::spawn(move || {
                animate_hwnd_x(hwnd_raw, from_x, target_x, target_y);
            });
        }
    }
}

#[cfg(not(windows))]
fn restore_from_peek(_app: &AppHandle) {
    PEEKING_AT_EDGE.store(false, Ordering::SeqCst);
}

#[cfg(windows)]
pub fn start_monitor(app: AppHandle) {
    use std::{thread, time::Duration};
    use tauri::Manager;

    thread::Builder::new()
        .name("azureripple-fullscreen-guard".to_string())
        .spawn(move || {
            let mut non_fullscreen_streak: u32 = 0;

            loop {
                thread::sleep(Duration::from_millis(300));

                if crate::is_exiting() {
                    break;
                }

                if !ENABLED.load(Ordering::SeqCst) {
                    non_fullscreen_streak = 0;
                    continue;
                }

                let Some(pet_window) = app.get_webview_window("pet") else {
                    continue;
                };

                let pet_hwnd = match pet_window.hwnd() {
                    Ok(h) => h.0 as isize,
                    Err(_) => continue,
                };

                let fullscreen_active = is_fullscreen_covering_pet_monitor(pet_hwnd);

                if fullscreen_active {
                    non_fullscreen_streak = 0;
                    let is_currently_visible = pet_window.is_visible().unwrap_or(false);
                    let mode = MODE.load(Ordering::SeqCst);

                    if mode == 1 {
                        // Peek mode: slide pet smoothly to right monitor edge so half peeks out
                        // (skip if the user manually dragged the pet back out during this fullscreen session)
                        if is_currently_visible
                            && !PEEKING_AT_EDGE.load(Ordering::SeqCst)
                            && !PEEK_DISMISSED_FOR_SESSION.load(Ordering::SeqCst)
                        {
                            if let (Ok(cur_pos), Ok(outer_size)) =
                                (pet_window.outer_position(), pet_window.outer_size())
                            {
                                let scale = pet_window.scale_factor().unwrap_or(1.0).max(0.25);
                                let monitor_right = unsafe {
                                    let mon = MonitorFromWindow(pet_hwnd, MONITOR_DEFAULTTONEAREST);
                                    let mut mi = MONITORINFO {
                                        cb_size: std::mem::size_of::<MONITORINFO>() as u32,
                                        rc_monitor: RECT::default(),
                                        rc_work: RECT::default(),
                                        dw_flags: 0,
                                    };
                                    if mon != 0 && GetMonitorInfoW(mon, &mut mi) != 0 {
                                        Some(mi.rc_monitor.right)
                                    } else {
                                        None
                                    }
                                };
                                if let Some(mon_right) = monitor_right {
                                    if let Ok(mut guard) = PRE_PEEK_POSITION.lock() {
                                        *guard = Some((cur_pos.x, cur_pos.y));
                                    }
                                    PEEKING_AT_EDGE.store(true, Ordering::SeqCst);
                                    emit_fullscreen_state(&app, false, true);
                                    let peek_x = mon_right
                                        - (outer_size.width as i32 / 2)
                                        - (14.0 * scale).round() as i32;
                                    animate_hwnd_x(pet_hwnd, cur_pos.x, peek_x, cur_pos.y);
                                }
                            }
                        }
                    } else if is_currently_visible && !HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst) {
                        HIDDEN_BY_FULLSCREEN.store(true, Ordering::SeqCst);
                        crate::window_placement::set_hidden_by_fullscreen(true);
                        emit_fullscreen_state(&app, true, false);
                        thread::sleep(Duration::from_millis(180));
                        // Re-verify before actually hiding so quick flickers don't hide the pet.
                        if ENABLED.load(Ordering::SeqCst)
                            && MODE.load(Ordering::SeqCst) == 0
                            && HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst)
                            && is_fullscreen_covering_pet_monitor(pet_hwnd)
                        {
                            let app_hide = app.clone();
                            let _ = app.run_on_main_thread(move || {
                                if HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst) {
                                    if let Some(win) = app_hide.get_webview_window("pet") {
                                        let _ = win.hide();
                                    }
                                }
                            });
                        } else if HIDDEN_BY_FULLSCREEN.swap(false, Ordering::SeqCst) {
                            crate::window_placement::set_hidden_by_fullscreen(false);
                            emit_fullscreen_state(&app, false, false);
                        }
                    }
                } else if HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst)
                    || PEEKING_AT_EDGE.load(Ordering::SeqCst)
                    || PEEK_DISMISSED_FOR_SESSION.load(Ordering::SeqCst)
                {
                    non_fullscreen_streak += 1;
                    // Fast ~0.6s recovery (2 consecutive 300ms checks)
                    if non_fullscreen_streak >= 2 {
                        non_fullscreen_streak = 0;
                        PEEK_DISMISSED_FOR_SESSION.store(false, Ordering::SeqCst);
                        if PEEKING_AT_EDGE.load(Ordering::SeqCst) {
                            restore_from_peek(&app);
                        }
                        if HIDDEN_BY_FULLSCREEN.swap(false, Ordering::SeqCst) {
                            crate::window_placement::set_hidden_by_fullscreen(false);
                            restore_pet_window(&app);
                        }
                    }
                } else {
                    non_fullscreen_streak = 0;
                }
            }
        })
        .ok();
}

#[cfg(not(windows))]
pub fn start_monitor(_app: AppHandle) {}

#[cfg(windows)]
mod win_api {
    #[repr(C)]
    #[derive(Clone, Copy, Default)]
    pub struct RECT {
        pub left: i32,
        pub top: i32,
        pub right: i32,
        pub bottom: i32,
    }

    #[repr(C)]
    pub struct MONITORINFO {
        pub cb_size: u32,
        pub rc_monitor: RECT,
        pub rc_work: RECT,
        pub dw_flags: u32,
    }

    pub const MONITOR_DEFAULTTONEAREST: u32 = 2;
    pub const GWL_STYLE: i32 = -16;
    pub const WS_CAPTION: isize = 0x00C0_0000;

    pub const QUNS_BUSY: i32 = 2;
    pub const QUNS_RUNNING_D3D_FULL_SCREEN: i32 = 3;
    pub const QUNS_PRESENTATION_MODE: i32 = 4;

    #[link(name = "user32")]
    extern "system" {
        pub fn GetForegroundWindow() -> isize;
        pub fn GetDesktopWindow() -> isize;
        pub fn GetShellWindow() -> isize;
        pub fn IsWindowVisible(hwnd: isize) -> i32;
        pub fn IsIconic(hwnd: isize) -> i32;
        pub fn IsZoomed(hwnd: isize) -> i32;
        pub fn GetWindowRect(hwnd: isize, lp_rect: *mut RECT) -> i32;
        pub fn GetWindowThreadProcessId(hwnd: isize, lpdw_process_id: *mut u32) -> u32;
        pub fn GetClassNameW(hwnd: isize, lp_class_name: *mut u16, n_max_count: i32) -> i32;
        pub fn MonitorFromWindow(hwnd: isize, dw_flags: u32) -> isize;
        pub fn GetMonitorInfoW(h_monitor: isize, lpmi: *mut MONITORINFO) -> i32;
        pub fn GetWindowLongPtrW(hwnd: isize, n_index: i32) -> isize;
    }

    #[link(name = "shell32")]
    extern "system" {
        pub fn SHQueryUserNotificationState(pquns: *mut i32) -> i32;
    }
}

#[cfg(windows)]
use win_api::*;

#[cfg(windows)]
fn window_class_name(hwnd: isize) -> String {
    let mut buf = [0u16; 128];
    let len = unsafe { GetClassNameW(hwnd, buf.as_mut_ptr(), buf.len() as i32) };
    if len <= 0 {
        return String::new();
    }
    String::from_utf16_lossy(&buf[..len as usize])
}

#[cfg(windows)]
pub(crate) fn is_shell_or_desktop_window(hwnd: isize) -> bool {
    if hwnd == 0 {
        return true;
    }
    let desktop = unsafe { GetDesktopWindow() };
    let shell = unsafe { GetShellWindow() };
    if hwnd == desktop || hwnd == shell {
        return true;
    }

    let cls = window_class_name(hwnd);
    matches!(
        cls.as_str(),
        "Progman"
            | "WorkerW"
            | "Shell_TrayWnd"
            | "Shell_SecondaryTrayWnd"
            | "MultitaskingViewFrame"
            | "ForegroundStaging"
            | "Windows.UI.Core.CoreWindow"
    )
}

#[cfg(windows)]
fn rect_covers_monitor(win: RECT, mon: RECT) -> bool {
    const TOLERANCE: i32 = 2;
    let mon_w = mon.right - mon.left;
    let mon_h = mon.bottom - mon.top;
    if mon_w <= 0 || mon_h <= 0 {
        return false;
    }
    win.left <= mon.left + TOLERANCE
        && win.top <= mon.top + TOLERANCE
        && win.right >= mon.right - TOLERANCE
        && win.bottom >= mon.bottom - TOLERANCE
}

#[cfg(windows)]
fn is_fullscreen_covering_pet_monitor(pet_hwnd: isize) -> bool {
    unsafe {
        // 1. Official Windows notification state catches exclusive D3D/Vulkan games
        //    and PowerPoint presentation mode reliably.
        let mut quns: i32 = 0;
        let has_quns = SHQueryUserNotificationState(&mut quns) == 0;
        let fg = GetForegroundWindow();

        // Always ignore our own app windows (settings/pet/context-menu).
        if fg != 0 {
            let mut fg_pid: u32 = 0;
            GetWindowThreadProcessId(fg, &mut fg_pid);
            if fg_pid == std::process::id() {
                return false;
            }
        }

        let pet_monitor = if pet_hwnd != 0 {
            MonitorFromWindow(pet_hwnd, MONITOR_DEFAULTTONEAREST)
        } else {
            0
        };

        if has_quns
            && (quns == QUNS_BUSY
                || quns == QUNS_RUNNING_D3D_FULL_SCREEN
                || quns == QUNS_PRESENTATION_MODE)
        {
            if fg == 0 || pet_monitor == 0 {
                return true;
            }
            let fg_monitor = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
            return fg_monitor == pet_monitor;
        }

        // 2. Borderless fullscreen games, F11 browsers, fullscreen video players.
        if fg == 0 || is_shell_or_desktop_window(fg) {
            return false;
        }
        if IsWindowVisible(fg) == 0 || IsIconic(fg) != 0 {
            return false;
        }

        let fg_monitor = MonitorFromWindow(fg, MONITOR_DEFAULTTONEAREST);
        if fg_monitor == 0 {
            return false;
        }
        if pet_monitor != 0 && fg_monitor != pet_monitor {
            // Fullscreen app is on a different monitor than the pet.
            return false;
        }

        let mut mi = MONITORINFO {
            cb_size: std::mem::size_of::<MONITORINFO>() as u32,
            rc_monitor: RECT::default(),
            rc_work: RECT::default(),
            dw_flags: 0,
        };
        if GetMonitorInfoW(fg_monitor, &mut mi) == 0 {
            return false;
        }

        let mut win_rect = RECT::default();
        if GetWindowRect(fg, &mut win_rect) == 0 {
            return false;
        }

        if !rect_covers_monitor(win_rect, mi.rc_monitor) {
            return false;
        }

        // Guard against ordinary maximized desktop windows when Windows taskbar
        // auto-hide is turned on (a normal maximized window keeps WS_CAPTION).
        let style = GetWindowLongPtrW(fg, GWL_STYLE);
        let is_maximized_with_caption = (style & WS_CAPTION) == WS_CAPTION && IsZoomed(fg) != 0;
        if is_maximized_with_caption {
            return false;
        }

        true
    }
}
