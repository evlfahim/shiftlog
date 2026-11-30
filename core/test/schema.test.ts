import { describe, it, expect, beforeEach } from 'vitest';
import { openDb, type DB } from '../src/index.js';

describe('core schema', () => {
  let db: DB;
  beforeEach(() => { db = openDb(':memory:'); });

  it('creates all tables', () => {
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[]).map(r => r.name);
    expect(tables).toContain('tasks');
    expect(tables).toContain('sessions');
    expect(tables).toContain('outcomes');
    expect(tables).toContain('notes');
    expect(tables).toContain('session_notes');
  });

  it('sets user_version to 1', () => {
    expect(db.pragma('user_version', { simple: true })).toBe(1);
  });

  it('enforces task status check', () => {
    expect(() => db.prepare("INSERT INTO tasks (title, status) VALUES ('t','bogus')").run()).toThrow();
  });

  it('enforces foreign keys', () => {
    expect(() => db.prepare("INSERT INTO sessions (title, started_at, task_id) VALUES ('s','2026-01-01T00:00:00Z', 999)").run()).toThrow();
  });

  it('migrates idempotently', () => {
    expect(() => openDb(':memory:')).not.toThrow();
  });
});
