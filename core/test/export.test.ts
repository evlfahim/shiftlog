import { describe, it, expect, beforeEach } from 'vitest';
import { openDb, type DB, startSession, stopSession, addManualSession, createTask, addOutcome, getWeekRange, exportWeekMarkdown, exportWeekCsv } from '../src/index.js';

describe('weekly export', () => {
  let db: DB;
  beforeEach(() => { db = openDb(':memory:'); });

  it('computes Monday-Sunday range', () => {
    const r = getWeekRange('2026-11-30'); // Monday
    expect(r.startDate).toBe('2026-11-30');
    expect(r.endDate).toBe('2026-12-06');
    const r2 = getWeekRange('2026-12-03'); // Thursday
    expect(r2.startDate).toBe('2026-11-30');
    expect(r2.endDate).toBe('2026-12-06');
    expect(() => getWeekRange('bad')).toThrow();
  });

  it('exports markdown with sessions, tasks, outcomes', () => {
    const t = createTask(db, { title: 'Fix login', due_date: '2026-12-02' });
    const s = startSession(db, { title: 'Debug', task_id: t.id, started_at: '2026-11-30T09:00:00Z' });
    stopSession(db, s.id, '2026-11-30T10:30:00Z');
    addOutcome(db, { description: 'Login fixed', session_id: s.id, task_id: t.id });
    const md = exportWeekMarkdown(db, '2026-11-30');
    expect(md).toContain('# ShiftLog Weekly Export');
    expect(md).toContain('2026-11-30');
    expect(md).toContain('Debug');
    expect(md).toContain('Fix login');
    expect(md).toContain('Login fixed');
    expect(md).toContain('1h 30m');
  });

  it('exports CSV with section rows and escaping', () => {
    const t = createTask(db, { title: 'Task, with comma', due_date: '2026-12-01' });
    addManualSession(db, { title: 'Session "quoted"', started_at: '2026-11-30T08:00:00Z', ended_at: '2026-11-30T09:00:00Z', task_id: t.id });
    const csv = exportWeekCsv(db, '2026-11-30');
    const lines = csv.trim().split('\n');
    expect(lines[0]).toContain('section');
    expect(csv).toContain('session');
    expect(csv).toContain('task');
    expect(csv).toContain('"Task, with comma"');
    expect(csv).toContain('"Session ""quoted"""');
  });

  it('excludes sessions outside the week', () => {
    addManualSession(db, { title: 'Old', started_at: '2026-11-01T08:00:00Z', ended_at: '2026-11-01T09:00:00Z' });
    addManualSession(db, { title: 'New', started_at: '2026-11-30T08:00:00Z', ended_at: '2026-11-30T09:00:00Z' });
    const md = exportWeekMarkdown(db, '2026-11-30');
    expect(md).toContain('New');
    expect(md).not.toContain('Old');
  });

  it('handles empty week', () => {
    const md = exportWeekMarkdown(db, '2026-11-30');
    expect(md).toContain('No sessions');
    const csv = exportWeekCsv(db, '2026-11-30');
    expect(csv).toContain('section');
  });
});
