// Appearance: the light and dark theme color, the color scheme mode, and the
// palettes both are built from. Choices live in local storage and are applied
// at startup, before the user opens Settings.

import { Storage, setColorScheme, setTheme, signal } from "nsh";

export type AppearanceMode = "system" | "light" | "dark";

interface AccentColors {
  primary: string;
  primaryForeground: string;
  ring: string;
  accent: string;
  accentForeground: string;
}

export interface AccentPreset {
  id: string;
  /** A translation key for the swatch's name. */
  label: string;
  light: AccentColors;
  dark: AccentColors;
}

// The app's token values, matching nsh.json's theme: setTheme replaces the
// whole theme, so every token the base theme defines is sent again.
const BASE_LIGHT: Record<string, string> = {
  background: "#ffffff",
  foreground: "#18181b",
  card: "#ffffff",
  "card-foreground": "#18181b",
  popover: "#ffffff",
  "popover-foreground": "#18181b",
  primary: "#4f46e5",
  "primary-foreground": "#ffffff",
  secondary: "#f4f4f5",
  "secondary-foreground": "#18181b",
  muted: "#f4f4f5",
  "muted-foreground": "#71717a",
  accent: "#eef2ff",
  "accent-foreground": "#312e81",
  destructive: "#dc2626",
  border: "#e4e4e7",
  input: "#e4e4e7",
  ring: "#6366f1",
  sidebar: "#fafafa",
  "sidebar-foreground": "#18181b",
  "sidebar-border": "#e4e4e7",
  "sidebar-accent": "#f4f4f5",
  "sidebar-accent-foreground": "#18181b",
  "sidebar-primary": "#4f46e5",
  "sidebar-primary-foreground": "#ffffff",
  "sidebar-ring": "#6366f1",
};

const BASE_DARK: Record<string, string> = {
  background: "#09090b",
  foreground: "#fafafa",
  card: "#18181b",
  "card-foreground": "#fafafa",
  popover: "#18181b",
  "popover-foreground": "#fafafa",
  primary: "#6366f1",
  "primary-foreground": "#ffffff",
  secondary: "#27272a",
  "secondary-foreground": "#fafafa",
  muted: "#27272a",
  "muted-foreground": "#a1a1aa",
  accent: "#312e81",
  "accent-foreground": "#e0e7ff",
  destructive: "#ef4444",
  border: "#27272a",
  input: "#27272a",
  ring: "#818cf8",
  sidebar: "#0b0b0d",
  "sidebar-foreground": "#fafafa",
  "sidebar-border": "#27272a",
  "sidebar-accent": "#27272a",
  "sidebar-accent-foreground": "#fafafa",
  "sidebar-primary": "#6366f1",
  "sidebar-primary-foreground": "#ffffff",
  "sidebar-ring": "#818cf8",
};

export const ACCENTS: AccentPreset[] = [
  {
    id: "indigo",
    label: "appearance.color.indigo",
    light: {
      primary: "#4f46e5",
      primaryForeground: "#ffffff",
      ring: "#6366f1",
      accent: "#eef2ff",
      accentForeground: "#312e81",
    },
    dark: {
      primary: "#6366f1",
      primaryForeground: "#ffffff",
      ring: "#818cf8",
      accent: "#312e81",
      accentForeground: "#e0e7ff",
    },
  },
  {
    id: "blue",
    label: "appearance.color.blue",
    light: {
      primary: "#2563eb",
      primaryForeground: "#ffffff",
      ring: "#3b82f6",
      accent: "#eff6ff",
      accentForeground: "#1e3a8a",
    },
    dark: {
      primary: "#3b82f6",
      primaryForeground: "#ffffff",
      ring: "#60a5fa",
      accent: "#1e3a8a",
      accentForeground: "#dbeafe",
    },
  },
  {
    id: "emerald",
    label: "appearance.color.emerald",
    light: {
      primary: "#059669",
      primaryForeground: "#ffffff",
      ring: "#10b981",
      accent: "#ecfdf5",
      accentForeground: "#064e3b",
    },
    dark: {
      primary: "#10b981",
      primaryForeground: "#052e16",
      ring: "#34d399",
      accent: "#064e3b",
      accentForeground: "#d1fae5",
    },
  },
  {
    id: "amber",
    label: "appearance.color.amber",
    light: {
      primary: "#d97706",
      primaryForeground: "#ffffff",
      ring: "#f59e0b",
      accent: "#fffbeb",
      accentForeground: "#78350f",
    },
    dark: {
      primary: "#f59e0b",
      primaryForeground: "#451a03",
      ring: "#fbbf24",
      accent: "#78350f",
      accentForeground: "#fef3c7",
    },
  },
  {
    id: "rose",
    label: "appearance.color.rose",
    light: {
      primary: "#e11d48",
      primaryForeground: "#ffffff",
      ring: "#f43f5e",
      accent: "#fff1f2",
      accentForeground: "#881337",
    },
    dark: {
      primary: "#fb7185",
      primaryForeground: "#4c0519",
      ring: "#fda4af",
      accent: "#881337",
      accentForeground: "#ffe4e6",
    },
  },
  {
    id: "violet",
    label: "appearance.color.violet",
    light: {
      primary: "#7c3aed",
      primaryForeground: "#ffffff",
      ring: "#8b5cf6",
      accent: "#f5f3ff",
      accentForeground: "#4c1d95",
    },
    dark: {
      primary: "#a78bfa",
      primaryForeground: "#2e1065",
      ring: "#c4b5fd",
      accent: "#4c1d95",
      accentForeground: "#ede9fe",
    },
  },
];

const MODE_KEY = "vola.appearance.mode";
const LIGHT_KEY = "vola.appearance.light";
const DARK_KEY = "vola.appearance.dark";

export const appearanceMode = signal<AppearanceMode>("system");
export const lightAccent = signal("indigo");
export const darkAccent = signal("indigo");

function preset(id: string): AccentPreset {
  return ACCENTS.find((entry) => entry.id === id) ?? ACCENTS[0];
}

function accentVars(colors: AccentColors): Record<string, string> {
  return {
    primary: colors.primary,
    "primary-foreground": colors.primaryForeground,
    ring: colors.ring,
    accent: colors.accent,
    "accent-foreground": colors.accentForeground,
    "sidebar-primary": colors.primary,
    "sidebar-primary-foreground": colors.primaryForeground,
    "sidebar-ring": colors.ring,
  };
}

/** Applies the chosen light and dark accents over the base tokens. */
export function applyTheme() {
  setTheme({
    cssVars: {
      theme: { radius: "0.625rem" },
      light: { ...BASE_LIGHT, ...accentVars(preset(lightAccent()).light) },
      dark: { ...BASE_DARK, ...accentVars(preset(darkAccent()).dark) },
    },
  });
}

export function setAppearanceMode(mode: AppearanceMode) {
  appearanceMode.set(mode);
  setColorScheme(mode);
  void Storage.setItem(MODE_KEY, mode).catch(() => {});
}

export function setLightAccent(id: string) {
  lightAccent.set(id);
  applyTheme();
  void Storage.setItem(LIGHT_KEY, id).catch(() => {});
}

export function setDarkAccent(id: string) {
  darkAccent.set(id);
  applyTheme();
  void Storage.setItem(DARK_KEY, id).catch(() => {});
}

export function initAppearance() {
  void Promise.all([
    Storage.getItem(MODE_KEY),
    Storage.getItem(LIGHT_KEY),
    Storage.getItem(DARK_KEY),
  ])
    .then(([mode, light, dark]) => {
      if (mode === "system" || mode === "light" || mode === "dark") {
        appearanceMode.set(mode);
        setColorScheme(mode);
      }
      if (light !== null && ACCENTS.some((entry) => entry.id === light)) {
        lightAccent.set(light);
      }
      if (dark !== null && ACCENTS.some((entry) => entry.id === dark)) {
        darkAccent.set(dark);
      }
      applyTheme();
    })
    .catch(() => {});
}
