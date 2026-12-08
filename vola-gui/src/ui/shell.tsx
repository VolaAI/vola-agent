// The main chat shell: sidebar, chat area, status bar and the dialogs layered
// over it.

import { View } from "nsh";
import { ResizablePanel, ResizablePanelGroup } from "nsh/base";

import { sidebarVisible, sidebarWidth } from "../store";
import { Composer, Header, Transcript } from "./chat";
import { ConsolePanel } from "./console";
import { RenameDialog } from "./dialogs";
import { NoteEditorDialog, SkillEditorDialog } from "./editors";
import { SettingsDialog } from "./settings";
import { Sidebar } from "./sidebar";
import { StatusBar } from "./status-bar";

export function Shell() {
  return (
    <View class="flex-1 flex-col" style={{ minHeight: 0 }}>
      <ResizablePanelGroup
        axis="horizontal"
        class="flex-1"
        style={{ minHeight: 0 }}
        handleClass="bg-border"
        handleThumbClass="h-5 w-1 rounded-full bg-muted-foreground opacity-0 group-hover:opacity-40"
        handleAccessibilityLabel="Resize sidebar"
        onResize={(event) => {
          // Only the two-panel layout has a sidebar to remember. A resize with
          // the sidebar hidden reports the chat area alone.
          const width = event.sizes[0];
          if (event.sizes.length >= 2 && typeof width === "number") {
            sidebarWidth.set(width);
          }
        }}
      >
        <ResizablePanel
          size={sidebarWidth()}
          minSize={180}
          maxSize={480}
          visible={sidebarVisible()}
        >
          <Sidebar />
        </ResizablePanel>
        <ResizablePanel>
          <View class="flex-1 flex-col" style={{ minWidth: 0 }}>
            <Header />
            <Transcript />
            <Composer />
            <ConsolePanel />
          </View>
        </ResizablePanel>
      </ResizablePanelGroup>
      <StatusBar />
      <RenameDialog />
      <SettingsDialog />
      <SkillEditorDialog />
      <NoteEditorDialog />
    </View>
  );
}
