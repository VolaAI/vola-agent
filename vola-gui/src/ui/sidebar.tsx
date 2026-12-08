// The session sidebar: new chat, the session list and the settings gear.

import { Scroll, Text, View, createMotion, signal, token } from "nsh";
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
  reorderSessions,
  resumeSession,
  sessionId,
  sessions,
} from "../store";
import { PressButton } from "./primitives";

interface DragState {
  id: number;
  from: number;
  to: number;
  /** How far the row follows the pointer, in points. */
  offset: number;
  /** Where the pointer went down, in the window. */
  startY: number;
}

const dragSession = signal<DragState | null>(null);
const sessionRowHeight = signal(52);

function beginDrag(id: number, pageY: number) {
  const from = sessions().findIndex((session) => session.id === id);
  if (from < 0) return;
  dragSession.set({ id, from, to: from, offset: 0, startY: pageY });
}

function moveDrag(pageY: number) {
  const drag = dragSession();
  if (!drag) return;
  const list = sessions();
  const dragged = list[drag.from];
  if (!dragged) return;
  const step = Math.max(24, sessionRowHeight() + 4);
  const { min, max } = groupRange(list, dragged.pinned);
  const to = Math.max(min, Math.min(max, drag.from + Math.round((pageY - drag.startY) / step)));
  dragSession.set({ ...drag, offset: pageY - drag.startY, to });
}

function endDrag() {
  const drag = dragSession();
  dragSession.set(null);
  if (!drag || drag.to === drag.from) return;
  const list = sessions().slice();
  const [moved] = list.splice(drag.from, 1);
  if (!moved) return;
  list.splice(drag.to, 0, moved);
  reorderSessions(list.map((session) => session.id));
}

function cancelDrag() {
  dragSession.set(null);
}

/** The indices a row may move within: its pinned or unpinned group. */
function groupRange(list: SessionRow[], pinned: boolean): { min: number; max: number } {
  const first = list.findIndex((session) => session.pinned === pinned);
  if (first < 0) return { min: 0, max: list.length - 1 };
  let last = first;
  while (last + 1 < list.length && list[last + 1].pinned === pinned) {
    last += 1;
  }
  return { min: first, max: last };
}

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
  const hovered = signal(false);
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
  const dragging = () => dragSession()?.id === session().id;
  return (
    <View
      style={{
        zIndex: dragging() ? 20 : 0,
        transform: dragging() ? [{ translateY: dragSession()?.offset ?? 0 }] : undefined,
      }}
      onLayout={(event) => sessionRowHeight.set(event.bounds.size.height)}
      onMouseEnter={() => hovered.set(true)}
      onMouseLeave={() => hovered.set(false)}
      testID={"session-row-" + session().id}
    >
      <View
        class="rounded-md px-2 py-2 flex-row items-center gap-2"
        classList={{ "bg-sidebar-accent": sessionId() === session().id }}
        style={{
          ...motion.style,
          boxShadow: dragging() ? "0 10px 24px rgba(0, 0, 0, 0.25)" : undefined,
          transitionProperty: "background-color, box-shadow",
          transitionDuration: 150,
          transitionTimingFunction: "ease",
        }}
        hoverStyle={{ backgroundColor: token("sidebar-accent") }}
        activeStyle={{ opacity: 0.85 }}
        onContextMenu={(event) => {
          void DesktopMenu.popup(menuItems(), event.pagePosition);
        }}
      >
        <View
          class="items-center justify-center px-0.5"
          style={{
            width: 16,
            cursor: dragging() ? "grabbing" : "grab",
            opacity: hovered() || dragging() ? 1 : 0,
            transitionProperty: "opacity",
            transitionDuration: 120,
            transitionTimingFunction: "ease",
          }}
          focusStyle={{ opacity: 1 }}
          accessibilityLabel={tr("sidebar.reorder")}
          testID={"session-grip-" + session().id}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(event) => {
            beginDrag(session().id, event.pageY);
            return true;
          }}
          onResponderMove={(event) => moveDrag(event.pageY)}
          onResponderRelease={endDrag}
          onResponderTerminate={cancelDrag}
          onResponderTerminationRequest={() => false}
        >
          <Text class="text-xs text-muted-foreground">⠿</Text>
        </View>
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
            <Text class="text-sm">
              {session().pinned ? tr("sidebar.unpin") : tr("sidebar.pin")}
            </Text>
          </MenuItem>
          <MenuSeparator class="my-1 h-px bg-border" />
          <MenuItem onSelect={() => deleteSession(session().id)} class="rounded px-3 py-1.5">
            <Text class="text-sm text-red-500">{tr("common.delete")}</Text>
          </MenuItem>
        </Menu>
      </View>
    </View>
  );
}
