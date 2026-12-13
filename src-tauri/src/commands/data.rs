use crate::database::{get_app_data_dir, DbState};
use rusqlite::params;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Emitter, State};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WidgetInstanceRecord {
    pub id: String,
    pub widget_type: String,
    pub profile_id: String,
    pub enabled: bool,
    pub sort_order: i32,
    pub col_span: i32,
    pub row_span: i32,
    pub config: serde_json::Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileRecord {
    pub id: String,
    pub name: String,
    pub icon: String,
    pub description: String,
    pub is_default: bool,
    pub pinned_app_ids: Vec<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteRecord {
    pub id: String,
    pub title: String,
    pub content: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TodoRecord {
    pub id: String,
    pub text: String,
    pub completed: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutomationRuleRecord {
    pub id: String,
    pub name: String,
    pub trigger_type: String,
    pub trigger_value: String,
    pub action_type: String,
    pub action_target: String,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileSearchResult {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
}

#[tauri::command]
pub fn get_setting(db: State<'_, DbState>, key: String) -> Result<Option<String>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let val: Option<String> = conn
        .query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| r.get(0))
        .ok();
    Ok(val)
}

#[tauri::command]
pub fn set_setting(
    app: AppHandle,
    db: State<'_, DbState>,
    key: String,
    value: String,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )
    .map_err(|e| e.to_string())?;
    let _ = app.emit("settings:changed", (&key, &value));
    Ok(())
}

#[tauri::command]
pub fn list_profiles(db: State<'_, DbState>) -> Result<Vec<ProfileRecord>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, name, icon, description, is_default, pinned_app_ids_json, created_at FROM profiles ORDER BY is_default DESC, created_at ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            let pinned_json: String = row.get(5)?;
            let pinned_app_ids: Vec<String> = serde_json::from_str(&pinned_json).unwrap_or_default();
            Ok(ProfileRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                icon: row.get(2)?,
                description: row.get(3)?,
                is_default: row.get::<_, i32>(4)? != 0,
                pinned_app_ids,
                created_at: row.get(6)?,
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
pub fn save_profile(db: State<'_, DbState>, profile: ProfileRecord) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let pinned_json = serde_json::to_string(&profile.pinned_app_ids).unwrap_or_else(|_| "[]".into());
    conn.execute(
        "INSERT INTO profiles (id, name, icon, description, is_default, pinned_app_ids_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, icon = excluded.icon, description = excluded.description, pinned_app_ids_json = excluded.pinned_app_ids_json",
        params![
            profile.id,
            profile.name,
            profile.icon,
            profile.description,
            if profile.is_default { 1 } else { 0 },
            pinned_json
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_profile(db: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM profile_widgets WHERE profile_id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM widget_instances WHERE profile_id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM profiles WHERE id = ?1 AND is_default = 0", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_widget_instances(
    db: State<'_, DbState>,
    profile_id: String,
) -> Result<Vec<WidgetInstanceRecord>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, widget_type, profile_id, enabled, sort_order, col_span, row_span, config_json
             FROM widget_instances WHERE profile_id = ?1 ORDER BY sort_order ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![profile_id], |row| {
            let cfg_str: String = row.get(7)?;
            let config: serde_json::Value = serde_json::from_str(&cfg_str).unwrap_or(serde_json::json!({}));
            Ok(WidgetInstanceRecord {
                id: row.get(0)?,
                widget_type: row.get(1)?,
                profile_id: row.get(2)?,
                enabled: row.get::<_, i32>(3)? != 0,
                sort_order: row.get(4)?,
                col_span: row.get(5)?,
                row_span: row.get(6)?,
                config,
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
pub fn upsert_widget_instance(
    db: State<'_, DbState>,
    widget: WidgetInstanceRecord,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let cfg_str = serde_json::to_string(&widget.config).unwrap_or_else(|_| "{}".into());
    conn.execute(
        "INSERT INTO widget_instances (id, widget_type, profile_id, enabled, sort_order, col_span, row_span, config_json)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
         ON CONFLICT(id) DO UPDATE SET
           enabled = excluded.enabled,
           sort_order = excluded.sort_order,
           col_span = excluded.col_span,
           row_span = excluded.row_span,
           config_json = excluded.config_json",
        params![
            widget.id,
            widget.widget_type,
            widget.profile_id,
            if widget.enabled { 1 } else { 0 },
            widget.sort_order,
            widget.col_span,
            widget.row_span,
            cfg_str
        ],
    )
    .map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT OR IGNORE INTO profile_widgets (profile_id, widget_instance_id) VALUES (?1, ?2)",
        params![widget.profile_id, widget.id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_widget_instance(db: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM profile_widgets WHERE widget_instance_id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM widget_instances WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_notes(db: State<'_, DbState>) -> Result<Vec<NoteRecord>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, title, content, updated_at FROM notes ORDER BY updated_at DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(NoteRecord {
                id: row.get(0)?,
                title: row.get(1)?,
                content: row.get(2)?,
                updated_at: row.get(3)?,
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
pub fn save_note(db: State<'_, DbState>, id: String, title: String, content: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO notes (id, title, content, updated_at) VALUES (?1, ?2, ?3, datetime('now'))
         ON CONFLICT(id) DO UPDATE SET title = excluded.title, content = excluded.content, updated_at = datetime('now')",
        params![id, title, content],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_todos(db: State<'_, DbState>) -> Result<Vec<TodoRecord>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, text, completed, created_at FROM todos ORDER BY completed ASC, created_at DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(TodoRecord {
                id: row.get(0)?,
                text: row.get(1)?,
                completed: row.get::<_, i32>(2)? != 0,
                created_at: row.get(3)?,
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
pub fn upsert_todo(
    db: State<'_, DbState>,
    id: String,
    text: String,
    completed: bool,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO todos (id, text, completed) VALUES (?1, ?2, ?3)
         ON CONFLICT(id) DO UPDATE SET text = excluded.text, completed = excluded.completed",
        params![id, text, if completed { 1 } else { 0 }],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_todo(db: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM todos WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_automation_rules(db: State<'_, DbState>) -> Result<Vec<AutomationRuleRecord>, String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, name, trigger_type, trigger_value, action_type, action_target, enabled FROM automation_rules")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |row| {
            Ok(AutomationRuleRecord {
                id: row.get(0)?,
                name: row.get(1)?,
                trigger_type: row.get(2)?,
                trigger_value: row.get(3)?,
                action_type: row.get(4)?,
                action_target: row.get(5)?,
                enabled: row.get::<_, i32>(6)? != 0,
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
pub fn save_automation_rule(
    db: State<'_, DbState>,
    rule: AutomationRuleRecord,
) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT INTO automation_rules (id, name, trigger_type, trigger_value, action_type, action_target, enabled)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, trigger_type = excluded.trigger_type, trigger_value = excluded.trigger_value, action_type = excluded.action_type, action_target = excluded.action_target, enabled = excluded.enabled",
        params![
            rule.id,
            rule.name,
            rule.trigger_type,
            rule.trigger_value,
            rule.action_type,
            rule.action_target,
            if rule.enabled { 1 } else { 0 }
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_automation_rule(db: State<'_, DbState>, id: String) -> Result<(), String> {
    let conn = db.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM automation_rules WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn backup_database(db: State<'_, DbState>) -> Result<String, String> {
    let dir = get_app_data_dir()?;
    let backup_dir = dir.join("backups");
    if !backup_dir.exists() {
        std::fs::create_dir_all(&backup_dir).map_err(|e| e.to_string())?;
    }
    let ts = chrono::Local::now().format("%Y%m%d_%H%M%S");
    let dest = backup_dir.join(format!("nexdock_backup_{ts}.db"));
    let _conn = db.conn.lock().map_err(|e| e.to_string())?;
    std::fs::copy(&db.db_path, &dest).map_err(|e| format!("Backup copy failed: {e}"))?;
    Ok(dest.to_string_lossy().to_string())
}

#[tauri::command]
pub fn search_user_files(query: String, limit: Option<usize>) -> Vec<FileSearchResult> {
    let q = query.trim().to_lowercase();
    if q.len() < 2 {
        return Vec::new();
    }
    let max_results = limit.unwrap_or(12).min(30);
    let mut roots: Vec<PathBuf> = Vec::new();
    if let Some(d) = dirs::desktop_dir() {
        roots.push(d);
    }
    if let Some(d) = dirs::document_dir() {
        roots.push(d);
    }
    if let Some(d) = dirs::download_dir() {
        roots.push(d);
    }

    let mut results = Vec::new();
    for root in roots {
        scan_dir_for_query(&root, &q, 0, 2, max_results, &mut results);
        if results.len() >= max_results {
            break;
        }
    }
    results
}

fn scan_dir_for_query(
    dir: &PathBuf,
    query: &str,
    depth: usize,
    max_depth: usize,
    max_results: usize,
    out: &mut Vec<FileSearchResult>,
) {
    if depth > max_depth || out.len() >= max_results || !dir.exists() {
        return;
    }
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            if out.len() >= max_results {
                break;
            }
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let is_dir = path.is_dir();
            if name.to_lowercase().contains(query) {
                out.push(FileSearchResult {
                    name,
                    path: path.to_string_lossy().to_string(),
                    is_dir,
                });
            }
            if is_dir && depth < max_depth {
                scan_dir_for_query(&path, query, depth + 1, max_depth, max_results, out);
            }
        }
    }
}

#[tauri::command]
pub fn list_recent_downloads(limit: Option<usize>) -> Vec<FileSearchResult> {
    let max_items = limit.unwrap_or(8).min(20);
    let Some(dl) = dirs::download_dir() else {
        return Vec::new();
    };
    let mut items: Vec<(std::time::SystemTime, FileSearchResult)> = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dl) {
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let modified = entry
                .metadata()
                .and_then(|m| m.modified())
                .unwrap_or(std::time::UNIX_EPOCH);
            items.push((
                modified,
                FileSearchResult {
                    name,
                    path: path.to_string_lossy().to_string(),
                    is_dir: path.is_dir(),
                },
            ));
        }
    }
    items.sort_by(|a, b| b.0.cmp(&a.0));
    items.into_iter().take(max_items).map(|(_, r)| r).collect()
}
