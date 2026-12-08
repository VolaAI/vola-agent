// The connecting and connection screens.

import { Text, View } from "nsh";
import { Input } from "nsh/base";
import { CoreServer } from "vola-gui-native";

import { connect, connection, coreStatus, disconnect, lastError, url } from "../store";
import { tr } from "../i18n";
import { networkProxy } from "../settings";
import { PressButton, Spinner } from "./primitives";

const core = new CoreServer();

export function ConnectingScreen() {
  return (
    <View class="flex-1 items-center justify-center gap-4">
      <Spinner size={36} />
      <View class="flex-col items-center gap-1">
        <Text class="text-sm font-medium">
          {connection() === "open" ? tr("connect.loadingSessions") : tr("connect.connecting")}
        </Text>
        <Text class="text-xs text-muted-foreground">{url()}</Text>
      </View>
      <PressButton label={tr("common.cancel")} onPress={disconnect} />
    </View>
  );
}

export function ConnectScreen() {
  const startCore = () => {
    const address = url().replace(/^wss?:\/\//, "");
    coreStatus.set(core.start("", address, networkProxy()));
    setTimeout(() => connect(), 1200);
  };
  return (
    <View class="flex-1 items-center justify-center p-8">
      <View class="w-96 flex-col gap-4 rounded-2xl border border-border bg-card p-6">
        <View class="flex-row items-center gap-2">
          <View class="rounded-full bg-primary" style={{ width: 12, height: 12 }} />
          <Text class="text-2xl font-semibold">Vola</Text>
        </View>
        <Text class="text-sm text-muted-foreground">{tr("connect.description")}</Text>
        <View class="flex-col gap-1">
          <Text class="text-xs font-medium text-muted-foreground">{tr("connect.address")}</Text>
          <Input
            value={url()}
            onChange={(event) => url.set(event.value)}
            class="rounded-md border border-border bg-background px-3 py-2 text-sm"
          />
        </View>
        <View class="flex-row gap-2">
          <PressButton label={tr("connect.connect")} primary onPress={() => connect()} />
          <PressButton label={tr("connect.startCore")} onPress={startCore} />
        </View>
        <If when={coreStatus().length > 0}>
          <Text class="text-xs text-muted-foreground">{coreStatus()}</Text>
        </If>
        <If when={lastError() !== null}>
          <Text class="text-xs text-red-500">{lastError() ?? ""}</Text>
        </If>
        <Text class="text-xs text-muted-foreground">{tr("connect.terminal")}</Text>
      </View>
    </View>
  );
}
