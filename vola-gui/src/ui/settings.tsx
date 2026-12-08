// The settings modal and its tabs: agents (skills, notes, tools), the LLM
// configuration, and appearance (theme colors and language).

import { Scroll, Text, View, signal, token } from "nsh";
import {
  Checkbox,
  ColorArea,
  ColorField,
  ColorPicker,
  ColorSlider,
  ColorSwatch,
  Dialog,
  Input,
  Select,
  type SelectItem,
} from "nsh/base";

import { ACCENTS, DEFAULT_COLOR, type AccentPreset } from "../appearance";
import { LANGUAGES, languageLabel, tr, type LocaleChoice, type TranslationKey } from "../i18n";
import type { NoteRow } from "../protocol";
import {
  appearanceMode,
  localeChoice,
  setAppearanceMode,
  setLocaleChoice,
  setStayInTray,
  setThemeColor,
  stayInTray,
  themeColor,
} from "../settings";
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
        if (!event.open) {
          customColorOpen.set(false);
          closeSettings();
        }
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
  return tr(("tab." + settingsTab()) as TranslationKey);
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

const customColorOpen = signal(false);
const customColorDraft = signal(DEFAULT_COLOR);

function AppearancePanel() {
  const languageItems = (): SelectItem[] => [
    { value: "system", title: tr("common.system") },
    ...LANGUAGES.map((language) => ({
      value: language.code,
      title: language.label,
    })),
  ];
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
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.color")}</Text>
        <View class="flex-row items-center gap-3">
          <Each of={ACCENTS} key={(preset) => preset.id}>
            {(preset) => <AccentSwatch preset={preset()} />}
          </Each>
          <PressButton
            small
            label={tr("appearance.custom")}
            onPress={() => {
              customColorDraft.set(themeColor());
              customColorOpen.set(true);
            }}
          />
        </View>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.tray")}</Text>
        <Checkbox
          testID="tray-toggle"
          checked={stayInTray()}
          onChange={(event) => setStayInTray(event.checked)}
          indicatorClass="rounded border border-border bg-background"
          indicatorStyle={{ width: 18, height: 18 }}
          indicator={<Text class="text-xs text-primary">✓</Text>}
        >
          <Text class="text-sm">{tr("appearance.trayOption")}</Text>
        </Checkbox>
        <Text class="text-xs text-muted-foreground">{tr("appearance.trayHint")}</Text>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.language")}</Text>
        <Select
          value={localeChoice()}
          items={languageItems()}
          onChange={(event) => {
            const value = event.value;
            if (value === "system" || value !== null) {
              setLocaleChoice(value as LocaleChoice);
            }
          }}
          class="w-64"
          trigger={
            <View
              class="w-64 flex-row items-center justify-between rounded-md border border-border bg-background px-3 py-2"
              testID="language-select"
              hoverStyle={{ backgroundColor: token("secondary") }}
            >
              <Text class="text-sm">
                {localeChoice() === "system" ? tr("common.system") : languageLabel(localeChoice())}
              </Text>
              <Text class="text-xs text-muted-foreground">▾</Text>
            </View>
          }
          popupClass="rounded-md border border-border bg-card p-1 shadow-lg"
          itemClass="rounded px-3 py-1.5"
        />
        <Text class="text-xs text-muted-foreground">{tr("appearance.languageHint")}</Text>
      </View>

      <CustomColorDialog />
    </Scroll>
  );
}

function CustomColorDialog() {
  return (
    <Dialog
      open={customColorOpen()}
      animation="fade"
      testID="custom-color-dialog"
      onOpenChange={(event) => {
        if (!event.open) customColorOpen.set(false);
      }}
      backdropClass="bg-black/40"
      class="m-auto gap-3 rounded-2xl border border-border bg-card p-5"
      style={{ width: 380 }}
    >
      <Text class="text-base font-semibold">{tr("appearance.customTitle")}</Text>
      <ColorPicker
        value={customColorDraft()}
        format="hex"
        onChange={(event) => customColorDraft.set(event.value)}
        class="gap-3"
      >
        <ColorArea
          class="h-36 w-full rounded-lg"
          accessibilityLabel={tr("appearance.customTitle")}
        />
        <ColorSlider
          colorSpace="rgb"
          channel="red"
          class="h-6 justify-center px-1"
          trackClass="h-3 rounded-full"
        />
        <ColorSlider
          colorSpace="rgb"
          channel="green"
          class="h-6 justify-center px-1"
          trackClass="h-3 rounded-full"
        />
        <ColorSlider
          colorSpace="rgb"
          channel="blue"
          class="h-6 justify-center px-1"
          trackClass="h-3 rounded-full"
        />
        <View class="flex-row items-center gap-2">
          <ColorField
            colorSpace="rgb"
            channel="red"
            accessibilityLabel={tr("appearance.red")}
            class="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs"
          />
          <ColorField
            colorSpace="rgb"
            channel="green"
            accessibilityLabel={tr("appearance.green")}
            class="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs"
          />
          <ColorField
            colorSpace="rgb"
            channel="blue"
            accessibilityLabel={tr("appearance.blue")}
            class="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs"
          />
          <ColorSwatch class="rounded-md border border-border" style={{ width: 32, height: 32 }} />
        </View>
      </ColorPicker>
      <View class="flex-row justify-end gap-2">
        <PressButton label={tr("common.cancel")} onPress={() => customColorOpen.set(false)} />
        <PressButton
          label={tr("common.apply")}
          primary
          onPress={() => {
            setThemeColor(customColorDraft());
            customColorOpen.set(false);
          }}
        />
      </View>
    </Dialog>
  );
}

function AccentSwatch(props: { preset: AccentPreset }) {
  const selected = () => themeColor().toLowerCase() === props.preset.color.toLowerCase();
  return (
    <View
      class="rounded-full items-center justify-center"
      style={{
        width: 30,
        height: 30,
        backgroundColor: props.preset.color,
        borderWidth: 2,
        borderColor: selected() ? token("foreground") : "transparent",
      }}
      accessibilityLabel={tr(props.preset.label as TranslationKey)}
      accessibilityState={{ selected: selected() }}
      onPress={() => setThemeColor(props.preset.color)}
    >
      <If when={selected()}>
        <Text class="text-xs text-white">✓</Text>
      </If>
    </View>
  );
}
