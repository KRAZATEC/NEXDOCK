import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AppWindow,
  Layers,
  LayoutGrid,
  Plus,
  Search,
  Settings,
  Terminal,
  Trash2,
  ArrowLeft,
  ArrowRight,
  Image as ImageIcon,
  Play,
} from "lucide-react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { useDockStore } from "../../stores/useDockStore";
import { api } from "../../services/api";
import { AppEntry } from "../../types";

interface ContextMenuState {
  app: AppEntry;
  x: number;
  y: number;
}

export const DockBar: React.FC = () => {
  const {
    settings,
    apps,
    runningProcesses,
    profiles,
    refreshApps,
    refreshRunningProcesses,
    togglePinApp,
    reorderPinned,
    updateSettings,
  } = useDockStore();

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [isMouseInside, setIsMouseInside] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const pinnedApps = useMemo(
    () =>
      apps
        .filter((a) => a.isPinned)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [apps],
  );

  const isVertical = settings.position === "left" || settings.position === "right";
  const autoHidden = settings.autoHide && !isMouseInside && !contextMenu;

  // Poll running processes every 3s for live running indicators
  useEffect(() => {
    const id = window.setInterval(() => {
      refreshRunningProcesses();
    }, 3000);
    return () => window.clearInterval(id);
  }, [refreshRunningProcesses]);

  // Reposition & resize the native Tauri dock window whenever layout changes
  useEffect(() => {
    const itemCount = pinnedApps.length + 5; // +5 system utility buttons
    const slot = settings.iconSize + 14;
    const mainAxis = Math.max(360, itemCount * slot + 56);
    const crossAxis = settings.iconSize + 56;

    const width = isVertical ? crossAxis : mainAxis;
    const height = isVertical ? mainAxis : crossAxis;

    api
      .updateDockLayout({
        edge: settings.position,
        width,
        height,
        monitorIndex: settings.monitorIndex,
        autoHidden,
      })
      .catch(() => {});
  }, [
    pinnedApps.length,
    settings.position,
    settings.iconSize,
    settings.monitorIndex,
    autoHidden,
    isVertical,
  ]);

  // Close context menu on click outside
  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  const handleMouseEnter = useCallback(() => {
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    setIsMouseInside(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    hideTimerRef.current = window.setTimeout(() => {
      setIsMouseInside(false);
      setHoveredId(null);
    }, 320);
  }, []);

  const isRunning = (app: AppEntry) => {
    if (!settings.showRunningIndicators) return false;
    const p = (app.processName || "").toLowerCase();
    return p.length > 0 && runningProcesses.has(p);
  };

  const handleLaunch = async (app: AppEntry) => {
    try {
      await api.launchApp(app.id);
      setTimeout(() => refreshRunningProcesses(), 800);
    } catch (e) {
      console.error(e);
    }
  };

  const handleDropReorder = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = pinnedApps.map((a) => a.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    setDraggedId(null);
    await reorderPinned(ids);
  };

  const handleFileIconDrop = async (e: React.DragEvent, appId: string) => {
    const file = e.dataTransfer.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    e.preventDefault();
    e.stopPropagation();
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === "string") {
        await api.updateAppIcon(appId, reader.result);
        await refreshApps(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePickCustomIcon = async (appId: string) => {
    const selected = await openDialog({
      multiple: false,
      filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "svg", "webp", "ico"] }],
    });
    if (typeof selected === "string") {
      // Read via fetch or canvas? In Tauri, we can use convertFileSrc or ask user to drag-drop;
      // actually let's convertFileSrc isn't needed if we read or use asset protocol,
      // or even simpler: use a hidden file input or drag-drop. Let's support both!
      const res = await fetch(`asset://localhost/${encodeURIComponent(selected)}`).catch(() => null);
      if (res && res.ok) {
        const blob = await res.blob();
        const reader = new FileReader();
        reader.onload = async () => {
          if (typeof reader.result === "string") {
            await api.updateAppIcon(appId, reader.result);
            await refreshApps(false);
          }
        };
        reader.readAsDataURL(blob);
      }
    }
  };

  const movePinned = async (appId: string, delta: -1 | 1) => {
    const ids = pinnedApps.map((a) => a.id);
    const idx = ids.indexOf(appId);
    const next = idx + delta;
    if (idx === -1 || next < 0 || next >= ids.length) return;
    [ids[idx], ids[next]] = [ids[next], ids[idx]];
    await reorderPinned(ids);
  };

  const activeProfile = profiles.find((p) => p.id === settings.activeProfileId);

  const getScale = (id: string) => {
    if (!settings.magnification || hoveredId !== id) return 1;
    return settings.magnificationScale;
  };

  const dockStyle: React.CSSProperties = {
    background: `color-mix(in srgb, var(--nx-bg) ${Math.round(settings.transparency * 100)}%, transparent)`,
    backdropFilter: `blur(${settings.blur}px) saturate(170%)`,
    WebkitBackdropFilter: `blur(${settings.blur}px) saturate(170%)`,
    borderColor: "var(--nx-border)",
  };

  const utilityButtons = [
    {
      id: "util-launcher",
      label: `Quick Launcher (${settings.launcherShortcut})`,
      icon: <Search className="w-5 h-5 text-violet-400" />,
      onClick: () => api.toggleLauncherWindow(),
    },
    {
      id: "util-widgets",
      label: "Widgets & Workspace",
      icon: <LayoutGrid className="w-5 h-5 text-cyan-400" />,
      onClick: () => api.openPanelWindow("widgets"),
    },
    {
      id: "util-windows",
      label: "Window Manager",
      icon: <AppWindow className="w-5 h-5 text-emerald-400" />,
      onClick: () => api.openPanelWindow("windows"),
    },
    {
      id: "util-profiles",
      label: `Profile: ${activeProfile?.name || "Default"}`,
      icon: <Layers className="w-5 h-5 text-amber-400" />,
      onClick: () => api.openPanelWindow("profiles"),
    },
    {
      id: "util-settings",
      label: "Settings",
      icon: <Settings className="w-5 h-5 text-zinc-300" />,
      onClick: () => api.openPanelWindow("settings"),
    },
  ];

  return (
    <div
      className="w-full h-full flex items-center justify-center relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <motion.div
        style={dockStyle}
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: autoHidden ? 0.25 : 1, scale: 1 }}
        transition={{ duration: 0.18 / settings.animationSpeed }}
        className={`flex ${isVertical ? "flex-col py-2.5 px-2" : "flex-row px-3 py-2"} items-center gap-1.5 rounded-2xl border shadow-[0_12px_40px_rgba(0,0,0,0.55)]`}
      >
        {/* Pinned Applications */}
        {pinnedApps.map((app) => {
          const running = isRunning(app);
          const scale = getScale(app.id);
          return (
            <div
              key={app.id}
              draggable
              onDragStart={() => setDraggedId(app.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                if (e.dataTransfer.files?.length > 0) {
                  handleFileIconDrop(e, app.id);
                } else {
                  handleDropReorder(app.id);
                }
              }}
              onMouseEnter={() => setHoveredId(app.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => handleLaunch(app)}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextMenu({ app, x: e.clientX, y: e.clientY });
              }}
              className="relative group flex flex-col items-center justify-center cursor-pointer"
            >
              {/* Floating Tooltip */}
              <AnimatePresence>
                {settings.showLabels && hoveredId === app.id && !isVertical && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    className="absolute -top-9 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap nx-glass-heavy text-zinc-100 shadow-lg pointer-events-none z-50"
                  >
                    {app.name}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div
                animate={{ scale }}
                transition={{
                  type: "spring",
                  stiffness: 420 * settings.animationSpeed,
                  damping: 26,
                }}
                style={{
                  width: settings.iconSize,
                  height: settings.iconSize,
                }}
                className="rounded-xl flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] transition-colors overflow-hidden shadow-sm"
              >
                {app.iconDataUrl ? (
                  <img
                    src={app.iconDataUrl}
                    alt={app.name}
                    className="w-7 h-7 object-contain pointer-events-none"
                    draggable={false}
                  />
                ) : (
                  <Terminal className="w-5 h-5 text-zinc-200" />
                )}
              </motion.div>

              {/* Running Indicator */}
              {running && (
                <span
                  className="mt-1 w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: settings.accentColor,
                    boxShadow: `0 0 8px ${settings.accentColor}`,
                  }}
                />
              )}
              {!running && <span className="mt-1 w-1.5 h-1.5 opacity-0" />}
            </div>
          );
        })}

        {/* Add App Quick Button */}
        <button
          onClick={() => api.openPanelWindow("apps")}
          onMouseEnter={() => setHoveredId("add-app")}
          onMouseLeave={() => setHoveredId(null)}
          title="Browse & Pin Applications"
          style={{
            width: settings.iconSize * 0.82,
            height: settings.iconSize * 0.82,
          }}
          className="rounded-xl flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.11] border border-dashed border-white/15 text-zinc-400 hover:text-zinc-100 transition-colors cursor-pointer mb-2"
        >
          <Plus className="w-4 h-4" />
        </button>

        {/* Divider */}
        <div
          className={`${isVertical ? "w-7 h-px my-1" : "w-px h-7 mx-1 mb-2"} bg-white/10`}
        />

        {/* NEXDOCK Utility Buttons */}
        {utilityButtons.map((btn) => (
          <div
            key={btn.id}
            onMouseEnter={() => setHoveredId(btn.id)}
            onMouseLeave={() => setHoveredId(null)}
            onClick={btn.onClick}
            className="relative flex flex-col items-center justify-center cursor-pointer mb-2"
          >
            <AnimatePresence>
              {settings.showLabels && hoveredId === btn.id && !isVertical && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  className="absolute -top-9 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap nx-glass-heavy text-zinc-100 shadow-lg pointer-events-none z-50"
                >
                  {btn.label}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.div
              animate={{ scale: getScale(btn.id) }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              style={{
                width: settings.iconSize * 0.9,
                height: settings.iconSize * 0.9,
              }}
              className="rounded-xl flex items-center justify-center bg-white/[0.06] hover:bg-white/[0.14] border border-white/[0.08] transition-colors"
            >
              {btn.icon}
            </motion.div>
          </div>
        ))}
      </motion.div>

      {/* Dock Icon Context Menu */}
      {contextMenu && (
        <div
          style={{
            left: Math.min(contextMenu.x, window.innerWidth - 170),
            top: Math.max(6, contextMenu.y - 110),
          }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-50 w-44 rounded-xl nx-glass-heavy p-1.5 shadow-2xl text-xs text-zinc-200"
        >
          <button
            onClick={() => {
              handleLaunch(contextMenu.app);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left"
          >
            <Play className="w-3.5 h-3.5 text-emerald-400" />
            Launch {contextMenu.app.name}
          </button>
          <button
            onClick={() => {
              movePinned(contextMenu.app.id, -1);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-zinc-400" />
            Move Left
          </button>
          <button
            onClick={() => {
              movePinned(contextMenu.app.id, 1);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left"
          >
            <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
            Move Right
          </button>
          <button
            onClick={() => {
              handlePickCustomIcon(contextMenu.app.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-left"
          >
            <ImageIcon className="w-3.5 h-3.5 text-violet-400" />
            Replace Icon
          </button>
          <div className="my-1 h-px bg-white/10" />
          <button
            onClick={() => {
              togglePinApp(contextMenu.app.id, false);
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-red-500/20 text-red-400 text-left"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Unpin from Dock
          </button>
          <button
            onClick={() => {
              updateSettings({ autoHide: !settings.autoHide });
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-zinc-400 text-left"
          >
            Auto-hide: {settings.autoHide ? "On" : "Off"}
          </button>
        </div>
      )}
    </div>
  );
};
