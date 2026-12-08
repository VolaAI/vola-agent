import { expect, open, test } from "nsh/test";
import {
  connection,
  loadingSession,
  resumeSession,
  screen,
  sessionId,
  sidebarVisible,
  toggleSidebar,
} from "./src/store";

test("shows the connecting screen until the core answers", () => {
  connection.set("idle");
  expect(screen()).toBe("connecting");
  connection.set("connecting");
  expect(screen()).toBe("connecting");
  connection.set("open");
  expect(screen()).toBe("main");
  connection.set("closed");
  expect(screen()).toBe("connect");
  connection.set("error");
  expect(screen()).toBe("connect");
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
