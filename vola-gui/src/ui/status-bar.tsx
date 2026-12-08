// The bottom status bar: the sidebar toggle at its left, the connection and
// model, and a glance at the session and the libraries.

import { Text, View, token } from "nsh";

import { tr } from "../i18n";
import {
  activeTitle,
  commandOpen,
  connection,
  contextPercent,
  messages,
  model,
  serverVersion,
  sidebarVisible,
  toggleCommandLine,
  toggleSidebar,
  tools,
} from "../store";

export function StatusBar() {
  return (
    <View
      class="flex-row items-center gap-3 border-t border-border bg-sidebar px-3"
      style={{ height: 26 }}
    >
      <View
        class="rounded items-center justify-center"
        style={{ width: 22, height: 20 }}
        accessibilityLabel={sidebarVisible() ? tr("status.hideSidebar") : tr("status.showSidebar")}
        classList={{ "bg-sidebar-accent": !sidebarVisible() }}
        hoverStyle={{ backgroundColor: token("sidebar-accent") }}
        activeStyle={{ opacity: 0.8 }}
        onPress={toggleSidebar}
      >
        <Text class="text-sm text-muted-foreground">◧</Text>
      </View>

      <View class="flex-row items-center gap-1.5">
        <View
          class="rounded-full"
          style={{ width: 7, height: 7, backgroundColor: statusColor() }}
        />
        <Text class="text-xs text-muted-foreground">{statusLabel()}</Text>
      </View>

      <Text class="text-xs text-muted-foreground">·</Text>
      <Text class="text-xs text-muted-foreground truncate">{model()}</Text>
      <Text class="text-xs text-muted-foreground">·</Text>
      <Text class="text-xs text-muted-foreground">
        {tr("status.ctx")} {contextPercent()}%
      </Text>

      <View class="flex-1" style={{ minWidth: 0 }} />

      <Text class="text-xs text-muted-foreground truncate" style={{ maxWidth: 260 }}>
        {activeTitle()}
      </Text>
      <Text class="text-xs text-muted-foreground">·</Text>
      <Text class="text-xs text-muted-foreground">
        {messages().length} {tr("status.msg")}
      </Text>
      <Text class="text-xs text-muted-foreground">·</Text>
      <Text class="text-xs text-muted-foreground">
        {tools().length} {tr("status.tools")}
      </Text>
      <If when={serverVersion() !== ""}>
        <Text class="text-xs text-muted-foreground">
          · {tr("status.core")} {serverVersion()}
        </Text>
      </If>
      <View
        class="rounded items-center justify-center px-1"
        style={{ height: 20 }}
        accessibilityLabel={commandOpen() ? tr("command.hide") : tr("command.show")}
        classList={{ "bg-sidebar-accent": commandOpen() }}
        hoverStyle={{ backgroundColor: token("sidebar-accent") }}
        activeStyle={{ opacity: 0.8 }}
        onPress={toggleCommandLine}
        testID="command-toggle"
      >
        <Text class="text-xs font-mono text-muted-foreground">{`>_`}</Text>
      </View>
    </View>
  );
}

function statusLabel(): string {
  switch (connection()) {
    case "open":
      return tr("status.connected");
    case "closed":
      return tr("status.disconnected");
    case "error":
      return tr("status.error");
    default:
      return tr("status.connecting");
  }
}

function statusColor(): string {
  switch (connection()) {
    case "open":
      return "#22c55e";
    case "error":
    case "closed":
      return "#ef4444";
    default:
      return token("muted-foreground");
  }
}
