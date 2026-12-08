// The skill and note editor dialogs.

import { Text, View } from "nsh";
import { Dialog, Input } from "nsh/base";

import {
  cancelEditNote,
  closeSkillEditor,
  deleteSkill,
  noteEditing,
  saveNoteEdit,
  saveSkill,
  skillDraft,
  updateNoteDraft,
  updateSkillDraft,
} from "../store";
import { PressButton } from "./primitives";

export function SkillEditorDialog() {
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
      <View class="flex-row items-center gap-2">
        <Text class="flex-1 text-base font-semibold">{isNew() ? "New skill" : "Edit skill"}</Text>
        <PressButton small label="Cancel" onPress={closeSkillEditor} />
        <PressButton
          small
          label="Save"
          primary
          disabled={(draft()?.name.trim().length ?? 0) === 0}
          onPress={saveSkill}
        />
      </View>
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
        scrollbar
        testID="skill-body"
        value={draft()?.body ?? ""}
        onChange={(event) => updateSkillDraft({ body: event.value })}
        placeholder="skill body (Markdown)"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        style={{ height: 240 }}
      />
      <If when={!isNew()}>
        <View class="flex-row">
          <PressButton
            label="Delete"
            danger
            onPress={() => deleteSkill(draft()?.original as string)}
          />
        </View>
      </If>
    </Dialog>
  );
}

export function NoteEditorDialog() {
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
