import React, { useEffect, useMemo, useRef, useState } from "react";
import { Calculator, File, Folder, Globe, Layers, Search, Settings, Terminal } from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";
import { useDockStore } from "../../stores/useDockStore";
import { api, FileSearchResult } from "../../services/api";

interface LauncherItem {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ReactNode;
  onExecute: () => Promise<void>;
}

function tryEvaluateMath(expr: string): string | null {
  const cleaned = expr.trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(cleaned)) return null;
  if (!/[+\-*/%]/.test(cleaned)) return null;
  try {
    // Safe recursive-descent arithmetic evaluator (no eval/Function)
    const tokens = cleaned.match(/(\d+\.?\d*|\.\d+|[+\-*/()%])/g);
    if (!tokens) return null;
    let pos = 0;

    const parseExpr = (): number => {
      let left = parseTerm();
      while (tokens[pos] === "+" || tokens[pos] === "-") {
        const op = tokens[pos++];
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parseFactor();
      while (tokens[pos] === "*" || tokens[pos] === "/" || tokens[pos] === "%") {
        const op = tokens[pos++];
        const right = parseFactor();
        if (op === "*") left *= right;
        else if (op === "/") left = right === 0 ? NaN : left / right;
        else left %= right;
      }
      return left;
    };

    const parseFactor = (): number => {
      if (tokens[pos] === "-") {
        pos++;
        return -parseFactor();
      }
      if (tokens[pos] === "(") {
        pos++;
        const v = parseExpr();
        if (tokens[pos] === ")") pos++;
        return v;
      }
      const num = Number(tokens[pos++]);
      return num;
    };

    const result = parseExpr();
    if (pos !== tokens.length || !Number.isFinite(result)) return null;
    return Number.isInteger(result) ? String(result) : result.toFixed(4).replace(/\.?0+$/, "");
  } catch {
    return null;
  }
}

const WINDOWS_SHORTCUTS = [
  { name: "Windows Settings", uri: "ms-settings:", desc: "System & personalization" },
  { name: "Display Settings", uri: "ms-settings:display", desc: "Monitors & resolution" },
  { name: "Network & Internet", uri: "ms-settings:network", desc: "Wi-Fi & Ethernet" },
  { name: "Bluetooth & Devices", uri: "ms-settings:bluetooth", desc: "Connected devices" },
  { name: "Installed Apps", uri: "ms-settings:appsfeatures", desc: "Apps & features" },
];

export const QuickLauncher: React.FC = () => {
  const { apps, profiles, switchProfile } = useDockStore();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fileResults, setFileResults] = useState<FileSearchResult[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const unlisten = listen("launcher:opened", () => {
      setQuery("");
      setSelectedIndex(0);
      setFileResults([]);
      setTimeout(() => inputRef.current?.focus(), 30);
    });
    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || tryEvaluateMath(q) !== null) {
      setFileResults([]);
      return;
    }
    const t = window.setTimeout(async () => {
      const files = await api.searchUserFiles(q, 6);
      setFileResults(files);
    }, 180);
    return () => window.clearTimeout(t);
  }, [query]);

  const items: LauncherItem[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list: LauncherItem[] = [];

    // 1. Math calculator
    const mathAns = tryEvaluateMath(query);
    if (mathAns !== null) {
      list.push({
        id: "calc-result",
        title: `= ${mathAns}`,
        subtitle: `Copy result "${mathAns}" to clipboard`,
        badge: "Calculator",
        icon: <Calculator className="w-4 h-4 text-cyan-400" />,
        onExecute: async () => {
          await writeText(mathAns);
          await api.hideLauncherWindow();
        },
      });
    }

    // 2. Applications
    const matchedApps = (
      q
        ? apps.filter(
            (a) =>
              a.name.toLowerCase().includes(q) ||
              a.category.toLowerCase().includes(q),
          )
        : [...apps].sort((a, b) => b.launchCount - a.launchCount)
    ).slice(0, 7);

    for (const app of matchedApps) {
      list.push({
        id: `app-${app.id}`,
        title: app.name,
        subtitle: app.execPath,
        badge: app.category,
        icon: app.iconDataUrl ? (
          <img src={app.iconDataUrl} alt="" className="w-5 h-5 object-contain" />
        ) : (
          <Terminal className="w-4 h-4 text-zinc-300" />
        ),
        onExecute: async () => {
          await api.launchApp(app.id);
          await api.hideLauncherWindow();
        },
      });
    }

    // 3. Windows Settings shortcuts
    if (q.includes("set") || q.includes("win") || q.includes("disp") || q.includes("net") || q.includes("blue")) {
      for (const s of WINDOWS_SHORTCUTS) {
        if (s.name.toLowerCase().includes(q) || q.includes("settings")) {
          list.push({
            id: `win-${s.uri}`,
            title: s.name,
            subtitle: s.desc,
            badge: "Windows",
            icon: <Settings className="w-4 h-4 text-violet-400" />,
            onExecute: async () => {
              await api.launchPath(s.uri);
              await api.hideLauncherWindow();
            },
          });
        }
      }
    }

    // 4. Profiles
    for (const p of profiles) {
      if (!q || p.name.toLowerCase().includes(q) || q.includes("profile")) {
        list.push({
          id: `prof-${p.id}`,
          title: `Switch to ${p.name}`,
          subtitle: p.description,
          badge: "Profile",
          icon: <Layers className="w-4 h-4 text-amber-400" />,
          onExecute: async () => {
            await switchProfile(p.id);
            await api.hideLauncherWindow();
          },
        });
      }
    }

    // 5. Files & Folders
    for (const f of fileResults) {
      list.push({
        id: `file-${f.path}`,
        title: f.name,
        subtitle: f.path,
        badge: f.isDir ? "Folder" : "File",
        icon: f.isDir ? (
          <Folder className="w-4 h-4 text-amber-400" />
        ) : (
          <File className="w-4 h-4 text-cyan-400" />
        ),
        onExecute: async () => {
          await api.launchPath("explorer.exe", `/select,"${f.path}"`);
          await api.hideLauncherWindow();
        },
      });
    }

    // 6. Web Search fallback
    if (q.length >= 2 && mathAns === null) {
      list.push({
        id: "web-search",
        title: `Search Web for "${query.trim()}"`,
        subtitle: "Open default browser",
        badge: "Web",
        icon: <Globe className="w-4 h-4 text-emerald-400" />,
        onExecute: async () => {
          await openUrl(`https://www.google.com/search?q=${encodeURIComponent(query.trim())}`);
          await api.hideLauncherWindow();
        },
      });
    }

    return list;
  }, [query, apps, profiles, fileResults, switchProfile]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length]);

  const handleKeyDown = async (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      await api.hideLauncherWindow();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (items.length ? (i + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) =>
        items.length ? (i - 1 + items.length) % items.length : 0,
      );
    } else if (e.key === "Enter" && items[selectedIndex]) {
      e.preventDefault();
      await items[selectedIndex].onExecute();
    }
  };

  return (
    <div className="w-full h-full p-3 flex items-start justify-center">
      <div
        onKeyDown={handleKeyDown}
        className="w-full h-full nx-glass-heavy rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
          <Search className="w-5 h-5 text-violet-400 shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search apps, files, math (150 * 4), settings, or web..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <kbd className="text-[10px] px-2 py-0.5 rounded bg-white/10 text-zinc-400">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto nx-scroll p-2 space-y-1">
          {items.map((item, idx) => {
            const active = idx === selectedIndex;
            return (
              <button
                key={item.id}
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={() => item.onExecute()}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                  active ? "bg-violet-600/25 border border-violet-500/40" : "hover:bg-white/[0.05] border border-transparent"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                    {item.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-zinc-100 truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {item.subtitle}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/[0.07] text-zinc-300 shrink-0">
                  {item.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between text-[11px] text-zinc-500">
          <span>↑↓ Navigate • ↵ Launch • Esc Close</span>
          <span>NEXDOCK Quick Launcher</span>
        </div>
      </div>
    </div>
  );
};
