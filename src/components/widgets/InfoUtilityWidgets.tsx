import React, { useEffect, useState } from "react";
import { readText, writeText } from "@tauri-apps/plugin-clipboard-manager";
import { ChevronLeft, ChevronRight, Copy, ExternalLink, File, Folder, RefreshCw } from "lucide-react";
import { api, FileSearchResult } from "../../services/api";

export const CalendarWidget: React.FC = () => {
  const [cursor, setCursor] = useState(() => new Date());
  const today = new Date();

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const days: (number | null)[] = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-200">
          {cursor.toLocaleDateString([], { month: "long", year: "numeric" })}
        </span>
        <div className="flex gap-1">
          <button
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-0.5 rounded hover:bg-white/10 text-zinc-400"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-0.5 rounded hover:bg-white/10 text-zinc-400"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] text-zinc-500">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <div key={i}>{d}</div>
        ))}
        {days.map((d, idx) => {
          const isToday =
            d === today.getDate() &&
            month === today.getMonth() &&
            year === today.getFullYear();
          return (
            <div
              key={idx}
              className={`py-0.5 rounded ${
                isToday
                  ? "bg-violet-600 text-white font-semibold"
                  : d
                    ? "text-zinc-300"
                    : ""
              }`}
            >
              {d ?? ""}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ClipboardWidget: React.FC = () => {
  const [history, setHistory] = useState<string[]>([]);

  const readClip = async () => {
    try {
      const txt = await readText();
      if (txt && txt.trim()) {
        setHistory((prev) => [txt, ...prev.filter((x) => x !== txt)].slice(0, 5));
      }
    } catch {
      // clipboard empty or non-text
    }
  };

  useEffect(() => {
    readClip();
    const id = window.setInterval(readClip, 3000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center text-[10px] text-zinc-400">
        <span>Recent text clips</span>
        <button onClick={readClip} className="hover:text-zinc-200">
          <RefreshCw className="w-3 h-3" />
        </button>
      </div>
      {history.length === 0 ? (
        <div className="text-xs text-zinc-500 py-3">Copy text to see clips here.</div>
      ) : (
        <div className="space-y-1 max-h-24 overflow-y-auto nx-scroll">
          {history.map((item, i) => (
            <button
              key={i}
              onClick={() => writeText(item)}
              className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-left text-[11px] text-zinc-200"
            >
              <span className="truncate">{item}</span>
              <Copy className="w-3 h-3 shrink-0 text-zinc-400" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const RecentDownloadsWidget: React.FC = () => {
  const [files, setFiles] = useState<FileSearchResult[]>([]);

  const load = async () => {
    const res = await api.listRecentDownloads(6);
    setFiles(res);
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-1 max-h-28 overflow-y-auto nx-scroll">
      {files.length === 0 ? (
        <div className="text-xs text-zinc-500">No recent downloads found.</div>
      ) : (
        files.map((f) => (
          <button
            key={f.path}
            onClick={() => api.launchPath("explorer.exe", `/select,"${f.path}"`)}
            className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded-lg hover:bg-white/[0.06] text-left text-[11px] text-zinc-200 group"
          >
            <div className="flex items-center gap-2 min-w-0">
              {f.isDir ? (
                <Folder className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <File className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              )}
              <span className="truncate">{f.name}</span>
            </div>
            <ExternalLink className="w-3 h-3 text-zinc-500 opacity-0 group-hover:opacity-100 shrink-0" />
          </button>
        ))
      )}
    </div>
  );
};
