import { create } from "zustand";
import { api } from "../services/api";
import {
  AppEntry,
  DockSettings,
  MonitorDescriptor,
  Profile,
  SystemMetrics,
  WidgetInstance,
} from "../types";
import { applyThemeToDocument } from "../utils/themes";

export const DEFAULT_SETTINGS: DockSettings = {
  position: "bottom",
  iconSize: 48,
  dockScale: 1.0,
  transparency: 0.8,
  blur: 22,
  animationSpeed: 1.0,
  autoHide: false,
  magnification: true,
  magnificationScale: 1.32,
  showLabels: true,
  showRunningIndicators: true,
  theme: "midnight",
  accentColor: "#8B5CF6",
  monitorIndex: 0,
  launcherShortcut: "Alt+Space",
  widgetRefreshMs: 2000,
  startWithWindows: false,
  activeProfileId: "developer",
};

interface DockStore {
  settings: DockSettings;
  apps: AppEntry[];
  runningProcesses: Set<string>;
  profiles: Profile[];
  widgets: WidgetInstance[];
  monitors: MonitorDescriptor[];
  metrics: SystemMetrics | null;
  cpuHistory: { time: string; cpu: number; ram: number }[];
  initialized: boolean;

  initialize: () => Promise<void>;
  updateSettings: (patch: Partial<DockSettings>) => Promise<void>;
  refreshApps: (discover?: boolean) => Promise<void>;
  refreshRunningProcesses: () => Promise<void>;
  togglePinApp: (id: string, pinned: boolean) => Promise<void>;
  reorderPinned: (orderedIds: string[]) => Promise<void>;
  switchProfile: (profileId: string) => Promise<void>;
  refreshProfiles: () => Promise<void>;
  refreshWidgets: (profileId?: string) => Promise<void>;
  saveWidget: (widget: WidgetInstance) => Promise<void>;
  removeWidget: (id: string) => Promise<void>;
  refreshMetrics: () => Promise<void>;
  refreshMonitors: () => Promise<void>;
}

export const useDockStore = create<DockStore>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  apps: [],
  runningProcesses: new Set(),
  profiles: [],
  widgets: [],
  monitors: [],
  metrics: null,
  cpuHistory: [],
  initialized: false,

  initialize: async () => {
    try {
      const savedJson = await api.getSetting("dock_settings");
      let settings = { ...DEFAULT_SETTINGS };
      if (savedJson) {
        try {
          settings = { ...DEFAULT_SETTINGS, ...JSON.parse(savedJson) };
        } catch {
          // keep defaults
        }
      }
      applyThemeToDocument(settings.theme, settings.accentColor);
      set({ settings });

      const [monitors, profiles, apps] = await Promise.all([
        api.getMonitors(),
        api.listProfiles(),
        api.discoverAndSyncApps(),
      ]);

      const widgets = await api.listWidgetInstances(settings.activeProfileId);
      const procs = await api.getRunningProcesses();

      set({
        monitors,
        profiles,
        apps,
        widgets,
        runningProcesses: new Set(procs.map((p) => p.toLowerCase())),
        initialized: true,
      });
    } catch (err) {
      console.error("Failed to initialize NEXDOCK store:", err);
      set({ initialized: true });
    }
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    applyThemeToDocument(next.theme, next.accentColor);
    set({ settings: next });
    await api.setSetting("dock_settings", JSON.stringify(next));
  },

  refreshApps: async (discover = false) => {
    const apps = discover ? await api.discoverAndSyncApps() : await api.listApps();
    set({ apps });
  },

  refreshRunningProcesses: async () => {
    const procs = await api.getRunningProcesses();
    set({ runningProcesses: new Set(procs.map((p) => p.toLowerCase())) });
  },

  togglePinApp: async (id, pinned) => {
    await api.setAppPinned(id, pinned);
    const apps = await api.listApps();
    set({ apps });
  },

  reorderPinned: async (orderedIds) => {
    await api.reorderPinnedApps(orderedIds);
    const apps = await api.listApps();
    set({ apps });
  },

  switchProfile: async (profileId) => {
    await get().updateSettings({ activeProfileId: profileId });
    const widgets = await api.listWidgetInstances(profileId);
    set({ widgets });
  },

  refreshProfiles: async () => {
    const profiles = await api.listProfiles();
    set({ profiles });
  },

  refreshWidgets: async (profileId) => {
    const pid = profileId || get().settings.activeProfileId;
    const widgets = await api.listWidgetInstances(pid);
    set({ widgets });
  },

  saveWidget: async (widget) => {
    await api.upsertWidgetInstance(widget);
    await get().refreshWidgets(widget.profileId);
  },

  removeWidget: async (id) => {
    await api.deleteWidgetInstance(id);
    await get().refreshWidgets();
  },

  refreshMetrics: async () => {
    try {
      const m = await api.getSystemMetrics();
      const nowLabel = new Date().toLocaleTimeString([], {
        minute: "2-digit",
        second: "2-digit",
      });
      const prev = get().cpuHistory;
      const nextHist = [
        ...prev.slice(-23),
        {
          time: nowLabel,
          cpu: Math.round(m.cpuUsagePercent),
          ram: Math.round(m.ramUsagePercent),
        },
      ];
      set({ metrics: m, cpuHistory: nextHist });
    } catch (err) {
      console.error("Failed to sample metrics:", err);
    }
  },

  refreshMonitors: async () => {
    const monitors = await api.getMonitors();
    set({ monitors });
  },
}));
