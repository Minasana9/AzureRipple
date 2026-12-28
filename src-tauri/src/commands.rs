use crate::config_store::ConfigStore;
use crate::refresh_tray_menu;
use crate::window_placement::{
    animate_pet_window_from_offscreen_right, animate_pet_window_from_offscreen_right_to,
    animate_pet_window_to_offscreen_right, keep_pet_window_on_top, place_window_bottom_right,
    schedule_pet_window_z_order_reassertions,
};
use serde::Serialize;
use tauri::Manager;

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
    let center_y = old_pos.y as f64 + old_outer.height as f64 / 2.0;
    let new_x = (center_x - new_outer_w as f64 / 2.0).round() as i32;
    let new_y = (center_y - new_outer_h as f64 / 2.0).round() as i32;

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
