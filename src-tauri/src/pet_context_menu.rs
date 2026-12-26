use serde::{Deserialize, Serialize, Serializer};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem, Submenu},
    AppHandle, Emitter, EventTarget, LogicalPosition, Manager, WebviewWindow,
};

pub const PET_CONTEXT_MENU_ACTION_EVENT: &str = "azurerose-pet-context-menu-action";
pub const PET_CONTEXT_MENU_MESSAGES_ID: &str = "pet-context-menu-toggle-messages";
pub const PET_CONTEXT_MENU_SETTINGS_ID: &str = "pet-context-menu-open-settings";
pub const PET_CONTEXT_MENU_HIDE_ID: &str = "pet-context-menu-hide-pet";
pub const PET_CONTEXT_MENU_PREVIEW_PREFIX: &str = "pet-context-menu-preview-";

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

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PetContextMenuAction {
    ToggleMessages,
    OpenSettings,
    HidePet,
    PreviewAction(String),
}

impl Serialize for PetContextMenuAction {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        match self {
            PetContextMenuAction::ToggleMessages => serializer.serialize_str("toggleMessages"),
            PetContextMenuAction::OpenSettings => serializer.serialize_str("openSettings"),
            PetContextMenuAction::HidePet => serializer.serialize_str("hidePet"),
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

#[tauri::command]
pub fn open_pet_context_menu(
    app: AppHandle,
    labels: PetContextMenuLabels,
    position: PetContextMenuPosition,
) -> Result<(), String> {
    let window: WebviewWindow = app
        .get_webview_window("pet")
        .ok_or_else(|| "pet window is not available".to_string())?;

    let messages = MenuItem::with_id(
        &app,
        PET_CONTEXT_MENU_MESSAGES_ID,
        labels.messages,
        true,
        None::<&str>,
    )
    .map_err(|error| error.to_string())?;
    let open_settings = MenuItem::with_id(
        &app,
        PET_CONTEXT_MENU_SETTINGS_ID,
        labels.open_settings,
        true,
        None::<&str>,
    )
    .map_err(|error| error.to_string())?;
    let separator = PredefinedMenuItem::separator(&app).map_err(|error| error.to_string())?;
    let hide_pet = MenuItem::with_id(
        &app,
        PET_CONTEXT_MENU_HIDE_ID,
        labels.hide_pet,
        true,
        None::<&str>,
    )
    .map_err(|error| error.to_string())?;

    let menu = if !labels.preview_items.is_empty() {
        let mut preview_menu_items = Vec::with_capacity(labels.preview_items.len());
        for item in &labels.preview_items {
            preview_menu_items.push(
                MenuItem::with_id(
                    &app,
                    format!("{PET_CONTEXT_MENU_PREVIEW_PREFIX}{}", item.id),
                    &item.label,
                    true,
                    None::<&str>,
                )
                .map_err(|error| error.to_string())?,
            );
        }
        let preview_sep = PredefinedMenuItem::separator(&app).map_err(|error| error.to_string())?;
        let preview_auto = MenuItem::with_id(
            &app,
            format!("{PET_CONTEXT_MENU_PREVIEW_PREFIX}auto"),
            labels
                .preview_auto
                .unwrap_or_else(|| "恢复自动模式".to_string()),
            true,
            None::<&str>,
        )
        .map_err(|error| error.to_string())?;

        let mut refs: Vec<&dyn tauri::menu::IsMenuItem<tauri::Wry>> =
            Vec::with_capacity(preview_menu_items.len() + 2);
        for item in &preview_menu_items {
            refs.push(item);
        }
        refs.push(&preview_sep);
        refs.push(&preview_auto);

        let preview_submenu = Submenu::with_items(
            &app,
            labels
                .preview_actions
                .unwrap_or_else(|| "切换动作 / 预览表情".to_string()),
            true,
            &refs,
        )
        .map_err(|error| error.to_string())?;
        let separator_after_preview =
            PredefinedMenuItem::separator(&app).map_err(|error| error.to_string())?;

        Menu::with_items(
            &app,
            &[
                &open_settings,
                &separator,
                &preview_submenu,
                &separator_after_preview,
                &messages,
                &hide_pet,
            ],
        )
        .map_err(|error| error.to_string())?
    } else {
        Menu::with_items(&app, &[&open_settings, &separator, &messages, &hide_pet])
            .map_err(|error| error.to_string())?
    };

    window
        .popup_menu_at(&menu, LogicalPosition::new(position.x, position.y))
        .map_err(|error| error.to_string())
}
