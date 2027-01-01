pub mod app_state;
pub mod autostart;
pub mod commands;
pub mod config_store;
pub mod diagnostics;
pub mod exploration;
pub mod file_shelf;
pub mod fullscreen_guard;
pub mod i18n;
pub mod input_sense;
pub mod pet_context_menu;
pub mod pet_custom_sounds;
pub mod pet_import;
pub mod pet_package;
pub mod pet_parade;
pub mod pet_registry;
pub mod smtc;
pub mod sound_pack;
pub mod window_placement;

use app_state::{AppState, PetInteractionPrefs, PetWindowSize};
use config_store::{set_builtin_pets_dir, set_builtin_sounds_dir, ConfigStore, PetImportResult};
use i18n::{default_locale, t, Locale, LocalePreference, MessageKey};
use pet_import::{PetImportCommitResult, PetImportPreviewBatch, PetImportSession};
use pet_package::PetSummary;
use sound_pack::SoundPackSummary;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    path::BaseDirectory,
    tray::{MouseButton, MouseButtonState, TrayIcon, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, EventTarget, Manager, WebviewWindow, WebviewWindowBuilder, Wry,
};
#[cfg(target_os = "macos")]
use tauri_nspanel::WebviewWindowExt;
use window_placement::{
    apply_pet_window_size_for_startup, install_pet_window_z_order_guard, keep_pet_window_on_top,
    pet_window_event_needs_z_order_reassertion, prepare_settings_window_for_interaction,
    schedule_pet_window_z_order_reassertions,
};

const APP_STATE_CHANGED_EVENT: &str = "azureripple-app-state-changed";
const PET_WINDOW_VISIBILITY_CHANGED_EVENT: &str = "azureripple-pet-window-visibility-changed";
const MAIN_WINDOW_VISIBILITY_CHANGED_EVENT: &str = "azureripple-main-window-visibility-changed";

fn resolve_builtin_pets_dir(app: &tauri::App) -> Option<PathBuf> {
    if let Ok(path) = app.path().resolve("assets/pets", BaseDirectory::Resource) {
        if path.is_dir() {
            return Some(path);
        }
    }
    // Fallback for `tauri dev` and other ad-hoc launches where the bundle layout
    // isn't installed: the manifest-relative path is the source of truth.
    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("assets/pets");
    dev_path.is_dir().then_some(dev_path)
}

fn resolve_builtin_sounds_dir(app: &tauri::App) -> Option<PathBuf> {
    if let Ok(path) = app.path().resolve("assets/sounds", BaseDirectory::Resource) {
        if path.is_dir() {
            return Some(path);
        }
    }
    // Fallback for `tauri dev` and other ad-hoc launches where the bundle layout
    // isn't installed: the manifest-relative path is the source of truth.
    let dev_path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("assets/sounds");
    dev_path.is_dir().then_some(dev_path)
}

/// Resolve built-in asset directories from the executable's location before
/// the Tauri app is built. This is critical because the webview loads and the
/// frontend calls `get_app_state` → `list_pets()` before `setup()` runs.
/// Without this early init, `scan_builtin_pets()` finds nothing because the
/// OnceLock hasn't been populated yet, and the pet window renders with zero
/// pets — no sprite, no animation, and the window collapses to a 72px-tall sliver.
fn init_builtin_dirs_from_exe() {
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            let pets = exe_dir.join("assets").join("pets");
            if pets.is_dir() {
                set_builtin_pets_dir(pets);
            }
            let sounds = exe_dir.join("assets").join("sounds");
            if sounds.is_dir() {
                set_builtin_sounds_dir(sounds);
            }
        }
    }
}

const TRAY_MENU_VISIBILITY_ID: &str = "toggle-visibility";
const TRAY_MENU_OPEN_SETTINGS_ID: &str = "open-settings";
const TRAY_MENU_CHECK_UPDATE_ID: &str = "check-update";
const TRAY_MENU_QUIT_ID: &str = "quit-app";

const SETTINGS_SECTION_PETS: &str = "pets";
const SETTINGS_SECTION_PREFERENCES: &str = "preferences";
const SETTINGS_SECTION_ABOUT: &str = "about";

static SKIP_INITIAL_SETTINGS_REVEAL: AtomicBool = AtomicBool::new(true);
static INITIAL_SETTINGS_REVEAL_DONE: AtomicBool = AtomicBool::new(false);
static USER_HID_MAIN_WINDOW: AtomicBool = AtomicBool::new(false);
static IS_EXITING: AtomicBool = AtomicBool::new(false);

pub fn is_exiting() -> bool {
    IS_EXITING.load(Ordering::SeqCst)
}

fn exit_application(app: &AppHandle) {
    if IS_EXITING.swap(true, Ordering::SeqCst) {
        return;
    }
    if let Some(tray) = app.tray_by_id("azureripple") {
        let _ = tray.set_visible(false);
    }
    let _ = app.remove_tray_by_id("azureripple");
    for label in ["context-menu", "update-prompt", "pet", "settings"] {
        if let Some(win) = app.get_webview_window(label) {
            let _ = win.hide();
        }
    }
    app.exit(0);
    // Guarantee process termination on Windows even if WebView2 COM teardown or
    // a background socket stalls the Tauri event loop exit.
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_millis(300));
        std::process::exit(0);
    });
}

const SETTINGS_NAVIGATE_EVENT: &str = "azureripple-navigate-to-section";
const SETTINGS_INITIAL_SECTION_GLOBAL: &str = "__AZURERIPPLE_INITIAL_SETTINGS_SECTION__";
// One vsync frame at 60 Hz, plus a small pad for IPC + React commit. The
// webview receives the navigate event and paints the target tab within this
// window on a hot React tree; if it doesn't, a brief flicker is the worst
// case, never a wrong-tab paint after a longer wait.
const SETTINGS_NAVIGATE_PAINT_DELAY: Duration = Duration::from_millis(20);

struct TrayMenuHandles {
    visibility: MenuItem<Wry>,
    open_settings: MenuItem<Wry>,
    check_update: MenuItem<Wry>,
    quit: MenuItem<Wry>,
}

fn tray_open_settings_label(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "打开设置",
        Locale::EnUs => "Open Settings",
    }
}

fn tray_check_update_label(locale: Locale) -> &'static str {
    match locale {
        Locale::ZhCn => "检查更新",
        Locale::EnUs => "Check for Updates",
    }
}

fn current_locale() -> Locale {
    ConfigStore::from_home()
        .and_then(|store| store.effective_locale())
        .unwrap_or_else(|_| default_locale())
}

fn localize_store_error(error: config_store::StoreError) -> String {
    error.localized_message(current_locale())
}

#[tauri::command]
async fn get_app_state() -> Result<AppState, String> {
    // Pet and sound-pack discovery performs synchronous filesystem work. Keep
    // it off the main thread so the transparent settings window can paint.
    tauri::async_runtime::spawn_blocking(|| {
        ConfigStore::from_home()
            .and_then(|store| store.app_state())
            .map_err(localize_store_error)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn select_pet(app: tauri::AppHandle, pet_id: String) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.select_pet(&pet_id))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    Ok(state)
}

#[tauri::command]
fn select_sound_pack(app: tauri::AppHandle, sound_pack_id: String) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.select_sound_pack(&sound_pack_id))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    Ok(state)
}

#[tauri::command]
fn set_pet_window_size(app: tauri::AppHandle, size: PetWindowSize) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.set_pet_window_size(size))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    Ok(state)
}

#[tauri::command]
fn set_locale_preference(
    app: tauri::AppHandle,
    locale_preference: LocalePreference,
) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.set_locale_preference(locale_preference))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    refresh_tray_menu(&app, &state);
    let _ = install_app_menu(&app, state.locale_preference.effective_locale());
    Ok(state)
}

#[cfg(target_os = "macos")]
fn install_app_menu<M: Manager<Wry>>(manager: &M, locale: Locale) -> tauri::Result<()> {
    use tauri::menu::AboutMetadata;

    let app_name = "TwicePal";
    let about_metadata = AboutMetadata {
        name: Some(app_name.to_string()),
        version: Some(env!("CARGO_PKG_VERSION").to_string()),
        ..Default::default()
    };

    let app_submenu = Submenu::with_items(
        manager,
        app_name,
        true,
        &[
            &PredefinedMenuItem::about(
                manager,
                Some(t(locale, MessageKey::AppMenuAbout)),
                Some(about_metadata),
            )?,
            &PredefinedMenuItem::separator(manager)?,
            &PredefinedMenuItem::services(manager, Some(t(locale, MessageKey::AppMenuServices)))?,
            &PredefinedMenuItem::separator(manager)?,
            &PredefinedMenuItem::hide(manager, Some(t(locale, MessageKey::AppMenuHide)))?,
            &PredefinedMenuItem::hide_others(
                manager,
                Some(t(locale, MessageKey::AppMenuHideOthers)),
            )?,
            &PredefinedMenuItem::show_all(manager, Some(t(locale, MessageKey::AppMenuShowAll)))?,
            &PredefinedMenuItem::separator(manager)?,
            &PredefinedMenuItem::quit(manager, Some(t(locale, MessageKey::AppMenuQuit)))?,
        ],
    )?;

    // Edit / Window submenus preserve the system text-input and window
    // shortcuts that ship in Tauri's default menu (cmd+C/V/X/Z/A, cmd+M, cmd+W).
    let edit_submenu = Submenu::with_items(
        manager,
        t(locale, MessageKey::AppMenuEdit),
        true,
        &[
            &PredefinedMenuItem::undo(manager, None)?,
            &PredefinedMenuItem::redo(manager, None)?,
            &PredefinedMenuItem::separator(manager)?,
            &PredefinedMenuItem::cut(manager, None)?,
            &PredefinedMenuItem::copy(manager, None)?,
            &PredefinedMenuItem::paste(manager, None)?,
            &PredefinedMenuItem::select_all(manager, None)?,
        ],
    )?;

    let window_submenu = Submenu::with_items(
        manager,
        t(locale, MessageKey::AppMenuWindow),
        true,
        &[
            &PredefinedMenuItem::minimize(manager, None)?,
            &PredefinedMenuItem::close_window(manager, None)?,
        ],
    )?;

    let menu = Menu::with_items(manager, &[&app_submenu, &edit_submenu, &window_submenu])?;
    manager.app_handle().set_menu(menu)?;
    Ok(())
}

#[cfg(not(target_os = "macos"))]
fn install_app_menu<M: Manager<Wry>>(_manager: &M, _locale: Locale) -> tauri::Result<()> {
    Ok(())
}

pub fn refresh_tray_menu(app: &AppHandle, state: &AppState) {
    let Some(handles) = app.try_state::<TrayMenuHandles>() else {
        return;
    };
    let locale = state.locale_preference.effective_locale();
    let pet_visible = app
        .get_webview_window("pet")
        .and_then(|window| window.is_visible().ok())
        .unwrap_or(true);

    let _ = handles.visibility.set_text(t(
        locale,
        if pet_visible {
            MessageKey::TrayHidePet
        } else {
            MessageKey::TrayShowPet
        },
    ));
    let _ = handles
        .open_settings
        .set_text(tray_open_settings_label(locale));
    let _ = handles
        .check_update
        .set_text(tray_check_update_label(locale));
    let _ = handles.quit.set_text(t(locale, MessageKey::TrayQuit));
}

fn handle_toggle_visibility(app: &AppHandle) -> Result<(), String> {
    toggle_pet_window_visibility(app.clone())?;
    Ok(())
}

fn handle_reset_position(app: &AppHandle) -> Result<(), String> {
    commands::reset_pet_window_position(app.clone())
}

fn handle_set_locale(app: &AppHandle, preference: LocalePreference) -> Result<(), String> {
    set_locale_preference(app.clone(), preference)?;
    Ok(())
}

fn navigate_to_settings_section(app: &AppHandle, section: &'static str) -> Result<(), String> {
    show_settings_window_with_initial_section(app, Some(section))
}

fn spawn_navigate_to_settings_section(app: &AppHandle, section: &'static str) {
    // Run on a worker thread so the tray-menu handler returns immediately
    // and the main thread isn't blocked by the paint-delay sleep.
    let app_clone = app.clone();
    std::thread::spawn(move || {
        let _ = navigate_to_settings_section(&app_clone, section);
    });
}

#[tauri::command]
fn toggle_pet_window_visibility(app: tauri::AppHandle) -> Result<bool, String> {
    let Some(window) = app.get_webview_window("pet") else {
        return Err("pet window was not found".to_string());
    };
    let visible = window.is_visible().map_err(|error| error.to_string())?;
    if visible {
        fullscreen_guard::clear_hidden_by_fullscreen();
        window.hide().map_err(|error| error.to_string())?;
    } else {
        fullscreen_guard::clear_hidden_by_fullscreen();
        // Re-apply the full z-order policy synchronously instead of a plain
        // tauri show call. [NSWindow makeKeyAndOrderFront:] does not reliably
        // land an NSPanel onto another app's fullscreen Space; the panel
        // needs its CanJoinAllSpaces collection behavior and screen-saver
        // level re-asserted, plus orderFrontRegardless, before the user
        // sees it. The async reassertion guard scheduled below would do
        // this eventually, but the first delay-0 tick still trampolines
        // through run_on_main_thread which is too late.
        keep_pet_window_on_top(&window).map_err(|error| error.to_string())?;
        schedule_pet_window_z_order_reassertions(&app);
    }
    let state = ConfigStore::from_home()
        .and_then(|store| store.app_state())
        .map_err(localize_store_error)?;
    refresh_tray_menu(&app, &state);
    let next_visible = !visible;
    emit_pet_window_visibility_changed(&app, next_visible);
    Ok(next_visible)
}

#[tauri::command]
fn get_pet_window_visible(app: tauri::AppHandle) -> Result<bool, String> {
    let Some(window) = app.get_webview_window("pet") else {
        return Err("pet window was not found".to_string());
    };
    window.is_visible().map_err(|error| error.to_string())
}

#[tauri::command]
fn dismiss_fullscreen_peek(app: tauri::AppHandle) {
    fullscreen_guard::dismiss_peek(&app);
}

fn emit_custom_sounds_changed(
    app: &AppHandle,
    all: &pet_custom_sounds::AllPetCustomSounds,
) {
    let _ = app.emit(pet_custom_sounds::CUSTOM_SOUNDS_CHANGED_EVENT, all);
}

#[tauri::command]
fn get_all_pet_custom_sounds() -> Result<pet_custom_sounds::AllPetCustomSounds, String> {
    pet_custom_sounds::CustomSoundStore::from_home()?.load_all()
}

#[tauri::command]
fn set_pet_custom_sounds_enabled(
    app: AppHandle,
    pet_id: String,
    enabled: bool,
) -> Result<pet_custom_sounds::AllPetCustomSounds, String> {
    let all = pet_custom_sounds::CustomSoundStore::from_home()?.set_enabled(&pet_id, enabled)?;
    emit_custom_sounds_changed(&app, &all);
    Ok(all)
}

#[tauri::command]
async fn pick_and_set_pet_custom_sound(
    app: AppHandle,
    pet_id: String,
    slot: String,
) -> Result<Option<pet_custom_sounds::AllPetCustomSounds>, String> {
    use tauri_plugin_dialog::DialogExt;

    let app_for_dialog = app.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app_for_dialog
            .dialog()
            .file()
            .add_filter("Audio Files", &["mp3", "wav", "ogg"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| format!("file picker failed: {e}"))?;

    let Some(file_path) = picked else {
        return Ok(None);
    };
    let path_buf = file_path
        .into_path()
        .map_err(|e| format!("invalid audio file path: {e}"))?;

    let all = pet_custom_sounds::CustomSoundStore::from_home()?
        .import_slot_file(&pet_id, &slot, &path_buf)?;
    emit_custom_sounds_changed(&app, &all);
    Ok(Some(all))
}

#[tauri::command]
fn set_pet_custom_sound_volume(
    app: AppHandle,
    pet_id: String,
    slot: String,
    volume: u8,
) -> Result<pet_custom_sounds::AllPetCustomSounds, String> {
    let all = pet_custom_sounds::CustomSoundStore::from_home()?
        .set_slot_volume(&pet_id, &slot, volume)?;
    emit_custom_sounds_changed(&app, &all);
    Ok(all)
}

#[tauri::command]
fn reset_pet_custom_sound_slot(
    app: AppHandle,
    pet_id: String,
    slot: String,
) -> Result<pet_custom_sounds::AllPetCustomSounds, String> {
    let all =
        pet_custom_sounds::CustomSoundStore::from_home()?.reset_slot(&pet_id, &slot)?;
    emit_custom_sounds_changed(&app, &all);
    Ok(all)
}

#[tauri::command]
fn reset_all_pet_custom_sounds(
    app: AppHandle,
    pet_id: String,
) -> Result<pet_custom_sounds::AllPetCustomSounds, String> {
    let all = pet_custom_sounds::CustomSoundStore::from_home()?.reset_all_for_pet(&pet_id)?;
    emit_custom_sounds_changed(&app, &all);
    Ok(all)
}

#[tauri::command]
fn set_pet_interactions(
    app: tauri::AppHandle,
    prefs: PetInteractionPrefs,
) -> Result<AppState, String> {
    let auto_hide_fullscreen = prefs.auto_hide_fullscreen;
    let fullscreen_avoid_mode = prefs.fullscreen_avoid_mode;
    let state = ConfigStore::from_home()
        .and_then(|store| store.set_pet_interactions(prefs))
        .map_err(localize_store_error)?;
    fullscreen_guard::set_mode(&app, fullscreen_avoid_mode);
    fullscreen_guard::set_enabled(&app, auto_hide_fullscreen);
    emit_app_state_changed(&app, &state)?;
    Ok(state)
}

#[tauri::command]
fn list_pets() -> Result<Vec<PetSummary>, String> {
    ConfigStore::from_home()
        .and_then(|store| store.list_pets())
        .map_err(localize_store_error)
}

#[tauri::command]
fn list_sound_packs() -> Result<Vec<SoundPackSummary>, String> {
    ConfigStore::from_home()
        .and_then(|store| store.list_sound_packs())
        .map_err(localize_store_error)
}

#[tauri::command]
fn list_codex_pets() -> Result<Vec<PetSummary>, String> {
    ConfigStore::from_home()
        .and_then(|store| store.list_codex_pets_from_home())
        .map_err(localize_store_error)
}

#[tauri::command]
fn install_codex_pet(app: tauri::AppHandle, pet_id: String) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.install_codex_pet_from_home(&pet_id))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    ensure_pet_window_visible_on_import(&app, &state);
    Ok(state)
}

#[tauri::command]
fn import_codex_pets() -> Result<PetImportResult, String> {
    ConfigStore::from_home()
        .and_then(|store| store.import_codex_pets_from_home())
        .map_err(localize_store_error)
}

pub fn create_pet_import_session() -> Result<PetImportSession, String> {
    ConfigStore::from_home()
        .and_then(|store| pet_import::create_import_session(&store))
        .map_err(localize_store_error)
}

mod pet_import_commands {
    use super::*;

    #[tauri::command]
    pub(super) fn create_pet_import_session() -> Result<PetImportSession, String> {
        super::create_pet_import_session()
    }
}

#[tauri::command]
fn preview_codex_pet_imports(session_id: String) -> Result<PetImportPreviewBatch, String> {
    ConfigStore::from_home()
        .and_then(|store| {
            let locale = store.effective_locale()?;
            let home = dirs::home_dir().ok_or(config_store::StoreError::MissingHome)?;
            pet_import::preview_codex_imports(&store, &session_id, &home.join(".codex/pets"))
                .map(|batch| pet_import::localize_preview_batch_partial_errors(batch, locale))
        })
        .map_err(localize_store_error)
}

#[tauri::command]
fn preview_pet_import_folders(
    session_id: String,
    folder_paths: Vec<String>,
) -> Result<PetImportPreviewBatch, String> {
    let paths = folder_paths
        .into_iter()
        .map(PathBuf::from)
        .collect::<Vec<_>>();
    ConfigStore::from_home()
        .and_then(|store| {
            let locale = store.effective_locale()?;
            pet_import::preview_folder_imports(&store, &session_id, &paths)
                .map(|batch| pet_import::localize_preview_batch_partial_errors(batch, locale))
        })
        .map_err(localize_store_error)
}

#[tauri::command]
fn commit_pet_import_previews(
    app: tauri::AppHandle,
    session_id: String,
    preview_ids: Vec<String>,
) -> Result<PetImportCommitResult, String> {
    let result = ConfigStore::from_home()
        .and_then(|store| {
            let locale = store.effective_locale()?;
            pet_import::commit_import_previews(&store, &session_id, &preview_ids)
                .map(|result| pet_import::localize_commit_result_partial_errors(result, locale))
        })
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &result.state)?;
    ensure_pet_window_visible_on_import(&app, &result.state);
    Ok(result)
}

#[tauri::command]
fn discard_pet_import_previews(session_id: String) -> Result<(), String> {
    ConfigStore::from_home()
        .and_then(|store| pet_import::discard_import_session(&store, &session_id))
        .map_err(localize_store_error)
}

#[tauri::command]
fn get_downloads_dir() -> Option<String> {
    dirs::download_dir().map(|path| path.to_string_lossy().into_owned())
}

#[tauri::command]
fn import_pet_files(
    app: tauri::AppHandle,
    manifest_json: String,
    sprite_file_name: String,
    sprite_bytes: Vec<u8>,
) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.import_pet_files(&manifest_json, &sprite_file_name, sprite_bytes))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    ensure_pet_window_visible_on_import(&app, &state);
    Ok(state)
}

#[tauri::command]
fn import_pet_folder(app: tauri::AppHandle, folder_path: String) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.import_pet_folder(&PathBuf::from(folder_path)))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    ensure_pet_window_visible_on_import(&app, &state);
    Ok(state)
}

#[tauri::command]
fn remove_pet(app: tauri::AppHandle, pet_id: String) -> Result<AppState, String> {
    let state = ConfigStore::from_home()
        .and_then(|store| store.remove_pet(&pet_id))
        .map_err(localize_store_error)?;
    emit_app_state_changed(&app, &state)?;
    Ok(state)
}

fn emit_app_state_changed(app: &tauri::AppHandle, state: &AppState) -> Result<(), String> {
    for label in ["pet", "settings"] {
        app.emit_to(
            EventTarget::webview_window(label),
            APP_STATE_CHANGED_EVENT,
            state,
        )
        .map_err(|error| error.to_string())?;
    }
    Ok(())
}

fn emit_pet_window_visibility_changed(app: &tauri::AppHandle, visible: bool) {
    let _ = app.emit_to(
        EventTarget::webview_window("settings"),
        PET_WINDOW_VISIBILITY_CHANGED_EVENT,
        visible,
    );
}

fn ensure_pet_window_visible_on_import(app: &tauri::AppHandle, state: &AppState) {
    if state.pets.is_empty() {
        return;
    }
    let Some(window) = app.get_webview_window("pet") else {
        return;
    };
    if !window.is_visible().unwrap_or(false) {
        let _ = commands::reset_pet_window_position(app.clone());
        let _ = keep_pet_window_on_top(&window);
        schedule_pet_window_z_order_reassertions(app);
        refresh_tray_menu(app, state);
        emit_pet_window_visibility_changed(app, true);
    }
}

fn settings_window_not_found_message() -> String {
    t(current_locale(), MessageKey::SettingsWindowNotFound).to_string()
}

fn settings_initial_section_script(section: &str) -> String {
    let section_json = serde_json::to_string(section).unwrap_or_else(|_| "\"pets\"".to_string());
    format!("window.{SETTINGS_INITIAL_SECTION_GLOBAL} = {section_json};")
}

fn settings_window_config(
    app: &tauri::AppHandle,
) -> Result<tauri::utils::config::WindowConfig, String> {
    app.config()
        .app
        .windows
        .iter()
        .find(|config| config.label == "settings")
        .cloned()
        .ok_or_else(settings_window_not_found_message)
}

fn get_or_create_settings_window(
    app: &tauri::AppHandle,
    initial_section: Option<&str>,
) -> Result<(WebviewWindow<Wry>, bool), String> {
    if let Some(window) = app.get_webview_window("settings") {
        return Ok((window, false));
    }

    let config = settings_window_config(app)?;
    let mut builder = WebviewWindowBuilder::from_config(app, &config)
        .map_err(|error| error.to_string())?
        .visible(false);
    if let Some(section) = initial_section {
        builder = builder.initialization_script(settings_initial_section_script(section));
    }

    match builder.build() {
        Ok(window) => Ok((window, true)),
        Err(error) => app
            .get_webview_window("settings")
            .map(|window| (window, false))
            .ok_or_else(|| error.to_string()),
    }
}

fn emit_main_window_visibility_changed(app: &tauri::AppHandle, visible: bool) {
    let _ = app.emit_to(
        EventTarget::webview_window("settings"),
        MAIN_WINDOW_VISIBILITY_CHANGED_EVENT,
        visible,
    );
}

fn reveal_settings_window(
    app: &tauri::AppHandle,
    window: &WebviewWindow<Wry>,
) -> Result<(), String> {
    USER_HID_MAIN_WINDOW.store(false, Ordering::SeqCst);
    INITIAL_SETTINGS_REVEAL_DONE.store(true, Ordering::SeqCst);
    window.show().map_err(|error| error.to_string())?;
    let _ = window.unminimize();
    prepare_settings_window_for_interaction(app);
    window.set_focus().map_err(|error| error.to_string())?;
    emit_main_window_visibility_changed(app, true);
    schedule_pet_window_z_order_reassertions(app);
    Ok(())
}

fn hide_settings_window(app: &tauri::AppHandle, label: &str) -> Result<(), String> {
    USER_HID_MAIN_WINDOW.store(true, Ordering::SeqCst);
    if let Some(window) = app.get_webview_window(label) {
        window.hide().map_err(|error| error.to_string())?;
    }
    emit_main_window_visibility_changed(app, false);
    schedule_pet_window_z_order_reassertions(app);
    Ok(())
}

fn show_settings_window_with_initial_section(
    app: &tauri::AppHandle,
    initial_section: Option<&str>,
) -> Result<(), String> {
    let (window, created) = get_or_create_settings_window(app, initial_section)?;
    if !created {
        if let Some(section) = initial_section {
            // Existing settings webviews already have a listener. Emit before
            // showing so the target tab can paint before the OS reveals it.
            app.emit_to(
                EventTarget::webview_window("settings"),
                SETTINGS_NAVIGATE_EVENT,
                section,
            )
            .map_err(|error| error.to_string())?;
            std::thread::sleep(SETTINGS_NAVIGATE_PAINT_DELAY);
        }
    }
    reveal_settings_window(app, &window)
}

fn show_settings_window(app: &tauri::AppHandle) -> Result<(), String> {
    show_settings_window_with_initial_section(app, None)
}

#[tauri::command]
async fn open_settings_window(app: tauri::AppHandle) -> Result<(), String> {
    show_settings_window(&app)
}

#[tauri::command]
async fn open_update_prompt_window(
    app: tauri::AppHandle,
    version: String,
    body: String,
) -> Result<(), String> {
    let payload = serde_json::json!({
        "version": version,
        "body": body,
    });
    if let Some(window) = app.get_webview_window("update-prompt") {
        let _ = app.emit_to(
            EventTarget::webview_window("update-prompt"),
            "twicepal-update-prompt-data",
            &payload,
        );
        window.show().map_err(|error| error.to_string())?;
        let _ = window.unminimize();
        let _ = window.set_focus();
        return Ok(());
    }

    let init_script = format!("window.__TWICEPAL_UPDATE_PROMPT__ = {};", payload);
    let mut builder = WebviewWindowBuilder::new(
        &app,
        "update-prompt",
        tauri::WebviewUrl::App("index.html".into()),
    )
    .title("TwicePal Update")
    .inner_size(440.0, 380.0)
    .resizable(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .always_on_top(true)
    .center()
    .visible(true)
    .initialization_script(&init_script);

    #[cfg(target_os = "windows")]
    {
        builder = builder.background_color(tauri::window::Color(0, 0, 0, 0));
    }

    let window = builder.build().map_err(|error| error.to_string())?;
    let _ = window.set_focus();
    Ok(())
}

#[tauri::command]
async fn show_main_window(app: tauri::AppHandle) -> Result<(), String> {
    show_settings_window(&app)
}

#[tauri::command]
async fn toggle_main_window(app: tauri::AppHandle) -> Result<bool, String> {
    if let Some(window) = app.get_webview_window("settings") {
        let visible = window.is_visible().unwrap_or(false);
        let minimized = window.is_minimized().unwrap_or(false);
        if visible && !minimized {
            hide_settings_window(&app, "settings")?;
            return Ok(false);
        }
    }
    show_settings_window(&app)?;
    Ok(true)
}

#[tauri::command]
fn settings_window_ready(app: tauri::AppHandle) -> Result<(), String> {
    if INITIAL_SETTINGS_REVEAL_DONE.swap(true, Ordering::SeqCst) {
        return Ok(());
    }
    if SKIP_INITIAL_SETTINGS_REVEAL.swap(false, Ordering::SeqCst) {
        return Ok(());
    }
    if USER_HID_MAIN_WINDOW.load(Ordering::SeqCst) {
        return Ok(());
    }
    if let Some(window) = app.get_webview_window("settings") {
        if !window.is_visible().unwrap_or(false) {
            reveal_settings_window(&app, &window)?;
        }
    }
    Ok(())
}

#[tauri::command]
fn get_autostart_enabled() -> bool {
    autostart::is_enabled()
}

#[tauri::command]
fn set_autostart_enabled(enabled: bool) -> Result<bool, String> {
    autostart::set_enabled(enabled)?;
    Ok(autostart::is_enabled())
}

#[tauri::command]
fn hide_context_menu(app: tauri::AppHandle) {
    if let Some(menu_win) = app.get_webview_window("context-menu") {
        let _ = menu_win.hide();
    }
}

#[tauri::command]
fn execute_context_menu_action(app: tauri::AppHandle, action: String) -> Result<(), String> {
    hide_context_menu(app.clone());

    if let Some(section) = action.strip_prefix("nav:") {
        let target = match section {
            "pets" => SETTINGS_SECTION_PETS,
            "preferences" => SETTINGS_SECTION_PREFERENCES,
            "about" => SETTINGS_SECTION_ABOUT,
            _ => SETTINGS_SECTION_PETS,
        };
        spawn_navigate_to_settings_section(&app, target);
        return Ok(());
    }

    if let Some(state_id) = action.strip_prefix("preview:") {
        let _ = app.emit_to(
            EventTarget::webview_window("pet"),
            pet_context_menu::PET_CONTEXT_MENU_ACTION_EVENT,
            pet_context_menu::PetContextMenuAction::PreviewAction(state_id.to_string()),
        );
        return Ok(());
    }

    if let Some(pet_id) = action.strip_prefix("switch-pet:") {
        let _ = app.emit_to(
            EventTarget::webview_window("pet"),
            pet_context_menu::PET_CONTEXT_MENU_ACTION_EVENT,
            pet_context_menu::PetContextMenuAction::SwitchPet(pet_id.to_string()),
        );
        return Ok(());
    }

    match action.as_str() {
        "show-main-window" | "open-settings" => {
            let _ = show_settings_window(&app);
        }
        "check-update" => {
            spawn_navigate_to_settings_section(&app, SETTINGS_SECTION_ABOUT);
        }
        "toggle-file-shelf" => {
            let _ = app.emit_to(
                EventTarget::webview_window("pet"),
                pet_context_menu::PET_CONTEXT_MENU_ACTION_EVENT,
                pet_context_menu::PetContextMenuAction::ToggleFileShelf,
            );
        }
        "toggle-visibility" => {
            let _ = handle_toggle_visibility(&app);
        }
        "hide-pet" => {
            if let Some(window) = app.get_webview_window("pet") {
                if window.is_visible().unwrap_or(false) {
                    let _ = handle_toggle_visibility(&app);
                }
            }
        }
        "reset-position" => {
            let _ = handle_reset_position(&app);
        }
        "lang:zh-CN" => {
            let _ = handle_set_locale(&app, LocalePreference::ZhCn);
        }
        "lang:en-US" => {
            let _ = handle_set_locale(&app, LocalePreference::EnUs);
        }
        "quit" => {
            exit_application(&app);
        }
        _ => {}
    }

    Ok(())
}

fn install_tray_menu(app: &mut tauri::App, locale: Locale) -> tauri::Result<()> {
    let visibility = MenuItem::with_id(
        app,
        TRAY_MENU_VISIBILITY_ID,
        t(locale, MessageKey::TrayHidePet),
        true,
        None::<&str>,
    )?;
    let open_settings = MenuItem::with_id(
        app,
        TRAY_MENU_OPEN_SETTINGS_ID,
        tray_open_settings_label(locale),
        true,
        None::<&str>,
    )?;
    let check_update = MenuItem::with_id(
        app,
        TRAY_MENU_CHECK_UPDATE_ID,
        tray_check_update_label(locale),
        true,
        None::<&str>,
    )?;
    let separator_before_quit = PredefinedMenuItem::separator(app)?;
    let quit = MenuItem::with_id(
        app,
        TRAY_MENU_QUIT_ID,
        t(locale, MessageKey::TrayQuit),
        true,
        None::<&str>,
    )?;

    let menu = Menu::with_items(
        app,
        &[
            &visibility,
            &open_settings,
            &check_update,
            &separator_before_quit,
            &quit,
        ],
    )?;

    let tray_icon = tauri::image::Image::from_bytes(include_bytes!("../icons/tray.png"))?;
    let mut tray_builder = TrayIconBuilder::with_id("azureripple")
        .tooltip("TwicePal")
        .icon(tray_icon)
        .icon_as_template(cfg!(target_os = "macos"))
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_tray_icon_event(|tray, event| match event {
            TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            }
            | TrayIconEvent::DoubleClick {
                button: MouseButton::Left,
                ..
            } => {
                let _ = show_settings_window(tray.app_handle());
            }
            #[cfg(target_os = "windows")]
            TrayIconEvent::Click {
                button: MouseButton::Right,
                button_state: MouseButtonState::Up,
                position,
                ..
            } => {
                let _ = pet_context_menu::show_custom_context_menu(
                    tray.app_handle(),
                    "tray",
                    position.x,
                    position.y,
                    true,
                );
            }
            _ => {}
        });

    #[cfg(not(target_os = "windows"))]
    {
        tray_builder = tray_builder.menu(&menu);
    }

    let tray = tray_builder
        .on_menu_event(|app, event| match event.id().as_ref() {
            TRAY_MENU_VISIBILITY_ID => {
                let _ = handle_toggle_visibility(app);
            }
            TRAY_MENU_OPEN_SETTINGS_ID => {
                let _ = show_settings_window(app);
            }
            TRAY_MENU_CHECK_UPDATE_ID => {
                spawn_navigate_to_settings_section(app, SETTINGS_SECTION_ABOUT);
            }
            TRAY_MENU_QUIT_ID => {
                exit_application(app);
            }
            _ => {}
        })
        .build(app)?;
    app.manage::<TrayIcon>(tray);
    app.manage::<TrayMenuHandles>(TrayMenuHandles {
        visibility,
        open_settings,
        check_update,
        quit,
    });
    Ok(())
}

pub fn run() {
    if std::env::args().any(|arg| arg == "--hook") {
        return;
    }
    // CRITICAL: built-in asset dirs must be set before the Tauri app is built.
    // The webview loads and frontend JS calls get_app_state → list_pets() before
    // setup() runs. If the OnceLock for builtin dirs is empty at that point,
    // scan_builtin_pets() returns nothing, and the pet window starts with zero
    // pets — the pet sprite never renders, the startup animation never triggers,
    // and the window ends up as a tiny sliver.
    init_builtin_dirs_from_exe();
    if std::env::args().any(|arg| arg == "--minimized") {
        SKIP_INITIAL_SETTINGS_REVEAL.store(true, Ordering::SeqCst);
    }
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if args.iter().any(|arg| arg == "--hook") {
                return;
            }
            let _ = show_settings_window(app);
            schedule_pet_window_z_order_reassertions(app);
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_updater::Builder::new().build());

    #[cfg(target_os = "macos")]
    {
        builder = builder.plugin(tauri_nspanel::init());
    }

    builder
        .setup(|app| {
            if let Some(dir) = resolve_builtin_pets_dir(app) {
                set_builtin_pets_dir(dir);
            }
            if let Some(dir) = resolve_builtin_sounds_dir(app) {
                set_builtin_sounds_dir(dir);
            }
            let store = ConfigStore::from_home()?;
            // ensure_ready already builds the complete startup snapshot. Reuse
            // it for window sizing, menus, and the initial frontend event so
            // startup does not enumerate every pet and sound pack again.
            let startup_app_state = store.ensure_ready()?;
            std::thread::spawn(move || {
                autostart::sync_if_enabled();
            });
            install_tray_menu(app, startup_app_state.locale)?;
            install_app_menu(app, startup_app_state.locale)?;
            input_sense::start_monitor(app.handle().clone());
            smtc::start_monitor(app.handle().clone());
            commands::start_pet_hit_test_monitor(app.handle().clone());
            if let Some(window) = app.get_webview_window("pet") {
                #[cfg(target_os = "macos")]
                {
                    let _panel = window.to_panel();
                    let _ = window_placement::disable_pet_window_native_shadow(&window);
                }
                #[cfg(target_os = "windows")]
                {
                    let _ = window.set_shadow(false);
                }
                if !startup_app_state.pets.is_empty() {
                    apply_pet_window_size_for_startup(&window, startup_app_state.pet_window_size)?;
                    let _ = window.show();
                } else {
                    let _ = commands::reset_pet_window_position(app.handle().clone());
                }
            }
            install_pet_window_z_order_guard(app.handle());
            fullscreen_guard::set_mode(
                app.handle(),
                startup_app_state.pet_interactions.fullscreen_avoid_mode,
            );
            fullscreen_guard::set_enabled(
                app.handle(),
                startup_app_state.pet_interactions.auto_hide_fullscreen,
            );
            fullscreen_guard::start_monitor(app.handle().clone());
            schedule_pet_window_z_order_reassertions(app.handle());
            refresh_tray_menu(app.handle(), &startup_app_state);
            // Safety net: emit the final app state so windows that loaded before
            // setup completed (frontend JS starts before setup runs) receive the
            // correct pet list with built-in pets populated.
            let _ = emit_app_state_changed(app.handle(), &startup_app_state);
            Ok(())
        })
        .on_window_event(|window, event| {
            if pet_window_event_needs_z_order_reassertion(window.label(), event) {
                schedule_pet_window_z_order_reassertions(window.app_handle());
            }
            if window.label() == "context-menu"
                && matches!(event, tauri::WindowEvent::Focused(false))
            {
                let _ = window.hide();
            }
            if window.label() == "settings" && matches!(event, tauri::WindowEvent::Focused(true)) {
                prepare_settings_window_for_interaction(window.app_handle());
                schedule_pet_window_z_order_reassertions(window.app_handle());
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                match window.label() {
                    "settings" | "main" => {
                        if !IS_EXITING.load(Ordering::SeqCst) {
                            api.prevent_close();
                            let _ = hide_settings_window(window.app_handle(), window.label());
                        }
                    }
                    "pet" => {
                        exit_application(window.app_handle());
                    }
                    _ => {}
                }
            }
        })
        .on_menu_event(|app, event| {
            pet_context_menu::handle_menu_event(app, event.id().as_ref());
        })
        .invoke_handler(tauri::generate_handler![
            get_app_state,
            select_pet,
            select_sound_pack,
            set_pet_window_size,
            set_locale_preference,
            set_pet_interactions,
            toggle_pet_window_visibility,
            get_pet_window_visible,
            list_pets,
            list_sound_packs,
            list_codex_pets,
            install_codex_pet,
            import_codex_pets,
            pet_import_commands::create_pet_import_session,
            preview_codex_pet_imports,
            preview_pet_import_folders,
            commit_pet_import_previews,
            discard_pet_import_previews,
            get_downloads_dir,
            import_pet_files,
            import_pet_folder,
            remove_pet,
            open_settings_window,
            open_update_prompt_window,
            show_main_window,
            toggle_main_window,
            settings_window_ready,
            get_autostart_enabled,
            set_autostart_enabled,
            hide_context_menu,
            execute_context_menu_action,
            pet_context_menu::open_pet_context_menu,
            file_shelf::inspect_dropped_files,
            file_shelf::reveal_file_in_folder,
            file_shelf::copy_text_to_clipboard,
            file_shelf::copy_files_to_clipboard,
            file_shelf::start_file_drag_out,
            commands::resize_pet_window_centered,
            commands::start_pet_window_drag,
            commands::set_pet_hit_rects,
            commands::reset_pet_window_position,
            commands::run_pet_startup_window_animation,
            exploration::sample_desktop,
            exploration::open_exploration,
            exploration::close_exploration,
            pet_parade::prepare_pet_parade,
            pet_parade::close_pet_parade,
            commands::run_pet_exit_window_animation,
            commands::run_pet_enter_window_animation,
            input_sense::get_typing_stats,
            input_sense::reset_today_typing_count,
            smtc::smtc_get_current,
            smtc::get_system_mute,
            dismiss_fullscreen_peek,
            get_all_pet_custom_sounds,
            set_pet_custom_sounds_enabled,
            pick_and_set_pet_custom_sound,
            set_pet_custom_sound_volume,
            reset_pet_custom_sound_slot,
            reset_all_pet_custom_sounds
        ])
        .build(tauri::generate_context!())
        .expect("failed to build TwicePal")
        .run(|app, event| match event {
            #[cfg(target_os = "macos")]
            tauri::RunEvent::Reopen { .. } => {
                // macOS Dock click on the running app. The settings window
                // hides (not closes) on red-light, so the app icon stays in
                // the Dock; restore the window here so the click "reopens"
                // the app the way users expect.
                let _ = show_settings_window(app);
                schedule_pet_window_z_order_reassertions(app);
            }
            tauri::RunEvent::Resumed => {
                schedule_pet_window_z_order_reassertions(app);
            }
            _ => {}
        });
}

#[cfg(debug_assertions)]
fn dev_log_app(stage: &str, payload: serde_json::Value) {
    eprintln!("[azureripple:app:{stage}] {payload}");
}

#[cfg(not(debug_assertions))]
fn dev_log_app(_stage: &str, _payload: serde_json::Value) {}
