// The frameless window's title bar: drag it to move the window, and its
// top-right icons minimize, maximize/restore and close it.

import { Text, View, signal, token } from "nsh";
import { Window, type WindowControl } from "nsh/desktop";

import { tr } from "../i18n";
import { serverVersion } from "../store";

export function TitleBar() {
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
      <WindowButton control="minimize" label={tr("titlebar.minimize")} />
      <WindowButton control="maximize" label={tr("titlebar.maximize")} />
      <WindowButton control="close" label={tr("titlebar.close")} danger />
    </View>
  );
}

function isMaximized(): boolean {
  return Window.get("main")?.state()?.mode === "maximized";
}

function WindowButton(props: { control: WindowControl; label: string; danger?: boolean }) {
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
        backgroundColor: props.danger === true ? token("destructive") : token("sidebar-accent"),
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
