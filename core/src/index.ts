export * from './types.js';
export { openDb, migrate } from './db.js';
export type { DB } from './db.js';
export const CORE_VERSION = '0.1.0';
export function hello(): string {
  return 'shiftlog-core';
}
export { startSession, stopSession, addManualSession, getSession, listSessions, deleteSession } from './sessions.js';
export type { StartSessionInput, ManualSessionInput, SessionWithDuration } from './sessions.js';
export { addOutcome, getOutcome, listOutcomes, updateOutcome, deleteOutcome } from './outcomes.js';
export type { OutcomeWithLinks } from './outcomes.js';
export { createTask, getTask, listTasks, setTaskStatus, setTaskDueDate, updateTaskTitle, deleteTask } from './tasks.js';
export type { TaskWithMeta } from './tasks.js';
export { createNote, getNote, listNotes, readNote, writeNote, deleteNote, linkSessionNote, unlinkSessionNote, listSessionNotes, listNoteSessions } from './notes.js';
export type { NoteWithContent } from './notes.js';
export { parseQuickAdd, quickAddSession } from './quickadd.js';
export type { QuickAddParsed, QuickAddOptions } from './quickadd.js';
export { getWeekRange, exportWeekMarkdown, exportWeekCsv } from './export.js';
export type { WeekRange } from './export.js';
