// The settings modal and its tabs: skills, notes, tools and settings.

import { Scroll, Text, View, token } from "nsh";
import { Dialog, Input } from "nsh/base";

import type { NoteRow } from "../protocol";
import {
  addNote,
  closeSettings,
  compact,
  compressHistory,
  config,
  ctxChars,
  deleteNote,
  disconnect,
  editNote,
  filteredSkills,
  formatTime,
  loadModels,
  model,
  modelDraft,
  models,
  newSkill,
  noteDraft,
  notePinned,
  notes,
  numCtx,
  openSkill,
  selectSettingsTab,
  setModel,
  settingsOpen,
  settingsTab,
  skillDraft,
  skillQuery,
  stats,
  tools,
  url,
  type SettingsTab,
} from "../store";
import { PressButton } from "./primitives";

export function SettingsDialog() {
  return (
    <Dialog
      open={settingsOpen()}
      animation="fade"
      onOpenChange={(event) => {
        if (!event.open) closeSettings();
      }}
      backdropClass="bg-black/40"
      class="m-auto overflow-hidden rounded-2xl border border-border bg-card"
      style={{ width: 760, height: 560 }}
    >
      <View class="flex-1 flex-row" style={{ minHeight: 0 }}>
        <View class="w-48 flex-col gap-1 border-r border-border bg-sidebar p-3">
          <Text class="text-xs font-medium text-muted-foreground px-2 pb-1">
            SETTINGS
          </Text>
          <SettingsNavButton label="Skills" tab="skills" />
          <SettingsNavButton label="Notes" tab="notes" />
          <SettingsNavButton label="Tools" tab="tools" />
          <SettingsNavButton label="Settings" tab="settings" />
        </View>
        <View
          class="flex-1 flex-col gap-3 p-4"
          style={{ minWidth: 0, minHeight: 0 }}
        >
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-semibold">{tabLabel()}</Text>
            <PressButton label="Close" onPress={closeSettings} />
          </View>
          <If when={settingsTab() === "skills"}>
            <SkillsPanel />
          </If>
          <If when={settingsTab() === "notes"}>
            <NotesPanel />
          </If>
          <If when={settingsTab() === "tools"}>
            <ToolsPanel />
          </If>
          <If when={settingsTab() === "settings"}>
            <SettingsPanel />
          </If>
        </View>
      </View>
    </Dialog>
  );
}

function SettingsNavButton(props: { label: string; tab: SettingsTab }) {
  return (
    <View
      class="rounded-md px-3 py-2"
      classList={{ "bg-sidebar-accent": settingsTab() === props.tab }}
      hoverStyle={{ backgroundColor: token("sidebar-accent") }}
      activeStyle={{ opacity: 0.85 }}
      onPress={() => selectSettingsTab(props.tab)}
    >
      <Text class="text-sm">{props.label}</Text>
    </View>
  );
}

function tabLabel(): string {
  switch (settingsTab()) {
    case "skills":
      return "Skills";
    case "notes":
      return "Notes";
    case "tools":
      return "Tools";
    case "settings":
      return "Settings";
    default:
      return "Settings";
  }
}

function SkillsPanel() {
  return (
    <View class="flex-1 flex-col gap-2" style={{ minHeight: 0 }}>
      <View class="flex-row items-center gap-2">
        <Input
          value={skillQuery()}
          onChange={(event) => skillQuery.set(event.value)}
          placeholder="filter skills"
          class="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <PressButton label="New" primary onPress={newSkill} />
      </View>
      <Scroll
        class="flex-1"
        contentClass="flex-col gap-1"
        style={{ minHeight: 0 }}
      >
        <Each of={filteredSkills()} key={(skill) => skill.name}>
          {(skill) => (
            <View
              class="rounded-md border border-border px-3 py-2 gap-0.5"
              classList={{
                "bg-muted": skillDraft()?.original === skill().name,
              }}
              onPress={() => openSkill(skill().name)}
            >
              <Text class="text-sm font-medium">{skill().name}</Text>
              <Text class="text-xs text-muted-foreground">
                {skill().description}
              </Text>
            </View>
          )}
        </Each>
        <If when={filteredSkills().length === 0}>
          <Text class="text-xs text-muted-foreground">
            No skills yet. Create one with New.
          </Text>
        </If>
      </Scroll>
    </View>
  );
}

function NotesPanel() {
  return (
    <View class="flex-1 flex-col gap-2" style={{ minHeight: 0 }}>
      <Input
        multiline
        value={noteDraft()}
        onChange={(event) => noteDraft.set(event.value)}
        placeholder="Save a fact for every turn…"
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      <View class="flex-row items-center gap-2">
        <PressButton
          label={notePinned() ? "Pinned" : "Not pinned"}
          onPress={() => notePinned.set(!notePinned())}
        />
        <PressButton
          label="Save note"
          primary
          disabled={noteDraft().trim().length === 0}
          onPress={addNote}
        />
      </View>
      <Scroll
        class="flex-1"
        contentClass="flex-col gap-1"
        style={{ minHeight: 0 }}
      >
        <Each of={notes()} key={(note) => note.id}>
          {(note) => <NoteItem note={note()} />}
        </Each>
        <If when={notes().length === 0}>
          <Text class="text-xs text-muted-foreground">No memories yet.</Text>
        </If>
      </Scroll>
    </View>
  );
}

function NoteItem(props: { note: NoteRow }) {
  const note = props.note;
  return (
    <View class="rounded-md border border-border px-3 py-2 gap-1">
      <Text class="text-xs">
        {note.pinned ? "📌 " : ""}
        {note.content}
      </Text>
      <View class="flex-row items-center justify-between">
        <Text class="text-xs text-muted-foreground">
          {note.tags || "memory"} · {formatTime(note.updated_at)}
        </Text>
        <View class="flex-row gap-2">
          <PressButton small label="Edit" onPress={() => editNote(note)} />
          <PressButton
            small
            label="Delete"
            danger
            onPress={() => deleteNote(note.id)}
          />
        </View>
      </View>
    </View>
  );
}

function ToolsPanel() {
  return (
    <Scroll
      class="flex-1"
      contentClass="flex-col gap-1"
      style={{ minHeight: 0 }}
    >
      <Each of={tools()} key={(tool) => tool.name}>
        {(tool) => (
          <View class="rounded-md border border-border px-3 py-2 gap-0.5">
            <Text class="text-sm font-mono">{tool().name}</Text>
            <Text class="text-xs text-muted-foreground">
              {tool().description}
            </Text>
          </View>
        )}
      </Each>
      <If when={tools().length === 0}>
        <Text class="text-xs text-muted-foreground">No tools reported.</Text>
      </If>
    </Scroll>
  );
}

function SettingsPanel() {
  return (
    <Scroll
      class="flex-1"
      contentClass="flex-col gap-3"
      style={{ minHeight: 0 }}
    >
      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">MODEL</Text>
        <Text class="text-sm">
          {model()} · {compact(numCtx())} ctx
        </Text>
        <Input
          value={modelDraft()}
          onChange={(event) => modelDraft.set(event.value)}
          class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <View class="flex-row gap-2">
          <PressButton
            label="Use model"
            primary
            onPress={() => setModel(modelDraft())}
          />
          <PressButton label="List models" onPress={loadModels} />
        </View>
        <Each of={models()} key={(entry) => entry.id}>
          {(entry) => (
            <View
              onPress={() => {
                modelDraft.set(entry().id);
                setModel(entry().id);
              }}
            >
              <Text class="text-xs font-mono">{entry().id}</Text>
            </View>
          )}
        </Each>
      </View>

      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">CORE</Text>
        <Text class="text-xs">ws {url()}</Text>
        <Text class="text-xs">
          provider {config()?.provider_tag ?? ""} ·{" "}
          {config()?.provider_type ?? ""}
        </Text>
        <Text class="text-xs">home {config()?.home ?? ""}</Text>
        <Text class="text-xs">database {config()?.db_path ?? ""}</Text>
        <Text class="text-xs">skills {config()?.skills_dir ?? ""}</Text>
        <Text class="text-xs">system {config()?.prompt_path ?? ""}</Text>
      </View>

      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">STATS</Text>
        <Text class="text-xs">
          {stats()?.sessions ?? 0} sessions · {stats()?.messages ?? 0} messages
          · {stats()?.summaries ?? 0} summaries · {stats()?.notes ?? 0} notes ·{" "}
          {stats()?.skills ?? 0} skills
        </Text>
        <Text class="text-xs text-muted-foreground">
          context {ctxChars() === null ? "—" : compact(ctxChars() as number)}{" "}
          chars
        </Text>
      </View>

      <View class="flex-row gap-2">
        <PressButton label="Compress history" onPress={compressHistory} />
        <PressButton label="Disconnect" danger onPress={disconnect} />
      </View>
    </Scroll>
  );
}
