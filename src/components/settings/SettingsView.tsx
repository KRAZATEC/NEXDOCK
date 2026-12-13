import React, { useEffect, useState } from "react";
import { enable as enableAutostart, disable as disableAutostart, isEnabled as isAutostartEnabled } from "@tauri-apps/plugin-autostart";
import { Database, Plus, Trash2 } from "lucide-react";
import { useDockStore } from "../../stores/useDockStore";
import { THEMES } from "../../utils/themes";
import { AutomationRule, DockPosition, ThemeId } from "../../types";
import { api } from "../../services/api";

type SettingsSection =
  | "general"
  | "appearance"
  | "dock"
  | "applications"
  | "widgets"
  | "launcher"
  | "shortcuts"
  | "profiles"
  | "automation"
  | "startup"
  | "about";

const SECTIONS: { id: SettingsSection; label: string }[] = [
  { id: "general", label: "General" },
  { id: "appearance", label: "Appearance" },
  { id: "dock", label: "Dock" },
  { id: "applications", label: "Applications" },
  { id: "widgets", label: "Widgets" },
  { id: "launcher", label: "Launcher" },
  { id: "shortcuts", label: "Keyboard Shortcuts" },
  { id: "profiles", label: "Profiles" },
  { id: "automation", label: "Automation" },
  { id: "startup", label: "Startup" },
  { id: "about", label: "About" },
];

export const SettingsView: React.FC<{
  onNavigateTab: (tab: "widgets" | "apps" | "profiles") => void;
}> = ({ onNavigateTab }) => {
  const { settings, monitors, apps, updateSettings, refreshMonitors } =
    useDockStore();
  const [section, setSection] = useState<SettingsSection>("appearance");
  const [autostart, setAutostart] = useState(false);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [ruleName, setRuleName] = useState("");
  const [ruleTarget, setRuleTarget] = useState("");

  useEffect(() => {
    isAutostartEnabled()
      .then(setAutostart)
      .catch(() => {});
    api
      .listAutomationRules()
      .then(setRules)
      .catch(() => {});
  }, []);

  const toggleAutostart = async (next: boolean) => {
    try {
      if (next) await enableAutostart();
      else await disableAutostart();
      setAutostart(next);
      await updateSettings({ startWithWindows: next });
    } catch (e) {
      console.error("Autostart toggle failed:", e);
    }
  };

  const handleBackup = async () => {
    const path = await api.backupDatabase();
    setBackupMsg(`Saved backup: ${path}`);
  };

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleName.trim() || !ruleTarget.trim()) return;
    const rule: AutomationRule = {
      id: `rule-${Date.now()}`,
      name: ruleName.trim(),
      triggerType: "startup",
      triggerValue: "on_launch",
      actionType: "launch_app",
      actionTarget: ruleTarget.trim(),
      enabled: true,
    };
    await api.saveAutomationRule(rule);
    setRules(await api.listAutomationRules());
    setRuleName("");
    setRuleTarget("");
  };

  return (
    <div className="flex gap-4 h-[480px]">
      {/* Settings Sidebar */}
      <div className="w-44 shrink-0 space-y-1 overflow-y-auto nx-scroll pr-1">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSection(s.id)}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
              section === s.id
                ? "bg-violet-600/25 text-violet-200 border border-violet-500/40"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.05] border border-transparent"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Section Content */}
      <div className="flex-1 nx-glass rounded-2xl p-5 overflow-y-auto nx-scroll space-y-5">
        {section === "general" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100">General</h3>
            <div className="space-y-2">
              <label className="text-xs text-zinc-400 block">
                Active Display Monitor
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={settings.monitorIndex}
                  onChange={(e) =>
                    updateSettings({ monitorIndex: Number(e.target.value) })
                  }
                  className="bg-zinc-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-zinc-100"
                >
                  {monitors.map((m) => (
                    <option key={m.index} value={m.index}>
                      {m.name} ({m.width}×{m.height})
                      {m.isPrimary ? " — Primary" : ""}
                    </option>
                  ))}
                </select>
                <button
                  onClick={refreshMonitors}
                  className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs text-zinc-300"
                >
                  Detect
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="text-xs font-medium text-zinc-200">
                Database Backup (SQLite)
              </div>
              <button
                onClick={handleBackup}
                className="px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/15 text-xs text-zinc-100 flex items-center gap-2"
              >
                <Database className="w-3.5 h-3.5 text-cyan-400" />
                Create Backup Now
              </button>
              {backupMsg && (
                <p className="text-[11px] text-emerald-400 break-all">
                  {backupMsg}
                </p>
              )}
            </div>
          </div>
        )}

        {section === "appearance" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100">Appearance</h3>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(THEMES) as ThemeId[]).map((tid) => {
                const t = THEMES[tid];
                const active = settings.theme === tid;
                return (
                  <button
                    key={tid}
                    onClick={() =>
                      updateSettings({ theme: tid, accentColor: t.accent })
                    }
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? "border-violet-500 bg-violet-500/15"
                        : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ background: t.accent }}
                      />
                      <span className="text-xs font-medium text-zinc-100">
                        {t.name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs text-zinc-400 flex justify-between">
                  <span>Transparency</span>
                  <span>{Math.round(settings.transparency * 100)}%</span>
                </label>
                <input
                  type="range"
                  min={0.35}
                  max={0.95}
                  step={0.05}
                  value={settings.transparency}
                  onChange={(e) =>
                    updateSettings({ transparency: Number(e.target.value) })
                  }
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 flex justify-between">
                  <span>Glass Blur</span>
                  <span>{settings.blur}px</span>
                </label>
                <input
                  type="range"
                  min={8}
                  max={32}
                  step={2}
                  value={settings.blur}
                  onChange={(e) =>
                    updateSettings({ blur: Number(e.target.value) })
                  }
                  className="w-full accent-violet-500"
                />
              </div>
            </div>
          </div>
        )}

        {section === "dock" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100">
              Dock Behavior & Position
            </h3>
            <div className="space-y-2">
              <label className="text-xs text-zinc-400 block">Screen Edge</label>
              <div className="flex gap-2">
                {(["bottom", "top", "left", "right"] as DockPosition[]).map(
                  (pos) => (
                    <button
                      key={pos}
                      onClick={() => updateSettings({ position: pos })}
                      className={`px-3 py-1.5 rounded-xl text-xs capitalize border ${
                        settings.position === pos
                          ? "bg-violet-600 text-white border-violet-500"
                          : "bg-white/[0.05] text-zinc-300 border-white/10"
                      }`}
                    >
                      {pos}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 flex justify-between">
                  <span>Icon Size</span>
                  <span>{settings.iconSize}px</span>
                </label>
                <input
                  type="range"
                  min={36}
                  max={68}
                  step={2}
                  value={settings.iconSize}
                  onChange={(e) =>
                    updateSettings({ iconSize: Number(e.target.value) })
                  }
                  className="w-full accent-violet-500"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 flex justify-between">
                  <span>Animation Speed</span>
                  <span>{settings.animationSpeed.toFixed(1)}x</span>
                </label>
                <input
                  type="range"
                  min={0.5}
                  max={1.5}
                  step={0.1}
                  value={settings.animationSpeed}
                  onChange={(e) =>
                    updateSettings({ animationSpeed: Number(e.target.value) })
                  }
                  className="w-full accent-violet-500"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {[
                { key: "autoHide", label: "Auto-hide dock when idle" },
                { key: "magnification", label: "Hover icon magnification" },
                { key: "showLabels", label: "Show floating icon labels" },
                {
                  key: "showRunningIndicators",
                  label: "Show running application indicators",
                },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center justify-between text-xs text-zinc-200 py-1 cursor-pointer"
                >
                  <span>{opt.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      settings[opt.key as keyof typeof settings],
                    )}
                    onChange={(e) =>
                      updateSettings({ [opt.key]: e.target.checked })
                    }
                    className="accent-violet-500 w-4 h-4"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        {section === "applications" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">Applications</h3>
            <p className="text-xs text-zinc-400">
              {apps.length} applications indexed from Windows Start Menu.
            </p>
            <button
              onClick={() => onNavigateTab("apps")}
              className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs text-white"
            >
              Open Application Manager
            </button>
          </div>
        )}

        {section === "widgets" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100">Widgets</h3>
            <div>
              <label className="text-xs text-zinc-400 flex justify-between">
                <span>System Monitor Refresh Interval</span>
                <span>{settings.widgetRefreshMs} ms</span>
              </label>
              <input
                type="range"
                min={1000}
                max={5000}
                step={500}
                value={settings.widgetRefreshMs}
                onChange={(e) =>
                  updateSettings({ widgetRefreshMs: Number(e.target.value) })
                }
                className="w-full accent-violet-500"
              />
            </div>
            <button
              onClick={() => onNavigateTab("widgets")}
              className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs text-white"
            >
              Manage Widgets
            </button>
          </div>
        )}

        {section === "launcher" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">
              Quick Launcher
            </h3>
            <p className="text-xs text-zinc-400">
              Global hotkey <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-zinc-200">Alt + Space</kbd> opens the Quick Launcher from any Windows application.
            </p>
            <button
              onClick={() => api.toggleLauncherWindow()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-zinc-100"
            >
              Test Quick Launcher
            </button>
          </div>
        )}

        {section === "shortcuts" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">
              Keyboard Shortcuts
            </h3>
            <div className="rounded-xl bg-white/[0.04] p-3 flex justify-between items-center text-xs">
              <span className="text-zinc-200">Toggle Quick Launcher</span>
              <kbd className="px-2 py-1 rounded bg-white/10 text-violet-300">
                Alt + Space
              </kbd>
            </div>
          </div>
        )}

        {section === "profiles" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">Profiles</h3>
            <p className="text-xs text-zinc-400">
              Active profile: <span className="text-zinc-200">{settings.activeProfileId}</span>
            </p>
            <button
              onClick={() => onNavigateTab("profiles")}
              className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs text-white"
            >
              Manage Profiles
            </button>
          </div>
        )}

        {section === "automation" && (
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-zinc-100">
              Automation Rules
            </h3>
            <form onSubmit={addRule} className="flex gap-2">
              <input
                value={ruleName}
                onChange={(e) => setRuleName(e.target.value)}
                placeholder="Rule name"
                className="flex-1 bg-white/[0.05] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-zinc-100"
              />
              <input
                value={ruleTarget}
                onChange={(e) => setRuleTarget(e.target.value)}
                placeholder="Executable path (e.g. wt.exe)"
                className="flex-1 bg-white/[0.05] border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-zinc-100"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs text-white flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add
              </button>
            </form>
            <div className="space-y-1.5">
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.04] text-xs"
                >
                  <div>
                    <div className="text-zinc-100 font-medium">{r.name}</div>
                    <div className="text-[10px] text-zinc-400">
                      {r.triggerType} → {r.actionTarget}
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      await api.deleteAutomationRule(r.id);
                      setRules(await api.listAutomationRules());
                    }}
                    className="p-1 text-zinc-400 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "startup" && (
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-100">
              Windows Startup
            </h3>
            <label className="flex items-center justify-between text-xs text-zinc-200 py-2 cursor-pointer">
              <span>Launch NEXDOCK automatically when Windows starts</span>
              <input
                type="checkbox"
                checked={autostart}
                onChange={(e) => toggleAutostart(e.target.checked)}
                className="accent-violet-500 w-4 h-4"
              />
            </label>
          </div>
        )}

        {section === "about" && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-zinc-100">
              About NEXDOCK
            </h3>
            <p className="text-xs text-zinc-400">
              Version 0.1.0 • Native Windows x64 Desktop Productivity Environment built with Tauri 2, Rust, React, TypeScript, and SQLite.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
