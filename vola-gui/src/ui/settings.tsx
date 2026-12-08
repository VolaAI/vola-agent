// The settings modal and its tabs: agents (skills, notes, tools), the LLM
// configuration, and appearance (theme colors and language).

import { Scroll, Text, View, appInfo, createMotion, effect, signal, token } from "nsh";
import {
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
  networkProxy,
  setAppearanceMode,
  setLocaleChoice,
  setNetworkProxy,
  setStayInTray,
  setThemeColor,
  stayInTray,
  themeColor,
  type AppearanceMode,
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
  serverVersion,
  skillDraft,
  skillQuery,
  stats,
  tools,
  url,
  type SettingsTab,
} from "../store";
import { PressButton } from "./primitives";

const settingsSearch = signal("");

interface SettingsEntry {
  tab: SettingsTab;
  label: TranslationKey;
  keywords: string[];
}

interface SettingsGroup {
  section: TranslationKey;
  entries: SettingsEntry[];
}

// The rail's order: appearance, the agent's libraries, the LLM settings, the
// network and the app's information.
const SETTINGS_GROUPS: SettingsGroup[] = [
  {
    section: "nav.appearance",
    entries: [
      {
        tab: "appearance",
        label: "tab.appearance",
        keywords: [
          "appearance",
          "theme",
          "color",
          "colors",
          "rgb",
          "language",
          "dark",
          "light",
          "tray",
        ],
      },
    ],
  },
  {
    section: "nav.agents",
    entries: [
      { tab: "skills", label: "tab.skills", keywords: ["skills", "agent"] },
      {
        tab: "notes",
        label: "tab.notes",
        keywords: ["notes", "memory", "memories"],
      },
      { tab: "tools", label: "tab.tools", keywords: ["tools", "tool"] },
    ],
  },
  {
    section: "nav.llm",
    entries: [
      {
        tab: "settings",
        label: "tab.settings",
        keywords: ["llm", "model", "models", "provider", "core", "stats"],
      },
    ],
  },
  {
    section: "nav.network",
    entries: [
      {
        tab: "network",
        label: "tab.network",
        keywords: ["network", "proxy", "http", "https"],
      },
    ],
  },
  {
    section: "nav.about",
    entries: [
      {
        tab: "about",
        label: "tab.about",
        keywords: ["about", "version", "build", "id"],
      },
    ],
  },
];

function matchesSettings(entry: SettingsEntry, query: string): boolean {
  if (!query) return true;
  const label = tr(entry.label).toLowerCase();
  return label.includes(query) || entry.keywords.some((keyword) => keyword.includes(query));
}

function visibleSettingsGroups(): SettingsGroup[] {
  const query = settingsSearch().trim().toLowerCase();
  if (!query) return SETTINGS_GROUPS;
  return SETTINGS_GROUPS.map((group) => ({
    section: group.section,
    entries: group.entries.filter((entry) => matchesSettings(entry, query)),
  })).filter((group) => group.entries.length > 0);
}

export function SettingsDialog() {
  return (
    <Dialog
      open={settingsOpen()}
      animation="fade"
      onOpenChange={(event) => {
        if (event.open) {
          settingsSearch.set("");
          return;
        }
        customColorOpen.set(false);
        closeSettings();
      }}
      backdropClass="bg-black/40"
      class="m-auto overflow-hidden rounded-2xl border border-border bg-card"
      style={{ width: 760, height: 560 }}
    >
      <View class="flex-1 flex-row" style={{ minHeight: 0 }}>
        <View class="w-56 flex-col gap-2 border-r border-border bg-sidebar p-3">
          <View class="flex-row items-center gap-1 rounded-md border border-border bg-background px-2">
            <Text class="text-xs text-muted-foreground">⌕</Text>
            <Input
              value={settingsSearch()}
              onChange={(event) => settingsSearch.set(event.value)}
              placeholder={tr("settings.search")}
              testID="settings-search"
              class="flex-1 py-1 text-sm"
            />
          </View>
          <Scroll class="flex-1" contentClass="flex-col gap-1" style={{ minHeight: 0 }}>
            <Each of={visibleSettingsGroups()} key={(group) => group.section}>
              {(group) => (
                <View class="flex-col gap-1">
                  <Text class="text-xs font-medium text-muted-foreground px-2 pt-3 pb-1">
                    {tr(group().section)}
                  </Text>
                  <Each of={group().entries} key={(entry) => entry.tab}>
                    {(entry) => <SettingsNavButton label={tr(entry().label)} tab={entry().tab} />}
                  </Each>
                </View>
              )}
            </Each>
            <If when={visibleSettingsGroups().length === 0}>
              <Text class="text-xs text-muted-foreground px-2 py-2">
                {tr("settings.noMatches")}
              </Text>
            </If>
          </Scroll>
        </View>
        <View class="flex-1 flex-col gap-3 p-4" style={{ minWidth: 0, minHeight: 0 }}>
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-semibold">{tabLabel()}</Text>
            <PressButton label={tr("common.close")} onPress={closeSettings} />
          </View>
          <If when={settingsTab() === "appearance"}>
            <AppearancePanel />
          </If>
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
          <If when={settingsTab() === "network"}>
            <NetworkPanel />
          </If>
          <If when={settingsTab() === "about"}>
            <AboutPanel />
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
      style={{
        transitionProperty: "background-color",
        transitionDuration: 160,
        transitionTimingFunction: "ease",
      }}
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

const proxyDraft = signal("");

function NetworkPanel() {
  effect(() => {
    proxyDraft.set(networkProxy());
  });
  return (
    <Scroll class="flex-1" contentClass="flex-col gap-3" style={{ minHeight: 0 }}>
      <View class="flex-col gap-1">
        <Text class="text-xs font-medium text-muted-foreground">{tr("network.proxy")}</Text>
        <Input
          value={proxyDraft()}
          onChange={(event) => proxyDraft.set(event.value)}
          onSubmit={() => setNetworkProxy(proxyDraft())}
          placeholder={tr("network.proxyPlaceholder")}
          testID="proxy-input"
          class="rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <Text class="text-xs text-muted-foreground">{tr("network.hint")}</Text>
      </View>
      <View class="flex-row gap-2">
        <PressButton
          label={tr("common.save")}
          primary
          onPress={() => setNetworkProxy(proxyDraft())}
        />
        <PressButton label={tr("common.cancel")} onPress={() => proxyDraft.set(networkProxy())} />
      </View>
    </Scroll>
  );
}

function AboutPanel() {
  const info = appInfo();
  return (
    <Scroll class="flex-1" contentClass="flex-col gap-3" style={{ minHeight: 0 }}>
      <View class="flex-col gap-1">
        <Text class="text-2xl font-semibold">Vola</Text>
        <Text class="text-sm text-muted-foreground">{tr("about.tagline")}</Text>
        <Text class="text-xs text-muted-foreground">
          {info.development ? tr("about.development") : tr("about.release")}
        </Text>
      </View>
      <View class="flex-col gap-1">
        <AboutRow label={tr("about.version")} value={info.version ?? "—"} />
        <AboutRow
          label={tr("about.build")}
          value={info.build === null ? "—" : String(info.build)}
        />
        <AboutRow label={tr("about.id")} value={info.id ?? "—"} />
        <AboutRow label={tr("about.core")} value={serverVersion() === "" ? "—" : serverVersion()} />
      </View>
    </Scroll>
  );
}

function AboutRow(props: { label: string; value: string }) {
  return (
    <View class="flex-row items-center justify-between border-b border-border py-1">
      <Text class="text-xs text-muted-foreground">{props.label}</Text>
      <Text class="text-xs font-mono">{props.value}</Text>
    </View>
  );
}

const customColorOpen = signal(false);
const customColorDraft = signal(DEFAULT_COLOR);
const languageOpen = signal(false);

function isCustomColor(): boolean {
  const current = themeColor().toLowerCase();
  return !ACCENTS.some((preset) => preset.color.toLowerCase() === current);
}

function AppearancePanel() {
  const motion = createMotion({ enter: "fadeIn" });
  const languageItems = (): SelectItem[] => [
    { value: "system", title: tr("common.system") },
    ...LANGUAGES.map((language) => ({
      value: language.code,
      title: language.label,
    })),
  ];
  return (
    <Scroll class="flex-1" contentClass="flex-col gap-4" style={{ ...motion.style, minHeight: 0 }}>
      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.mode")}</Text>
        <View class="flex-row gap-2">
          <ModeButton mode="system" label={tr("common.system")} />
          <ModeButton mode="light" label={tr("common.light")} />
          <ModeButton mode="dark" label={tr("common.dark")} />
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
            primary={isCustomColor()}
            selected={isCustomColor()}
            testID="custom-color-button"
            onPress={() => {
              customColorDraft.set(themeColor());
              customColorOpen.set(true);
            }}
          />
        </View>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.tray")}</Text>
        <View
          class="flex-row items-center gap-2 rounded-md px-2 py-2"
          style={{
            transitionProperty: "background-color",
            transitionDuration: 160,
            transitionTimingFunction: "ease",
          }}
          role="checkbox"
          accessibilityState={{ checked: stayInTray() }}
          testID="tray-toggle"
          hoverStyle={{ backgroundColor: token("secondary") }}
          activeStyle={{ opacity: 0.85 }}
          onPress={() => setStayInTray(!stayInTray())}
        >
          <View
            class="rounded items-center justify-center"
            style={{
              width: 18,
              height: 18,
              borderWidth: 1,
              borderColor: stayInTray() ? token("primary") : token("border"),
              backgroundColor: stayInTray() ? token("primary") : "transparent",
              transitionProperty: "background-color, border-color",
              transitionDuration: 160,
              transitionTimingFunction: "ease",
            }}
          >
            <If when={stayInTray()}>
              <Text class="text-xs" style={{ color: token("primary-foreground") }}>
                ✓
              </Text>
            </If>
          </View>
          <Text class="text-sm">{tr("appearance.trayOption")}</Text>
        </View>
        <Text class="text-xs text-muted-foreground">{tr("appearance.trayHint")}</Text>
      </View>

      <View class="flex-col gap-2">
        <Text class="text-xs font-medium text-muted-foreground">{tr("appearance.language")}</Text>
        <Select
          value={localeChoice()}
          items={languageItems()}
          onOpenChange={(event) => languageOpen.set(event.open)}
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
              style={{
                transitionProperty: "background-color, border-color",
                transitionDuration: 160,
                transitionTimingFunction: "ease",
              }}
              testID="language-select"
              hoverStyle={{ backgroundColor: token("secondary") }}
            >
              <Text class="text-sm">
                {localeChoice() === "system" ? tr("common.system") : languageLabel(localeChoice())}
              </Text>
              <Text
                class="text-xs text-muted-foreground"
                style={{
                  transform: [{ rotate: languageOpen() ? "180deg" : "0deg" }],
                  transitionProperty: "transform",
                  transitionDuration: 160,
                  transitionTimingFunction: "ease",
                }}
              >
                ▾
              </Text>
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

function ModeButton(props: { mode: AppearanceMode; label: string }) {
  const selected = () => appearanceMode() === props.mode;
  return (
    <View
      class="rounded-md px-3 py-1.5"
      classList={{ "bg-primary": selected(), "border border-border": !selected() }}
      style={{
        transitionProperty: "background-color, border-color",
        transitionDuration: 160,
        transitionTimingFunction: "ease",
      }}
      hoverStyle={{ opacity: 0.9 }}
      activeStyle={{ opacity: 0.8 }}
      accessibilityState={{ selected: selected() }}
      testID={"mode-" + props.mode}
      onPress={() => setAppearanceMode(props.mode)}
    >
      <Text
        class="text-sm font-medium"
        classList={{ "text-primary-foreground": selected() }}
        style={{
          transitionProperty: "color",
          transitionDuration: 160,
          transitionTimingFunction: "ease",
        }}
      >
        {props.label}
      </Text>
    </View>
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
        onChange={(event) => customColorDraft.set(event.formatted)}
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
        transitionProperty: "border-color, opacity",
        transitionDuration: 160,
        transitionTimingFunction: "ease",
      }}
      hoverStyle={{ opacity: 0.88 }}
      activeStyle={{ opacity: 0.75 }}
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
