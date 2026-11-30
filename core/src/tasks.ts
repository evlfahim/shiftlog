import type { DB } from './db.js';
import type { Task, TaskStatus } from './types.js';

export interface TaskWithMeta extends Task {
  overdue: boolean;
}

function validDate(d: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const dt = new Date(d + 'T00:00:00Z');
  return !Number.isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
}

function todayStr(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function rowToTask(r: any): Task {
  return {
    id: r.id,
    title: r.title,
    status: r.status,
    due_date: r.due_date,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function withMeta(t: Task, now = new Date()): TaskWithMeta {
  const overdue = t.status !== 'done' && !!t.due_date && t.due_date < todayStr(now);
  return { ...t, overdue };
}

function touch(db: DB, id: number): void {
  db.prepare("UPDATE tasks SET updated_at = datetime('now') WHERE id = ?").run(id);
}

export function createTask(db: DB, input: { title: string; due_date?: string | null; status?: TaskStatus }): TaskWithMeta {
  const title = input.title?.trim();
  if (!title) throw new Error('Task title is required');
  if (input.due_date != null && !validDate(input.due_date)) {
    throw new Error('due_date must be YYYY-MM-DD');
  }
  const status = input.status ?? 'pending';
  if (!['pending', 'in_progress', 'done'].includes(status)) throw new Error('Invalid status');
  const res = db.prepare(
    'INSERT INTO tasks (title, status, due_date) VALUES (?, ?, ?)'
  ).run(title, status, input.due_date ?? null);
  return getTask(db, Number(res.lastInsertRowid))!;
}

export function getTask(db: DB, id: number): TaskWithMeta | null {
  const r = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  if (!r) return null;
  return withMeta(rowToTask(r));
}

export function listTasks(db: DB, opts: { status?: TaskStatus; overdue?: boolean } = {}): TaskWithMeta[] {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.status) { where.push('status = ?'); params.push(opts.status); }
  const sql = `SELECT * FROM tasks ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${opts.status === 'done' ? 'updated_at DESC' : 'due_date IS NULL, due_date ASC, id ASC'}`;
  let tasks = (db.prepare(sql).all(...params) as any[]).map(r => withMeta(rowToTask(r)));
  if (opts.overdue === true) tasks = tasks.filter(t => t.overdue);
  if (opts.overdue === false) tasks = tasks.filter(t => !t.overdue);
  return tasks;
}

export function setTaskStatus(db: DB, id: number, status: TaskStatus): TaskWithMeta {
  const t = getTask(db, id);
  if (!t) throw new Error(`Task ${id} not found`);
  if (!['pending', 'in_progress', 'done'].includes(status)) throw new Error('Invalid status');
  db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, id);
  touch(db, id);
  return getTask(db, id)!;
}

export function setTaskDueDate(db: DB, id: number, due_date: string | null): TaskWithMeta {
  const t = getTask(db, id);
  if (!t) throw new Error(`Task ${id} not found`);
  if (due_date != null && !validDate(due_date)) throw new Error('due_date must be YYYY-MM-DD');
  db.prepare('UPDATE tasks SET due_date = ? WHERE id = ?').run(due_date, id);
  touch(db, id);
  return getTask(db, id)!;
}

export function updateTaskTitle(db: DB, id: number, title: string): TaskWithMeta {
  const t = getTask(db, id);
  if (!t) throw new Error(`Task ${id} not found`);
  const trimmed = title?.trim();
  if (!trimmed) throw new Error('Task title is required');
  db.prepare('UPDATE tasks SET title = ? WHERE id = ?').run(trimmed, id);
  touch(db, id);
  return getTask(db, id)!;
}

export function deleteTask(db: DB, id: number): boolean {
  const res = db.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  return res.changes > 0;
}
