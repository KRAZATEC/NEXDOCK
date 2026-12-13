use crate::services::system_monitor::{sample_system_metrics, MonitorState, SystemMetrics};
use crate::services::window_manager::{list_open_windows, perform_window_action, NativeWindowInfo};
use tauri::State;

#[tauri::command]
pub fn get_system_metrics(state: State<'_, MonitorState>) -> SystemMetrics {
    sample_system_metrics(&state)
}

#[tauri::command]
pub fn list_windows() -> Vec<NativeWindowInfo> {
    list_open_windows()
}

#[tauri::command]
pub fn window_action(hwnd: isize, action: String) -> Result<(), String> {
    perform_window_action(hwnd, &action)
}
