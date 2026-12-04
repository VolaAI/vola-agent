// The main chat shell: sidebar, chat area and the dialogs layered over it.

import { View } from "nsh";

import { Composer, Header, Transcript } from "./chat";
import { RenameDialog } from "./dialogs";
import { NoteEditorDialog, SkillEditorDialog } from "./editors";
import { SettingsDialog } from "./settings";
import { Sidebar } from "./sidebar";

export function Shell() {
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
