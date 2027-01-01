use tauri::{AppHandle, Manager, WebviewWindowBuilder};

// Coordinates are physical pixels relative to the monitor's usable area.
pub fn parade_origin(work: (i32, i32), pet: (i32, i32), size: (u32, u32)) -> (f64, f64) {
    (
        f64::from(pet.0 - work.0) + f64::from(size.0) / 2.0,
        f64::from(pet.1 - work.1) + f64::from(size.1),
    )
}

#[tauri::command]
pub async fn prepare_pet_parade(app: AppHandle) -> Result<(), String> {
    open_stage(app, "parade")
}

pub(crate) fn open_stage(app: AppHandle, label: &str) -> Result<(), String> {
    let pet = app.get_webview_window("pet").ok_or("Missing pet")?;
    if !pet.is_visible().map_err(|e| e.to_string())? {
        return Err("Pet is hidden".into());
    }
    let monitor = pet
        .current_monitor()
        .map_err(|e| e.to_string())?
        .ok_or("No monitor")?;
    let work = monitor.work_area();
    let pos = pet.outer_position().map_err(|e| e.to_string())?;
    let size = pet.outer_size().map_err(|e| e.to_string())?;
    let (x, y) = parade_origin(
        (work.position.x, work.position.y),
        (pos.x, pos.y),
        (size.width, size.height),
    );
    let overlay =
        WebviewWindowBuilder::new(&app, label, tauri::WebviewUrl::App("index.html".into()))
            .initialization_script(format!("window.paradeOrigin = [{x},{y}]"))
            .title("TwicePal")
            .visible(false)
            .focused(false)
            .focusable(false)
            .shadow(false)
            .transparent(true)
            .decorations(false)
            .resizable(false)
            .skip_taskbar(true)
            .always_on_top(true)
            .build()
            .map_err(|e| e.to_string())?;
    let result = overlay
        .set_position(work.position)
        .and_then(|_| overlay.set_size(work.size))
        .and_then(|_| overlay.set_ignore_cursor_events(true))
        .and_then(|_| overlay.show());
    if result.is_err() {
        let _ = overlay.destroy();
    }
    result.map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn close_pet_parade(app: AppHandle) -> Result<(), String> {
    if let Some(window) = app.get_webview_window("parade") {
        window.destroy().map_err(|e| e.to_string())?;
    }
    Ok(())
}
