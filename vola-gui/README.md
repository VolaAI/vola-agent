# Vola GUI

The native desktop front end for `vola-core`, written in TSX and rendered by
[Native Shell (nsh)](https://nsh.dev/) — Win32 on Windows, AppKit on macOS, GTK 4 on Linux,
and the other nsh targets.

It talks to the agent engine over WebSocket. Start the core, then launch the app:

```sh
vola-agent serve                      # ws://127.0.0.1:8765
nsh run vola-gui                      # this machine's native host
```

On startup the app reaches `ws://127.0.0.1:8765` by itself: a spinner shows while it
connects and until the core's first status (the session list) arrives, then it opens the
chat. When nothing answers it shows the connection screen. It opens the first session
(pinned first, then most recent) and only
creates a new one when the database has none. The **Start core** button there launches the built `vola-agent serve`
through the app's Rust extension (it looks for `target/release`, then `target/debug`, then
`VOLA_AGENT_BIN`, then `vola-agent` on `PATH`). That default is for development inside this
repository; for a packaged app, set `VOLA_AGENT_BIN` to the installed binary, or run
`vola-agent serve` yourself and only press **Connect**.

## Layout

```text
App.tsx                      the entry (`mount` + `Window`)
src/protocol.ts              wire types, mirroring vola-core/src/protocol.rs
src/store.ts                 signals, the WebSocket client and actions
src/appearance.ts            theme color palettes, color scheme and persistence
src/i18n.ts                  runtime translations and the language choice
src/ui/                      screens and components:
  index.tsx                  the root `App` (title bar + screens)
  title-bar.tsx              frameless title bar and window controls
  screens.tsx                connecting and connection screens
  shell.tsx                  the chat shell (resizable sidebar, chat, status bar)
  sidebar.tsx                session list and settings gear
  status-bar.tsx             the bottom status bar and its sidebar toggle
  chat.tsx                   header, transcript and composer
  settings.tsx               settings modal and its tabs
  editors.tsx                skill and note editor dialogs
  dialogs.tsx                rename-session dialog
  primitives.tsx             spinner and button
ext/vola-gui-native/         the app's Rust: `CoreServer` starts/stops `vola-agent serve`
nsh.json                     app metadata, theme, the path dependency on ext/
```

## Features

- Frameless window with a custom title bar: drag it to move the window, double-click to
  maximize, and use the top-right icons to minimize, maximize/restore and close.
- A draggable divider resizes the session sidebar (180–480 px), and the status bar's
  bottom-left button hides or shows it. The bar also shows the connection state, model,
  context usage, the active session and the session/tool counts.
- Chat with streamed turn progress: rounds, context size, prompt/output tokens.
- Live tool cards (`tool_call` / `tool_result`), notices and stop/cancel.
- Sessions: new, resume (with a spinner while the history loads), message history and
  compaction summaries. Rename, pin and delete from each session's "⋯" menu or its
  right-click context menu; rows fade in and highlight smoothly.
- Model switching and model listing, with provider errors reported inline.
- Settings modal: the gear at the bottom of the sidebar opens a modal whose left rail
  groups **Agents** (skills, notes, tools), **LLM** (the model, core paths and stats) and
  **Appearance**. Skills and notes open in their own secondary editor dialogs; saves and
  deletes ask for confirmation first. Skills can be created, edited (description, tags and
  Markdown body) and deleted; notes can be added, edited and deleted. The chat header's ⋯
  menu holds Compress and Refresh.
- Appearance: the color scheme follows the system by default and can be forced light or dark;
  light and dark theme colors are picked from six accents, and the interface language can
  follow the system or switch between English and 简体中文. Both are kept in local storage.

## Commands

```sh
nsh check vola-gui                  # TSX type check + cargo check of ext/vola-gui-native
nsh run vola-gui                    # development host with hot reload
nsh test vola-gui                   # headless UI tests
nsh package vola-gui --target windows
```

The first `nsh check` compiles the nsh crates, so it is slow; later runs reuse the cache.

## Protocol

One JSON object per WebSocket text frame. Requests carry `type` and their fields; replies
carry `type` and, when they have a payload, `data`.

```jsonc
// -> core
{ "type": "chat", "text": "list the files" }
{ "type": "cancel" }

// core ->
{ "type": "turn_started", "data": { "session_id": 3 } }
{ "type": "tool_call", "data": { "name": "list_dir", "args": "{\"path\":\".\"}" } }
{ "type": "tool_result", "data": { "name": "list_dir", "result": "...", "error": false } }
{ "type": "progress", "data": { "round": 1, "ctx_chars": 1200, "budget_chars": 32768 } }
{ "type": "turn_done", "data": { "text": "...", "rounds": 2, "tool_calls": 1 } }
```

Keep `src/protocol.ts` in sync with `vola-core/src/protocol.rs`; `PROTOCOL_VERSION` marks
incompatible changes.
