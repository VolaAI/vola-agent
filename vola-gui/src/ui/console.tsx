// The console below the composer: a shell's stdin and stdout, IDE style.
// Commands are written to the shell line by line and its output streams into
// the log above the input.

import { Scroll, Text, View, effect, signal, token, type ScrollRef } from "nsh";
import { Input } from "nsh/base";
import { ShellSession } from "vola-gui-native";

import { tr } from "../i18n";
import { commandOpen } from "../store";

const consoleOutput = signal("");
const consoleInput = signal("");
const consoleScroll = signal<ScrollRef | null>(null);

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
      <View class="flex-col border-t border-border bg-card" style={{ height: 220 }}>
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
