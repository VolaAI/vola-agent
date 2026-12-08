// The settings modal and its tabs: agents (skills, notes, tools), the LLM
// configuration, and appearance (theme colors and language).

import { Scroll, Text, View, token } from "nsh";
import { Dialog, Input } from "nsh/base";

import {
  ACCENTS,
  appearanceMode,
  darkAccent,
  lightAccent,
  setAppearanceMode,
  setDarkAccent,
  setLightAccent,
  type AccentPreset,
} from "../appearance";
import { localeChoice, setLocaleChoice, tr } from "../i18n";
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
            {tr("nav.agents")}
          </Text>
          <SettingsNavButton label={tr("tab.skills")} tab="skills" />
          <SettingsNavButton label={tr("tab.notes")} tab="notes" />
          <SettingsNavButton label={tr("tab.tools")} tab="tools" />
          <Text class="text-xs font-medium text-muted-foreground px-2 pt-3 pb-1">
            {tr("nav.llm")}
          </Text>
          <SettingsNavButton label={tr("tab.settings")} tab="settings" />
          <Text class="text-xs font-medium text-muted-foreground px-2 pt-3 pb-1">
            {tr("nav.appearance")}
          </Text>
          <SettingsNavButton label={tr("tab.appearance")} tab="appearance" />
        </View>
        <View class="flex-1 flex-col gap-3 p-4" style={{ minWidth: 0, minHeight: 0 }}>
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-semibold">{tabLabel()}</Text>
            <PressButton label={tr("common.close")} onPress={closeSettings} />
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
          <If when={settingsTab() === "appearance"}>
            <AppearancePanel />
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
  return tr("tab." + settingsTab());
}

function SkillsPanel() {
  return (
    <View class="flex-1 flex-col gap-2" style={{ minHeight: 0 }}>
      <View class="flex-row items-center gap-2">
        <Input
          value={skillQuery()}
          onChange={(event) => skillQuery.set(event.value)}
          placeholder={tr("skills.filter")}
          class="flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <PressButton label={tr("common.new")} primary onPress={newSkill} />
      </View>
      <Scroll class="flex-1" contentClass="flex-col gap-1" style={{ minHeight: 0 }}>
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
              <Text class="text-xs text-muted-foreground">{skill().description}</Text>
            </View>
          )}
        </Each>
        <If when={filteredSkills().length === 0}>
          <Text class="text-xs text-muted-foreground">{tr("skills.empty")}</Text>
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
        placeholder={tr("notes.placeholder")}
        class="rounded-md border border-border bg-background px-3 py-2 text-sm"
      />
      <View class="flex-row items-center gap-2">
        <PressButton
          label={notePinned() ? tr("notes.pinned") : tr("notes.notPinned")}
          onPress={() => notePinned.set(!notePinned())}
        />
        <PressButton
          label={tr("notes.save")}
          primary
          disabled={noteDraft().trim().length === 0}
          onPress={addNote}
        />
      </View>
      <Scroll class="flex-1" contentClass="flex-col gap-1" style={{ minHeight: 0 }}>
        <Each of={notes()} key={(note) => note.id}>
          {(note) => <NoteItem note={note()} />}
        </Each>
        <If when={notes().length === 0}>
          <Text class="text-xs text-muted-foreground">{tr("notes.empty")}</Text>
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
          {note.tags || tr("notes.tags")} · {formatTime(note.updated_at)}
        </Text>
        <View class="flex-row gap-2">
          <PressButton small label={tr("common.edit")} onPress={() => editNote(note)} />
          <PressButton
            small
            label={tr("common.delete")}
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
    <Scroll class="flex-1" contentClass="flex-col gap-1" style={{ minHeight: 0 }}>
      <Each of={tools()} key={(tool) => tool.name}>
        {(tool) => (
          <View class="rounded-md border border-border px-3 py-2 gap-0.5">
            <Text class="text-sm font-mono">{tool().name}</Text>
            <Text class="text-xs text-muted-foreground">{tool().description}</Text>
          </View>
        )}
      </Each>
      <If when={tools().length === 0}>
        <Text class="text-xs text-muted-foreground">{tr("tools.empty")}</Text>
      </If>
    </Scroll>
  );
}

function SettingsPanel() {
  return (
    <Scroll class="flex-1" contentClass="flex-col gap-3" style={{ minHeight: 0 }}>
      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">{tr("settings.model")}</Text>
        <Text class="text-sm">
          {model()} · {compact(numCtx())} {tr("chat.ctx")}
        </Text>
        <Input
          value={modelDraft()}
          onChange={(event) => modelDraft.set(event.value)}
          class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <View class="flex-row gap-2">
          <PressButton
            label={tr("settings.useModel")}
            primary
            onPress={() => setModel(modelDraft())}
          />
          <PressButton label={tr("settings.listModels")} onPress={loadModels} />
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
        <Text class="text-xs font-medium text-muted-foreground">{tr("settings.core")}</Text>
        <Text class="text-xs">ws {url()}</Text>
        <Text class="text-xs">
          {tr("settings.provider")} {config()?.provider_tag ?? ""} · {config()?.provider_type ?? ""}
        </Text>
        <Text class="text-xs">
          {tr("settings.home")} {config()?.home ?? ""}
        </Text>
        <Text class="text-xs">
          {tr("settings.database")} {config()?.db_path ?? ""}
        </Text>
        <Text class="text-xs">
          {tr("settings.skillsDir")} {config()?.skills_dir ?? ""}
        </Text>
        <Text class="text-xs">
          {tr("settings.systemPrompt")} {config()?.prompt_path ?? ""}
        </Text>
      </View>

      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">{tr("settings.stats")}</Text>
        <Text class="text-xs">
          {stats()?.sessions ?? 0} {tr("stats.sessions")} · {stats()?.messages ?? 0}{" "}
          {tr("stats.messages")} · {stats()?.summaries ?? 0} {tr("stats.summaries")} ·{" "}
          {stats()?.notes ?? 0} {tr("stats.notes")} · {stats()?.skills ?? 0} {tr("stats.skills")}
        </Text>
        <Text class="text-xs text-muted-foreground">
          {tr("settings.context")} {ctxChars() === null ? "—" : compact(ctxChars() as number)}{" "}
          {tr("settings.chars")}
        </Text>
      </View>

      <View class="flex-row gap-2">
        <PressButton label={tr("settings.compress")} onPress={compressHistory} />
        <PressButton label={tr("settings.disconnect")} danger onPress={disconnect} />
      </View>
    </Scroll>
  );
}

function AppearancePanel() {
  return (
    <Scroll class="flex-1" contentClass="flex-col gap-4" style={{ minHeight: 0 }}>
      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.mode")}</Text>
        <View class="flex-row gap-2">
          <PressButton
            small
            label={tr("common.system")}
            primary={appearanceMode() === "system"}
            onPress={() => setAppearanceMode("system")}
          />
          <PressButton
            small
            label={tr("common.light")}
            primary={appearanceMode() === "light"}
            onPress={() => setAppearanceMode("light")}
          />
          <PressButton
            small
            label={tr("common.dark")}
            primary={appearanceMode() === "dark"}
            onPress={() => setAppearanceMode("dark")}
          />
        </View>
        <Text class="text-xs text-muted-foreground">{tr("appearance.modeHint")}</Text>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.lightColor")}</Text>
        <View class="flex-row gap-3">
          <Each of={ACCENTS} key={(preset) => preset.id}>
            {(preset) => <AccentSwatch preset={preset()} dark={false} />}
          </Each>
        </View>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.darkColor")}</Text>
        <View class="flex-row gap-3">
          <Each of={ACCENTS} key={(preset) => preset.id}>
            {(preset) => <AccentSwatch preset={preset()} dark />}
          </Each>
        </View>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.language")}</Text>
        <View class="flex-row gap-2">
          <PressButton
            small
            label={tr("common.system")}
            primary={localeChoice() === "system"}
            onPress={() => setLocaleChoice("system")}
          />
          <PressButton
            small
            label="English"
            primary={localeChoice() === "en"}
            onPress={() => setLocaleChoice("en")}
          />
          <PressButton
            small
            label="中文"
            primary={localeChoice() === "zh-CN"}
            onPress={() => setLocaleChoice("zh-CN")}
          />
        </View>
        <Text class="text-xs text-muted-foreground">{tr("appearance.languageHint")}</Text>
      </View>
    </Scroll>
  );
}

function AccentSwatch(props: { preset: AccentPreset; dark: boolean }) {
  const selected = () =>
    props.dark ? darkAccent() === props.preset.id : lightAccent() === props.preset.id;
  const color = () => (props.dark ? props.preset.dark.primary : props.preset.light.primary);
  return (
    <View
      class="rounded-full items-center justify-center"
      style={{
        width: 30,
        height: 30,
        backgroundColor: color(),
        borderWidth: 2,
        borderColor: selected() ? token("foreground") : "transparent",
      }}
      accessibilityLabel={
        tr(props.preset.label) + " (" + (props.dark ? tr("common.dark") : tr("common.light")) + ")"
      }
      accessibilityState={{ selected: selected() }}
      onPress={() =>
        props.dark ? setDarkAccent(props.preset.id) : setLightAccent(props.preset.id)
      }
    >
      <If when={selected()}>
        <Text class="text-xs text-white">✓</Text>
      </If>
    </View>
  );
}
