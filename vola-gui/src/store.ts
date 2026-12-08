// The GUI's state: one shared WebSocket to `vola-core`, signals the UI reads.

import { computed, signal } from "nsh";
import { AlertDialog } from "nsh/base";
import type {
  ClientMessage,
  ConfigView,
  ModelInfo,
  NoteRow,
  ServerMessage,
  SessionRow,
  SkillView,
  Stats,
  StoredMessage,
  SummaryRow,
  ToolView,
  TurnProgress,
  TurnReport,
} from "./protocol";
import { tr } from "./i18n";

export type ConnectionState = "idle" | "connecting" | "open" | "closed" | "error";

export interface UiMessage {
  key: string;
  role: "user" | "assistant" | "tool" | "system";
  content: string;
  toolName?: string | null;
  meta?: string;
  error?: boolean;
  createdAt?: number;
}

export interface ToolActivity {
  name: string;
  args: string;
  result: string | null;
  error: boolean;
}

export interface TurnState {
  running: boolean;
  progress: TurnProgress | null;
  tools: ToolActivity[];
  notices: string[];
}

// ---------- connection ----------

export const url = signal("ws://127.0.0.1:8765");
export const connection = signal<ConnectionState>("idle");
/** The socket is open and its first `status` has arrived, so the session
 * list is known: the shell waits for it instead of opening empty. */
export const sessionsReady = signal(false);
export const lastError = signal<string | null>(null);
export const coreStatus = signal("");
export const toast = signal<string | null>(null);

// ---------- server snapshot ----------

export const serverVersion = signal("");
export const config = signal<ConfigView | null>(null);
export const sessions = signal<SessionRow[]>([]);
export const skills = signal<SkillView[]>([]);
export const notes = signal<NoteRow[]>([]);
export const tools = signal<ToolView[]>([]);
export const stats = signal<Stats | null>(null);
export const models = signal<ModelInfo[]>([]);
export const model = signal("");
export const numCtx = signal(0);
export const budgetChars = signal(0);
export const ctxChars = signal<number | null>(null);
export const agentError = signal<string | null>(null);
export const sessionId = signal<number | null>(null);
export const renameTarget = signal<{ id: number; title: string } | null>(null);
export const renameDraft = signal("");

// ---------- conversation ----------

export const messages = signal<UiMessage[]>([]);
export const summary = signal<SummaryRow | null>(null);
export const turn = signal<TurnState | null>(null);
export const draft = signal("");
export const commandLog = signal<string[]>([]);
/** A session's history is on its way: the transcript shows a spinner. */
export const loadingSession = signal(false);

// ---------- layout ----------

/** The session sidebar shows; the status bar's left button toggles it. */
export const sidebarVisible = signal(true);
/** The sidebar's width, dragged on the divider and kept across show/hide. */
export const sidebarWidth = signal(256);
/** The composer's height, dragged on its top handle. */
export const composerHeight = signal(72);
/** The command line below the composer shows. */
export const commandOpen = signal(true);
/** What the command line holds, before it runs. */
export const commandLine = signal("");

export function toggleSidebar() {
  sidebarVisible.update((visible) => !visible);
}

export function toggleCommandLine() {
  commandOpen.update((open) => !open);
}

/** Runs the command line: a slash command as is, anything else as `/! …`. */
export function runCommandLine() {
  const raw = commandLine().trim();
  if (!raw) return;
  commandLine.set("");
  send({ type: "command", line: raw.startsWith("/") ? raw : "/! " + raw });
}

// ---------- settings ----------

export type SettingsTab =
  | "skills"
  | "notes"
  | "tools"
  | "settings"
  | "appearance"
  | "network"
  | "about";
export const settingsOpen = signal(false);
export const settingsTab = signal<SettingsTab>("skills");

/** The skill being created or edited; `original` is its name, or null for a new one. */
export interface SkillDraft {
  original: string | null;
  name: string;
  description: string;
  tags: string;
  body: string;
}
export const skillDraft = signal<SkillDraft | null>(null);
export const skillQuery = signal("");

/** The note being edited in place, or null. */
export interface NoteDraft {
  id: number;
  content: string;
  pinned: boolean;
}
export const noteEditing = signal<NoteDraft | null>(null);
export const noteDraft = signal("");
export const notePinned = signal(true);
export const modelDraft = signal("");

// ---------- derived ----------

export const busy = computed(() => turn()?.running === true);

export const contextPercent = computed(() => {
  const used = ctxChars();
  const budget = budgetChars();
  if (!used || !budget) return 0;
  return Math.min(100, Math.round((used / budget) * 100));
});

export const activeTitle = computed(() => {
  const id = sessionId();
  if (id === null) return "New chat";
  const row = sessions().find((s) => s.id === id);
  return row && row.title ? row.title : "Untitled session";
});

/** What the app shows: the connecting screen while it reaches the core and
 * loads the session list, the shell once both are ready, and the connection
 * dialog when it cannot. */
export const screen = computed<"connecting" | "main" | "connect">(() => {
  const state = connection();
  if (state === "open") return sessionsReady() ? "main" : "connecting";
  if (state === "idle" || state === "connecting") return "connecting";
  return "connect";
});

export const filteredSkills = computed(() => {
  const query = skillQuery().trim().toLowerCase();
  if (!query) return skills();
  return skills().filter((skill) =>
    (skill.name + " " + skill.description + " " + skill.tags).toLowerCase().includes(query),
  );
});

// ---------- socket ----------

let socket: WebSocket | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let sequence = 0;

function nextKey(prefix: string): string {
  sequence += 1;
  return prefix + "-" + sequence;
}

export function showToast(text: string) {
  toast.set(text);
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.set(null);
    toastTimer = null;
  }, 3500);
}

export function send(message: ClientMessage) {
  if (!socket || socket.readyState !== WebSocket.OPEN) {
    showToast(tr("toast.notConnected"));
    return;
  }
  socket.send(JSON.stringify(message));
}

export function disconnect() {
  const old = socket;
  socket = null;
  if (old) {
    try {
      old.close();
    } catch {
      // already gone
    }
  }
  loadingSession.set(false);
  sessionsReady.set(false);
  connection.set("closed");
}

export function connect(endpoint?: string) {
  if (endpoint) url.set(endpoint);
  disconnect();
  lastError.set(null);
  sessionsReady.set(false);
  connection.set("connecting");

  let ws: WebSocket;
  try {
    ws = new WebSocket(url());
  } catch (error) {
    lastError.set(String(error));
    connection.set("error");
    return;
  }
  socket = ws;

  ws.onopen = () => {
    if (socket !== ws) return;
    connection.set("open");
    lastError.set(null);
    send({ type: "status" });
  };
  ws.onmessage = (event) => {
    if (socket !== ws) return;
    const raw = event.data;
    if (typeof raw === "string") handle(raw);
  };
  ws.onerror = () => {
    if (socket !== ws) return;
    lastError.set("cannot reach " + url() + " — is `vola-agent serve` running?");
    connection.set("error");
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    socket = null;
    loadingSession.set(false);
    sessionsReady.set(false);
    connection.set("closed");
  };
}

let bootstrapped = false;

/** Reaches the default core once, when the app starts, so a running server
 * goes straight to the shell instead of showing the connection dialog. */
export function bootstrap() {
  if (bootstrapped) return;
  bootstrapped = true;
  connect();
}

// ---------- incoming ----------

function handle(raw: string) {
  let message: ServerMessage;
  try {
    message = JSON.parse(raw) as ServerMessage;
  } catch {
    return;
  }

  switch (message.type) {
    case "ready": {
      const data = message.data;
      serverVersion.set(data.version);
      config.set(data.config);
      model.set(data.config.model);
      numCtx.set(data.config.num_ctx);
      budgetChars.set(data.config.budget_chars);
      agentError.set(data.agent_error);
      modelDraft.set(data.config.model);
      break;
    }
    case "status": {
      const data = message.data;
      sessions.set(data.sessions);
      skills.set(data.skills);
      notes.set(data.notes);
      tools.set(data.tools);
      stats.set(data.stats);
      model.set(data.model);
      numCtx.set(data.num_ctx);
      budgetChars.set(data.budget_chars);
      ctxChars.set(data.ctx_chars);
      agentError.set(data.agent_error);
      sessionId.set(data.session_id);
      sessionsReady.set(true);
      if (data.session_id !== null) {
        send({ type: "messages", session_id: data.session_id });
      }
      break;
    }
    case "messages": {
      const data = message.data;
      summary.set(data.summary);
      messages.set(
        data.messages.map(toUiMessage).filter((item): item is UiMessage => item !== null),
      );
      loadingSession.set(false);
      break;
    }
    case "session": {
      sessionId.set(message.data.session_id);
      messages.set([]);
      summary.set(null);
      turn.set(null);
      send({ type: "messages", session_id: message.data.session_id });
      send({ type: "sessions" });
      send({ type: "stats" });
      break;
    }
    case "sessions":
      sessions.set(message.data.sessions);
      break;
    case "skills":
      skills.set(message.data.skills);
      break;
    case "skill":
      skillDraft.set({
        original: message.data.skill.name,
        name: message.data.skill.name,
        description: message.data.skill.description,
        tags: message.data.skill.tags,
        body: message.data.body,
      });
      break;
    case "skill_saved":
      showToast(message.data.created ? tr("toast.skillCreated") : tr("toast.skillUpdated"));
      send({ type: "skills" });
      send({ type: "stats" });
      break;
    case "skill_deleted":
      showToast(message.data.removed ? tr("toast.skillDeleted") : tr("toast.skillNotFound"));
      skillDraft.set(null);
      send({ type: "skills" });
      send({ type: "stats" });
      break;
    case "notes":
      notes.set(message.data.notes);
      break;
    case "note":
      showToast(tr("toast.memorySaved", { id: message.data.id }));
      send({ type: "notes" });
      break;
    case "note_updated":
      showToast(message.data.updated ? tr("toast.memoryUpdated") : tr("toast.memoryNotFound"));
      send({ type: "notes" });
      break;
    case "deleted":
      showToast(message.data.removed ? tr("toast.memoryDeleted") : tr("toast.memoryNotFound"));
      send({ type: "notes" });
      break;
    case "tools":
      tools.set(message.data.tools);
      break;
    case "stats":
      stats.set(message.data.stats);
      break;
    case "command_result": {
      const data = message.data;
      commandLog.update((list) => list.concat([data.text]));
      if (data.session_changed) showToast(data.text);
      // Commands can change the model, sessions, skills, notes or stats.
      send({ type: "status" });
      break;
    }
    case "completions": {
      const { line, candidates } = message.data;
      if (candidates.length === 0) break;
      if (candidates.length === 1) {
        draft.set(candidates[0]);
      } else {
        const common = longestCommonPrefix(candidates);
        if (common.length > line.length) draft.set(common);
        showToast(candidates.join("  "));
      }
      break;
    }
    case "session_deleted":
      showToast(message.data.removed ? tr("toast.sessionDeleted") : tr("toast.sessionNotFound"));
      send({ type: "sessions" });
      send({ type: "stats" });
      break;
    case "session_renamed":
      showToast(message.data.renamed ? tr("toast.sessionRenamed") : tr("toast.sessionNotFound"));
      send({ type: "sessions" });
      break;
    case "session_pinned":
      showToast(
        message.data.updated
          ? message.data.pinned
            ? tr("toast.sessionPinned")
            : tr("toast.sessionUnpinned")
          : tr("toast.sessionNotFound"),
      );
      send({ type: "sessions" });
      break;
    case "models":
      models.set(message.data.models);
      showToast(tr("toast.models", { n: message.data.models.length }));
      break;
    case "model":
      model.set(message.data.model);
      numCtx.set(message.data.num_ctx);
      modelDraft.set(message.data.model);
      showToast(tr("toast.model", { name: message.data.model }));
      break;
    case "compressed":
      showToast(message.data.compacted ? tr("toast.compacted") : tr("toast.nothingToCompact"));
      send({ type: "status" });
      break;
    case "turn_started":
      sessionId.set(message.data.session_id);
      turn.update((current) =>
        current
          ? { ...current, running: true }
          : { running: true, progress: null, tools: [], notices: [] },
      );
      break;
    case "progress":
      turn.update((current) => {
        const base: TurnState = current ?? {
          running: true,
          progress: null,
          tools: [],
          notices: [],
        };
        return { ...base, running: true, progress: message.data };
      });
      break;
    case "tool_call":
      turn.update((current) => {
        const base: TurnState = current ?? {
          running: true,
          progress: null,
          tools: [],
          notices: [],
        };
        return {
          ...base,
          tools: base.tools.concat([
            {
              name: message.data.name,
              args: message.data.args,
              result: null,
              error: false,
            },
          ]),
        };
      });
      break;
    case "tool_result":
      turn.update((current) => {
        if (!current) return current;
        let index = -1;
        for (let i = current.tools.length - 1; i >= 0; i--) {
          if (current.tools[i].name === message.data.name && current.tools[i].result === null) {
            index = i;
            break;
          }
        }
        let toolList: ToolActivity[];
        if (index >= 0) {
          toolList = current.tools.slice();
          toolList[index] = {
            ...toolList[index],
            result: message.data.result,
            error: message.data.error,
          };
        } else {
          toolList = current.tools.concat([
            {
              name: message.data.name,
              args: "",
              result: message.data.result,
              error: message.data.error,
            },
          ]);
        }
        return { ...current, tools: toolList };
      });
      break;
    case "notice":
      showToast(message.data.text);
      turn.update((current) =>
        current ? { ...current, notices: current.notices.concat([message.data.text]) } : current,
      );
      break;
    case "turn_done":
      finishTurn(message.data);
      break;
    case "error":
      loadingSession.set(false);
      if (turn()?.running) {
        turn.set(null);
        messages.update((list) =>
          list.concat([
            {
              key: nextKey("error"),
              role: "system",
              content: message.data.message,
              error: true,
            },
          ]),
        );
      } else {
        showToast(message.data.message);
      }
      break;
    case "request_error":
      loadingSession.set(false);
      showToast(message.data.message);
      break;
    case "pong":
      break;
  }
}

function finishTurn(report: TurnReport) {
  const current = turn();
  turn.set(null);

  const additions: UiMessage[] = [];
  if (current) {
    for (const tool of current.tools) {
      additions.push({
        key: nextKey("tool"),
        role: "tool",
        content: tool.result ?? "",
        toolName: tool.name,
        error: tool.error,
      });
    }
  }

  if (report.cancelled) {
    additions.push({
      key: nextKey("sys"),
      role: "system",
      content: "Turn cancelled after " + report.elapsed_secs.toFixed(1) + "s.",
    });
  } else if (report.text.trim()) {
    additions.push({
      key: nextKey("assistant"),
      role: "assistant",
      content: report.text,
      meta: reportMeta(report),
    });
  } else {
    additions.push({
      key: nextKey("sys"),
      role: "system",
      content: "The model produced no output.",
    });
  }

  messages.update((list) => list.concat(additions));
  ctxChars.set(report.ctx_chars);
  send({ type: "sessions" });
  send({ type: "stats" });
}

function reportMeta(report: TurnReport): string {
  const speed = report.tokens_per_sec ? " · " + report.tokens_per_sec.toFixed(1) + " tok/s" : "";
  const compacted = report.compressed ? " · compacted" : "";
  return (
    report.rounds +
    " rounds · " +
    report.tool_calls +
    " tools · " +
    report.elapsed_secs.toFixed(1) +
    "s" +
    speed +
    compacted
  );
}

function toUiMessage(message: StoredMessage): UiMessage | null {
  if (
    message.role === "assistant" &&
    !message.content.trim() &&
    (message.tool_calls?.length ?? 0) > 0
  ) {
    return null;
  }
  const role: UiMessage["role"] =
    message.role === "user" || message.role === "assistant" || message.role === "tool"
      ? message.role
      : "system";
  return {
    key: "db-" + message.id,
    role,
    content: message.content,
    toolName: message.tool_name,
    createdAt: message.created_at,
  };
}

// ---------- actions ----------

export function sendChat() {
  const text = draft().trim();
  if (!text || busy()) return;
  draft.set("");
  if (text.startsWith("/")) {
    send({ type: "command", line: text });
    return;
  }
  commandLog.set([]);
  messages.update((list) => list.concat([{ key: nextKey("user"), role: "user", content: text }]));
  turn.set({ running: true, progress: null, tools: [], notices: [] });
  send({ type: "chat", text });
}

export function sendCommand(line: string) {
  const text = line.trim();
  if (text) send({ type: "command", line: text });
}

export function completeDraft() {
  const line = draft();
  if (!line.trim().startsWith("/")) return;
  send({ type: "complete", line });
}

function longestCommonPrefix(values: string[]): string {
  if (values.length === 0) return "";
  let prefix = values[0];
  for (const value of values.slice(1)) {
    let i = 0;
    while (i < prefix.length && i < value.length && prefix[i] === value[i]) {
      i += 1;
    }
    prefix = prefix.slice(0, i);
  }
  return prefix;
}

export async function deleteSession(id: number) {
  const { action } = await AlertDialog.show({
    title: tr("confirm.deleteSession.title"),
    description: tr("confirm.deleteSession.body"),
    actions: [
      { label: tr("common.cancel"), role: "cancel", id: "cancel" },
      { label: tr("common.delete"), role: "destructive", id: "delete" },
    ],
  });
  if (action === "delete") {
    send({ type: "delete_session", session_id: id });
  }
}

export function openRename(id: number, title: string) {
  renameDraft.set(title);
  renameTarget.set({ id, title });
}

export function closeRename() {
  renameTarget.set(null);
}

export function submitRename() {
  const target = renameTarget();
  if (!target) return;
  send({
    type: "rename_session",
    session_id: target.id,
    title: renameDraft().trim(),
  });
  renameTarget.set(null);
}

export function pinSession(id: number, pinned: boolean) {
  send({ type: "pin_session", session_id: id, pinned });
}

/** Applies the user's drag order at once, then tells the core to keep it. */
export function reorderSessions(ids: number[]) {
  const current = sessions();
  if (ids.length !== current.length) return;
  const byId = new Map(current.map((session) => [session.id, session]));
  const ordered = ids
    .map((id) => byId.get(id))
    .filter((session): session is SessionRow => session !== undefined);
  if (ordered.length === current.length) sessions.set(ordered);
  send({ type: "reorder_sessions", ids });
}

export function cancelTurn() {
  send({ type: "cancel" });
}

export function newSession() {
  turn.set(null);
  messages.set([]);
  summary.set(null);
  send({ type: "new_session" });
}

export function resumeSession(id: number) {
  if (id === sessionId()) return;
  turn.set(null);
  loadingSession.set(true);
  send({ type: "resume", session_id: id });
}

export function refresh() {
  send({ type: "status" });
}

export function setModel(name: string) {
  const trimmed = name.trim();
  if (trimmed) send({ type: "set_model", model: trimmed });
}

export function loadModels() {
  send({ type: "models" });
}

export async function addNote() {
  const text = noteDraft().trim();
  if (!text) return;
  const { action } = await AlertDialog.show({
    title: tr("confirm.saveNote.title"),
    description: tr("confirm.saveNote.body"),
    actions: [
      { label: tr("common.cancel"), role: "cancel", id: "cancel" },
      { label: tr("common.save"), role: "default", id: "save" },
    ],
  });
  if (action !== "save") return;
  send({ type: "add_note", content: text, pinned: notePinned() });
  noteDraft.set("");
}

export async function deleteNote(id: number) {
  const { action } = await AlertDialog.show({
    title: tr("confirm.deleteNote.title"),
    description: tr("confirm.deleteNote.body"),
    actions: [
      { label: tr("common.cancel"), role: "cancel", id: "cancel" },
      { label: tr("common.delete"), role: "destructive", id: "delete" },
    ],
  });
  if (action === "delete") send({ type: "delete_note", id });
}

export function compressHistory() {
  send({ type: "compress" });
}

export function openSkill(name: string) {
  send({ type: "skill", name });
}

/** Starts a blank skill in the editor. */
export function newSkill() {
  skillDraft.set({
    original: null,
    name: "",
    description: "",
    tags: "",
    body: "",
  });
}

export function updateSkillDraft(patch: Partial<Omit<SkillDraft, "original">>) {
  skillDraft.update((current) => (current ? { ...current, ...patch } : current));
}

export function closeSkillEditor() {
  skillDraft.set(null);
}

export async function saveSkill() {
  const draft = skillDraft();
  if (!draft) return;
  const name = draft.name.trim();
  if (!name) {
    showToast(tr("toast.skillNeedsName"));
    return;
  }
  const { action } = await AlertDialog.show({
    title:
      draft.original === null ? tr("confirm.createSkill.title") : tr("confirm.saveSkill.title"),
    description: tr("confirm.skill.body", { name }),
    actions: [
      { label: tr("common.cancel"), role: "cancel", id: "cancel" },
      { label: tr("common.save"), role: "default", id: "save" },
    ],
  });
  if (action !== "save") return;
  send({
    type: "save_skill",
    name,
    description: draft.description.trim(),
    tags: draft.tags.trim(),
    body: draft.body,
  });
  skillDraft.set(null);
}

export async function deleteSkill(name: string) {
  const { action } = await AlertDialog.show({
    title: tr("confirm.deleteSkill.title"),
    description: tr("confirm.deleteSkill.body", { name }),
    actions: [
      { label: tr("common.cancel"), role: "cancel", id: "cancel" },
      { label: tr("common.delete"), role: "destructive", id: "delete" },
    ],
  });
  if (action === "delete") send({ type: "delete_skill", name });
}

export function editNote(note: NoteRow) {
  noteEditing.set({ id: note.id, content: note.content, pinned: note.pinned });
}

export function updateNoteDraft(patch: Partial<{ content: string; pinned: boolean }>) {
  noteEditing.update((current) => (current ? { ...current, ...patch } : current));
}

export function cancelEditNote() {
  noteEditing.set(null);
}

export async function saveNoteEdit() {
  const draft = noteEditing();
  if (!draft) return;
  const content = draft.content.trim();
  if (!content) return;
  const { action } = await AlertDialog.show({
    title: tr("confirm.updateNote.title"),
    description: tr("confirm.updateNote.body"),
    actions: [
      { label: tr("common.cancel"), role: "cancel", id: "cancel" },
      { label: tr("common.save"), role: "default", id: "save" },
    ],
  });
  if (action !== "save") return;
  send({ type: "update_note", id: draft.id, content, pinned: draft.pinned });
  noteEditing.set(null);
}

function requestSettingsTab(tab: SettingsTab) {
  if (tab === "skills") send({ type: "skills" });
  if (tab === "notes") send({ type: "notes" });
  if (tab === "tools") send({ type: "tools" });
}

/** Opens the settings modal on `tab` (the first one by default) and asks the
 * core for that tab's data. */
export function openSettings(tab: SettingsTab = "skills") {
  settingsTab.set(tab);
  settingsOpen.set(true);
  requestSettingsTab(tab);
}

export function closeSettings() {
  settingsOpen.set(false);
}

/** Switches the settings modal to another tab, loading its data. */
export function selectSettingsTab(tab: SettingsTab) {
  settingsTab.set(tab);
  requestSettingsTab(tab);
}

// ---------- formatting ----------

export function formatTime(seconds: number): string {
  if (!seconds) return "";
  return new Date(seconds * 1000).toLocaleString();
}

export function compact(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(1) + "M";
  if (value >= 1000) return (value / 1000).toFixed(1) + "k";
  return String(value);
}

export function preview(text: string, limit = 1200): string {
  if (text.length <= limit) return text;
  return text.slice(0, limit) + "\n… (" + (text.length - limit) + " more characters)";
}
