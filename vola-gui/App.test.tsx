import { expect, open, test } from "nsh/test";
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
