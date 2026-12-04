// The GUI: a native TSX front end for the vola agent core.

import { Text, View, Scroll, createMotion, effect, signal, token, untracked, type InputRef, type ScrollRef } from "nsh";
import { Dialog, Input, Menu, MenuItem, MenuSeparator } from "nsh/base";
import { Menu as DesktopMenu, Window, type MenuItem as DesktopMenuItem, type WindowControl } from "nsh/desktop";
import { CoreServer } from "vola-gui-native";

import type { NoteRow, SessionRow, TurnProgress } from "./protocol";
import {
  activeTitle,
  addNote,
  agentError,
  bootstrap,
  busy,
  cancelEditNote,
  cancelTurn,
  closeRename,
  closeSettings,
  closeSkillEditor,
  commandLog,
  compact,
  completeDraft,
  compressHistory,
  config,
  connect,
  contextPercent,
  coreStatus,
  ctxChars,
  deleteNote,
  deleteSession,
  deleteSkill,
  disconnect,
  draft,
  editNote,
  filteredSkills,
  formatTime,
  lastError,
  loadModels,
  loadingSession,
  messages,
  model,
  modelDraft,
  models,
  newSession,
  newSkill,
  noteDraft,
  noteEditing,
  notePinned,
  notes,
  numCtx,
  openRename,
  openSettings,
  openSkill,
  pinSession,
  preview,
  refresh,
  renameDraft,
  renameTarget,
  resumeSession,
  saveNoteEdit,
  saveSkill,
  screen,
  selectSettingsTab,
  sendChat,
  serverVersion,
  sessionId,
  sessions,
  setModel,
  settingsOpen,
  settingsTab,
  skillDraft,
  skillQuery,
  stats,
  submitRename,
  summary,
  toast,
  tools,
  turn,
  updateNoteDraft,
  updateSkillDraft,
  url,
  type SettingsTab,
  type ToolActivity,
  type UiMessage,
} from "./store";

const core = new CoreServer();

export function App() {
  effect(() => {
    // Reach the default core once, so a running server skips the dialog.
    untracked(() => bootstrap());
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

// ---------- title bar ----------

function TitleBar() {
  return (
    <View
      class="flex-row items-center gap-2 border-b border-border bg-sidebar px-3"
      style={{ height: 36 }}
      desktop={{ windowDrag: true }}
    >
      <View class="rounded-full bg-primary" style={{ width: 8, height: 8 }} />
      <Text class="text-sm font-semibold">vola</Text>
      <Text class="text-xs text-muted-foreground">
        {serverVersion() ? "core " + serverVersion() : ""}
      </Text>
      <View class="flex-1" />
      <WindowButton control="minimize" label="Minimize" />
      <WindowButton control="maximize" label="Maximize" />
      <WindowButton control="close" label="Close" danger />
    </View>
  );
}

function isMaximized(): boolean {
  return Window.get("main")?.state()?.mode === "maximized";
}

function WindowButton(props: {
  control: WindowControl;
  label: string;
  danger?: boolean;
}) {
  const hovered = signal(false);
  const background = () =>
    hovered()
      ? props.danger === true
        ? token("destructive")
        : token("sidebar-accent")
      : token("sidebar");
  const iconColor = () => {
    if (props.danger === true) {
      return hovered() ? "#ffffff" : token("destructive");
    }
    return hovered() ? token("foreground") : token("muted-foreground");
  };
  return (
    <View
      class="rounded-md items-center justify-center"
      style={{ width: 34, height: 24 }}
      accessibilityLabel={props.label}
      desktop={{ windowDrag: false, windowControl: props.control }}
      hoverStyle={{
        backgroundColor:
          props.danger === true ? token("destructive") : token("sidebar-accent"),
      }}
      activeStyle={{ opacity: 0.8 }}
      onMouseEnter={() => hovered.set(true)}
      onMouseLeave={() => hovered.set(false)}
    >
      {props.control === "minimize" ? (
        <View style={{ width: 10, height: 1.5, backgroundColor: iconColor() }} />
      ) : props.control === "maximize" ? (
        isMaximized() ? (
          <RestoreIcon color={iconColor()} background={background()} />
        ) : (
          <View
            style={{
              width: 10,
              height: 10,
              borderWidth: 1.5,
              borderColor: iconColor(),
            }}
          />
        )
      ) : (
        <CloseIcon color={iconColor()} />
      )}
    </View>
  );
}

function RestoreIcon(props: { color: string; background: string }) {
  return (
    <View style={{ position: "relative", width: 12, height: 12 }}>
      <View
        style={{
          position: "absolute",
          left: 0,
          top: 3,
          width: 8,
          height: 8,
          borderWidth: 1.5,
          borderColor: props.color,
        }}
      />
      <View
        style={{
          position: "absolute",
          left: 3,
          top: 0,
          width: 8,
          height: 8,
          borderWidth: 1.5,
          borderColor: props.color,
          backgroundColor: props.background,
        }}
      />
    </View>
  );
}

function CloseIcon(props: { color: string }) {
  return (
    <View
      style={{
        position: "relative",
        width: 12,
        height: 12,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          position: "absolute",
          width: 12,
          height: 1.5,
          backgroundColor: props.color,
          transform: [{ rotate: "45deg" }],
        }}
      />
      <View
        style={{
          position: "absolute",
          width: 12,
          height: 1.5,
          backgroundColor: props.color,
          transform: [{ rotate: "-45deg" }],
        }}
      />
    </View>
  );
}

// ---------- connecting screen ----------

function ConnectingScreen() {
  return (
    <View class="flex-1 items-center justify-center gap-4">
      <Spinner size={36} />
      <View class="flex-col items-center gap-1">
        <Text class="text-sm font-medium">Connecting…</Text>
        <Text class="text-xs text-muted-foreground">{url()}</Text>
      </View>
      <PressButton label="Cancel" onPress={disconnect} />
    </View>
  );
}

// ---------- connection screen ----------

function ConnectScreen() {
  const startCore = () => {
    const address = url().replace(/^wss?:\/\//, "");
    coreStatus.set(core.start("", address));
    setTimeout(() => connect(), 1200);
  };
  return (
    <View class="flex-1 items-center justify-center p-8">
      <View class="w-96 flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <View class="flex-row items-center gap-2">
          <View
            class="rounded-full bg-primary"
            style={{ width: 12, height: 12 }}
          />
          <Text class="text-2xl font-semibold">Vola</Text>
        </View>
        <Text class="text-sm text-muted-foreground">
          A native chat front end for the vola agent core. Start the core, then
          connect over WebSocket.
        </Text>
        <View class="flex-col gap-1">
          <Text class="text-xs font-medium text-muted-foreground">
            CORE ADDRESS
          </Text>
          <Input
            value={url()}
            onChange={(event) => url.set(event.value)}
            class="rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </View>
        <View class="flex-row gap-2">
          <PressButton label="Connect" primary onPress={() => connect()} />
          <PressButton label="Start core" onPress={startCore} />
        </View>
        <If when={coreStatus().length > 0}>
          <Text class="text-xs text-muted-foreground">{coreStatus()}</Text>
        </If>
        <If when={lastError() !== null}>
          <Text class="text-xs text-red-500">{lastError() ?? ""}</Text>
        </If>
        <Text class="text-xs text-muted-foreground">
          Or run this in a terminal: vola-agent serve --addr 127.0.0.1:8765
        </Text>
      </View>
    </View>
  );
}

// ---------- shell ----------

function Shell() {
  return (
    <View class="flex-1 flex-row">
      <Sidebar />
      <View class="flex-1 flex-col" style={{ minWidth: 0 }}>
        <Header />
        <Transcript />
        <Composer />
      </View>
      <RenameDialog />
      <SettingsDialog />
      <SkillEditorDialog />
      <NoteEditorDialog />
    </View>
  );
}

function Sidebar() {
  return (
    <View class="w-64 border-r border-sidebar-border bg-sidebar p-3 gap-3">
      <PressButton label="+ New chat" primary onPress={newSession} />

      <View class="flex-row items-center justify-between px-1">
        <Text class="text-xs font-medium text-muted-foreground">SESSIONS</Text>
        <Text class="text-xs text-muted-foreground">{sessions().length}</Text>
      </View>

      <Scroll
        class="flex-1"
        contentClass="flex-col gap-1"
        style={{ minHeight: 0 }}
      >
        <Each of={sessions()} key={(session) => session.id}>
          {(session) => <SessionItem session={session} />}
        </Each>
        <If when={sessions().length === 0}>
          <Text class="text-xs text-muted-foreground px-2 py-1">
            No sessions yet.
          </Text>
        </If>
      </Scroll>

      <View class="flex-row items-center border-t border-sidebar-border pt-3">
        <View
          class="rounded-md px-2 py-2"
          accessibilityLabel="Settings"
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
    { label: "Rename", onSelect: () => openRename(session().id, session().title) },
    {
      label: session().pinned ? "Unpin" : "Pin to top",
      onSelect: () => pinSession(session().id, !session().pinned),
    },
    { type: "separator" },
    {
      label: "Delete",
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
          {session().title || "Untitled"}
        </Text>
        <Text class="text-xs text-muted-foreground">
          {session().msg_count} msg · {formatTime(session().updated_at)}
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
          <Text class="text-sm">Rename</Text>
        </MenuItem>
        <MenuItem
          onSelect={() => pinSession(session().id, !session().pinned)}
          class="rounded px-3 py-1.5"
        >
          <Text class="text-sm">
            {session().pinned ? "Unpin" : "Pin to top"}
          </Text>
        </MenuItem>
        <MenuSeparator class="my-1 h-px bg-border" />
        <MenuItem
          onSelect={() => deleteSession(session().id)}
          class="rounded px-3 py-1.5"
        >
          <Text class="text-sm text-red-500">Delete</Text>
        </MenuItem>
      </Menu>
    </View>
  );
}

function SettingsNavButton(props: { label: string; tab: SettingsTab }) {
  return (
    <View
      class="rounded-md px-3 py-2"
      classList={{ "bg-sidebar-accent": settingsTab() === props.tab }}
      hoverStyle={{ backgroundColor: token("sidebar-accent") }}
      activeStyle={{ opacity: 0.85 }}
      onPress={() => selectSettingsTab(props.tab)}
    >
      <Text class="text-sm">{props.label}</Text>
    </View>
  );
}

function RenameDialog() {
  let input: InputRef | undefined;
  return (
    <Dialog
      open={renameTarget() !== null}
      onOpen={() => input?.focus()}
      onOpenChange={(event) => {
        if (!event.open) closeRename();
      }}
      backdropClass="bg-black/40"
      class="m-auto w-96 gap-3 rounded-2xl border border-border bg-card p-5"
    >
      <Text class="text-base font-semibold">Rename session</Text>
      <Input
        ref={(node) => (input = node)}
        value={renameDraft()}
        onChange={(event) => renameDraft.set(event.value)}
        onSubmit={() => submitRename()}
        submitBehavior="submit"
        placeholder="Session title"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      <View class="flex-row justify-end gap-2">
        <PressButton label="Cancel" onPress={closeRename} />
        <PressButton label="Save" primary onPress={submitRename} />
      </View>
    </Dialog>
  );
}

function Header() {
  return (
    <View class="flex-row items-center gap-3 border-b border-border px-5 py-3">
      <View class="flex-1 flex-col" style={{ minWidth: 0 }}>
        <Text class="text-sm font-semibold truncate">{activeTitle()}</Text>
        <Text class="text-xs text-muted-foreground">
          {model()} · {compact(numCtx())} ctx
        </Text>
      </View>
      <View class="flex-col gap-1" style={{ width: 160 }}>
        <View class="flex-row justify-between">
          <Text class="text-xs text-muted-foreground">context</Text>
          <Text class="text-xs text-muted-foreground">{contextPercent()}%</Text>
        </View>
        <View class="rounded-full bg-secondary" style={{ height: 4 }}>
          <View
            class="rounded-full bg-primary"
            style={{ height: 4, width: `${contextPercent()}%` }}
          />
        </View>
      </View>
      <Menu
        trigger={
          <View
            class="rounded-md px-2 py-1"
            accessibilityLabel="More"
            hoverStyle={{ backgroundColor: token("secondary") }}
            activeStyle={{ opacity: 0.85 }}
          >
            <Text class="text-base text-muted-foreground">⋯</Text>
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
        <MenuItem onSelect={compressHistory} class="rounded px-3 py-1.5">
          <Text class="text-sm">Compress</Text>
        </MenuItem>
        <MenuItem onSelect={refresh} class="rounded px-3 py-1.5">
          <Text class="text-sm">Refresh</Text>
        </MenuItem>
      </Menu>
    </View>
  );
}

// ---------- transcript ----------

function Transcript() {
  const scrollRef = signal<ScrollRef | null>(null);
  effect(() => {
    // Re-run when the transcript or the live turn grows.
    messages().length;
    turn()?.tools.length;
    turn()?.notices.length;
    const ref = scrollRef();
    if (ref) ref.scrollToEnd({ animated: true });
  });

  return (
    <Scroll
      ref={(node) => scrollRef.set(node)}
      class="flex-1"
      contentClass="flex-col gap-3 px-6 py-5"
      style={{ minHeight: 0 }}
    >
      <If when={loadingSession()}>
        <View class="flex-col items-center justify-center gap-3 py-16">
          <Spinner />
          <Text class="text-xs text-muted-foreground">Loading session…</Text>
        </View>
      </If>

      <If when={!loadingSession()}>
        <If when={summary() !== null}>
          <View class="rounded-lg border border-border bg-muted px-4 py-3 gap-1">
            <Text class="text-xs font-medium text-muted-foreground">
              History compacted into a summary through message #
              {summary()?.upto_message_id}
            </Text>
            <Text class="text-xs text-muted-foreground">
              {preview(summary()?.text ?? "", 500)}
            </Text>
          </View>
        </If>

        <If when={messages().length === 0 && commandLog().length === 0 && turn() === null}>
          <EmptyState />
        </If>

        <Each of={messages()} key={(message) => message.key}>
          {(message) => <MessageRow message={message()} />}
        </Each>

        <Each of={commandLog()} key="index">
          {(entry) => (
            <View class="rounded-lg border border-border bg-muted px-4 py-3">
              <Text class="text-xs font-mono text-muted-foreground">
                {entry()}
              </Text>
            </View>
          )}
        </Each>

        <If when={turn() !== null}>
          <LiveTurn />
        </If>
      </If>
    </Scroll>
  );
}

function EmptyState() {
  const suggestions = [
    "List the files in this project",
    "Summarize what this repository does",
    "Run the tests and fix any failures",
    "Remember that I build with MSVC on Windows",
  ];
  return (
    <View class="flex-col gap-3 items-center py-10">
      <Text class="text-lg font-semibold">What should we build?</Text>
      <Text class="text-sm text-muted-foreground">
        The agent can run commands, read and write files, and curate its own
        skills.
      </Text>
      <View class="flex-col gap-2" style={{ width: 420 }}>
        <Each of={suggestions} key="index">
          {(suggestion) => (
            <View
              class="rounded-lg border border-border bg-card px-3 py-2"
              onPress={() => draft.set(suggestion())}
            >
              <Text class="text-sm">{suggestion()}</Text>
            </View>
          )}
        </Each>
      </View>
    </View>
  );
}

function MessageRow(props: { message: UiMessage }) {
  const message = props.message;

  if (message.role === "user") {
    return (
      <View
        class="rounded-2xl bg-primary px-4 py-2.5"
        style={{ alignSelf: "flex-end", maxWidth: "80%" }}
      >
        <Text class="text-sm text-primary-foreground">{message.content}</Text>
      </View>
    );
  }

  if (message.role === "assistant") {
    return (
      <View
        class="flex-col gap-1"
        style={{ alignSelf: "flex-start", maxWidth: "86%" }}
      >
        <View class="rounded-2xl border border-border bg-card px-4 py-3">
          <Text class="text-sm" style={{ lineHeight: 21 }}>
            {message.content}
          </Text>
        </View>
        <If when={message.meta !== undefined}>
          <Text class="text-xs text-muted-foreground">
            {message.meta ?? ""}
          </Text>
        </If>
      </View>
    );
  }

  if (message.role === "tool") {
    return (
      <View class="rounded-lg border border-border bg-muted px-3 py-2 gap-1">
        <View class="flex-row items-center gap-2">
          <Text class="text-xs font-mono text-muted-foreground">
            tool · {message.toolName ?? "?"}
          </Text>
          <If when={message.error === true}>
            <Text class="text-xs text-red-500">failed</Text>
          </If>
        </View>
        <If when={message.content.trim().length > 0}>
          <Text class="text-xs font-mono text-muted-foreground">
            {preview(message.content)}
          </Text>
        </If>
      </View>
    );
  }

  return (
    <Text
      class="text-xs text-muted-foreground text-center"
      classList={{ "text-red-500": message.error === true }}
    >
      {message.content}
    </Text>
  );
}

function LiveTurn() {
  const progress = (): TurnProgress | null => turn()?.progress ?? null;
  return (
    <View class="rounded-xl border border-border bg-card px-4 py-3 gap-2">
      <View class="flex-row items-center gap-2">
        <View
          class="rounded-full bg-amber-500"
          style={{ width: 8, height: 8 }}
        />
        <Text class="text-xs font-medium">
          {progress()?.round ? "round " + progress()!.round : "thinking…"}
        </Text>
        <Text class="text-xs text-muted-foreground">
          {progress()
            ? compact(progress()!.ctx_chars) +
              " ctx · " +
              (progress()!.prompt_tokens ?? "est") +
              " tok in · " +
              compact(progress()!.total_completion_tokens) +
              " out"
            : ""}
        </Text>
      </View>
      <Each of={turn()?.tools ?? []} key="index">
        {(tool) => <ToolCard tool={tool()} />}
      </Each>
      <Each of={turn()?.notices ?? []} key="index">
        {(notice) => <Text class="text-xs text-amber-600">{notice()}</Text>}
      </Each>
    </View>
  );
}

function ToolCard(props: { tool: ToolActivity }) {
  return (
    <View class="rounded-lg border border-border px-3 py-2 gap-1">
      <View class="flex-row items-center gap-2">
        <Text class="text-xs font-mono">{props.tool.name}</Text>
        <Text class="text-xs text-muted-foreground truncate">
          {props.tool.args}
        </Text>
      </View>
      <If when={props.tool.result !== null}>
        <Text
          class="text-xs font-mono"
          classList={{
            "text-red-500": props.tool.error,
            "text-muted-foreground": !props.tool.error,
          }}
        >
          {preview(props.tool.result ?? "")}
        </Text>
      </If>
    </View>
  );
}

// ---------- composer ----------

function Composer() {
  return (
    <View class="border-t border-border px-4 py-3 gap-2">
      <If when={agentError() !== null}>
        <Text class="text-xs text-red-500">{agentError() ?? ""}</Text>
      </If>
      <View class="flex-row items-end gap-2">
        {/* The capture rule lives on the view around the input: a native
            Input owns its own keys, so `captureKeys` on the input itself is
            ignored and Tab would move the focus. On an ancestor it consumes
            Tab before the default traversal, and `onKeyDown` bubbles up. */}
        <View
          class="flex-1"
          style={{ minWidth: 0 }}
          captureKeys={["tab"]}
          onKeyDown={(event) => {
            if (event.key === "Tab") completeDraft();
          }}
        >
          <Input
            multiline
            value={draft()}
            placeholder="Ask vola… or type /help  (Enter sends, Shift+Enter adds a line)"
            submitBehavior="submit"
            onChange={(event) => draft.set(event.value)}
            onSubmit={() => sendChat()}
            class="rounded-lg border border-border bg-card px-3 py-2 text-sm"
            style={{ maxHeight: 180 }}
          />
        </View>
        {busy() ? (
          <PressButton label="Stop" danger onPress={cancelTurn} />
        ) : (
          <PressButton
            label="Send"
            primary
            disabled={draft().trim().length === 0}
            onPress={sendChat}
          />
        )}
      </View>
      <Text class="text-xs text-muted-foreground">{toast() ?? " "}</Text>
    </View>
  );
}

// ---------- settings modal ----------

function SettingsDialog() {
  return (
    <Dialog
      open={settingsOpen()}
      animation="fade"
      onOpenChange={(event) => {
        if (!event.open) closeSettings();
      }}
      backdropClass="bg-black/40"
      class="m-auto overflow-hidden rounded-2xl border border-border bg-card"
      style={{ width: 760, height: 560 }}
    >
      <View class="flex-1 flex-row" style={{ minHeight: 0 }}>
        <View class="w-48 flex-col gap-1 border-r border-border bg-sidebar p-3">
          <Text class="text-xs font-medium text-muted-foreground px-2 pb-1">
            SETTINGS
          </Text>
          <SettingsNavButton label="Skills" tab="skills" />
          <SettingsNavButton label="Notes" tab="notes" />
          <SettingsNavButton label="Tools" tab="tools" />
          <SettingsNavButton label="Settings" tab="settings" />
        </View>
        <View
          class="flex-1 flex-col gap-3 p-4"
          style={{ minWidth: 0, minHeight: 0 }}
        >
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-semibold">{tabLabel()}</Text>
            <PressButton label="Close" onPress={closeSettings} />
          </View>
          <If when={settingsTab() === "skills"}>
            <SkillsPanel />
          </If>
          <If when={settingsTab() === "notes"}>
            <NotesPanel />
          </If>
          <If when={settingsTab() === "tools"}>
            <ToolsPanel />
          </If>
          <If when={settingsTab() === "settings"}>
            <SettingsPanel />
          </If>
        </View>
      </View>
    </Dialog>
  );
}

function tabLabel(): string {
  switch (settingsTab()) {
    case "skills":
      return "Skills";
    case "notes":
      return "Notes";
    case "tools":
      return "Tools";
    case "settings":
      return "Settings";
    default:
      return "Settings";
  }
}

// ---------- skill and note editors ----------

function SkillEditorDialog() {
  const draft = () => skillDraft();
  const isNew = () => draft() === null || draft()?.original === null;
  return (
    <Dialog
      open={draft() !== null}
      animation="fade"
      onOpenChange={(event) => {
        if (!event.open) closeSkillEditor();
      }}
      backdropClass="bg-black/40"
      class="m-auto gap-3 rounded-2xl border border-border bg-card p-5"
      style={{ width: 560 }}
    >
      <Text class="text-base font-semibold">
        {isNew() ? "New skill" : "Edit skill"}
      </Text>
      <Input
        value={draft()?.name ?? ""}
        readonly={!isNew()}
        onChange={(event) => updateSkillDraft({ name: event.value })}
        placeholder="name"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      <View class="flex-row gap-2">
        <Input
          value={draft()?.description ?? ""}
          onChange={(event) => updateSkillDraft({ description: event.value })}
          placeholder="description"
          class="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <Input
          value={draft()?.tags ?? ""}
          onChange={(event) => updateSkillDraft({ tags: event.value })}
          placeholder="tags"
          class="w-32 rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
      </View>
      <Input
        multiline
        value={draft()?.body ?? ""}
        onChange={(event) => updateSkillDraft({ body: event.value })}
        placeholder="skill body (Markdown)"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        style={{ minHeight: 220 }}
      />
      <View class="flex-row justify-end gap-2">
        <If when={!isNew()}>
          <PressButton
            label="Delete"
            danger
            onPress={() => deleteSkill(draft()?.original as string)}
          />
        </If>
        <PressButton label="Cancel" onPress={closeSkillEditor} />
        <PressButton
          label="Save"
          primary
          disabled={(draft()?.name.trim().length ?? 0) === 0}
          onPress={saveSkill}
        />
      </View>
    </Dialog>
  );
}

function NoteEditorDialog() {
  const draft = () => noteEditing();
  return (
    <Dialog
      open={draft() !== null}
      animation="fade"
      onOpenChange={(event) => {
        if (!event.open) cancelEditNote();
      }}
      backdropClass="bg-black/40"
      class="m-auto gap-3 rounded-2xl border border-border bg-card p-5"
      style={{ width: 520 }}
    >
      <Text class="text-base font-semibold">Edit note</Text>
      <Input
        multiline
        value={draft()?.content ?? ""}
        onChange={(event) => updateNoteDraft({ content: event.value })}
        placeholder="Note text"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        style={{ minHeight: 160 }}
      />
      <View class="flex-row items-center gap-2">
        <PressButton
          label={draft()?.pinned ? "Pinned" : "Not pinned"}
          onPress={() => updateNoteDraft({ pinned: !(draft()?.pinned ?? false) })}
        />
      </View>
      <View class="flex-row justify-end gap-2">
        <PressButton label="Cancel" onPress={cancelEditNote} />
        <PressButton
          label="Save"
          primary
          disabled={(draft()?.content.trim().length ?? 0) === 0}
          onPress={saveNoteEdit}
        />
      </View>
    </Dialog>
  );
}

function SkillsPanel() {
  return (
    <View class="flex-1 flex-col gap-2" style={{ minHeight: 0 }}>
      <View class="flex-row items-center gap-2">
        <Input
          value={skillQuery()}
          onChange={(event) => skillQuery.set(event.value)}
          placeholder="filter skills"
          class="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <PressButton label="New" primary onPress={newSkill} />
      </View>
      <Scroll
        class="flex-1"
        contentClass="flex-col gap-1"
        style={{ minHeight: 0 }}
      >
        <Each of={filteredSkills()} key={(skill) => skill.name}>
          {(skill) => (
            <View
              class="rounded-md border border-border px-3 py-2 gap-0.5"
              classList={{
                "bg-muted": skillDraft()?.original === skill().name,
              }}
              onPress={() => openSkill(skill().name)}
            >
              <Text class="text-sm font-medium">{skill().name}</Text>
              <Text class="text-xs text-muted-foreground">
                {skill().description}
              </Text>
            </View>
          )}
        </Each>
        <If when={filteredSkills().length === 0}>
          <Text class="text-xs text-muted-foreground">
            No skills yet. Create one with New.
          </Text>
        </If>
      </Scroll>
    </View>
  );
}

function NotesPanel() {
  return (
    <View class="flex-1 flex-col gap-2" style={{ minHeight: 0 }}>
      <Input
        multiline
        value={noteDraft()}
        onChange={(event) => noteDraft.set(event.value)}
        placeholder="Save a fact for every turn…"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      <View class="flex-row items-center gap-2">
        <PressButton
          label={notePinned() ? "Pinned" : "Not pinned"}
          onPress={() => notePinned.set(!notePinned())}
        />
        <PressButton
          label="Save note"
          primary
          disabled={noteDraft().trim().length === 0}
          onPress={addNote}
        />
      </View>
      <Scroll
        class="flex-1"
        contentClass="flex-col gap-1"
        style={{ minHeight: 0 }}
      >
        <Each of={notes()} key={(note) => note.id}>
          {(note) => <NoteItem note={note()} />}
        </Each>
        <If when={notes().length === 0}>
          <Text class="text-xs text-muted-foreground">No memories yet.</Text>
        </If>
      </Scroll>
    </View>
  );
}

function NoteItem(props: { note: NoteRow }) {
  const note = props.note;
  return (
    <View class="rounded-md border border-border px-3 py-2 gap-1">
      <Text class="text-xs">
        {note.pinned ? "📌 " : ""}
        {note.content}
      </Text>
      <View class="flex-row items-center justify-between">
        <Text class="text-xs text-muted-foreground">
          {note.tags || "memory"} · {formatTime(note.updated_at)}
        </Text>
        <View class="flex-row gap-2">
          <PressButton small label="Edit" onPress={() => editNote(note)} />
          <PressButton
            small
            label="Delete"
            danger
            onPress={() => deleteNote(note.id)}
          />
        </View>
      </View>
    </View>
  );
}

function ToolsPanel() {
  return (
    <Scroll
      class="flex-1"
      contentClass="flex-col gap-1"
      style={{ minHeight: 0 }}
    >
      <Each of={tools()} key={(tool) => tool.name}>
        {(tool) => (
          <View class="rounded-md border border-border px-3 py-2 gap-0.5">
            <Text class="text-sm font-mono">{tool().name}</Text>
            <Text class="text-xs text-muted-foreground">
              {tool().description}
            </Text>
          </View>
        )}
      </Each>
      <If when={tools().length === 0}>
        <Text class="text-xs text-muted-foreground">No tools reported.</Text>
      </If>
    </Scroll>
  );
}

function SettingsPanel() {
  return (
    <Scroll
      class="flex-1"
      contentClass="flex-col gap-3"
      style={{ minHeight: 0 }}
    >
      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">MODEL</Text>
        <Text class="text-sm">
          {model()} · {compact(numCtx())} ctx
        </Text>
        <Input
          value={modelDraft()}
          onChange={(event) => modelDraft.set(event.value)}
          class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <View class="flex-row gap-2">
          <PressButton
            label="Use model"
            primary
            onPress={() => setModel(modelDraft())}
          />
          <PressButton label="List models" onPress={loadModels} />
        </View>
        <Each of={models()} key={(entry) => entry.id}>
          {(entry) => (
            <View
              onPress={() => {
                modelDraft.set(entry().id);
                setModel(entry().id);
              }}
            >
              <Text class="text-xs font-mono">{entry().id}</Text>
            </View>
          )}
        </Each>
      </View>

      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">CORE</Text>
        <Text class="text-xs">ws {url()}</Text>
        <Text class="text-xs">
          provider {config()?.provider_tag ?? ""} ·{" "}
          {config()?.provider_type ?? ""}
        </Text>
        <Text class="text-xs">home {config()?.home ?? ""}</Text>
        <Text class="text-xs">database {config()?.db_path ?? ""}</Text>
        <Text class="text-xs">skills {config()?.skills_dir ?? ""}</Text>
        <Text class="text-xs">system {config()?.prompt_path ?? ""}</Text>
      </View>

      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">STATS</Text>
        <Text class="text-xs">
          {stats()?.sessions ?? 0} sessions · {stats()?.messages ?? 0} messages
          · {stats()?.summaries ?? 0} summaries · {stats()?.notes ?? 0} notes ·{" "}
          {stats()?.skills ?? 0} skills
        </Text>
        <Text class="text-xs text-muted-foreground">
          context {ctxChars() === null ? "—" : compact(ctxChars() as number)}{" "}
          chars
        </Text>
      </View>

      <View class="flex-row gap-2">
        <PressButton label="Compress history" onPress={compressHistory} />
        <PressButton label="Disconnect" danger onPress={disconnect} />
      </View>
    </Scroll>
  );
}

// ---------- primitives ----------

function Spinner(props: { size?: number }) {
  const size = props.size ?? 28;
  return (
    <View
      class="rounded-full border-2 border-primary"
      style={{
        width: size,
        height: size,
        borderTopColor: "transparent",
        animationName: "spin",
        animationDuration: 800,
        animationTimingFunction: "linear",
        animationIterationCount: "infinite",
      }}
    />
  );
}

function PressButton(props: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  danger?: boolean;
  disabled?: boolean;
  small?: boolean;
}) {
  const primary = props.primary === true;
  const danger = props.danger === true;
  const disabled = props.disabled === true;
  const small = props.small === true;
  return (
    <View
      class="rounded-md items-center justify-center"
      classList={{
        "px-3 py-2": !small,
        "px-2 py-1": small,
        "bg-primary": primary,
        "bg-red-600": danger,
        "border border-border": !primary && !danger,
        "opacity-40": disabled,
      }}
      activeStyle={{ opacity: 0.8 }}
      disabled={disabled}
      onPress={props.onPress}
    >
      <Text
        class="text-sm font-medium"
        classList={{ "text-primary-foreground": primary, "text-white": danger }}
      >
        {props.label}
      </Text>
    </View>
  );
}
