# ShiftLog

**A local-first shift/task log that ties work sessions to calendar events and notes — and reports outcomes (what got done, not just hours), with one-click weekly export.**

![ShiftLog desktop](docs/screenshots/desktop.png)

![ShiftLog mobile](docs/screenshots/mobile.png)

Single-user, zero cloud dependency: SQLite storage + local markdown notes + a vanilla web UI.

## Why ShiftLog?

Generic time trackers log hours; ShiftLog logs **results**. It is built for people who want to know what got done this week, not just how long they worked.

| Alternative                                   | Gap                                                        | ShiftLog                                                        |
|-----------------------------------------------|------------------------------------------------------------|-----------------------------------------------------------------|
| Generic time trackers (hours only)            | No outcomes, no tasks, no notes linkage                    | Outcomes per session, task lifecycle, notes, weekly export      |
| Conversational-only logs (jdfesa/shift-log)   | No calendar/notes linkage, no export                       | Calendar week view, markdown notes, one-click MD/CSV export     |
| Flask/single-purpose trackers (ksingh17890, jickooo) | No outcome tracking or weekly rollup                  | Outcome capture + weekly Markdown/CSV rollup                    |
| Golang/infra-focused logs (eigenShift)        | Ignore personal work sessions                              | Personal sessions, tasks, outcomes, notes — all in one local app |

## Features

- Timed work sessions (start/stop) + manual entry
- Outcome capture per session/task ("shipped login fix")
- Calendar: sessions and tasks mapped to dates, weekly grid view
- Notes: local markdown files, linkable to sessions
- Weekly export (Markdown + CSV): sessions, durations, tasks, outcomes
- Task lifecycle: pending → in-progress → done, with overdue flagging
- Local-first SQLite storage, single-user, zero cloud dependency
- Optional plain-text quick-add (`2h fix login bug`, `1h30m write docs`) — no LLM required
- Dark mode + responsive mobile-friendly UI
- Plugin-ready core: framework-agnostic module with a typed API

## Install & run

```bash
npm install
npm run dev        # http://127.0.0.1:3000
```

Or build and run:

```bash
npm run build
npm start          # uses dist/, PORT/HOST/SHIFTLOG_DB/SHIFTLOG_NOTES env vars
```

## Tests

```bash
npm test           # vitest — 63 tests (unit + API smoke)
```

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

## Becoming a plugin

The web UI is a thin shell over `core`. To wrap ShiftLog as a VS Code extension or browser extension:

1. Import the core module (e.g. `import { openDb, startSession, ... } from 'shiftlog-core'`).
2. Point `openDb` at a user-writable path (e.g. `context.globalStorageUri` in VS Code, or the extension's storage area).
3. Replace the vanilla frontend with the host's UI: a VS Code webview, a sidebar webview, or a browser-extension popup.
4. Reuse the same API surface for sessions/tasks/outcomes/notes/export — no changes to core needed.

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
docs/screenshots/  README screenshots
```
