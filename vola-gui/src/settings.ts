// The GUI's settings: appearance, language and the tray preference.
//
// They are kept in `settings.json` (JSONC) next to the app, read and written
// through the Rust extension because nsh's file system access is capability
// scoped; local storage mirrors them so the headless tests (and platforms
// without a file) keep working without touching a file.

import { Storage, platform, setColorScheme, signal } from "nsh";
import { SettingsFile } from "vola-gui-native";

import { DEFAULT_COLOR, applyThemeColor, normalizeHex } from "./appearance";
import { applyLocale, isLocaleChoice, type LocaleChoice } from "./i18n";

export type AppearanceMode = "system" | "light" | "dark";

export interface GuiSettings {
  appearance: {
    mode: AppearanceMode;
    color: string;
  };
  language: LocaleChoice;
  tray: boolean;
  network: {
    proxy: string;
  };
}

interface SettingsPatch {
  appearance?: {
    mode?: AppearanceMode;
    color?: string;
  };
  language?: LocaleChoice;
  tray?: boolean;
  network?: {
    proxy?: string;
  };
}

export const DEFAULT_SETTINGS: GuiSettings = {
  appearance: { mode: "system", color: DEFAULT_COLOR },
  language: "system",
  tray: true,
  network: { proxy: "" },
};

// ---------- live state ----------

export const appearanceMode = signal<AppearanceMode>("system");
/** The theme color; the dark appearance derives its own shade from it. */
export const themeColor = signal(DEFAULT_COLOR);
export const localeChoice = signal<LocaleChoice>("system");
/** Keep running in the notification area when the window closes. */
export const stayInTray = signal(true);
/** The proxy the core is started with, e.g. `http://127.0.0.1:7890`. */
export const networkProxy = signal("");

// ---------- setters ----------

export function setAppearanceMode(mode: AppearanceMode) {
  appearanceMode.set(mode);
  setColorScheme(mode);
  persist();
}

export function setThemeColor(color: string) {
  const hex = normalizeHex(color);
  themeColor.set(hex);
  applyThemeColor(hex);
  persist();
}

export function setLocaleChoice(choice: LocaleChoice) {
  localeChoice.set(choice);
  applyLocale(choice);
  persist();
}

export function setStayInTray(enabled: boolean) {
  stayInTray.set(enabled);
  persist();
}

export function setNetworkProxy(proxy: string) {
  networkProxy.set(proxy.trim());
  persist();
}

// ---------- startup ----------

/** Applies the saved settings; local storage first, then `settings.json` on
 * the desktops, where the file is the source of truth. */
export function initSettings() {
  void (async () => {
    const stored = await readStored();
    let settings = mergeSettings(DEFAULT_SETTINGS, stored ?? {});
    const fromFile = readFileSettings();
    if (fromFile) settings = mergeSettings(settings, fromFile);
    applySettings(settings);
  })().catch(() => {
    applySettings(DEFAULT_SETTINGS);
  });
}

function applySettings(settings: GuiSettings) {
  appearanceMode.set(settings.appearance.mode);
  setColorScheme(settings.appearance.mode);
  themeColor.set(settings.appearance.color);
  applyThemeColor(settings.appearance.color);
  localeChoice.set(settings.language);
  applyLocale(settings.language);
  stayInTray.set(settings.tray);
  networkProxy.set(settings.network.proxy);
}

function currentSettings(): GuiSettings {
  return {
    appearance: {
      mode: appearanceMode(),
      color: themeColor(),
    },
    language: localeChoice(),
    tray: stayInTray(),
    network: { proxy: networkProxy() },
  };
}

// ---------- persistence ----------

const STORAGE_KEY = "vola.settings";

function persist() {
  const settings = currentSettings();
  void Storage.setItem(STORAGE_KEY, JSON.stringify(settings)).catch(() => {});
  writeFileSettings(settings);
}

async function readStored(): Promise<SettingsPatch | null> {
  try {
    const raw = await Storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeSettings(parseJsonc(raw));
  } catch {
    return null;
  }
}

function file(): SettingsFile | null {
  if (!platform.desktop) return null;
  try {
    return new SettingsFile();
  } catch {
    return null;
  }
}

function readFileSettings(): SettingsPatch | null {
  const settingsFile = file();
  if (!settingsFile) return null;
  try {
    const text = settingsFile.read();
    if (!text.trim()) return null;
    return normalizeSettings(parseJsonc(text));
  } catch {
    return null;
  }
}

function writeFileSettings(settings: GuiSettings) {
  const settingsFile = file();
  if (!settingsFile) return;
  try {
    settingsFile.write(serializeSettings(settings));
  } catch {
    // A read-only install (or a host without the file) keeps local storage only.
  }
}

function serializeSettings(settings: GuiSettings): string {
  return (
    "// Vola GUI settings (JSONC: comments and trailing commas are allowed).\n" +
    JSON.stringify(settings, null, 2) +
    "\n"
  );
}

// ---------- parsing ----------

/** Parses JSON with `//` and `/* … *\/` comments and trailing commas. */
export function parseJsonc(text: string): unknown {
  const source = text.replace(/^\uFEFF/, "");
  let out = "";
  let inString = false;
  let escaped = false;
  let index = 0;
  while (index < source.length) {
    const char = source[index];
    if (inString) {
      out += char;
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      index += 1;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      index += 1;
      continue;
    }
    if (char === "/" && source[index + 1] === "/") {
      while (index < source.length && source[index] !== "\n") index += 1;
      continue;
    }
    if (char === "/" && source[index + 1] === "*") {
      index += 2;
      while (index < source.length && !(source[index] === "*" && source[index + 1] === "/")) {
        index += 1;
      }
      index += 2;
      continue;
    }
    out += char;
    index += 1;
  }
  out = out.replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(out);
}

function normalizeSettings(value: unknown): SettingsPatch {
  if (!value || typeof value !== "object") return {};
  const source = value as Record<string, unknown>;
  const result: SettingsPatch = {};
  const appearance = source.appearance;
  if (appearance && typeof appearance === "object") {
    const raw = appearance as Record<string, unknown>;
    const patch: { mode?: AppearanceMode; color?: string } = {};
    if (raw.mode === "light" || raw.mode === "dark" || raw.mode === "system") {
      patch.mode = raw.mode;
    }
    if (typeof raw.color === "string") {
      patch.color = normalizeHex(raw.color, DEFAULT_COLOR);
    }
    if (patch.mode !== undefined || patch.color !== undefined) {
      result.appearance = patch;
    }
  }
  if (isLocaleChoice(source.language)) result.language = source.language;
  if (typeof source.tray === "boolean") result.tray = source.tray;
  const network = source.network;
  if (network && typeof network === "object") {
    const raw = network as Record<string, unknown>;
    if (typeof raw.proxy === "string") {
      result.network = { proxy: raw.proxy.trim() };
    }
  }
  return result;
}

function mergeSettings(base: GuiSettings, patch: SettingsPatch): GuiSettings {
  return {
    appearance: {
      mode: patch.appearance?.mode ?? base.appearance.mode,
      color: patch.appearance?.color ?? base.appearance.color,
    },
    language: patch.language ?? base.language,
    tray: patch.tray ?? base.tray,
    network: {
      proxy: patch.network?.proxy ?? base.network.proxy,
    },
  };
}
