use serde::Serialize;
use tauri::{AppHandle, LogicalPosition, LogicalSize, Manager, Position, Size};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorDescriptor {
    pub index: usize,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub scale_factor: f64,
    pub is_primary: bool,
}

pub fn list_monitors(app: &AppHandle) -> Vec<MonitorDescriptor> {
    let primary = app.primary_monitor().ok().flatten();
    let primary_name = primary.as_ref().and_then(|m| m.name().cloned());

    app.available_monitors()
        .unwrap_or_default()
        .into_iter()
        .enumerate()
        .map(|(index, m)| {
            let pos = m.position();
            let size = m.size();
            let scale = m.scale_factor();
            let name = m
                .name()
                .cloned()
                .unwrap_or_else(|| format!("Display {}", index + 1));
            let is_primary = primary_name.as_ref().map(|p| p == &name).unwrap_or(index == 0);
            MonitorDescriptor {
                index,
                name,
                x: (pos.x as f64 / scale).round() as i32,
                y: (pos.y as f64 / scale).round() as i32,
                width: (size.width as f64 / scale).round() as u32,
                height: (size.height as f64 / scale).round() as u32,
                scale_factor: scale,
                is_primary,
            }
        })
        .collect()
}

pub fn position_dock(
    app: &AppHandle,
    edge: &str,
    dock_width: f64,
    dock_height: f64,
    monitor_index: usize,
    auto_hidden: bool,
) -> Result<(), String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Main dock window not found".to_string())?;

    let monitors = list_monitors(app);
    let mon = monitors
        .get(monitor_index)
        .or_else(|| monitors.first())
        .cloned()
        .unwrap_or(MonitorDescriptor {
            index: 0,
            name: "Primary".into(),
            x: 0,
            y: 0,
            width: 1920,
            height: 1080,
            scale_factor: 1.0,
            is_primary: true,
        });

    let mx = mon.x as f64;
    let my = mon.y as f64;
    let mw = mon.width as f64;
    let mh = mon.height as f64;

    // Coexist cleanly with Windows taskbar by keeping a sensible edge offset
    // When auto_hidden is true, tuck the dock so only a 10px trigger strip remains visible.
    let w = dock_width.clamp(220.0, mw - 24.0);
    let h = dock_height.clamp(76.0, mh - 24.0);

    let (x, y) = match edge {
        "top" => {
            let x = mx + (mw - w) / 2.0;
            let y = if auto_hidden { my - h + 10.0 } else { my + 8.0 };
            (x, y)
        }
        "left" => {
            let x = if auto_hidden { mx - w + 10.0 } else { mx + 8.0 };
            let y = my + (mh - h) / 2.0;
            (x, y)
        }
        "right" => {
            let x = if auto_hidden {
                mx + mw - 10.0
            } else {
                mx + mw - w - 8.0
            };
            let y = my + (mh - h) / 2.0;
            (x, y)
        }
        _ => {
            // "bottom" (default) — sits just above standard taskbar (48px)
            let x = mx + (mw - w) / 2.0;
            let y = if auto_hidden {
                my + mh - 10.0
            } else {
                my + mh - h - 54.0
            };
            (x, y)
        }
    };

    win.set_size(Size::Logical(LogicalSize::new(w, h)))
        .map_err(|e| e.to_string())?;
    win.set_position(Position::Logical(LogicalPosition::new(x, y)))
        .map_err(|e| e.to_string())?;
    Ok(())
}
