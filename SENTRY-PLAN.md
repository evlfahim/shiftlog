# ShiftLog

> A local-first shift/task log that ties work sessions to calendar events and notes and reports outcomes (what got done, not just hours), with one-click weekly export.

Task: ShiftLog: local-first shift/task log that links work sessions to calendar and notes, with weekly export; better than generic time trackers by showing outcomes. #productivity #web #vscode _(idea from Jarvis)_

## Why it is better than what exists
- Generic time trackers that log hours but not results
- Conversational-only logs (jdfesa/shift-log) that lack calendar/notes linkage and export
- Flask/single-purpose trackers (ksingh17890, jickooo) with no outcome tracking or weekly rollup
- Golang/infra-focused logs (eigenShift) that ignore personal work sessions

## Features
- Timed work sessions with start/stop and manual entry
- Outcome capture per session (what was delivered, linked to task/note)
- Calendar integration: sessions mapped to dates, weekly calendar view
- Notes integration: link sessions to markdown notes (local files)
- Weekly export (Markdown/CSV) summarizing sessions, tasks, and outcomes
- Task lifecycle: pending/in-progress/done with overdue flagging
- Local-first SQLite storage, single-user, zero cloud dependency
- Optional natural-language quick-add (plain text parser, no LLM required)
- Dark-mode responsive UI, mobile-friendly
- Plugin-ready core: logic in a separate package/module with a clean API

## Stack
TypeScript + Node (Fastify) + SQLite (better-sqlite3) + vanilla HTML/CSS/JS frontend (no build step), core logic in a separate 'core' module

## Becoming a plugin
Core logic (sessions, tasks, outcomes, export) lives in a framework-agnostic 'core' package with a typed API (addSession, closeSession, linkNote, exportWeek); the web UI is a thin shell over it, so it can be wrapped as a VS Code extension or browser extension by importing the core and swapping the UI.

## Steps
- [x] 1. Scaffold project: npm init, TypeScript, vitest, Fastify; add 'core' and 'web' folders; run 'npm test' to verify test runner works
- [x] 2. Define core data model (sessions, tasks, outcomes, notes) and SQLite schema in core; write migration and a smoke test
- [x] 3. Implement core session API: start/stop/manual-entry sessions with duration calc; add unit tests
- [x] 4. Implement task lifecycle (pending/in-progress/done, overdue flag) in core; add unit tests
- [x] 5. Implement outcome capture: link outcomes to sessions and tasks; add unit tests
- [x] 6. Implement notes integration: read/write local markdown notes and link sessions to them; add unit tests
- [x] 7. Implement weekly export (Markdown + CSV) of sessions, tasks, outcomes; add unit tests
- [x] 8. Build Fastify API exposing core endpoints (sessions, tasks, outcomes, export); add API smoke test
- [x] 9. Build vanilla frontend: session timer, task list, calendar week view, notes panel; verify in browser
- [x] 10. Add weekly export button and download; verify exported file contents
- [x] 11. Add optional plain-text quick-add parser (e.g. '2h fix login bug') in core; add unit tests
- [x] 12. Add dark mode and responsive layout; verify on mobile viewport
- [x] 13. Write README: how to run locally, how to use, and how to wrap core as a VS Code/browser plugin
