// The GUI root: the title bar plus the connecting, connection and chat screens.

import { View, effect, untracked } from "nsh";

import { initAppearance } from "../appearance";
import { initLocale } from "../i18n";
import { bootstrap, screen } from "../store";
import { ConnectScreen, ConnectingScreen } from "./screens";
import { Shell } from "./shell";
import { TitleBar } from "./title-bar";

export function App() {
  effect(() => {
    // Reach the default core once, so a running server skips the dialog, and
    // bring back the saved appearance and language.
    untracked(() => {
      bootstrap();
      initLocale();
      initAppearance();
    });
  });
  return (
    <View class="flex-1 flex-col bg-background text-foreground">
      <TitleBar />
      <If when={screen() === "main"}>
        <Shell />
      </If>
      <If when={screen() === "connecting"}>
        <ConnectingScreen />
      </If>
      <If when={screen() === "connect"}>
        <ConnectScreen />
      </If>
    </View>
  );
}
