import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { openDb } from '../src/db.js';
import type { DB } from '../src/db.js';
import { startSession } from '../src/sessions.js';
import { createNote, getNote, listNotes, readNote, writeNote, deleteNote, linkSessionNote, unlinkSessionNote, listSessionNotes, listNoteSessions } from '../src/notes.js';

let db: DB;
let dir: string;
beforeEach(() => {
  db = openDb(':memory:');
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiftlog-notes-'));
});
afterEach(() => {
  db.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe('notes integration', () => {
  it('creates a markdown note file and DB row', () => {
    const n = createNote(db, dir, { title: 'My Note', content: '# Hello\n' });
    expect(n.title).toBe('My Note');
    expect(n.path).toBe('my-note.md');
    expect(n.content).toBe('# Hello\n');
    expect(fs.existsSync(path.join(dir, 'my-note.md'))).toBe(true);
  });

  it('auto-generates unique slug paths', () => {
    const a = createNote(db, dir, { title: 'Dup' });
    const b = createNote(db, dir, { title: 'Dup' });
    expect(a.path).not.toBe(b.path);
  });

  it('requires a title', () => {
    expect(() => createNote(db, dir, { title: '  ' })).toThrow();
  });

  it('reads and writes note content', () => {
    const n = createNote(db, dir, { title: 'Editable', content: 'v1' });
    expect(readNote(db, dir, n.id)).toBe('v1');
    const updated = writeNote(db, dir, n.id, 'v2');
    expect(updated.content).toBe('v2');
    expect(fs.readFileSync(path.join(dir, n.path), 'utf8')).toBe('v2');
  });

  it('lists notes with content', () => {
    createNote(db, dir, { title: 'A' });
    createNote(db, dir, { title: 'B' });
    expect(listNotes(db, dir)).toHaveLength(2);
  });

  it('deletes note file and row', () => {
    const n = createNote(db, dir, { title: 'Gone' });
    expect(deleteNote(db, dir, n.id)).toBe(true);
    expect(fs.existsSync(path.join(dir, n.path))).toBe(false);
    expect(getNote(db, dir, n.id)).toBeNull();
  });

  it('links and unlinks sessions to notes', () => {
    const s = startSession(db, { title: 'Work' });
    const n = createNote(db, dir, { title: 'Ref' });
    linkSessionNote(db, s.id, n.id);
    expect(listSessionNotes(db, dir, s.id).map(x => x.id)).toContain(n.id);
    expect(listNoteSessions(db, n.id)).toContain(s.id);
    expect(unlinkSessionNote(db, s.id, n.id)).toBe(true);
    expect(listSessionNotes(db, dir, s.id)).toHaveLength(0);
  });

  it('validates link targets', () => {
    const n = createNote(db, dir, { title: 'N' });
    expect(() => linkSessionNote(db, 999, n.id)).toThrow();
    expect(() => linkSessionNote(db, 1, 999)).toThrow();
  });

  it('rejects path escape', () => {
    expect(() => createNote(db, dir, { title: 'X', path: '../outside.md' })).toThrow();
  });
});
