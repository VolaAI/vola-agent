// Themes: the base tokens (matching nsh.json) and the accent colors the app
// derives from the user's one theme color, for the light and dark appearances.

import { setTheme } from "nsh";

export interface AccentPreset {
  id: string;
  /** A translation key for the swatch's name. */
  label: string;
  color: string;
}

/** The preset theme colors the Appearance panel offers. */
export const ACCENTS: AccentPreset[] = [
  { id: "indigo", label: "appearance.color.indigo", color: "#4f46e5" },
  { id: "blue", label: "appearance.color.blue", color: "#2563eb" },
  { id: "emerald", label: "appearance.color.emerald", color: "#059669" },
  { id: "amber", label: "appearance.color.amber", color: "#d97706" },
  { id: "rose", label: "appearance.color.rose", color: "#e11d48" },
  { id: "violet", label: "appearance.color.violet", color: "#7c3aed" },
];

export const DEFAULT_COLOR = ACCENTS[0].color;

interface Rgb {
  r: number;
  g: number;
  b: number;
}

// The base theme, mirroring nsh.json: setTheme replaces the whole theme, so
// every token it defines is sent again.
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

export function parseHex(input: string): Rgb | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input.trim());
  if (!match) return null;
  let hex = match[1];
  if (hex.length === 3) {
    hex = hex
      .split("")
      .map((part) => part + part)
      .join("");
  }
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

function channel(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value)))
    .toString(16)
    .padStart(2, "0");
}

export function toHex({ r, g, b }: Rgb): string {
  return "#" + channel(r) + channel(g) + channel(b);
}

/** A `#rrggbb` color, or `fallback` when the text is no hex color. */
export function normalizeHex(input: string, fallback: string = DEFAULT_COLOR): string {
  const rgb = parseHex(input);
  return rgb ? toHex(rgb) : fallback;
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  const t = Math.min(1, Math.max(0, amount));
  return {
    r: from.r + (to.r - from.r) * t,
    g: from.g + (to.g - from.g) * t,
    b: from.b + (to.b - from.b) * t,
  };
}

function luminance({ r, g, b }: Rgb): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function foregroundFor(color: Rgb): string {
  return luminance(color) > 0.6 ? "#0b0b0b" : "#ffffff";
}

const WHITE: Rgb = { r: 255, g: 255, b: 255 };
const BLACK: Rgb = { r: 0, g: 0, b: 0 };

function accentVars(color: string, dark: boolean): Record<string, string> {
  const base = parseHex(color) ?? parseHex(DEFAULT_COLOR)!;
  const primary = dark ? mix(base, WHITE, 0.22) : base;
  const accent = dark ? mix(base, BLACK, 0.6) : mix(base, WHITE, 0.9);
  const accentForeground = dark ? mix(base, WHITE, 0.82) : mix(base, BLACK, 0.45);
  const ring = dark ? mix(base, WHITE, 0.4) : mix(base, WHITE, 0.12);
  const primaryHex = toHex(primary);
  const primaryForeground = foregroundFor(primary);
  return {
    primary: primaryHex,
    "primary-foreground": primaryForeground,
    ring: toHex(ring),
    accent: toHex(accent),
    "accent-foreground": toHex(accentForeground),
    "sidebar-primary": primaryHex,
    "sidebar-primary-foreground": primaryForeground,
    "sidebar-ring": toHex(ring),
  };
}

/** Applies the user's theme color to the light and dark appearances. */
export function applyThemeColor(color: string) {
  const hex = normalizeHex(color);
  setTheme({
    cssVars: {
      theme: { radius: "0.625rem" },
      light: { ...BASE_LIGHT, ...accentVars(hex, false) },
      dark: { ...BASE_DARK, ...accentVars(hex, true) },
    },
  });
}
