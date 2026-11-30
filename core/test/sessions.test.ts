import { describe, it, expect, beforeEach } from 'vitest';
import { openDb, type DB, startSession, stopSession, addManualSession, getSession, listSessions, deleteSession } from '../src/index.js';

describe('sessions API', () => {
  let db: DB;
  beforeEach(() => { db = openDb(':memory:'); });

  it('starts a session and computes null duration while open', () => {
    const s = startSession(db, { title: 'Deep work' });
    expect(s.id).toBeGreaterThan(0);
    expect(s.ended_at).toBeNull();
    expect(s.duration_minutes).toBeNull();
  });

  it('stops a session and computes duration', () => {
    const s = startSession(db, { title: 'x', started_at: '2026-11-30T09:00:00Z' });
    const stopped = stopSession(db, s.id, '2026-11-30T10:30:00Z');
    expect(stopped.ended_at).toBe('2026-11-30T10:30:00Z');
    expect(stopped.duration_minutes).toBe(90);
  });

  it('rejects stopping an already-closed session', () => {
    const s = startSession(db, { title: 'x', started_at: '2026-11-30T09:00:00Z' });
    stopSession(db, s.id, '2026-11-30T10:00:00Z');
    expect(() => stopSession(db, s.id, '2026-11-30T11:00:00Z')).toThrow(/already closed/);
  });

  it('rejects end before start', () => {
    const s = startSession(db, { title: 'x', started_at: '2026-11-30T10:00:00Z' });
    expect(() => stopSession(db, s.id, '2026-11-30T09:00:00Z')).toThrow(/before started_at/);
  });

  it('adds a manual session', () => {
    const s = addManualSession(db, { title: 'manual', started_at: '2026-11-30T08:00:00Z', ended_at: '2026-11-30T09:15:00Z' });
    expect(s.duration_minutes).toBe(75);
  });

  it('rejects invalid manual session', () => {
    expect(() => addManualSession(db, { title: 'x', started_at: 'bad', ended_at: '2026-11-30T09:00:00Z' })).toThrow();
    expect(() => addManualSession(db, { title: 'x', started_at: '2026-11-30T09:00:00Z', ended_at: '2026-11-30T08:00:00Z' })).toThrow();
  });

  it('validates title and task existence', () => {
    expect(() => startSession(db, { title: '  ' })).toThrow(/title/);
    expect(() => startSession(db, { title: 'x', task_id: 42 })).toThrow(/not found/);
  });

  it('lists sessions filtered by open status and date range', () => {
    startSession(db, { title: 'a', started_at: '2026-11-28T09:00:00Z' });
    const b = startSession(db, { title: 'b', started_at: '2026-11-30T09:00:00Z' });
    stopSession(db, b.id, '2026-11-30T10:00:00Z');
    expect(listSessions(db, { open: true })).toHaveLength(1);
    expect(listSessions(db, { open: false })).toHaveLength(1);
    expect(listSessions(db, { from: '2026-11-29', to: '2026-12-01' })).toHaveLength(1);
  });

  it('deletes a session', () => {
    const s = startSession(db, { title: 'x' });
    expect(deleteSession(db, s.id)).toBe(true);
    expect(getSession(db, s.id)).toBeNull();
    expect(deleteSession(db, s.id)).toBe(false);
  });
});
