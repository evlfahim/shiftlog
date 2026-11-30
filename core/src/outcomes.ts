import type { DB } from './db.js';
import type { Outcome } from './types.js';

export interface OutcomeWithLinks extends Outcome {
  session_title: string | null;
  task_title: string | null;
}

function rowToOutcome(r: any): Outcome {
  return {
    id: r.id,
    session_id: r.session_id,
    task_id: r.task_id,
    description: r.description,
    created_at: r.created_at,
  };
}

function withLinks(db: DB, o: Outcome): OutcomeWithLinks {
  const s = o.session_id != null ? db.prepare('SELECT title FROM sessions WHERE id = ?').get(o.session_id) as any : null;
  const t = o.task_id != null ? db.prepare('SELECT title FROM tasks WHERE id = ?').get(o.task_id) as any : null;
  return { ...o, session_title: s?.title ?? null, task_title: t?.title ?? null };
}

export function addOutcome(db: DB, input: { description: string; session_id?: number | null; task_id?: number | null }): OutcomeWithLinks {
  const description = input.description?.trim();
  if (!description) throw new Error('Outcome description is required');
  if (input.session_id == null && input.task_id == null) {
    throw new Error('Outcome must link to a session or a task');
  }
  if (input.session_id != null) {
    const s = db.prepare('SELECT id FROM sessions WHERE id = ?').get(input.session_id);
    if (!s) throw new Error(`Session ${input.session_id} not found`);
  }
  if (input.task_id != null) {
    const t = db.prepare('SELECT id FROM tasks WHERE id = ?').get(input.task_id);
    if (!t) throw new Error(`Task ${input.task_id} not found`);
  }
  const res = db.prepare(
    'INSERT INTO outcomes (description, session_id, task_id) VALUES (?, ?, ?)'
  ).run(description, input.session_id ?? null, input.task_id ?? null);
  return getOutcome(db, Number(res.lastInsertRowid))!;
}

export function getOutcome(db: DB, id: number): OutcomeWithLinks | null {
  const r = db.prepare('SELECT * FROM outcomes WHERE id = ?').get(id);
  if (!r) return null;
  return withLinks(db, rowToOutcome(r));
}

export function listOutcomes(db: DB, opts: { session_id?: number; task_id?: number } = {}): OutcomeWithLinks[] {
  const where: string[] = [];
  const params: any[] = [];
  if (opts.session_id != null) { where.push('session_id = ?'); params.push(opts.session_id); }
  if (opts.task_id != null) { where.push('task_id = ?'); params.push(opts.task_id); }
  const sql = `SELECT * FROM outcomes ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, id DESC`;
  return (db.prepare(sql).all(...params) as any[]).map(r => withLinks(db, rowToOutcome(r)));
}

export function updateOutcome(db: DB, id: number, input: { description?: string; session_id?: number | null; task_id?: number | null }): OutcomeWithLinks {
  const o = getOutcome(db, id);
  if (!o) throw new Error(`Outcome ${id} not found`);
  const description = input.description !== undefined ? input.description?.trim() : o.description;
  if (!description) throw new Error('Outcome description is required');
  const session_id = input.session_id !== undefined ? input.session_id : o.session_id;
  const task_id = input.task_id !== undefined ? input.task_id : o.task_id;
  if (session_id == null && task_id == null) throw new Error('Outcome must link to a session or a task');
  if (session_id != null) {
    const s = db.prepare('SELECT id FROM sessions WHERE id = ?').get(session_id);
    if (!s) throw new Error(`Session ${session_id} not found`);
  }
  if (task_id != null) {
    const t = db.prepare('SELECT id FROM tasks WHERE id = ?').get(task_id);
    if (!t) throw new Error(`Task ${task_id} not found`);
  }
  db.prepare('UPDATE outcomes SET description = ?, session_id = ?, task_id = ? WHERE id = ?')
    .run(description, session_id, task_id, id);
  return getOutcome(db, id)!;
}

export function deleteOutcome(db: DB, id: number): boolean {
  const res = db.prepare('DELETE FROM outcomes WHERE id = ?').run(id);
  return res.changes > 0;
}
