import * as fs from 'node:fs';
import * as path from 'node:path';
import type { DB } from './db.js';
import type { Note } from './types.js';

export interface NoteWithContent extends Note {
  content: string;
}

function rowToNote(r: any): Note {
  return { id: r.id, path: r.path, title: r.title, created_at: r.created_at, updated_at: r.updated_at };
}

function resolveNotePath(notesDir: string, rel: string): string {
  const abs = path.resolve(notesDir, rel);
  const base = path.resolve(notesDir);
  if (abs !== base && !abs.startsWith(base + path.sep)) {
    throw new Error('Note path escapes notes directory');
  }
  return abs;
}

function slugify(title: string): string {
  const s = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s || 'note';
}

function ensureDir(notesDir: string): void {
  fs.mkdirSync(notesDir, { recursive: true });
}

export function createNote(db: DB, notesDir: string, input: { title: string; path?: string; content?: string }): NoteWithContent {
  const title = input.title?.trim();
  if (!title) throw new Error('Note title is required');
  ensureDir(notesDir);
  let rel = input.path?.trim();
  if (!rel) {
    rel = `${slugify(title)}.md`;
    let i = 2;
    while (fs.existsSync(resolveNotePath(notesDir, rel))) { rel = `${slugify(title)}-${i++}.md`; }
  }
  if (!rel.endsWith('.md')) rel += '.md';
  const abs = resolveNotePath(notesDir, rel);
  if (fs.existsSync(abs)) throw new Error(`Note file already exists: ${rel}`);
  const content = input.content ?? `# ${title}\n`;
  fs.writeFileSync(abs, content, 'utf8');
  const res = db.prepare('INSERT INTO notes (path, title) VALUES (?, ?)').run(rel, title);
  return getNote(db, notesDir, Number(res.lastInsertRowid))!;
}

export function getNote(db: DB, notesDir: string, id: number): NoteWithContent | null {
  const r = db.prepare('SELECT * FROM notes WHERE id = ?').get(id);
  if (!r) return null;
  const note = rowToNote(r);
  let content = '';
  try { content = fs.readFileSync(resolveNotePath(notesDir, note.path), 'utf8'); } catch { content = ''; }
  return { ...note, content };
}

export function listNotes(db: DB, notesDir: string): NoteWithContent[] {
  const rows = db.prepare('SELECT * FROM notes ORDER BY updated_at DESC, id DESC').all() as any[];
  return rows.map(r => {
    const note = rowToNote(r);
    let content = '';
    try { content = fs.readFileSync(resolveNotePath(notesDir, note.path), 'utf8'); } catch { content = ''; }
    return { ...note, content };
  });
}

export function readNote(db: DB, notesDir: string, id: number): string {
  const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as any;
  if (!note) throw new Error(`Note ${id} not found`);
  return fs.readFileSync(resolveNotePath(notesDir, note.path), 'utf8');
}

export function writeNote(db: DB, notesDir: string, id: number, content: string): NoteWithContent {
  const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as any;
  if (!note) throw new Error(`Note ${id} not found`);
  if (typeof content !== 'string') throw new Error('Content must be a string');
  fs.writeFileSync(resolveNotePath(notesDir, note.path), content, 'utf8');
  db.prepare("UPDATE notes SET updated_at = datetime('now') WHERE id = ?").run(id);
  return getNote(db, notesDir, id)!;
}

export function deleteNote(db: DB, notesDir: string, id: number): boolean {
  const note = db.prepare('SELECT * FROM notes WHERE id = ?').get(id) as any;
  if (!note) return false;
  try { fs.unlinkSync(resolveNotePath(notesDir, note.path)); } catch { /* file may be gone */ }
  db.prepare('DELETE FROM notes WHERE id = ?').run(id);
  return true;
}

export function linkSessionNote(db: DB, session_id: number, note_id: number): void {
  const s = db.prepare('SELECT id FROM sessions WHERE id = ?').get(session_id);
  if (!s) throw new Error(`Session ${session_id} not found`);
  const n = db.prepare('SELECT id FROM notes WHERE id = ?').get(note_id);
  if (!n) throw new Error(`Note ${note_id} not found`);
  db.prepare('INSERT OR IGNORE INTO session_notes (session_id, note_id) VALUES (?, ?)').run(session_id, note_id);
}

export function unlinkSessionNote(db: DB, session_id: number, note_id: number): boolean {
  const res = db.prepare('DELETE FROM session_notes WHERE session_id = ? AND note_id = ?').run(session_id, note_id);
  return res.changes > 0;
}

export function listSessionNotes(db: DB, notesDir: string, session_id: number): NoteWithContent[] {
  const rows = db.prepare(
    'SELECT n.* FROM notes n JOIN session_notes sn ON sn.note_id = n.id WHERE sn.session_id = ? ORDER BY n.title'
  ).all(session_id) as any[];
  return rows.map(r => {
    const note = rowToNote(r);
    let content = '';
    try { content = fs.readFileSync(resolveNotePath(notesDir, note.path), 'utf8'); } catch { content = ''; }
    return { ...note, content };
  });
}

export function listNoteSessions(db: DB, note_id: number): number[] {
  const rows = db.prepare('SELECT session_id FROM session_notes WHERE note_id = ? ORDER BY session_id').all(note_id) as any[];
  return rows.map(r => r.session_id);
}
