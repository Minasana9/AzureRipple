// Prevents an extra console window on Windows in release builds.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    if let Some(code) = azureripple_lib::hook_cli::try_run_hook_from_args() {
        std::process::exit(code);
    }
    azureripple_lib::run()
}
