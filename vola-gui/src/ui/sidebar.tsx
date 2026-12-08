// The session sidebar: new chat, the session list and the settings gear.

import { Scroll, Text, View, createMotion, token } from "nsh";
import { Menu, MenuItem, MenuSeparator } from "nsh/base";
import { Menu as DesktopMenu, type MenuItem as DesktopMenuItem } from "nsh/desktop";

import type { SessionRow } from "../protocol";
import { tr } from "../i18n";
import {
  deleteSession,
  formatTime,
  newSession,
  openRename,
  openSettings,
  pinSession,
  resumeSession,
  sessionId,
  sessions,
} from "../store";
import { PressButton } from "./primitives";

export function Sidebar() {
  return (
    <View
      class="flex-1 flex-col gap-3 bg-sidebar p-3"
      style={{ minWidth: 0, minHeight: 0 }}
      testID="sidebar"
    >
      <PressButton label={tr("sidebar.newChat")} primary onPress={newSession} />

      <View class="flex-row items-center justify-between px-1">
        <Text class="text-xs font-medium text-muted-foreground">{tr("sidebar.sessions")}</Text>
        <Text class="text-xs text-muted-foreground">{sessions().length}</Text>
      </View>

      <Scroll class="flex-1" contentClass="flex-col gap-1" style={{ minHeight: 0 }}>
        <Each of={sessions()} key={(session) => session.id}>
          {(session) => <SessionItem session={session} />}
        </Each>
        <If when={sessions().length === 0}>
          <Text class="text-xs text-muted-foreground px-2 py-1">{tr("sidebar.empty")}</Text>
        </If>
      </Scroll>

      <View class="flex-row items-center border-t border-sidebar-border pt-3">
        <View
          class="rounded-md px-2 py-2"
          accessibilityLabel={tr("sidebar.settings")}
          hoverStyle={{ backgroundColor: token("sidebar-accent") }}
          activeStyle={{ opacity: 0.85 }}
          onPress={() => openSettings()}
        >
          <Text class="text-lg">⚙</Text>
        </View>
      </View>
    </View>
  );
}

function SessionItem(props: { session: () => SessionRow }) {
  const session = props.session;
  // Rows fade and rise in as the list loads, instead of snapping into place.
  const motion = createMotion({ enter: "fadeInUp" });
  const menuItems = (): DesktopMenuItem[] => [
    {
      label: tr("sidebar.rename"),
      onSelect: () => openRename(session().id, session().title),
    },
    {
      label: session().pinned ? tr("sidebar.unpin") : tr("sidebar.pin"),
      onSelect: () => pinSession(session().id, !session().pinned),
    },
    { type: "separator" },
    {
      label: tr("common.delete"),
      destructive: true,
      onSelect: () => deleteSession(session().id),
    },
  ];
  return (
    <View
      class="rounded-md px-2 py-2 flex-row items-center gap-2"
      classList={{ "bg-sidebar-accent": sessionId() === session().id }}
      style={{
        ...motion.style,
        transitionProperty: "background-color",
        transitionDuration: 150,
        transitionTimingFunction: "ease",
      }}
      hoverStyle={{ backgroundColor: token("sidebar-accent") }}
      activeStyle={{ opacity: 0.85 }}
      onContextMenu={(event) => {
        void DesktopMenu.popup(menuItems(), event.pagePosition);
      }}
    >
      <View class="flex-1 flex-col" onPress={() => resumeSession(session().id)}>
        <Text class="text-sm truncate">
          {session().pinned ? "📌 " : ""}
          {session().title || tr("sidebar.untitled")}
        </Text>
        <Text class="text-xs text-muted-foreground">
          {session().msg_count} {tr("sidebar.msg")} · {formatTime(session().updated_at)}
        </Text>
      </View>
      <Menu
        trigger={
          <View class="px-1">
            <Text class="text-xs text-muted-foreground">⋯</Text>
          </View>
        }
        popupClass="rounded-md border border-border bg-card p-1 shadow-lg"
        popupStyle={{
          transitionProperty: "opacity, transform",
          transitionDuration: 150,
          transitionTimingFunction: "ease",
        }}
        popupStartingStyle={{ opacity: 0, transform: [{ scale: 0.95 }] }}
        popupEndingStyle={{ opacity: 0, transform: [{ scale: 0.95 }] }}
      >
        <MenuItem
          onSelect={() => openRename(session().id, session().title)}
          class="rounded px-3 py-1.5"
        >
          <Text class="text-sm">{tr("sidebar.rename")}</Text>
        </MenuItem>
        <MenuItem
          onSelect={() => pinSession(session().id, !session().pinned)}
          class="rounded px-3 py-1.5"
        >
          <Text class="text-sm">{session().pinned ? tr("sidebar.unpin") : tr("sidebar.pin")}</Text>
        </MenuItem>
        <MenuSeparator class="my-1 h-px bg-border" />
        <MenuItem onSelect={() => deleteSession(session().id)} class="rounded px-3 py-1.5">
          <Text class="text-sm text-red-500">{tr("common.delete")}</Text>
        </MenuItem>
      </Menu>
    </View>
  );
}
