import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../src/db.js';
import type { DB } from '../src/db.js';
import { startSession, addManualSession } from '../src/sessions.js';
import { createTask } from '../src/tasks.js';
import { addOutcome, getOutcome, listOutcomes, updateOutcome, deleteOutcome } from '../src/outcomes.js';

let db: DB;
beforeEach(() => { db = openDb(':memory:'); });

describe('outcome capture', () => {
  it('adds an outcome linked to a session', () => {
    const s = startSession(db, { title: 'Work' });
    const o = addOutcome(db, { description: 'Shipped login fix', session_id: s.id });
    expect(o.session_id).toBe(s.id);
    expect(o.session_title).toBe('Work');
    expect(o.task_title).toBeNull();
  });

  it('adds an outcome linked to a task', () => {
    const t = createTask(db, { title: 'Fix bug' });
    const o = addOutcome(db, { description: 'Fixed it', task_id: t.id });
    expect(o.task_id).toBe(t.id);
    expect(o.task_title).toBe('Fix bug');
  });

  it('links outcome to both session and task', () => {
    const t = createTask(db, { title: 'Task' });
    const s = startSession(db, { title: 'Sess', task_id: t.id });
    const o = addOutcome(db, { description: 'Done', session_id: s.id, task_id: t.id });
    expect(o.session_title).toBe('Sess');
    expect(o.task_title).toBe('Task');
  });

  it('requires description and at least one link', () => {
    expect(() => addOutcome(db, { description: '  ', session_id: 1 })).toThrow();
    expect(() => addOutcome(db, { description: 'x' })).toThrow();
  });

  it('validates referenced session/task exist', () => {
    expect(() => addOutcome(db, { description: 'x', session_id: 999 })).toThrow();
    expect(() => addOutcome(db, { description: 'x', task_id: 999 })).toThrow();
  });

  it('lists outcomes filtered by session and task', () => {
    const t = createTask(db, { title: 'T' });
    const s = addManualSession(db, { title: 'S', started_at: '2026-01-01T00:00:00Z', ended_at: '2026-01-01T01:00:00Z', task_id: t.id });
    addOutcome(db, { description: 'a', session_id: s.id });
    addOutcome(db, { description: 'b', task_id: t.id });
    addOutcome(db, { description: 'c', session_id: s.id, task_id: t.id });
    expect(listOutcomes(db, { session_id: s.id })).toHaveLength(2);
    expect(listOutcomes(db, { task_id: t.id })).toHaveLength(2);
    expect(listOutcomes(db, {})).toHaveLength(3);
  });

  it('updates outcome description and links', () => {
    const t = createTask(db, { title: 'T' });
    const s = startSession(db, { title: 'S' });
    const o = addOutcome(db, { description: 'old', session_id: s.id });
    const updated = updateOutcome(db, o.id, { description: 'new', task_id: t.id });
    expect(updated.description).toBe('new');
    expect(updated.task_id).toBe(t.id);
    expect(updated.session_id).toBe(s.id);
    expect(() => updateOutcome(db, o.id, { description: ' ' })).toThrow();
    expect(() => updateOutcome(db, o.id, { session_id: null, task_id: null })).toThrow();
  });

  it('deletes outcome and cascades with session', () => {
    const s = startSession(db, { title: 'S' });
    const o = addOutcome(db, { description: 'x', session_id: s.id });
    expect(deleteOutcome(db, o.id)).toBe(true);
    expect(getOutcome(db, o.id)).toBeNull();
    const s2 = startSession(db, { title: 'S2' });
    const o2 = addOutcome(db, { description: 'y', session_id: s2.id });
    db.prepare('DELETE FROM sessions WHERE id = ?').run(s2.id);
    expect(getOutcome(db, o2.id)).toBeNull();
  });
});
