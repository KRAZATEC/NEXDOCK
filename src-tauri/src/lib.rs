pub mod commands;
pub mod database;
pub mod services;

use database::init_database;
use services::system_monitor::MonitorState;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager,
};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

#[tauri::command]
fn ping() -> &'static str {
    "nexdock_ready"
}

fn toggle_launcher(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("launcher") {
        let visible = win.is_visible().unwrap_or(false);
        if visible {
            let _ = win.hide();
        } else {
            let _ = win.center();
            let _ = win.show();
            let _ = win.set_focus();
            let _ = app.emit("launcher:opened", ());
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let db_state = init_database().expect("Failed to initialize NEXDOCK SQLite database");
    let monitor_state = MonitorState::new();

    tauri::Builder::default()
        .manage(db_state)
        .manage(monitor_state)
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, shortcut, event| {
                    if event.state() == ShortcutState::Pressed
                        && shortcut.matches(Modifiers::ALT, Code::Space)
                    {
                        toggle_launcher(app);
                    }
                })
                .build(),
        )
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            None,
        ))
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Register Alt+Space global shortcut for Quick Launcher
            let alt_space = Shortcut::new(Some(Modifiers::ALT), Code::Space);
            let _ = app.global_shortcut().register(alt_space);

            // Configure main dock window
            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.set_skip_taskbar(true);
            }

            // Build native Windows System Tray
            let show_dock = MenuItem::with_id(app, "show_dock", "Show / Focus Dock", true, None::<&str>)?;
            let open_workspace =
                MenuItem::with_id(app, "open_workspace", "Open Workspace & Widgets", true, None::<&str>)?;
            let open_launcher =
                MenuItem::with_id(app, "open_launcher", "Quick Launcher (Alt+Space)", true, None::<&str>)?;
            let open_settings =
                MenuItem::with_id(app, "open_settings", "Settings", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit NEXDOCK", true, None::<&str>)?;

            let menu = Menu::with_items(
                app,
                &[&show_dock, &open_workspace, &open_launcher, &open_settings, &quit_item],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("NEXDOCK — Desktop Productivity Environment")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show_dock" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.set_focus();
                        }
                    }
                    "open_workspace" => {
                        if let Some(w) = app.get_webview_window("panel") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                            let _ = app.emit("panel:navigate", "widgets");
                        }
                    }
                    "open_launcher" => toggle_launcher(app),
                    "open_settings" => {
                        if let Some(w) = app.get_webview_window("panel") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                            let _ = app.emit("panel:navigate", "settings");
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("panel") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ping,
            // Dock & Window orchestration
            commands::dock::get_monitors,
            commands::dock::update_dock_layout,
            commands::dock::open_panel_window,
            commands::dock::hide_panel_window,
            commands::dock::toggle_launcher_window,
            commands::dock::hide_launcher_window,
            // Apps
            commands::apps::discover_and_sync_apps,
            commands::apps::list_apps,
            commands::apps::set_app_pinned,
            commands::apps::reorder_pinned_apps,
            commands::apps::add_custom_app,
            commands::apps::update_app_icon,
            commands::apps::launch_app,
            commands::apps::launch_path,
            commands::apps::get_running_processes,
            // System Monitoring & Windows
            commands::system::get_system_metrics,
            commands::system::list_windows,
            commands::system::window_action,
            // Database & Productivity Data
            commands::data::get_setting,
            commands::data::set_setting,
            commands::data::list_profiles,
            commands::data::save_profile,
            commands::data::delete_profile,
            commands::data::list_widget_instances,
            commands::data::upsert_widget_instance,
            commands::data::delete_widget_instance,
            commands::data::list_notes,
            commands::data::save_note,
            commands::data::list_todos,
            commands::data::upsert_todo,
            commands::data::delete_todo,
            commands::data::list_automation_rules,
            commands::data::save_automation_rule,
            commands::data::delete_automation_rule,
            commands::data::backup_database,
            commands::data::search_user_files,
            commands::data::list_recent_downloads,
        ])
        .run(tauri::generate_context!())
        .expect("error while running NEXDOCK");
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::services::system_monitor::sample_system_metrics;

    #[test]
    fn test_database_init_and_seed() {
        let db = init_database().expect("SQLite init should succeed");
        let conn = db.conn.lock().unwrap();
        let profiles: i64 = conn
            .query_row("SELECT COUNT(*) FROM profiles", [], |r| r.get(0))
            .unwrap();
        assert!(profiles >= 3, "Expected at least 3 seeded profiles");
    }

    #[test]
    fn test_system_metrics_real_sampling() {
        let state = MonitorState::new();
        let metrics = sample_system_metrics(&state);
        assert!(metrics.ram_total_bytes > 0, "Total RAM should be > 0");
        assert!(metrics.cpu_cores > 0, "CPU cores should be > 0");
        assert!(!metrics.disks.is_empty(), "At least one disk should be detected");
    }
}
