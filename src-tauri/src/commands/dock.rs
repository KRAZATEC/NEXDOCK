use crate::services::dock_window::{list_monitors, position_dock, MonitorDescriptor};
use tauri::{AppHandle, Emitter, Manager};

#[tauri::command]
pub fn get_monitors(app: AppHandle) -> Vec<MonitorDescriptor> {
    list_monitors(&app)
}

#[tauri::command]
pub fn update_dock_layout(
    app: AppHandle,
    edge: String,
    width: f64,
    height: f64,
    monitor_index: usize,
    auto_hidden: bool,
) -> Result<(), String> {
    position_dock(&app, &edge, width, height, monitor_index, auto_hidden)
}

#[tauri::command]
pub fn open_panel_window(app: AppHandle, tab: Option<String>) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("panel") {
        let _ = win.show();
        let _ = win.unminimize();
        let _ = win.set_focus();
        if let Some(t) = tab {
            let _ = app.emit("panel:navigate", t);
        }
        Ok(())
    } else {
        Err("Panel window not found".into())
    }
}

#[tauri::command]
pub fn hide_panel_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("panel") {
        win.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn toggle_launcher_window(app: AppHandle) -> Result<bool, String> {
    if let Some(win) = app.get_webview_window("launcher") {
        let is_visible = win.is_visible().unwrap_or(false);
        if is_visible {
            win.hide().map_err(|e| e.to_string())?;
            Ok(false)
        } else {
            let _ = win.center();
            win.show().map_err(|e| e.to_string())?;
            let _ = win.set_focus();
            let _ = app.emit("launcher:opened", ());
            Ok(true)
        }
    } else {
        Err("Launcher window not found".into())
    }
}

#[tauri::command]
pub fn hide_launcher_window(app: AppHandle) -> Result<(), String> {
    if let Some(win) = app.get_webview_window("launcher") {
        win.hide().map_err(|e| e.to_string())?;
    }
    Ok(())
}
