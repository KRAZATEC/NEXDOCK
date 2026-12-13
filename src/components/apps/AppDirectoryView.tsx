import React, { useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { Pin, PinOff, Play, Plus, RefreshCw, Search, Terminal } from "lucide-react";
import { useDockStore } from "../../stores/useDockStore";
import { api } from "../../services/api";

export const AppDirectoryView: React.FC = () => {
  const { apps, refreshApps, togglePinApp } = useDockStore();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [scanning, setScanning] = useState(false);

  const categories = useMemo(() => {
    const set = new Set(apps.map((a) => a.category));
    return ["All", ...Array.from(set).sort()];
  }, [apps]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((a) => {
      const catOk = category === "All" || a.category === category;
      const qOk =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.execPath.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [apps, search, category]);

  const handleAddCustom = async () => {
    const file = await openDialog({
      multiple: false,
      filters: [{ name: "Executable", extensions: ["exe", "bat", "cmd", "lnk"] }],
    });
    if (typeof file === "string") {
      const base = file.split(/[\\/]/).pop()?.replace(/\.[^.]+$/, "") || "Custom App";
      await api.addCustomApp({ name: base, execPath: file, category: "Custom" });
      await refreshApps(false);
    }
  };

  const handleRescan = async () => {
    setScanning(true);
    try {
      await refreshApps(true);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100">
            Applications ({apps.length})
          </h2>
          <p className="text-xs text-zinc-400">
            Discovered from Windows Start Menu & custom executables
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRescan}
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs text-zinc-200 flex items-center gap-1.5 border border-white/10"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${scanning ? "animate-spin" : ""}`} />
            Rescan
          </button>
          <button
            onClick={handleAddCustom}
            className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-xs text-white flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            Add .exe
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10">
          <Search className="w-3.5 h-3.5 text-zinc-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter installed applications..."
            className="flex-1 bg-transparent text-xs text-zinc-100 focus:outline-none"
          />
        </div>
        <div className="flex gap-1 overflow-x-auto">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap transition-colors ${
                category === cat
                  ? "bg-violet-600 text-white"
                  : "bg-white/[0.05] text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* App Grid */}
      <div className="grid grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto nx-scroll pr-1">
        {filtered.map((app) => (
          <div
            key={app.id}
            className="nx-glass rounded-xl p-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                {app.iconDataUrl ? (
                  <img
                    src={app.iconDataUrl}
                    alt={app.name}
                    className="w-6 h-6 object-contain"
                  />
                ) : (
                  <Terminal className="w-4 h-4 text-zinc-300" />
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-100 truncate">
                  {app.name}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {app.category}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => api.launchApp(app.id)}
                title="Launch"
                className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-emerald-500/20 text-zinc-300 hover:text-emerald-300"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => togglePinApp(app.id, !app.isPinned)}
                title={app.isPinned ? "Unpin from Dock" : "Pin to Dock"}
                className={`p-1.5 rounded-lg transition-colors ${
                  app.isPinned
                    ? "bg-violet-600/30 text-violet-300 hover:bg-red-500/20 hover:text-red-300"
                    : "bg-white/[0.06] text-zinc-400 hover:text-zinc-100"
                }`}
              >
                {app.isPinned ? (
                  <PinOff className="w-3.5 h-3.5" />
                ) : (
                  <Pin className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
