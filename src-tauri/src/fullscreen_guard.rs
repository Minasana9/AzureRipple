use std::sync::atomic::{AtomicBool, Ordering};
use tauri::AppHandle;

static ENABLED: AtomicBool = AtomicBool::new(true);
static HIDDEN_BY_FULLSCREEN: AtomicBool = AtomicBool::new(false);

pub const FULLSCREEN_PEEK_EVENT: &str = "azureripple-fullscreen-peek";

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

pub fn set_enabled(app: &AppHandle, enabled: bool) {
    ENABLED.store(enabled, Ordering::SeqCst);
    if !enabled && HIDDEN_BY_FULLSCREEN.swap(false, Ordering::SeqCst) {
        crate::window_placement::set_hidden_by_fullscreen(false);
        restore_pet_window(app);
    }
}

fn restore_pet_window(app: &AppHandle) {
    let app_for_task = app.clone();
    let _ = app.run_on_main_thread(move || {
        use tauri::{Emitter, EventTarget, Manager};
        if let Some(window) = app_for_task.get_webview_window("pet") {
            let _ = crate::window_placement::keep_pet_window_on_top(&window);
            let _ = app_for_task.emit_to(
                EventTarget::webview_window("pet"),
                FULLSCREEN_PEEK_EVENT,
                false,
            );
            crate::window_placement::schedule_pet_window_z_order_reassertions(&app_for_task);
        }
    });
}

#[cfg(windows)]
pub fn start_monitor(app: AppHandle) {
    use std::{thread, time::Duration};
    use tauri::{Emitter, EventTarget, Manager};

    thread::Builder::new()
        .name("azureripple-fullscreen-guard".to_string())
        .spawn(move || {
            let mut non_fullscreen_streak: u32 = 0;

            loop {
                thread::sleep(Duration::from_millis(500));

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
                    if is_currently_visible && !HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst) {
                        HIDDEN_BY_FULLSCREEN.store(true, Ordering::SeqCst);
                        crate::window_placement::set_hidden_by_fullscreen(true);
                        let _ = app.emit_to(
                            EventTarget::webview_window("pet"),
                            FULLSCREEN_PEEK_EVENT,
                            true,
                        );
                        thread::sleep(Duration::from_millis(240));
                        // Re-verify before actually hiding so quick flickers don't hide the pet.
                        if ENABLED.load(Ordering::SeqCst)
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
                            let _ = app.emit_to(
                                EventTarget::webview_window("pet"),
                                FULLSCREEN_PEEK_EVENT,
                                false,
                            );
                        }
                    }
                } else if HIDDEN_BY_FULLSCREEN.load(Ordering::SeqCst) {
                    non_fullscreen_streak += 1;
                    // Wait 6 consecutive non-fullscreen ticks (~3s) so game
                    // loading screens, D3D resets, or Riot/anti-cheat overlays
                    // never cause the pet to pop back in mid-game.
                    if non_fullscreen_streak >= 6 {
                        non_fullscreen_streak = 0;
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
fn is_shell_or_desktop_window(hwnd: isize) -> bool {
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
