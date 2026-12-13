use rusqlite::{params, Connection};
use std::path::PathBuf;
use std::sync::Mutex;

pub struct DbState {
    pub conn: Mutex<Connection>,
    pub db_path: PathBuf,
}

pub fn get_app_data_dir() -> Result<PathBuf, String> {
    let base = dirs::data_dir()
        .ok_or_else(|| "Could not resolve Windows AppData Roaming directory".to_string())?;
    let dir = base.join("NEXDOCK");
    if !dir.exists() {
        std::fs::create_dir_all(&dir).map_err(|e| format!("Failed to create AppData dir: {e}"))?;
    }
    Ok(dir)
}

pub fn init_database() -> Result<DbState, String> {
    let dir = get_app_data_dir()?;
    let db_path = dir.join("nexdock.db");
    let conn = Connection::open(&db_path).map_err(|e| format!("Failed to open SQLite DB: {e}"))?;

    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA synchronous = NORMAL;
        ",
    )
    .map_err(|e| format!("Failed to configure SQLite pragmas: {e}"))?;

    run_migrations(&conn)?;
    seed_defaults(&conn)?;

    Ok(DbState {
        conn: Mutex::new(conn),
        db_path,
    })
}

fn run_migrations(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS schema_version (
            version INTEGER PRIMARY KEY,
            applied_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS applications (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            exec_path TEXT NOT NULL,
            args TEXT NOT NULL DEFAULT '',
            icon_data_url TEXT,
            category TEXT NOT NULL DEFAULT 'General',
            is_pinned INTEGER NOT NULL DEFAULT 0,
            sort_order INTEGER NOT NULL DEFAULT 0,
            launch_count INTEGER NOT NULL DEFAULT 0,
            last_launched_at TEXT,
            process_name TEXT
        );

        CREATE TABLE IF NOT EXISTS widgets (
            widget_type TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT NOT NULL,
            default_col_span INTEGER NOT NULL DEFAULT 1,
            default_row_span INTEGER NOT NULL DEFAULT 1,
            default_refresh_ms INTEGER NOT NULL DEFAULT 2000
        );

        CREATE TABLE IF NOT EXISTS widget_instances (
            id TEXT PRIMARY KEY,
            widget_type TEXT NOT NULL,
            profile_id TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            sort_order INTEGER NOT NULL DEFAULT 0,
            col_span INTEGER NOT NULL DEFAULT 1,
            row_span INTEGER NOT NULL DEFAULT 1,
            config_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS profiles (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            icon TEXT NOT NULL DEFAULT 'Layers',
            description TEXT NOT NULL DEFAULT '',
            is_default INTEGER NOT NULL DEFAULT 0,
            pinned_app_ids_json TEXT NOT NULL DEFAULT '[]',
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS profile_widgets (
            profile_id TEXT NOT NULL,
            widget_instance_id TEXT NOT NULL,
            PRIMARY KEY (profile_id, widget_instance_id)
        );

        CREATE TABLE IF NOT EXISTS shortcuts (
            id TEXT PRIMARY KEY,
            action TEXT NOT NULL,
            keys TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS automation_rules (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            trigger_type TEXT NOT NULL,
            trigger_value TEXT NOT NULL,
            action_type TEXT NOT NULL,
            action_target TEXT NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1
        );

        CREATE TABLE IF NOT EXISTS notes (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS todos (
            id TEXT PRIMARY KEY,
            text TEXT NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        ",
    )
    .map_err(|e| format!("Migration failed: {e}"))?;

    conn.execute(
        "INSERT OR IGNORE INTO schema_version (version) VALUES (1)",
        [],
    )
    .map_err(|e| format!("Failed to record schema version: {e}"))?;

    Ok(())
}

fn seed_defaults(conn: &Connection) -> Result<(), String> {
    let profile_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM profiles", [], |row| row.get(0))
        .unwrap_or(0);

    if profile_count == 0 {
        conn.execute(
            "INSERT INTO profiles (id, name, icon, description, is_default, pinned_app_ids_json) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                "study",
                "Study Mode",
                "BookOpen",
                "Focused learning with Pomodoro, notes, calendar, and todo list.",
                1,
                "[]"
            ],
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT INTO profiles (id, name, icon, description, is_default, pinned_app_ids_json) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                "developer",
                "Developer Mode",
                "Code2",
                "System telemetry, CPU/RAM/Network monitors, and developer tools.",
                1,
                "[]"
            ],
        )
        .map_err(|e| e.to_string())?;

        conn.execute(
            "INSERT INTO profiles (id, name, icon, description, is_default, pinned_app_ids_json) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                "personal",
                "Personal Mode",
                "Sparkles",
                "Everyday productivity with clock, weather, notes, and quick tools.",
                1,
                "[]"
            ],
        )
        .map_err(|e| e.to_string())?;

        // Seed initial widget instances for Study Mode
        let study_widgets = [
            ("w-study-clock", "digital-clock", "study", 0, 1, 1, "{}"),
            ("w-study-pomodoro", "pomodoro", "study", 1, 1, 1, "{\"workMinutes\":25,\"breakMinutes\":5}"),
            ("w-study-notes", "quick-notes", "study", 2, 2, 1, "{}"),
            ("w-study-todos", "todo-list", "study", 3, 1, 1, "{}"),
            ("w-study-calendar", "calendar", "study", 4, 1, 1, "{}"),
        ];
        for (id, wtype, pid, order, cs, rs, cfg) in study_widgets {
            conn.execute(
                "INSERT OR IGNORE INTO widget_instances (id, widget_type, profile_id, enabled, sort_order, col_span, row_span, config_json) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7)",
                params![id, wtype, pid, order, cs, rs, cfg],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT OR IGNORE INTO profile_widgets (profile_id, widget_instance_id) VALUES (?1, ?2)",
                params![pid, id],
            ).map_err(|e| e.to_string())?;
        }

        // Seed initial widget instances for Developer Mode
        let dev_widgets = [
            ("w-dev-cpu", "cpu-monitor", "developer", 0, 2, 1, "{}"),
            ("w-dev-ram", "ram-monitor", "developer", 1, 1, 1, "{}"),
            ("w-dev-net", "network-monitor", "developer", 2, 1, 1, "{}"),
            ("w-dev-disk", "storage-monitor", "developer", 3, 1, 1, "{}"),
            ("w-dev-battery", "battery-monitor", "developer", 4, 1, 1, "{}"),
            ("w-dev-clock", "digital-clock", "developer", 5, 1, 1, "{}"),
        ];
        for (id, wtype, pid, order, cs, rs, cfg) in dev_widgets {
            conn.execute(
                "INSERT OR IGNORE INTO widget_instances (id, widget_type, profile_id, enabled, sort_order, col_span, row_span, config_json) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7)",
                params![id, wtype, pid, order, cs, rs, cfg],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT OR IGNORE INTO profile_widgets (profile_id, widget_instance_id) VALUES (?1, ?2)",
                params![pid, id],
            ).map_err(|e| e.to_string())?;
        }

        // Seed initial widget instances for Personal Mode
        let personal_widgets = [
            ("w-pers-clock", "digital-clock", "personal", 0, 1, 1, "{}"),
            ("w-pers-analog", "analog-clock", "personal", 1, 1, 1, "{}"),
            ("w-pers-notes", "quick-notes", "personal", 2, 2, 1, "{}"),
            ("w-pers-todos", "todo-list", "personal", 3, 1, 1, "{}"),
            ("w-pers-goals", "daily-goals", "personal", 4, 1, 1, "{}"),
        ];
        for (id, wtype, pid, order, cs, rs, cfg) in personal_widgets {
            conn.execute(
                "INSERT OR IGNORE INTO widget_instances (id, widget_type, profile_id, enabled, sort_order, col_span, row_span, config_json) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7)",
                params![id, wtype, pid, order, cs, rs, cfg],
            ).map_err(|e| e.to_string())?;
            conn.execute(
                "INSERT OR IGNORE INTO profile_widgets (profile_id, widget_instance_id) VALUES (?1, ?2)",
                params![pid, id],
            ).map_err(|e| e.to_string())?;
        }
    }

    let note_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM notes", [], |row| row.get(0))
        .unwrap_or(0);
    if note_count == 0 {
        conn.execute(
            "INSERT INTO notes (id, title, content) VALUES ('default-note', 'Scratchpad', 'Welcome to NEXDOCK. Jot down quick ideas, commands, or reminders here.')",
            [],
        ).map_err(|e| e.to_string())?;
    }

    let todo_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM todos", [], |row| row.get(0))
        .unwrap_or(0);
    if todo_count == 0 {
        conn.execute(
            "INSERT INTO todos (id, text, completed) VALUES ('todo-1', 'Pin your favorite apps to NEXDOCK', 0)",
            [],
        ).map_err(|e| e.to_string())?;
        conn.execute(
            "INSERT INTO todos (id, text, completed) VALUES ('todo-2', 'Press Alt+Space to open Quick Launcher', 0)",
            [],
        ).map_err(|e| e.to_string())?;
    }

    let shortcut_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM shortcuts", [], |row| row.get(0))
        .unwrap_or(0);
    if shortcut_count == 0 {
        conn.execute(
            "INSERT INTO shortcuts (id, action, keys, enabled) VALUES ('launcher', 'Toggle Quick Launcher', 'Alt+Space', 1)",
            [],
        ).map_err(|e| e.to_string())?;
    }

    Ok(())
}
