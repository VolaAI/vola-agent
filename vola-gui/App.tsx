import { effect, mount } from "nsh";
import { Application, Tray, Window } from "nsh/desktop";

import { tr } from "./src/i18n";
import { stayInTray } from "./src/settings";
import { App } from "./src/ui";

function showWindow() {
  const window = Window.get("main");
  window?.show();
  window?.focus();
}

function closeMainWindow() {
  if (stayInTray()) {
    // Stay in the notification area instead of quitting.
    Window.get("main")?.hide();
  } else {
    Application.quit();
  }
}

mount(() => {
  // Keep the tray icon in step with the preference. While it is on, closing
  // the window hides it and the app keeps running; the tray icon brings it
  // back.
  effect(() => {
    if (!stayInTray()) {
      Tray.set(null);
      Application.setQuitMode("platform");
      return;
    }
    Tray.set({
      tooltip: "Vola",
      menu: [
        { label: tr("tray.show"), onSelect: showWindow },
        { type: "separator" },
        { label: tr("tray.quit"), onSelect: () => Application.quit() },
      ],
      onClick: showWindow,
    });
    Application.setQuitMode("explicit");
    return () => {
      Tray.set(null);
      Application.setQuitMode("platform");
    };
  });

  return (
    <Window
      id="main"
      defaultPosition="center"
      restoreBounds
      frame="none"
      titleBar={{ style: "hidden" }}
      closeOnPress={false}
      onClosePress={closeMainWindow}
    >
      <App />
    </Window>
  );
});
