# Changelog

## 0.1.0

Initial release.

- Timed work sessions (start/stop) and manual entry, with duration calculation
- Task lifecycle: pending / in-progress / done, with overdue flagging
- Outcome capture linked to sessions and tasks
- Calendar: sessions and tasks mapped to dates, weekly grid view
- Notes integration: local markdown files, linkable to sessions
- Weekly export (Markdown + CSV) of sessions, tasks, and outcomes
- Plain-text quick-add parser (`2h fix login bug`, `1h30m write docs`)
- Local-first SQLite storage, single-user, zero cloud dependency
- Fastify HTTP API + vanilla HTML/CSS/JS frontend (no build step)
- Dark mode and responsive mobile-friendly layout
- Plugin-ready framework-agnostic core with a typed API
