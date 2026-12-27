use serde::{Deserialize, Serialize, Serializer};
use tauri::{
    AppHandle, Emitter, EventTarget, LogicalPosition, LogicalSize, Manager, PhysicalPosition,
    Position, Size,
};

pub const PET_CONTEXT_MENU_ACTION_EVENT: &str = "azureripple-pet-context-menu-action";
pub const CONTEXT_MENU_OPEN_EVENT: &str = "azureripple-context-menu-open";
pub const PET_CONTEXT_MENU_MESSAGES_ID: &str = "pet-context-menu-toggle-messages";
pub const PET_CONTEXT_MENU_SETTINGS_ID: &str = "pet-context-menu-open-settings";
pub const PET_CONTEXT_MENU_HIDE_ID: &str = "pet-context-menu-hide-pet";
pub const PET_CONTEXT_MENU_PREVIEW_PREFIX: &str = "pet-context-menu-preview-";

const TRAY_MENU_WIDTH: f64 = 256.0;
const TRAY_MENU_HEIGHT: f64 = 388.0;
const PET_MENU_WIDTH: f64 = 264.0;
const PET_MENU_HEIGHT: f64 = 486.0;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetContextMenuPreviewItem {
    pub id: String,
    pub label: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetContextMenuLabels {
    pub messages: String,
    pub open_settings: String,
    pub hide_pet: String,
    #[serde(default)]
    pub preview_actions: Option<String>,
    #[serde(default)]
    pub preview_auto: Option<String>,
    #[serde(default)]
    pub preview_items: Vec<PetContextMenuPreviewItem>,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PetContextMenuPosition {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContextMenuPetOption {
    pub id: String,
    pub display_name: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ContextMenuOpenPayload {
    pub mode: String,
    pub locale: String,
    pub pet_visible: bool,
    pub messages_visible: bool,
    pub version: String,
    pub current_pet_id: String,
    pub pets: Vec<ContextMenuPetOption>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PetContextMenuAction {
    ToggleMessages,
    OpenSettings,
    HidePet,
    ToggleFileShelf,
    SwitchPet(String),
    PreviewAction(String),
}

impl Serialize for PetContextMenuAction {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        match self {
            PetContextMenuAction::ToggleMessages => serializer.serialize_str("toggleMessages"),
            PetContextMenuAction::OpenSettings => serializer.serialize_str("openSettings"),
            PetContextMenuAction::HidePet => serializer.serialize_str("hidePet"),
            PetContextMenuAction::ToggleFileShelf => serializer.serialize_str("toggleFileShelf"),
            PetContextMenuAction::SwitchPet(pet_id) => {
                serializer.serialize_str(&format!("switch-pet:{pet_id}"))
            }
            PetContextMenuAction::PreviewAction(state) => {
                serializer.serialize_str(&format!("preview:{state}"))
            }
        }
    }
}

pub fn action_for_menu_id(id: &str) -> Option<PetContextMenuAction> {
    if let Some(state) = id.strip_prefix(PET_CONTEXT_MENU_PREVIEW_PREFIX) {
        if !state.is_empty() {
            return Some(PetContextMenuAction::PreviewAction(state.to_string()));
        }
    }
    match id {
        PET_CONTEXT_MENU_MESSAGES_ID => Some(PetContextMenuAction::ToggleMessages),
        PET_CONTEXT_MENU_SETTINGS_ID => Some(PetContextMenuAction::OpenSettings),
        PET_CONTEXT_MENU_HIDE_ID => Some(PetContextMenuAction::HidePet),
        _ => None,
    }
}

pub fn handle_menu_event(app: &AppHandle, id: &str) -> bool {
    let Some(action) = action_for_menu_id(id) else {
        return false;
    };

    let _ = app.emit_to(
        EventTarget::webview_window("pet"),
        PET_CONTEXT_MENU_ACTION_EVENT,
        action,
    );
    true
}

pub fn show_custom_context_menu(
    app: &AppHandle,
    mode: &str,
    anchor_physical_x: f64,
    anchor_physical_y: f64,
    prefer_above: bool,
) -> Result<(), String> {
    let menu_win = app
        .get_webview_window("context-menu")
        .ok_or_else(|| "context-menu window is not available".to_string())?;

    let (logical_w, logical_h) = if mode == "tray" {
        (TRAY_MENU_WIDTH, TRAY_MENU_HEIGHT)
    } else {
        (PET_MENU_WIDTH, PET_MENU_HEIGHT)
    };

    let _ = menu_win.set_size(Size::Logical(LogicalSize::new(logical_w, logical_h)));

    let scale = menu_win.scale_factor().unwrap_or(1.0);
    let phys_w = logical_w * scale;
    let phys_h = logical_h * scale;

    // Pick the monitor containing the anchor point, or fall back to primary monitor.
    let monitor = app
        .available_monitors()
        .ok()
        .and_then(|list| {
            list.into_iter().find(|m| {
                let p = m.position();
                let s = m.size();
                anchor_physical_x >= p.x as f64
                    && anchor_physical_x <= (p.x + s.width as i32) as f64
                    && anchor_physical_y >= p.y as f64
                    && anchor_physical_y <= (p.y + s.height as i32) as f64
            })
        })
        .or_else(|| app.primary_monitor().ok().flatten());

    let mut target_x = anchor_physical_x - phys_w / 2.0;
    let mut target_y = if prefer_above {
        anchor_physical_y - phys_h
    } else {
        anchor_physical_y
    };

    if let Some(m) = monitor {
        let area = m.work_area();
        let pad = 8.0 * scale;
        let min_x = area.position.x as f64 + pad;
        let min_y = area.position.y as f64 + pad;
        let area_right = (area.position.x + area.size.width as i32) as f64 - pad;
        let area_bottom = (area.position.y + area.size.height as i32) as f64 - pad;
        let max_x = (area_right - phys_w).max(min_x);
        let max_y = (area_bottom - phys_h).max(min_y);

        let placed_around_pet = if mode == "pet" {
            if let Some(pet_win) = app.get_webview_window("pet") {
                if let (Ok(pet_pos), Ok(pet_size)) =
                    (pet_win.outer_position(), pet_win.outer_size())
                {
                    let pet_left = pet_pos.x as f64;
                    let pet_top = pet_pos.y as f64;
                    let pet_right = pet_left + pet_size.width as f64;
                    let pet_bottom = pet_top + pet_size.height as f64;
                    let gap = 8.0 * scale;
                    let centered_x =
                        ((pet_left + pet_right) / 2.0 - phys_w / 2.0).clamp(min_x, max_x);
                    let centered_y =
                        ((pet_top + pet_bottom) / 2.0 - phys_h / 2.0).clamp(min_y, max_y);

                    let above_y = pet_top - phys_h - gap;
                    let below_y = pet_bottom + gap;
                    let left_x = pet_left - phys_w - gap;
                    let right_x = pet_right + gap;

                    if above_y >= min_y {
                        target_x = centered_x;
                        target_y = above_y;
                    } else if below_y + phys_h <= area_bottom {
                        target_x = centered_x;
                        target_y = below_y;
                    } else if left_x >= min_x {
                        target_x = left_x;
                        target_y = centered_y;
                    } else if right_x + phys_w <= area_right {
                        target_x = right_x;
                        target_y = centered_y;
                    } else {
                        // Tiny screen fallback: pick whichever horizontal side has more space.
                        let space_left = pet_left - min_x;
                        let space_right = area_right - pet_right;
                        target_x = if space_left >= space_right {
                            left_x.clamp(min_x, max_x)
                        } else {
                            right_x.clamp(min_x, max_x)
                        };
                        target_y = centered_y;
                    }
                    true
                } else {
                    false
                }
            } else {
                false
            }
        } else {
            false
        };

        if !placed_around_pet {
            target_x = target_x.clamp(min_x, max_x);
            target_y = target_y.clamp(min_y, max_y);
        }
    }

    let store = crate::config_store::ConfigStore::from_home().map_err(|e| e.to_string())?;
    let state = store.app_state().map_err(|e| e.to_string())?;
    let pet_visible = app
        .get_webview_window("pet")
        .and_then(|w| w.is_visible().ok())
        .unwrap_or(false);

    let payload = ContextMenuOpenPayload {
        mode: mode.to_string(),
        locale: match state.locale {
            crate::i18n::Locale::ZhCn => "zh-CN".to_string(),
            crate::i18n::Locale::EnUs => "en-US".to_string(),
        },
        pet_visible,
        messages_visible: state.agent_message_visible,
        version: env!("CARGO_PKG_VERSION").to_string(),
        current_pet_id: state.current_pet_id,
        pets: state
            .pets
            .into_iter()
            .map(|pet| ContextMenuPetOption {
                id: pet.id,
                display_name: pet.display_name,
            })
            .collect(),
    };

    let _ = app.emit_to(
        EventTarget::webview_window("context-menu"),
        CONTEXT_MENU_OPEN_EVENT,
        payload,
    );

    let _ = menu_win.set_position(Position::Physical(PhysicalPosition::new(
        target_x.round() as i32,
        target_y.round() as i32,
    )));
    let _ = menu_win.set_always_on_top(true);
    #[cfg(target_os = "windows")]
    let _ = menu_win.set_shadow(false);
    menu_win.show().map_err(|e| e.to_string())?;
    let _ = menu_win.set_always_on_top(true);
    #[cfg(target_os = "windows")]
    if let Ok(hwnd) = menu_win.hwnd() {
        use windows::Win32::Foundation::HWND;
        use windows::Win32::UI::WindowsAndMessaging::{
            SetWindowPos, HWND_TOPMOST, SWP_NOMOVE, SWP_NOSIZE, SWP_SHOWWINDOW,
        };
        unsafe {
            let _ = SetWindowPos(
                HWND(hwnd.0),
                Some(HWND_TOPMOST),
                0,
                0,
                0,
                0,
                SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
            );
        }
    }
    let _ = menu_win.set_focus();
    Ok(())
}

#[tauri::command]
pub fn open_pet_context_menu(
    app: AppHandle,
    _labels: PetContextMenuLabels,
    position: PetContextMenuPosition,
) -> Result<(), String> {
    let pet_win = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;

    let scale = pet_win.scale_factor().unwrap_or(1.0);
    let outer = pet_win
        .outer_position()
        .unwrap_or(PhysicalPosition::new(0, 0));
    let logical_pos = LogicalPosition::new(position.x, position.y);
    let anchor_x = outer.x as f64 + logical_pos.x * scale;
    let anchor_y = outer.y as f64 + logical_pos.y * scale;

    show_custom_context_menu(&app, "pet", anchor_x, anchor_y, true)
}
