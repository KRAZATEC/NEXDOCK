import { invoke } from "@tauri-apps/api/core";
import {
  AppEntry,
  AutomationRule,
  MonitorDescriptor,
  NoteItem,
  Profile,
  SystemMetrics,
  TodoItem,
  WidgetInstance,
  WindowInfo,
} from "../types";

export interface FileSearchResult {
  name: string;
  path: string;
  isDir: boolean;
}

export const api = {
  ping: () => invoke<string>("ping"),

  // Dock & Window Orchestration
  getMonitors: () => invoke<MonitorDescriptor[]>("get_monitors"),
  updateDockLayout: (params: {
    edge: string;
    width: number;
    height: number;
    monitorIndex: number;
    autoHidden: boolean;
  }) => invoke<void>("update_dock_layout", params),
  openPanelWindow: (tab?: string) => invoke<void>("open_panel_window", { tab }),
  hidePanelWindow: () => invoke<void>("hide_panel_window"),
  toggleLauncherWindow: () => invoke<boolean>("toggle_launcher_window"),
  hideLauncherWindow: () => invoke<void>("hide_launcher_window"),

  // Applications
  discoverAndSyncApps: () => invoke<AppEntry[]>("discover_and_sync_apps"),
  listApps: () => invoke<AppEntry[]>("list_apps"),
  setAppPinned: (id: string, pinned: boolean) =>
    invoke<void>("set_app_pinned", { id, pinned }),
  reorderPinnedApps: (orderedIds: string[]) =>
    invoke<void>("reorder_pinned_apps", { orderedIds }),
  addCustomApp: (params: {
    name: string;
    execPath: string;
    args?: string;
    category?: string;
    customIconDataUrl?: string;
  }) => invoke<AppEntry>("add_custom_app", params),
  updateAppIcon: (id: string, iconDataUrl: string) =>
    invoke<void>("update_app_icon", { id, iconDataUrl }),
  launchApp: (id: string) => invoke<void>("launch_app", { id }),
  launchPath: (execPath: string, args?: string) =>
    invoke<void>("launch_path", { execPath, args }),
  getRunningProcesses: () => invoke<string[]>("get_running_processes"),

  // System Monitoring & Window Management
  getSystemMetrics: () => invoke<SystemMetrics>("get_system_metrics"),
  listWindows: () => invoke<WindowInfo[]>("list_windows"),
  windowAction: (hwnd: number, action: "activate" | "minimize" | "maximize" | "restore" | "close") =>
    invoke<void>("window_action", { hwnd, action }),

  // Settings & Profiles & Widgets
  getSetting: (key: string) => invoke<string | null>("get_setting", { key }),
  setSetting: (key: string, value: string) =>
    invoke<void>("set_setting", { key, value }),
  listProfiles: () => invoke<Profile[]>("list_profiles"),
  saveProfile: (profile: Profile) => invoke<void>("save_profile", { profile }),
  deleteProfile: (id: string) => invoke<void>("delete_profile", { id }),

  listWidgetInstances: (profileId: string) =>
    invoke<WidgetInstance[]>("list_widget_instances", { profileId }),
  upsertWidgetInstance: (widget: WidgetInstance) =>
    invoke<void>("upsert_widget_instance", { widget }),
  deleteWidgetInstance: (id: string) =>
    invoke<void>("delete_widget_instance", { id }),

  // Notes & Todos & Automation
  listNotes: () => invoke<NoteItem[]>("list_notes"),
  saveNote: (id: string, title: string, content: string) =>
    invoke<void>("save_note", { id, title, content }),
  listTodos: () => invoke<TodoItem[]>("list_todos"),
  upsertTodo: (id: string, text: string, completed: boolean) =>
    invoke<void>("upsert_todo", { id, text, completed }),
  deleteTodo: (id: string) => invoke<void>("delete_todo", { id }),

  listAutomationRules: () => invoke<AutomationRule[]>("list_automation_rules"),
  saveAutomationRule: (rule: AutomationRule) =>
    invoke<void>("save_automation_rule", { rule }),
  deleteAutomationRule: (id: string) =>
    invoke<void>("delete_automation_rule", { id }),

  backupDatabase: () => invoke<string>("backup_database"),
  searchUserFiles: (query: string, limit?: number) =>
    invoke<FileSearchResult[]>("search_user_files", { query, limit }),
  listRecentDownloads: (limit?: number) =>
    invoke<FileSearchResult[]>("list_recent_downloads", { limit }),
};
