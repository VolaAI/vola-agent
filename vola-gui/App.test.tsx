import { expect, open, test } from "nsh/test";
import { token } from "nsh";
import { SettingsFile } from "vola-gui-native";
import { tr } from "./src/i18n";
import { parseJsonc, setLocaleChoice, setThemeColor } from "./src/settings";
import {
  connection,
  loadingSession,
  resumeSession,
  screen,
  sessionId,
  sessionsReady,
  sidebarVisible,
  toggleSidebar,
} from "./src/store";

test("waits for the session list before showing the shell", () => {
  sessionsReady.set(false);
  connection.set("idle");
  expect(screen()).toBe("connecting");
  connection.set("connecting");
  expect(screen()).toBe("connecting");
  // The socket opened, but its status (the session list) has not arrived.
  connection.set("open");
  expect(screen()).toBe("connecting");
  sessionsReady.set(true);
  expect(screen()).toBe("main");
  connection.set("closed");
  expect(screen()).toBe("connect");
  connection.set("error");
  expect(screen()).toBe("connect");
  sessionsReady.set(false);
});

test("marks a session as loading while it resumes", () => {
  sessionId.set(null);
  loadingSession.set(false);
  resumeSession(42);
  expect(loadingSession()).toBe(true);
  loadingSession.set(false);
});

test("toggles the sidebar from the status bar", () => {
  sidebarVisible.set(true);
  toggleSidebar();
  expect(sidebarVisible()).toBe(false);
  toggleSidebar();
  expect(sidebarVisible()).toBe(true);
});

test("switches the interface language", () => {
  setLocaleChoice("zh-CN");
  expect(tr("tab.skills")).toBe("技能");
  expect(tr("status.connected")).toBe("已连接");
  setLocaleChoice("en");
  expect(tr("tab.skills")).toBe("Skills");
  setLocaleChoice("system");
});

test("applies the chosen theme color", () => {
  setThemeColor("#2563eb");
  expect(token("primary")).toBe("#2563ebff");
  setThemeColor("#4f46e5");
  expect(token("primary")).toBe("#4f46e5ff");
});

test("parses JSONC settings", () => {
  const parsed = parseJsonc(`
    // the appearance
    {
      "appearance": { "mode": "dark", /* inline */ "color": "#2563eb" },
      "language": "ja",
      "tray": true,
    }
  `);
  expect(parsed).toEqual({
    appearance: { mode: "dark", color: "#2563eb" },
    language: "ja",
    tray: true,
  });
});

test("reads settings.json through the native bridge", () => {
  const file = new SettingsFile();
  const text = file.read();
  file.dispose();
  expect(text).toContain('"appearance"');
  expect(text).toContain('"tray"');
});

test("shows the connection screen when no core is reachable", async () => {
  const app = await open("./App.tsx");
  // The app reaches the default core on start; with none running it falls
  // back to the connection dialog.
  await app.waitFor("text:Connect");
  const texts = app.texts();
  expect(texts).toContain("Vola");
  expect(texts).toContain("Connect");
  expect(texts).toContain("Start core");
});

test("restores the saved language on start", async () => {
  const app = await open("./App.tsx", {
    storage: { "vola.settings": JSON.stringify({ language: "zh-CN" }) },
  });
  await app.waitFor("text:连接");
  const texts = app.texts();
  expect(texts).toContain("连接");
  expect(texts).toContain("启动核心");
});
