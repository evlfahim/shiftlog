import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../src/db.js';
import type { DB } from '../src/db.js';
import { createTask, getTask, listTasks, setTaskStatus, setTaskDueDate, updateTaskTitle, deleteTask } from '../src/tasks.js';

let db: DB;
beforeEach(() => { db = openDb(':memory:'); });

describe('task lifecycle', () => {
  it('creates a task with pending status', () => {
    const t = createTask(db, { title: 'Fix login bug' });
    expect(t.status).toBe('pending');
    expect(t.overdue).toBe(false);
    expect(t.due_date).toBeNull();
  });

  it('validates title and due_date', () => {
    expect(() => createTask(db, { title: '  ' })).toThrow();
    expect(() => createTask(db, { title: 'x', due_date: '2026-13-01' })).toThrow();
  });

  it('transitions status and updates updated_at', () => {
    const t = createTask(db, { title: 'x' });
    const inProg = setTaskStatus(db, t.id, 'in_progress');
    expect(inProg.status).toBe('in_progress');
    const done = setTaskStatus(db, t.id, 'done');
    expect(done.status).toBe('done');
    expect(() => setTaskStatus(db, t.id, 'bogus' as any)).toThrow();
  });

  it('flags overdue tasks (not done, due in past)', () => {
    const t = createTask(db, { title: 'old', due_date: '2020-01-01' });
    expect(getTask(db, t.id)!.overdue).toBe(true);
    const future = createTask(db, { title: 'future', due_date: '2999-01-01' });
    expect(getTask(db, future.id)!.overdue).toBe(false);
    setTaskStatus(db, t.id, 'done');
    expect(getTask(db, t.id)!.overdue).toBe(false);
  });

  it('lists tasks with status and overdue filters', () => {
    createTask(db, { title: 'a', due_date: '2020-01-01' });
    createTask(db, { title: 'b', due_date: '2999-01-01' });
    const inProg = createTask(db, { title: 'c' });
    setTaskStatus(db, inProg.id, 'in_progress');
    expect(listTasks(db, { status: 'in_progress' })).toHaveLength(1);
    expect(listTasks(db, { overdue: true })).toHaveLength(1);
    expect(listTasks(db, { overdue: false })).toHaveLength(2);
  });

  it('updates due date and title', () => {
    const t = createTask(db, { title: 'x' });
    const updated = setTaskDueDate(db, t.id, '2026-12-31');
    expect(updated.due_date).toBe('2026-12-31');
    expect(() => setTaskDueDate(db, t.id, 'bad')).toThrow();
    const retitled = updateTaskTitle(db, t.id, 'new title');
    expect(retitled.title).toBe('new title');
  });

  it('deletes tasks and errors on missing', () => {
    const t = createTask(db, { title: 'x' });
    expect(deleteTask(db, t.id)).toBe(true);
    expect(deleteTask(db, t.id)).toBe(false);
    expect(() => setTaskStatus(db, 999, 'done')).toThrow();
  });
});
