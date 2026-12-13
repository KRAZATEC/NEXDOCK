export type DockPosition = "bottom" | "top" | "left" | "right";

export type ThemeId =
  | "midnight"
  | "obsidian"
  | "frost"
  | "violet-glass"
  | "minimal-light";

export interface DockSettings {
  position: DockPosition;
  iconSize: number; // 36 - 72 px
  dockScale: number; // 0.8 - 1.3
  transparency: number; // 0.35 - 0.95
  blur: number; // 8 - 32 px
  animationSpeed: number; // 0.5 - 1.5
  autoHide: boolean;
  magnification: boolean;
  magnificationScale: number; // 1.15 - 1.6
  showLabels: boolean;
  showRunningIndicators: boolean;
  theme: ThemeId;
  accentColor: string;
  monitorIndex: number; // 0 = primary
  launcherShortcut: string;
  widgetRefreshMs: number;
  startWithWindows: boolean;
  activeProfileId: string;
}

export interface AppEntry {
  id: string;
  name: string;
  execPath: string;
  args?: string;
  iconDataUrl?: string | null;
  category: string;
  isPinned: boolean;
  sortOrder: number;
  launchCount: number;
  lastLaunchedAt?: string | null;
  processName?: string | null;
}

export interface RunningProcessInfo {
  pid: number;
  name: string;
  exePath: string;
}

export interface WindowInfo {
  hwnd: number;
  title: string;
  pid: number;
  processName: string;
  exePath: string;
  isMinimized: boolean;
  isMaximized: boolean;
  isActive: boolean;
  iconDataUrl?: string | null;
}

export type WidgetCategory =
  | "time"
  | "productivity"
  | "system"
  | "information"
  | "media"
  | "developer"
  | "files";

export interface WidgetInstance {
  id: string;
  widgetType: string;
  profileId: string;
  enabled: boolean;
  sortOrder: number;
  colSpan: 1 | 2;
  rowSpan: 1 | 2;
  config: Record<string, unknown>;
}

export interface Profile {
  id: string;
  name: string;
  icon: string;
  description: string;
  isDefault: boolean;
  pinnedAppIds: string[];
  createdAt: string;
}

export interface SystemMetrics {
  cpuUsagePercent: number;
  cpuCores: number;
  cpuBrand: string;
  ramTotalBytes: number;
  ramUsedBytes: number;
  ramAvailableBytes: number;
  ramUsagePercent: number;
  uptimeSeconds: number;
  battery: BatteryInfo | null;
  network: NetworkInfo;
  disks: DiskInfo[];
  gpu: GpuInfo | null;
  timestampMs: number;
}

export interface BatteryInfo {
  percent: number;
  isCharging: boolean;
  acOnline: boolean;
  statusLabel: string;
}

export interface NetworkInfo {
  interfaceName: string;
  rxBytesPerSec: number;
  txBytesPerSec: number;
  totalRxBytes: number;
  totalTxBytes: number;
}

export interface DiskInfo {
  name: string;
  mountPoint: string;
  totalBytes: number;
  availableBytes: number;
  usedBytes: number;
  usagePercent: number;
}

export interface GpuInfo {
  name: string;
  vramTotalMb: number | null;
  usagePercent: number | null;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
}

export interface MonitorDescriptor {
  index: number;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  scaleFactor: number;
  isPrimary: boolean;
}

export interface AutomationRule {
  id: string;
  name: string;
  triggerType: "startup" | "profile_switch" | "shortcut";
  triggerValue: string;
  actionType: "launch_app" | "switch_profile";
  actionTarget: string;
  enabled: boolean;
}

export type PanelTab =
  | "widgets"
  | "apps"
  | "windows"
  | "profiles"
  | "settings";
