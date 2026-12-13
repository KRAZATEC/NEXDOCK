import React, { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import {
  AppWindow,
  Grid,
  Layers,
  LayoutGrid,
  Minus,
  Settings,
  X,
} from "lucide-react";
import { PanelTab } from "../../types";
import { useDockStore } from "../../stores/useDockStore";
import { WidgetHub } from "../widgets/WidgetHub";
import { AppDirectoryView } from "../apps/AppDirectoryView";
import { WindowManagerView } from "../windows/WindowManagerView";
import { ProfilesView } from "../profiles/ProfilesView";
import { SettingsView } from "../settings/SettingsView";
import { api } from "../../services/api";

const TABS: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
  { id: "widgets", label: "Widgets", icon: <LayoutGrid className="w-4 h-4" /> },
  { id: "apps", label: "Apps", icon: <Grid className="w-4 h-4" /> },
  { id: "windows", label: "Windows", icon: <AppWindow className="w-4 h-4" /> },
  { id: "profiles", label: "Profiles", icon: <Layers className="w-4 h-4" /> },
  { id: "settings", label: "Settings", icon: <Settings className="w-4 h-4" /> },
];

export const WorkspacePanel: React.FC = () => {
  const { settings, profiles, switchProfile, refreshMetrics } = useDockStore();
  const [tab, setTab] = useState<PanelTab>("widgets");

  useEffect(() => {
    const unlisten = listen<string>("panel:navigate", (e) => {
      const next = e.payload as PanelTab;
      if (["widgets", "apps", "windows", "profiles", "settings"].includes(next)) {
        setTab(next);
      }
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  // Poll real Windows system metrics when Workspace Panel is active
  useEffect(() => {
    refreshMetrics();
    const id = window.setInterval(
      refreshMetrics,
      Math.max(1000, settings.widgetRefreshMs),
    );
    return () => window.clearInterval(id);
  }, [refreshMetrics, settings.widgetRefreshMs]);

  const currentWindow = getCurrentWindow();

  return (
    <div className="w-full h-full p-2">
      <div className="w-full h-full nx-glass-heavy rounded-2xl shadow-[0_24px_70px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden">
        {/* Draggable Titlebar */}
        <div
          data-tauri-drag-region
          className="h-12 px-4 border-b border-white/10 flex items-center justify-between shrink-0"
        >
          <div className="flex items-center gap-3 pointer-events-none">
            <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-violet-500 to-cyan-400" />
            <span className="text-sm font-semibold tracking-tight text-zinc-100">
              NEXDOCK
            </span>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
            {TABS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  tab === t.id
                    ? "bg-violet-600 text-white shadow-sm"
                    : "text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {/* Profile Quick Switcher + Window Controls */}
          <div className="flex items-center gap-2">
            <select
              value={settings.activeProfileId}
              onChange={(e) => switchProfile(e.target.value)}
              className="bg-white/[0.06] border border-white/10 rounded-lg px-2 py-1 text-[11px] text-zinc-200 focus:outline-none"
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.id} className="bg-zinc-900">
                  {p.name}
                </option>
              ))}
            </select>
            <button
              onClick={() => currentWindow.minimize()}
              title="Minimize"
              className="p-1.5 rounded-lg hover:bg-white/10 text-zinc-400 hover:text-zinc-100"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => api.hidePanelWindow()}
              title="Close to Dock"
              className="p-1.5 rounded-lg hover:bg-red-500/20 text-zinc-400 hover:text-red-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto nx-scroll p-5">
          {tab === "widgets" && <WidgetHub />}
          {tab === "apps" && <AppDirectoryView />}
          {tab === "windows" && <WindowManagerView />}
          {tab === "profiles" && <ProfilesView />}
          {tab === "settings" && (
            <SettingsView onNavigateTab={(next) => setTab(next)} />
          )}
        </div>
      </div>
    </div>
  );
};
