import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb, migrate, type DB } from '../src/db.js';
import { parseQuickAdd, quickAddSession } from '../src/quickadd.js';

let dir: string; let db: DB;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'shiftlog-qa-')); db = openDb(join(dir, 't.db')); migrate(db); });
afterEach(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });

describe('parseQuickAdd', () => {
  it('parses hours', () => { expect(parseQuickAdd('2h fix login bug')).toEqual({ duration_minutes: 120, title: 'fix login bug' }); });
  it('parses minutes', () => { expect(parseQuickAdd('45m write docs')).toEqual({ duration_minutes: 45, title: 'write docs' }); });
  it('parses hours+minutes', () => { expect(parseQuickAdd('1h30m ship release')).toEqual({ duration_minutes: 90, title: 'ship release' }); });
  it('parses decimal hours', () => { expect(parseQuickAdd('1.5h code review')).toEqual({ duration_minutes: 90, title: 'code review' }); });
  it('parses long forms', () => { expect(parseQuickAdd('2 hours fix bug')).toEqual({ duration_minutes: 120, title: 'fix bug' }); });
  it('returns null duration when none given', () => { expect(parseQuickAdd('fix login bug')).toEqual({ duration_minutes: null, title: 'fix login bug' }); });
  it('throws on empty text', () => { expect(() => parseQuickAdd('')).toThrow(); });
  it('throws on duration-only text', () => { expect(() => parseQuickAdd('2h')).toThrow(); });
});

describe('quickAddSession', () => {
  it('creates a manual session with parsed duration', () => {
    const ended = '2026-11-30T12:00:00.000Z';
    const s = quickAddSession(db, '2h fix login bug', { ended_at: ended });
    expect(s.title).toBe('fix login bug');
    expect(s.duration_minutes).toBe(120);
    expect(s.ended_at).toBe(ended);
    expect(s.started_at).toBe('2026-11-30T10:00:00.000Z');
  });
  it('creates an open session when no duration given', () => {
    const s = quickAddSession(db, 'fix login bug', { ended_at: '2026-11-30T12:00:00.000Z' });
    expect(s.title).toBe('fix login bug');
    expect(s.ended_at).toBeNull();
  });
});
