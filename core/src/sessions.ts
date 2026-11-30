import type { DB } from './db.js';
import type { Session } from './types.js';
import { sessionDurationMinutes } from './types.js';

export interface StartSessionInput {
  title: string;
  task_id?: number | null;
  started_at?: string; // ISO; defaults to now
}

export interface ManualSessionInput {
  title: string;
  started_at: string; // ISO
  ended_at: string;   // ISO
  task_id?: number | null;
}

export interface SessionWithDuration extends Session {
  duration_minutes: number | null;
}

function nowIso(): string {
  return new Date().toISOString();
}

function rowToSession(r: any): Session {
  return {
    id: r.id,
    task_id: r.task_id,
    title: r.title,
    started_at: r.started_at,
    ended_at: r.ended_at,
    created_at: r.created_at,
  };
}

function withDuration(s: Session): SessionWithDuration {
  return { ...s, duration_minutes: sessionDurationMinutes(s) };
}

export function startSession(db: DB, input: StartSessionInput): SessionWithDuration {
  const title = input.title?.trim();
  if (!title) throw new Error('Session title is required');
  const started_at = input.started_at ?? nowIso();
  if (Number.isNaN(new Date(started_at).getTime())) throw new Error('Invalid started_at');
  if (input.task_id != null) {
    const t = db.prepare('SELECT id FROM tasks WHERE id = ?').get(input.task_id);
    if (!t) throw new Error(`Task ${input.task_id} not found`);
  }
  const res = db.prepare(
    'INSERT INTO sessions (title, started_at, task_id) VALUES (?, ?, ?)'
  ).run(title, started_at, input.task_id ?? null);
  return getSession(db, Number(res.lastInsertRowid))!;
}

export function stopSession(db: DB, id: number, ended_at?: string): SessionWithDuration {
  const s = getSession(db, id);
  if (!s) throw new Error(`Session ${id} not found`);
  if (s.ended_at) throw new Error(`Session ${id} is already closed`);
  const end = ended_at ?? nowIso();
  if (Number.isNaN(new Date(end).getTime())) throw new Error('Invalid ended_at');
  if (new Date(end).getTime() < new Date(s.started_at).getTime()) {
    throw new Error('ended_at cannot be before started_at');
  }
  db.prepare('UPDATE sessions SET ended_at = ? WHERE id = ?').run(end, id);
  return getSession(db, id)!;
}

export function addManualSession(db: DB, input: ManualSessionInput): SessionWithDuration {
  const title = input.title?.trim();
  if (!title) throw new Error('Session title is required');
  if (!input.started_at || !input.ended_at) throw new Error('started_at and ended_at are required');
  const start = new Date(input.started_at);
  const end = new Date(input.ended_at);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new Error('Invalid date');
  if (end.getTime() < start.getTime()) throw new Error('ended_at cannot be before started_at');
  if (input.task_id != null) {
    const t = db.prepare('SELECT id FROM tasks WHERE id = ?').get(input.task_id);
    if (!t) throw new Error(`Task ${input.task_id} not found`);
  }
  const res = db.prepare(
    'INSERT INTO sessions (title, started_at, ended_at, task_id) VALUES (?, ?, ?, ?)'
  ).run(title, input.started_at, input.ended_at, input.task_id ?? null);
  return getSession(db, Number(res.lastInsertRowid))!;
}

export function getSession(db: DB, id: number): SessionWithDuration | null {
  const r = db.prepare('SELECT * FROM sessions WHERE id = ?').get(id);
  if (!r) return null;
  return withDuration(rowToSession(r));
}

export function listSessions(db: DB, opts: { task_id?: number; from?: string; to?: string; open?: boolean } = {}): SessionWithDuration[] {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.task_id != null) { where.push('task_id = ?'); params.push(opts.task_id); }
  if (opts.from) { where.push('started_at >= ?'); params.push(opts.from); }
  if (opts.to) { where.push('started_at <= ?'); params.push(opts.to); }
  if (opts.open === true) where.push('ended_at IS NULL');
  if (opts.open === false) where.push('ended_at IS NOT NULL');
  const sql = `SELECT * FROM sessions ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY started_at DESC`;
  return (db.prepare(sql).all(...params) as any[]).map(r => withDuration(rowToSession(r)));
}

export function deleteSession(db: DB, id: number): boolean {
  const res = db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
  return res.changes > 0;
}
