use crate::database::DbState;
use crate::services::app_discovery::{
    discover_start_menu_apps, extract_icon_data_url, get_running_process_names, launch_executable,
    DiscoveredApp,
};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppRecord {
    pub id: String,
    pub name: String,
    pub exec_path: String,
    pub args: String,
    pub icon_data_url: Option<String>,
    pub category: String,
    pub is_pinned: bool,
    pub sort_order: i32,
    pub launch_count: i32,
    pub last_launched_at: Option<String>,
    pub process_name: Option<String>,
}

#[tauri::command]
pub fn discover_and_sync_apps(db: State<'_, DbState>) -> Result<Vec<AppRecord>, String> {
    let discovered: Vec<DiscoveredApp> = discover_start_menu_apps();
    let conn = db.conn.lock().map_err(|e| e.to_string())?;

    for (idx, app) in discovered.iter().enumerate() {
        let existing: Option<(i32, i32, Option<String>)> = conn
            .query_row(
                "SELECT is_pinned, sort_order, icon_data_url FROM applications WHERE id = ?1",
                params![app.id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)),
            )
            .ok();

        match existing {
            Some((_pinned, _order, existing_icon)) => {
                let icon_to_store = existing_icon.or_else(|| app.icon_data_url.clone());
                conn.execute(
                    "UPDATE applications SET name = ?1, exec_path = ?2, args = ?3, category = ?4, process_name = ?5, icon_data_url = COALESCE(?6, icon_data_url) WHERE id = ?7",
                    params![
                        app.name,
                        app.exec_path,
                        app.args,
                        app.category,
                        app.process_name,
                        icon_to_store,
                        app.id
                    ],
                )
                .map_err(|e| e.to_string())?;
            }
            None => {
                // Pin a few sensible defaults on very first discovery if nothing is pinned yet
                conn.execute(
                    "INSERT INTO applications (id, name, exec_path, args, icon_data_url, category, is_pinned, sort_order, process_name) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0, ?7, ?8)",
                    params![
                        app.id,
                        app.name,
                        app.exec_path,
                        app.args,
                        app.icon_data_url,
                        app.category,
                        idx as i32,
                        app.process_name
                    ],
                )
                .map_err(|e| e.to_string())?;
            }
        }
    }

    // If zero apps are pinned, pin up to 4 built-in Windows apps so the dock starts populated
    let pinned_count: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM applications WHERE is_pinned = 1",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);

    if pinned_count == 0 {
        let defaults = [
            "sys-file-explorer",
            "sys-windows-terminal",
            "sys-calculator",
            "sys-windows-settings",
        ];
        for (order, def_id) in defaults.iter().enumerate() {
            let _ = conn.execute(
                "UPDATE applications SET is_pinned = 1, sort_order = ?1 WHERE id = ?2",
                params![order as i32, def_id],
            );
        }
    }

    drop(conn);
    list_apps(db)
}

#[tauri::command]
pub fn list_apps(db: State<'_, DbState>) -> Result<Vec<AppRecord>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, name, exec_path, args, icon_data_url, category, is_pinned, sort_order, launch_count, last_launched_at, process_name
             FROM applications
             ORDER BY is_pinned DESC, sort_order ASC, name ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(AppRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                exec_path: row.get(2)?,
                args: row.get(3)?,
                icon_data_url: row.get(4)?,
                category: row.get(5)?,
                is_pinned: row.get::<_, i32>(6)? != 0,
                sort_order: row.get(7)?,
                launch_count: row.get(8)?,
                last_launched_at: row.get(9)?,
                process_name: row.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut out = Vec::new();
    for r in rows {
        out.push(r.map_err(|e| e.to_string())?);
    }
    Ok(out)
}

#[tauri::command]
pub fn set_app_pinned(db: State<'_, DbState>, id: String, pinned: bool) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let max_order: i32 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), 0) FROM applications WHERE is_pinned = 1",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);
    conn.execute(
        "UPDATE applications SET is_pinned = ?1, sort_order = CASE WHEN ?1 = 1 THEN ?2 ELSE sort_order END WHERE id = ?3",
        params![if pinned { 1 } else { 0 }, max_order + 1, id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn reorder_pinned_apps(db: State<'_, DbState>, ordered_ids: Vec<String>) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    for (idx, id) in ordered_ids.iter().enumerate() {
        conn.execute(
            "UPDATE applications SET sort_order = ?1 WHERE id = ?2",
            params![idx as i32, id],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub fn add_custom_app(
    db: State<'_, DbState>,
    name: String,
    exec_path: String,
    args: Option<String>,
    category: Option<String>,
    custom_icon_data_url: Option<String>,
) -> Result<AppRecord, String> {
    let trimmed_name = name.trim().to_string();
    let trimmed_path = exec_path.trim().to_string();
    if trimmed_name.is_empty() || trimmed_path.is_empty() {
        return Err("Name and executable path are required".into());
    }

    let id = format!(
        "custom-{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or(0)
    );
    let icon = custom_icon_data_url.or_else(|| extract_icon_data_url(&trimmed_path));
    let proc_name = std::path::Path::new(&trimmed_path)
        .file_name()
        .and_then(|n| n.to_str())
        .map(|s| s.to_lowercase());
    let cat = category.unwrap_or_else(|| "Custom".into());
    let arg_str = args.unwrap_or_default();

    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let max_order: i32 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), 0) FROM applications WHERE is_pinned = 1",
            [],
            |r| r.get(0),
        )
        .unwrap_or(0);

    conn.execute(
        "INSERT INTO applications (id, name, exec_path, args, icon_data_url, category, is_pinned, sort_order, process_name) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7, ?8)",
        params![
            id,
            trimmed_name,
            trimmed_path,
            arg_str,
            icon,
            cat,
            max_order + 1,
            proc_name
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(AppRecord {
        id,
        name: trimmed_name,
        exec_path: trimmed_path,
        args: arg_str,
        icon_data_url: icon,
        category: cat,
        is_pinned: true,
        sort_order: max_order + 1,
        launch_count: 0,
        last_launched_at: None,
        process_name: proc_name,
    })
}

#[tauri::command]
pub fn update_app_icon(
    db: State<'_, DbState>,
    id: String,
    icon_data_url: String,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE applications SET icon_data_url = ?1 WHERE id = ?2",
        params![icon_data_url, id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn launch_app(db: State<'_, DbState>, id: String) -> Result<(), String> {
    let (exec_path, args): (String, String) = {
        let conn = db.conn.lock().map_err(|e| e.to_string())?;
        conn.query_row(
            "SELECT exec_path, args FROM applications WHERE id = ?1",
            params![id],
            |r| Ok((r.get(0)?, r.get(1)?)),
        )
        .map_err(|e| format!("Application not found: {e}"))?
    };

    launch_executable(&exec_path, &args)?;

    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let _ = conn.execute(
        "UPDATE applications SET launch_count = launch_count + 1, last_launched_at = datetime('now') WHERE id = ?1",
        params![id],
    );
    Ok(())
}

#[tauri::command]
pub fn launch_path(exec_path: String, args: Option<String>) -> Result<(), String> {
    launch_executable(&exec_path, args.as_deref().unwrap_or(""))
}

#[tauri::command]
pub fn get_running_processes() -> Vec<String> {
    get_running_process_names()
}
