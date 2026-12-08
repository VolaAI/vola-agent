// The rename-session dialog.

import { Text, View, type InputRef } from "nsh";
import { Dialog, Input } from "nsh/base";

import { tr } from "../i18n";
import { closeRename, renameDraft, renameTarget, submitRename } from "../store";
import { PressButton } from "./primitives";

export function RenameDialog() {
  let input: InputRef | undefined;
  return (
    <Dialog
      open={renameTarget() !== null}
      animation="fade"
      testID="rename-dialog"
      onOpen={() => input?.focus()}
      onOpenChange={(event) => {
        if (!event.open) closeRename();
      }}
      backdropClass="bg-black/40"
      class="m-auto w-96 gap-3 rounded-2xl border border-border bg-card p-5"
    >
      <Text class="text-base font-semibold">{tr("rename.title")}</Text>
      <Input
        ref={(node) => (input = node)}
        testID="rename-input"
        value={renameDraft()}
        onChange={(event) => renameDraft.set(event.value)}
        onSubmit={() => submitRename()}
        submitBehavior="submit"
        placeholder={tr("rename.placeholder")}
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      <View class="flex-row justify-end gap-2">
        <PressButton label={tr("common.cancel")} onPress={closeRename} />
        <PressButton label={tr("common.save")} primary onPress={submitRename} />
      </View>
    </Dialog>
  );
}
