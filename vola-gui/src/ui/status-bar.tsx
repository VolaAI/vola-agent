// The bottom status bar: the sidebar toggle at its left, the connection and
// model, and a glance at the session and the libraries.

import { Text, View, token } from "nsh";

import {
  activeTitle,
  connection,
  contextPercent,
  messages,
  model,
  serverVersion,
  sidebarVisible,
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
        accessibilityLabel={sidebarVisible() ? "Hide sidebar" : "Show sidebar"}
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
      <Text class="text-xs text-muted-foreground">ctx {contextPercent()}%</Text>

      <View class="flex-1" style={{ minWidth: 0 }} />

      <Text class="text-xs text-muted-foreground truncate" style={{ maxWidth: 260 }}>
        {activeTitle()}
      </Text>
      <Text class="text-xs text-muted-foreground">·</Text>
      <Text class="text-xs text-muted-foreground">{messages().length} msg</Text>
      <Text class="text-xs text-muted-foreground">·</Text>
      <Text class="text-xs text-muted-foreground">{tools().length} tools</Text>
      <If when={serverVersion() !== ""}>
        <Text class="text-xs text-muted-foreground">· core {serverVersion()}</Text>
      </If>
    </View>
  );
}

function statusLabel(): string {
  switch (connection()) {
    case "open":
      return "connected";
    case "closed":
      return "disconnected";
    case "error":
      return "error";
    default:
      return "connecting";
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
