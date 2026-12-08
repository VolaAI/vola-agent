// The console below the composer: a shell's stdin and stdout, IDE style.
// Commands are written to the shell line by line and its output streams into
// the log above the input.

import { Scroll, Text, View, effect, signal, token, type ScrollRef } from "nsh";
import { Input } from "nsh/base";
import { ShellSession } from "vola-gui-native";

import { tr } from "../i18n";
import { commandOpen, consoleHeight } from "../store";

const consoleOutput = signal("");
const consoleInput = signal("");
const consoleScroll = signal<ScrollRef | null>(null);
const consoleResizeStart = signal<{ y: number; height: number } | null>(null);
const consoleHovered = signal(false);

const CONSOLE_MIN = 120;
const CONSOLE_MAX = 480;

function resizeConsole(pageY: number) {
  const start = consoleResizeStart();
  if (!start) return;
  const height = start.height + start.y - pageY;
  consoleHeight.set(Math.max(CONSOLE_MIN, Math.min(CONSOLE_MAX, height)));
}

let session: ShellSession | null = null;

function shell(): ShellSession {
  if (session === null) {
    session = new ShellSession();
    const error = session.start();
    if (error) consoleOutput.set(error + "\n");
  }
  return session;
}

function submitConsoleLine() {
  const line = consoleInput().trim();
  if (!line) return;
  consoleInput.set("");
  const error = shell().write(line + "\n");
  consoleOutput.update((value) => value + "$ " + line + "\n" + (error ? error + "\n" : ""));
}

export function ConsolePanel() {
  effect(() => {
    if (!commandOpen()) return;
    const active = shell();
    const timer = setInterval(() => {
      const text = active.read();
      if (text) consoleOutput.update((value) => value + text);
    }, 120);
    return () => clearInterval(timer);
  });

  effect(() => {
    consoleOutput().length;
    consoleScroll()?.scrollToEnd({ animated: false });
  });

  return (
    <If when={commandOpen()}>
      <View
        class="flex-col border-t border-border bg-card"
        style={{ height: consoleHeight(), position: "relative" }}
        testID="console-panel"
        onMouseEnter={() => consoleHovered.set(true)}
        onMouseLeave={() => consoleHovered.set(false)}
      >
        <View
          class="items-center justify-center"
          style={{
            position: "absolute",
            top: -5,
            left: "50%",
            marginLeft: -30,
            width: 60,
            height: 10,
            cursor: "row-resize",
            zIndex: 10,
          }}
          accessibilityLabel={tr("console.resize")}
          testID="console-resize"
          onStartShouldSetResponder={() => true}
          onResponderGrant={(event) => {
            consoleResizeStart.set({ y: event.pageY, height: consoleHeight() });
            return true;
          }}
          onResponderMove={(event) => resizeConsole(event.pageY)}
          onResponderRelease={() => consoleResizeStart.set(null)}
          onResponderTerminate={() => consoleResizeStart.set(null)}
          onResponderTerminationRequest={() => false}
        >
          <View
            class="rounded-full bg-border"
            testID="console-resize-handle"
            style={{
              width: 40,
              height: 4,
              opacity: consoleHovered() || consoleResizeStart() !== null ? 1 : 0,
              transitionProperty: "opacity",
              transitionDuration: 120,
              transitionTimingFunction: "ease",
            }}
          />
        </View>
        <View class="flex-row items-center justify-between border-b border-border bg-sidebar px-3 py-1">
          <Text class="text-xs font-medium text-muted-foreground">{tr("console.title")}</Text>
          <View
            class="rounded px-2 py-0.5"
            style={{
              transitionProperty: "background-color",
              transitionDuration: 150,
              transitionTimingFunction: "ease",
            }}
            hoverStyle={{ backgroundColor: token("secondary") }}
            activeStyle={{ opacity: 0.85 }}
            onPress={() => consoleOutput.set("")}
            testID="console-clear"
          >
            <Text class="text-xs text-muted-foreground">{tr("console.clear")}</Text>
          </View>
        </View>
        <Scroll
          ref={(node) => consoleScroll.set(node)}
          class="flex-1"
          contentClass="px-3 py-2"
          style={{ minHeight: 0 }}
        >
          <Text class="text-xs font-mono" style={{ lineHeight: 16 }}>
            {consoleOutput() || tr("console.hint")}
          </Text>
        </Scroll>
        <View class="flex-row items-center gap-2 border-t border-border px-3 py-1.5">
          <Text class="text-xs font-mono text-muted-foreground">$</Text>
          <Input
            value={consoleInput()}
            onChange={(event) => consoleInput.set(event.value)}
            onSubmit={() => submitConsoleLine()}
            submitBehavior="submit"
            placeholder={tr("console.placeholder")}
            testID="console-input"
            class="flex-1 font-mono text-xs"
          />
        </View>
      </View>
    </If>
  );
}
