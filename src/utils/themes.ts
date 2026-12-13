import { ThemeId } from "../types";

export interface ThemeTokens {
  id: ThemeId;
  name: string;
  isLight: boolean;
  bg: string;
  surface: string;
  surfaceSecondary: string;
  text: string;
  textSecondary: string;
  border: string;
  accent: string;
  accentSecondary: string;
}

export const THEMES: Record<ThemeId, ThemeTokens> = {
  midnight: {
    id: "midnight",
    name: "Midnight",
    isLight: false,
    bg: "#09090B",
    surface: "rgba(24, 24, 27, 0.80)",
    surfaceSecondary: "rgba(39, 39, 42, 0.72)",
    text: "#FAFAFA",
    textSecondary: "#A1A1AA",
    border: "rgba(255, 255, 255, 0.10)",
    accent: "#8B5CF6",
    accentSecondary: "#06B6D4",
  },
  obsidian: {
    id: "obsidian",
    name: "Obsidian",
    isLight: false,
    bg: "#050507",
    surface: "rgba(16, 16, 20, 0.86)",
    surfaceSecondary: "rgba(28, 28, 34, 0.78)",
    text: "#F4F4F5",
    textSecondary: "#9CA3AF",
    border: "rgba(255, 255, 255, 0.08)",
    accent: "#6366F1",
    accentSecondary: "#22D3EE",
  },
  frost: {
    id: "frost",
    name: "Frost",
    isLight: false,
    bg: "#0F172A",
    surface: "rgba(30, 41, 59, 0.74)",
    surfaceSecondary: "rgba(51, 65, 85, 0.65)",
    text: "#F8FAFC",
    textSecondary: "#94A3B8",
    border: "rgba(148, 163, 184, 0.20)",
    accent: "#38BDF8",
    accentSecondary: "#818CF8",
  },
  "violet-glass": {
    id: "violet-glass",
    name: "Violet Glass",
    isLight: false,
    bg: "#120B1E",
    surface: "rgba(30, 20, 48, 0.76)",
    surfaceSecondary: "rgba(49, 33, 79, 0.68)",
    text: "#FAF5FF",
    textSecondary: "#C4B5FD",
    border: "rgba(196, 181, 253, 0.16)",
    accent: "#A855F7",
    accentSecondary: "#EC4899",
  },
  "minimal-light": {
    id: "minimal-light",
    name: "Minimal Light",
    isLight: true,
    bg: "#F4F4F5",
    surface: "rgba(255, 255, 255, 0.82)",
    surfaceSecondary: "rgba(228, 228, 231, 0.78)",
    text: "#09090B",
    textSecondary: "#52525B",
    border: "rgba(0, 0, 0, 0.10)",
    accent: "#7C3AED",
    accentSecondary: "#0891B2",
  },
};

export function applyThemeToDocument(themeId: ThemeId, accentOverride?: string) {
  const t = THEMES[themeId] ?? THEMES.midnight;
  const root = document.documentElement;
  root.style.setProperty("--nx-bg", t.bg);
  root.style.setProperty("--nx-surface", t.surface);
  root.style.setProperty("--nx-surface-secondary", t.surfaceSecondary);
  root.style.setProperty("--nx-text", t.text);
  root.style.setProperty("--nx-text-secondary", t.textSecondary);
  root.style.setProperty("--nx-border", t.border);
  root.style.setProperty("--nx-accent", accentOverride || t.accent);
  root.style.setProperty("--nx-accent-secondary", t.accentSecondary);
}
