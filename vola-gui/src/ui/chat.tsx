// The chat area: header, transcript and composer.

import { Scroll, Text, View, effect, signal, token, type ScrollRef } from "nsh";
import { Input, Menu, MenuItem } from "nsh/base";

import type { TurnProgress } from "../protocol";
import { tr, type TranslationKey } from "../i18n";
import {
  activeTitle,
  agentError,
  busy,
  cancelTurn,
  commandLog,
  compact,
  completeDraft,
  compressHistory,
  composerHeight,
  commandLine,
  commandOpen,
  contextPercent,
  draft,
  loadingSession,
  messages,
  model,
  numCtx,
  openRename,
  preview,
  refresh,
  runCommandLine,
  sendChat,
  sessionId,
  sessions,
  summary,
  toast,
  turn,
  type ToolActivity,
  type UiMessage,
} from "../store";
import { PressButton, Spinner } from "./primitives";

export function Header() {
  return (
    <View class="flex-row items-center gap-3 border-b border-border px-5 py-3">
      <View class="flex-1 flex-col" style={{ minWidth: 0 }}>
        <View
          class="flex-row items-center gap-1 self-start rounded px-1"
          style={{
            marginLeft: -4,
            maxWidth: "100%",
            transitionProperty: "background-color",
            transitionDuration: 150,
            transitionTimingFunction: "ease",
          }}
          hoverStyle={{ backgroundColor: token("secondary") }}
          activeStyle={{ opacity: 0.85 }}
          tooltip={<Text class="text-xs">{tr("sidebar.rename")}</Text>}
          onPress={() => {
            const id = sessionId();
            if (id === null) return;
            const row = sessions().find((entry) => entry.id === id);
            openRename(id, row?.title ?? "");
          }}
        >
          <Text class="text-sm font-semibold truncate">{activeTitle()}</Text>
          <Text class="text-xs text-muted-foreground">✎</Text>
        </View>
        <Text class="text-xs text-muted-foreground">
          {model()} · {compact(numCtx())} {tr("chat.ctx")}
        </Text>
      </View>
      <View class="flex-col gap-1" style={{ width: 160 }}>
        <View class="flex-row justify-between">
          <Text class="text-xs text-muted-foreground">{tr("chat.context")}</Text>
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
            accessibilityLabel={tr("chat.more")}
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
          <Text class="text-sm">{tr("chat.compress")}</Text>
        </MenuItem>
        <MenuItem onSelect={refresh} class="rounded px-3 py-1.5">
          <Text class="text-sm">{tr("chat.refresh")}</Text>
        </MenuItem>
      </Menu>
    </View>
  );
}

export function Transcript() {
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
          <Text class="text-xs text-muted-foreground">{tr("chat.loading")}</Text>
        </View>
      </If>

      <If when={!loadingSession()}>
        <If when={summary() !== null}>
          <View class="rounded-lg border border-border bg-muted px-4 py-3 gap-1">
            <Text class="text-xs font-medium text-muted-foreground">
              {tr("chat.summary", { id: summary()?.upto_message_id })}
            </Text>
            <Text class="text-xs text-muted-foreground">{preview(summary()?.text ?? "", 500)}</Text>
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
              <Text class="text-xs font-mono text-muted-foreground">{entry()}</Text>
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
  const suggestions: TranslationKey[] = [
    "chat.suggestion1",
    "chat.suggestion2",
    "chat.suggestion3",
    "chat.suggestion4",
  ];
  return (
    <View class="flex-col gap-3 items-center py-10">
      <Text class="text-lg font-semibold">{tr("chat.emptyTitle")}</Text>
      <Text class="text-sm text-muted-foreground">{tr("chat.emptyBody")}</Text>
      <View class="flex-col gap-2" style={{ width: 420 }}>
        <Each of={suggestions} key="index">
          {(suggestion) => (
            <View
              class="rounded-lg border border-border bg-card px-3 py-2"
              onPress={() => draft.set(tr(suggestion()))}
            >
              <Text class="text-sm">{tr(suggestion())}</Text>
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
      <View class="flex-col gap-1" style={{ alignSelf: "flex-start", maxWidth: "86%" }}>
        <View class="rounded-2xl border border-border bg-card px-4 py-3">
          <Text class="text-sm" style={{ lineHeight: 21 }}>
            {message.content}
          </Text>
        </View>
        <If when={message.meta !== undefined}>
          <Text class="text-xs text-muted-foreground">{message.meta ?? ""}</Text>
        </If>
      </View>
    );
  }

  if (message.role === "tool") {
    return (
      <View class="rounded-lg border border-border bg-muted px-3 py-2 gap-1">
        <View class="flex-row items-center gap-2">
          <Text class="text-xs font-mono text-muted-foreground">
            {tr("chat.tool")} · {message.toolName ?? "?"}
          </Text>
          <If when={message.error === true}>
            <Text class="text-xs text-red-500">{tr("chat.failed")}</Text>
          </If>
        </View>
        <If when={message.content.trim().length > 0}>
          <Text class="text-xs font-mono text-muted-foreground">{preview(message.content)}</Text>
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
        <View class="rounded-full bg-amber-500" style={{ width: 8, height: 8 }} />
        <Text class="text-xs font-medium">
          {progress()?.round ? tr("chat.round", { n: progress()!.round }) : tr("chat.thinking")}
        </Text>
        <Text class="text-xs text-muted-foreground">
          {progress()
            ? tr("chat.turnStats", {
                ctx: compact(progress()!.ctx_chars),
                tokens: progress()!.prompt_tokens ?? "est",
                completion: compact(progress()!.total_completion_tokens),
              })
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
        <Text class="text-xs text-muted-foreground truncate">{props.tool.args}</Text>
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

const COMPOSER_MIN = 52;
const COMPOSER_MAX = 360;
const composerResizeStart = signal<{ y: number; height: number } | null>(null);

function resizeComposer(pageY: number) {
  const start = composerResizeStart();
  if (!start) return;
  const height = start.height + start.y - pageY;
  composerHeight.set(Math.max(COMPOSER_MIN, Math.min(COMPOSER_MAX, height)));
}

export function Composer() {
  return (
    <View class="border-t border-border px-4 pb-3 pt-1 gap-2">
      <View
        class="items-center justify-center"
        style={{ height: 12, cursor: "row-resize" }}
        accessibilityLabel={tr("composer.resize")}
        testID="composer-resize"
        hoverStyle={{ backgroundColor: token("secondary") }}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(event) => {
          composerResizeStart.set({ y: event.pageY, height: composerHeight() });
          return true;
        }}
        onResponderMove={(event) => resizeComposer(event.pageY)}
        onResponderRelease={() => composerResizeStart.set(null)}
        onResponderTerminate={() => composerResizeStart.set(null)}
        onResponderTerminationRequest={() => false}
      >
        <View class="rounded-full bg-border" style={{ width: 36, height: 3 }} />
      </View>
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
            testID="composer-input"
            value={draft()}
            placeholder={tr("chat.placeholder")}
            submitBehavior="submit"
            onChange={(event) => draft.set(event.value)}
            onSubmit={() => sendChat()}
            class="rounded-lg border border-border bg-card px-3 py-2 text-sm"
            style={{ height: composerHeight() }}
          />
        </View>
        {busy() ? (
          <PressButton label={tr("chat.stop")} danger onPress={cancelTurn} />
        ) : (
          <PressButton
            label={tr("chat.send")}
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

export function CommandBar() {
  return (
    <If when={commandOpen()}>
      <View class="flex-row items-center gap-2 border-t border-border bg-sidebar px-4 py-2">
        <Text class="text-xs font-mono text-muted-foreground">$</Text>
        <Input
          value={commandLine()}
          onChange={(event) => commandLine.set(event.value)}
          onSubmit={() => runCommandLine()}
          submitBehavior="submit"
          placeholder={tr("command.placeholder")}
          testID="command-line"
          class="flex-1 rounded-md border border-border bg-background px-2 py-1 font-mono text-xs"
        />
        <PressButton
          small
          label={tr("command.run")}
          primary
          disabled={commandLine().trim().length === 0}
          onPress={runCommandLine}
        />
      </View>
    </If>
  );
}
