// Shared UI primitives.

import { Text, View } from "nsh";

export function Spinner(props: { size?: number }) {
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

export function PressButton(props: {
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
