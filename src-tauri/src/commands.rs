use crate::config_store::ConfigStore;
use crate::refresh_tray_menu;
use crate::window_placement::{
    animate_pet_window_from_offscreen_right, animate_pet_window_from_offscreen_right_to,
    animate_pet_window_to_offscreen_right, keep_pet_window_on_top, place_window_bottom_right,
    schedule_pet_window_z_order_reassertions,
};
use serde::{Deserialize, Serialize};
use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc, Mutex,
};
use tauri::Manager;

static PET_DRAG_ACTIVE: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetLogicalHitRect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    #[serde(default)]
    pub expand_on_external_drag: bool,
}

#[derive(Default)]
pub struct PetHitTestState {
    rects: Arc<Mutex<Option<Vec<PetLogicalHitRect>>>>,
}

#[tauri::command]
pub fn set_pet_hit_rects(
    state: tauri::State<'_, PetHitTestState>,
    rects: Vec<PetLogicalHitRect>,
) -> Result<(), String> {
    if let Ok(mut guard) = state.rects.lock() {
        *guard = Some(rects);
    }
    Ok(())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PetExitAnimationResult {
    pub completed: bool,
    pub origin_x: Option<i32>,
    pub origin_y: Option<i32>,
}

#[tauri::command]
pub fn resize_pet_window_centered(
    app: tauri::AppHandle,
    width: f64,
    height: f64,
    anchor: Option<String>,
) -> Result<(), String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;
    let old_pos = window.outer_position().map_err(|e| e.to_string())?;
    let old_outer = window.outer_size().map_err(|e| e.to_string())?;
    let old_inner = window.inner_size().map_err(|e| e.to_string())?;
    let scale = window.scale_factor().unwrap_or(1.0);

    let new_inner_w = (width * scale).round().max(1.0) as i32;
    let new_inner_h = (height * scale).round().max(1.0) as i32;
    let chrome_w = (old_outer.width as i32 - old_inner.width as i32).max(0);
    let chrome_h = (old_outer.height as i32 - old_inner.height as i32).max(0);
    let new_outer_w = new_inner_w + chrome_w;
    let new_outer_h = new_inner_h + chrome_h;

    if (old_outer.width as i32 - new_outer_w).abs() <= 1
        && (old_outer.height as i32 - new_outer_h).abs() <= 1
    {
        return Ok(());
    }

    let center_x = old_pos.x as f64 + old_outer.width as f64 / 2.0;
    let new_x = (center_x - new_outer_w as f64 / 2.0).round() as i32;
    let new_y = if anchor.as_deref() == Some("bottom") {
        let old_bottom = old_pos.y + old_outer.height as i32;
        old_bottom - new_outer_h
    } else {
        let center_y = old_pos.y as f64 + old_outer.height as f64 / 2.0;
        (center_y - new_outer_h as f64 / 2.0).round() as i32
    };

    #[cfg(target_os = "windows")]
    {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER,
        };
        if let Ok(hwnd) = window.hwnd() {
            unsafe {
                let _ = SetWindowPos(
                    HWND(hwnd.0),
                    None,
                    new_x,
                    new_y,
                    new_outer_w,
                    new_outer_h,
                    SWP_NOZORDER | SWP_NOACTIVATE,
                );
            }
            return Ok(());
        }
    }

    let _ = window.set_position(tauri::Position::Physical(tauri::PhysicalPosition::new(
        new_x, new_y,
    )));
    let _ = window.set_size(tauri::Size::Logical(tauri::LogicalSize::new(width, height)));
    Ok(())
}

#[tauri::command]
pub fn reset_pet_window_position(app: tauri::AppHandle) -> Result<(), String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;
    let was_hidden = matches!(window.is_visible(), Ok(false));
    place_window_bottom_right(&window).map_err(|e| e.to_string())?;
    if was_hidden {
        // Match the show branch of toggle_pet_window_visibility: re-applying the
        // z-order policy is what actually surfaces an NSPanel onto the active
        // Space; the async reassertion alone is too late, and the tray menu
        // must be refreshed so the "Hide Pet" / "Show Pet" label stays in sync.
        keep_pet_window_on_top(&window).map_err(|e| e.to_string())?;
        schedule_pet_window_z_order_reassertions(&app);
        if let Ok(state) = ConfigStore::from_home().and_then(|store| store.app_state()) {
            refresh_tray_menu(&app, &state);
        }
    }
    Ok(())
}

#[tauri::command(async)]
pub fn run_pet_startup_window_animation(
    app: tauri::AppHandle,
    duration_ms: u64,
) -> Result<bool, String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;
    if !window.is_visible().map_err(|e| e.to_string())? {
        return Ok(false);
    }
    match animate_pet_window_from_offscreen_right(&window, duration_ms) {
        Ok(completed) => Ok(completed),
        Err(error) => {
            let _ = place_window_bottom_right(&window);
            Err(error.to_string())
        }
    }
}

#[tauri::command(async)]
pub fn run_pet_exit_window_animation(
    app: tauri::AppHandle,
    duration_ms: u64,
) -> Result<PetExitAnimationResult, String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;
    if !window.is_visible().map_err(|e| e.to_string())? {
        return Ok(PetExitAnimationResult {
            completed: false,
            origin_x: None,
            origin_y: None,
        });
    }
    let (completed, origin) =
        animate_pet_window_to_offscreen_right(&window, duration_ms).map_err(|e| e.to_string())?;
    Ok(PetExitAnimationResult {
        completed,
        origin_x: origin.map(|(x, _)| x),
        origin_y: origin.map(|(_, y)| y),
    })
}

#[tauri::command(async)]
pub fn run_pet_enter_window_animation(
    app: tauri::AppHandle,
    duration_ms: u64,
    target_x: Option<i32>,
    target_y: Option<i32>,
) -> Result<bool, String> {
    let window = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;
    if !window.is_visible().map_err(|e| e.to_string())? {
        return Ok(false);
    }
    let target = match (target_x, target_y) {
        (Some(x), Some(y)) => Some((x, y)),
        _ => None,
    };
    match animate_pet_window_from_offscreen_right_to(&window, duration_ms, target) {
        Ok(completed) => Ok(completed),
        Err(error) => {
            let _ = place_window_bottom_right(&window);
            Err(error.to_string())
        }
    }
}

#[cfg(target_os = "windows")]
fn set_hwnd_click_through(hwnd: windows::Win32::Foundation::HWND, ignore: bool) {
    use windows::Win32::UI::WindowsAndMessaging::{
        GetWindowLongPtrW, SetWindowLongPtrW, GWL_EXSTYLE, WS_EX_LAYERED, WS_EX_TRANSPARENT,
    };
    // SAFETY: Toggles only the click-through extended style bit directly on the pet HWND
    // without invoking tao's WindowFlags::apply_diff (which can clobber native HWND_TOPMOST
    // or call ShowWindow(SW_HIDE) if tao's cached visibility flag is out of sync).
    unsafe {
        let current = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let next = if ignore {
            current | (WS_EX_TRANSPARENT.0 as isize) | (WS_EX_LAYERED.0 as isize)
        } else {
            current & !(WS_EX_TRANSPARENT.0 as isize)
        };
        if next != current {
            let _ = SetWindowLongPtrW(hwnd, GWL_EXSTYLE, next);
        }
    }
}

/// Native Win32 cursor-tracking drag loop for the `WS_EX_NOACTIVATE` pet window.
/// Unlike `WM_NCLBUTTONDOWN(HTCAPTION)`, this never fails due to WebView2 child
/// HWND mouse capture or `WS_EX_NOACTIVATE`, never steals focus, and resolves
/// at the exact instant the physical left mouse button is released.
#[tauri::command(async)]
pub async fn start_pet_window_drag(app: tauri::AppHandle) -> Result<u32, String> {
    #[cfg(target_os = "windows")]
    {
        use std::time::Duration;
        use windows::Win32::Foundation::{HWND, POINT, RECT};
        use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
        use windows::Win32::UI::WindowsAndMessaging::{
            GetCursorPos, GetWindowRect, SetWindowPos, SWP_NOACTIVATE, SWP_NOSIZE, SWP_NOZORDER,
        };

        let window = app
            .get_webview_window("pet")
            .ok_or_else(|| "pet window is not available".to_string())?;
        let hwnd = window.hwnd().map_err(|e| e.to_string())?;
        set_hwnd_click_through(hwnd, false);
        let hwnd_raw = hwnd.0 as isize;

        if PET_DRAG_ACTIVE.swap(true, Ordering::SeqCst) {
            return Ok(0);
        }

        struct DragResetGuard;
        impl Drop for DragResetGuard {
            fn drop(&mut self) {
                PET_DRAG_ACTIVE.store(false, Ordering::SeqCst);
            }
        }

        return tauri::async_runtime::spawn_blocking(move || {
            let _guard = DragResetGuard;
            let hwnd = HWND(hwnd_raw as *mut _);
            let mut start_cursor = POINT::default();
            let mut start_rect = RECT::default();
            unsafe {
                if GetCursorPos(&mut start_cursor).is_err()
                    || GetWindowRect(hwnd, &mut start_rect).is_err()
                {
                    return Ok(0);
                }
            }

            let mut last_x = start_cursor.x;
            let mut last_y = start_cursor.y;
            let mut total_dx: u32 = 0;

            while !crate::is_exiting() {
                let lbutton_down = (unsafe { GetAsyncKeyState(0x01) } as u16 & 0x8000) != 0;
                if !lbutton_down {
                    break;
                }

                let mut cur = POINT::default();
                if unsafe { GetCursorPos(&mut cur) }.is_ok()
                    && (cur.x != last_x || cur.y != last_y)
                {
                    total_dx = total_dx.saturating_add((cur.x - last_x).unsigned_abs());
                    last_x = cur.x;
                    last_y = cur.y;
                    let new_x = start_rect.left + (cur.x - start_cursor.x);
                    let new_y = start_rect.top + (cur.y - start_cursor.y);
                    unsafe {
                        let _ = SetWindowPos(
                            hwnd,
                            None,
                            new_x,
                            new_y,
                            0,
                            0,
                            SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE,
                        );
                    }
                }

                std::thread::sleep(Duration::from_millis(4));
            }

            Ok(total_dx)
        })
        .await
        .map_err(|e| e.to_string())?;
    }

    #[cfg(not(target_os = "windows"))]
    {
        let window = app
            .get_webview_window("pet")
            .ok_or_else(|| "pet window is not available".to_string())?;
        window.start_dragging().map_err(|e| e.to_string())?;
        Ok(0)
    }
}

pub fn start_pet_hit_test_monitor(app: tauri::AppHandle) {
    let state = PetHitTestState::default();
    #[cfg(target_os = "windows")]
    let rects_arc = Arc::clone(&state.rects);
    app.manage(state);

    #[cfg(target_os = "windows")]
    {
        use std::time::Duration;
        use tauri::{Emitter, EventTarget};
        use windows::Win32::Foundation::{POINT, RECT};
        use windows::Win32::UI::Input::KeyboardAndMouse::GetAsyncKeyState;
        use windows::Win32::UI::WindowsAndMessaging::{GetCursorPos, GetWindowRect};

        let _ = std::thread::Builder::new()
            .name("azureripple-pet-hittest".to_string())
            .spawn(move || {
                let mut current_ignore = false;
                while !crate::is_exiting() {
                    std::thread::sleep(Duration::from_millis(16));

                    if PET_DRAG_ACTIVE.load(Ordering::SeqCst) {
                        if current_ignore {
                            if let Some(win) = app.get_webview_window("pet") {
                                if let Ok(hwnd) = win.hwnd() {
                                    set_hwnd_click_through(hwnd, false);
                                }
                            }
                            current_ignore = false;
                        }
                        continue;
                    }

                    let rects = match rects_arc.lock() {
                        Ok(guard) => match guard.as_ref() {
                            Some(list) => list.clone(),
                            None => continue,
                        },
                        Err(_) => continue,
                    };

                    let Some(win) = app.get_webview_window("pet") else {
                        continue;
                    };
                    if !win.is_visible().unwrap_or(false) {
                        continue;
                    }
                    let Ok(hwnd) = win.hwnd() else {
                        continue;
                    };
                    let scale = win.scale_factor().unwrap_or(1.0).max(0.25);

                    let mut cursor = POINT::default();
                    let mut wr = RECT::default();
                    let ok = unsafe {
                        GetCursorPos(&mut cursor).is_ok() && GetWindowRect(hwnd, &mut wr).is_ok()
                    };
                    if !ok {
                        continue;
                    }

                    let lx = (cursor.x - wr.left) as f64 / scale;
                    let ly = (cursor.y - wr.top) as f64 / scale;
                    let lbutton_down = (unsafe { GetAsyncKeyState(0x01) } as u16 & 0x8000) != 0;

                    let inside = rects.iter().any(|r| {
                        let pad = if lbutton_down && r.expand_on_external_drag {
                            36.0
                        } else {
                            0.0
                        };
                        lx >= r.x - pad
                            && lx <= r.x + r.width + pad
                            && ly >= r.y - pad
                            && ly <= r.y + r.height + pad
                    });

                    let want_ignore = !inside;
                    if want_ignore != current_ignore {
                        current_ignore = want_ignore;
                        set_hwnd_click_through(hwnd, want_ignore);
                        if want_ignore {
                            let _ = app.emit_to(
                                EventTarget::webview_window("pet"),
                                "pet-cursor-outside",
                                (),
                            );
                        }
                    }
                }
            });
    }
}
