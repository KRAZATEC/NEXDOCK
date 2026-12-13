import React, { useEffect, useState } from "react";
import {
  AppWindow,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  X,
} from "lucide-react";
import { api } from "../../services/api";
import { WindowInfo } from "../../types";

export const WindowManagerView: React.FC = () => {
  const [windows, setWindows] = useState<WindowInfo[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await api.listWindows();
      setWindows(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const id = window.setInterval(load, 2500);
    return () => window.clearInterval(id);
  }, []);

  const act = async (
    hwnd: number,
    action: "activate" | "minimize" | "maximize" | "restore" | "close",
  ) => {
    await api.windowAction(hwnd, action);
    setTimeout(load, 250);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Running Windows ({windows.length})
          </h2>
          <p className="text-xs text-zinc-400">
            Live Windows desktop enumeration via native Win32 APIs
          </p>
        </div>
        <button
          onClick={load}
          className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs text-zinc-200 flex items-center gap-1.5 border border-white/10"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      <div className="space-y-2 max-h-[450px] overflow-y-auto nx-scroll pr-1">
        {windows.map((w) => (
          <div
            key={w.hwnd}
            className="nx-glass rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <button
              onClick={() => act(w.hwnd, "activate")}
              className="flex items-center gap-3 min-w-0 text-left flex-1"
            >
              <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                <AppWindow className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-zinc-100 truncate">
                    {w.title}
                  </span>
                  {w.isActive && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                      Active
                    </span>
                  )}
                  {w.isMinimized && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-500/20 text-zinc-400">
                      Minimized
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {w.processName || "System Window"} • PID {w.pid}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => act(w.hwnd, "minimize")}
                title="Minimize"
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/15 text-zinc-300"
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() =>
                  act(w.hwnd, w.isMaximized ? "restore" : "maximize")
                }
                title={w.isMaximized ? "Restore" : "Maximize"}
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-white/15 text-zinc-300"
              >
                {w.isMaximized ? (
                  <RotateCcw className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                onClick={() => act(w.hwnd, "close")}
                title="Close Window"
                className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-red-500/25 text-zinc-400 hover:text-red-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
