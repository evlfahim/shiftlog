# ShiftLog

A local-first shift/task log that ties work sessions to calendar events and notes and reports **outcomes** (what got done, not just hours), with one-click weekly export.

Single-user, zero cloud dependency: SQLite storage + local markdown notes + a vanilla web UI.

## Stack

TypeScript + Node (Fastify) + SQLite (better-sqlite3) + vanilla HTML/CSS/JS frontend (no build step). Core logic lives in a framework-agnostic `core` module with a typed API.

## Quick start

```bash
npm install
npm run dev        # http://127.0.0.1:3000
```

Or build and run:

```bash
npm run build
npm start          # uses dist/, PORT/HOST/SHIFTLOG_DB/SHIFTLOG_NOTES env vars
```

Run tests:

```bash
npm test           # vitest, 63 tests
```

## How to use

1. **Sessions** — press *Start* to begin a timed session, *Stop* to close it, or use *Manual entry* for past work. Quick-add accepts plain text like `2h fix login bug` or `1h30m write docs`.
2. **Tasks** — create tasks with a due date; lifecycle is pending → in-progress → done, with an overdue flag when past due.
3. **Outcomes** — record what was delivered per session/task ("shipped login fix", "wrote 3 docs").
4. **Calendar** — weekly grid view; sessions and tasks are placed on their dates, with prev/next week navigation and a today highlight.
5. **Notes** — markdown notes stored as local files; link sessions to notes.
6. **Weekly export** — download the current week as Markdown or CSV (sessions, durations, tasks, outcomes).

Dark mode toggle is in the header (persisted; defaults to `prefers-color-scheme`). Layout is responsive down to mobile widths.

## Configuration

| Env var          | Default            | Purpose                          |
|------------------|--------------------|----------------------------------|
| `PORT`           | `3000`             | HTTP port                        |
| `HOST`           | `127.0.0.1`        | Bind host                        |
| `SHIFTLOG_DB`    | `:memory:` (dev)   | SQLite file path                 |
| `SHIFTLOG_NOTES` | `./notes`          | Notes directory (markdown files) |

## HTTP API (Fastify)

Base URL: `http://127.0.0.1:3000`

- `GET /health`
- `POST /sessions` (`{title, task_id?, started_at?}` or `{manual:true, title, started_at, ended_at, task_id?}`), `GET /sessions`, `GET /sessions/:id`, `POST /sessions/:id/stop`, `DELETE /sessions/:id`
- `POST /tasks`, `GET /tasks`, `GET /tasks/:id`, `PATCH /tasks/:id`, `DELETE /tasks/:id`
- `POST /outcomes`, `GET /outcomes`, `GET /outcomes/:id`, `PATCH /outcomes/:id`, `DELETE /outcomes/:id`
- `POST /notes`, `GET /notes`, `GET /notes/:id`, `PUT /notes/:id`, `DELETE /notes/:id`
- `POST /sessions/:id/notes/:noteId`, `DELETE /sessions/:id/notes/:noteId`, `GET /sessions/:id/notes`, `GET /notes/:id/sessions`
- `GET /export/week?date=<YYYY-MM-DD>&format=md|csv`

## Core API (framework-agnostic)

`core/src/index.ts` exports a typed API — `openDb`, `startSession`, `stopSession`, `addManualSession`, `listSessions`, `getSession`, `deleteSession`, `createTask`, `setTaskStatus`, `listTasks`, `addOutcome`, `listOutcomes`, `createNote`, `writeNote`, `linkSessionNote`, `parseQuickAdd`, `quickAddSession`, `getWeekRange`, `exportWeekMarkdown`, `exportWeekCsv`, and types.

```ts
import { openDb, startSession, stopSession, exportWeekMarkdown } from './core/src/index.js';

const db = openDb('shiftlog.db');
const s = startSession(db, { title: 'Fix login bug' });
// ... work ...
stopSession(db, s.id);
console.log(exportWeekMarkdown(db, new Date()));
```

## Wrapping core as a plugin

The web UI is a thin shell over `core`. To build a VS Code extension or browser extension:

1. Import the core module (e.g. `import { openDb, startSession, ... } from 'shiftlog-core'`).
2. Point `openDb` at a user-writable path (e.g. `context.globalStorageUri` in VS Code, or the extension's storage area).
3. Replace the vanilla frontend with the host's UI: a VS Code webview, a sidebar webview, or a browser-extension popup.
4. Reuse the same API surface for sessions/tasks/outcomes/notes/export — no changes to core needed.

Example VS Code webview sketch:

```ts
import { openDb, listSessions, startSession } from 'shiftlog-core';
const db = openDb(path.join(context.globalStorageUri.fsPath, 'shiftlog.db'));
const sessions = listSessions(db, {});
```

## Project layout

```
core/src/        framework-agnostic core (db, sessions, tasks, outcomes, notes, export, quickadd, server)
core/test/       vitest unit + API smoke tests
web/             vanilla frontend (index.html, style.css, app.js)
```
