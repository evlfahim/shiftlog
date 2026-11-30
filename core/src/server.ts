import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, type DB } from './db.js';
import { startSession, stopSession, addManualSession, getSession, listSessions, deleteSession } from './sessions.js';
import { createTask, getTask, listTasks, setTaskStatus, setTaskDueDate, updateTaskTitle, deleteTask } from './tasks.js';
import { addOutcome, getOutcome, listOutcomes, updateOutcome, deleteOutcome } from './outcomes.js';
import { createNote, getNote, listNotes, readNote, writeNote, deleteNote, linkSessionNote, unlinkSessionNote, listSessionNotes, listNoteSessions } from './notes.js';
import { getWeekRange, exportWeekMarkdown, exportWeekCsv } from './export.js';
import type { TaskStatus } from './types.js';

export interface ServerOptions {
  dbPath?: string;
  notesDir?: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function errStatus(msg: string): number {
  if (/not found/i.test(msg)) return 404;
  return 400;
}

function wrap(fn: (req: FastifyRequest, reply: FastifyReply) => any) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      const result = await fn(req, reply);
      if (result !== undefined && reply.sent === false) reply.send(result);
    } catch (e: any) {
      const status = errStatus(e?.message ?? '');
      reply.status(status).send({ error: e?.message ?? 'Internal error' });
    }
  };
}

function num(v: any): number | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new Error('Invalid id');
  return n;
}

export function buildServer(opts: ServerOptions = {}): FastifyInstance {
  const app = Fastify({ logger: false });
  const db: DB = openDb(opts.dbPath ?? ':memory:');
  const notesDir = opts.notesDir ?? path.resolve(process.cwd(), 'notes');

  // ---- sessions ----
  app.post('/sessions', wrap(async (req) => {
    const body = req.body as any;
    if (body?.manual) {
      return addManualSession(db, { title: body.title, started_at: body.started_at, ended_at: body.ended_at, task_id: body.task_id ?? null });
    }
    return startSession(db, { title: body?.title, task_id: body?.task_id ?? null, started_at: body?.started_at });
  }));
  app.get('/sessions', wrap(async (req) => {
    const q = req.query as any;
    return listSessions(db, {
      task_id: num(q.task_id),
      from: q.from,
      to: q.to,
      open: q.open === 'true' ? true : q.open === 'false' ? false : undefined,
    });
  }));
  app.get('/sessions/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const s = getSession(db, id);
    if (!s) throw new Error(`Session ${id} not found`);
    return s;
  }));
  app.post('/sessions/:id/stop', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const body = (req.body ?? {}) as any;
    return stopSession(db, id, body.ended_at);
  }));
  app.delete('/sessions/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const ok = deleteSession(db, id);
    if (!ok) throw new Error(`Session ${id} not found`);
    return { deleted: true };
  }));

  // ---- tasks ----
  app.post('/tasks', wrap(async (req) => {
    const body = req.body as any;
    return createTask(db, { title: body?.title, due_date: body?.due_date ?? null, status: body?.status });
  }));
  app.get('/tasks', wrap(async (req) => {
    const q = req.query as any;
    return listTasks(db, {
      status: q.status,
      overdue: q.overdue === 'true' ? true : q.overdue === 'false' ? false : undefined,
    });
  }));
  app.get('/tasks/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const t = getTask(db, id);
    if (!t) throw new Error(`Task ${id} not found`);
    return t;
  }));
  app.patch('/tasks/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const body = req.body as any;
    let t = getTask(db, id);
    if (!t) throw new Error(`Task ${id} not found`);
    if (body?.title !== undefined) t = updateTaskTitle(db, id, body.title);
    if (body?.status !== undefined) t = setTaskStatus(db, id, body.status as TaskStatus);
    if (body?.due_date !== undefined) t = setTaskDueDate(db, id, body.due_date);
    return t;
  }));
  app.delete('/tasks/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const ok = deleteTask(db, id);
    if (!ok) throw new Error(`Task ${id} not found`);
    return { deleted: true };
  }));

  // ---- outcomes ----
  app.post('/outcomes', wrap(async (req) => {
    const body = req.body as any;
    return addOutcome(db, { description: body?.description, session_id: body?.session_id ?? null, task_id: body?.task_id ?? null });
  }));
  app.get('/outcomes', wrap(async (req) => {
    const q = req.query as any;
    return listOutcomes(db, { session_id: num(q.session_id), task_id: num(q.task_id) });
  }));
  app.get('/outcomes/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const o = getOutcome(db, id);
    if (!o) throw new Error(`Outcome ${id} not found`);
    return o;
  }));
  app.patch('/outcomes/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const body = req.body as any;
    return updateOutcome(db, id, {
      description: body?.description,
      session_id: body?.session_id,
      task_id: body?.task_id,
    });
  }));
  app.delete('/outcomes/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const ok = deleteOutcome(db, id);
    if (!ok) throw new Error(`Outcome ${id} not found`);
    return { deleted: true };
  }));

  // ---- notes ----
  app.post('/notes', wrap(async (req) => {
    const body = req.body as any;
    return createNote(db, notesDir, { title: body?.title, path: body?.path, content: body?.content });
  }));
  app.get('/notes', wrap(async () => listNotes(db, notesDir)));
  app.get('/notes/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const n = getNote(db, notesDir, id);
    if (!n) throw new Error(`Note ${id} not found`);
    return n;
  }));
  app.put('/notes/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const body = req.body as any;
    return writeNote(db, notesDir, id, body?.content);
  }));
  app.delete('/notes/:id', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    const ok = deleteNote(db, notesDir, id);
    if (!ok) throw new Error(`Note ${id} not found`);
    return { deleted: true };
  }));
  app.post('/sessions/:id/notes/:noteId', wrap(async (req) => {
    const session_id = num((req.params as any).id)!;
    const note_id = num((req.params as any).noteId)!;
    linkSessionNote(db, session_id, note_id);
    return { linked: true };
  }));
  app.delete('/sessions/:id/notes/:noteId', wrap(async (req) => {
    const session_id = num((req.params as any).id)!;
    const note_id = num((req.params as any).noteId)!;
    const ok = unlinkSessionNote(db, session_id, note_id);
    if (!ok) throw new Error('Link not found');
    return { unlinked: true };
  }));
  app.get('/sessions/:id/notes', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    return listSessionNotes(db, notesDir, id);
  }));
  app.get('/notes/:id/sessions', wrap(async (req) => {
    const id = num((req.params as any).id)!;
    return listNoteSessions(db, id);
  }));

  // ---- export ----
  app.get('/export/week', wrap(async (req, reply) => {
    const q = req.query as any;
    const date = q.date ?? new Date().toISOString().slice(0, 10);
    const format = (q.format ?? 'md').toLowerCase();
    const range = getWeekRange(date);
    if (format === 'csv') {
      reply.type('text/csv');
      return exportWeekCsv(db, date);
    }
    reply.type('text/markdown');
    return exportWeekMarkdown(db, date);
  }));

  app.get('/health', async () => ({ ok: true }));

  // serve the vanilla frontend
  const webDir = path.resolve(__dirname, '../../web');
  const mime: Record<string, string> = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png' };
  app.get('/', async (_req, reply) => {
    const file = path.join(webDir, 'index.html');
    if (!fs.existsSync(file)) return reply.status(404).send({ error: 'web/index.html not found' });
    reply.type('text/html');
    return fs.readFileSync(file, 'utf8');
  });
  app.get('/:file(.*\\.(css|js|svg|png|ico))', async (req, reply) => {
    const name = (req.params as any).file;
    const file = path.join(webDir, name);
    if (!file.startsWith(webDir) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      return reply.status(404).send({ error: 'Not found' });
    }
    reply.type(mime[path.extname(file)] ?? 'application/octet-stream');
    return fs.readFileSync(file);
  });

  app.addHook('onClose', async () => { db.close(); });

  return app;
}

// Start server when run directly
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '127.0.0.1';
  const app = buildServer({ dbPath: process.env.SHIFTLOG_DB, notesDir: process.env.SHIFTLOG_NOTES });
  app.listen({ port, host }).then(() => {
    console.log(`ShiftLog listening on http://${host}:${port}`);
  }).catch(err => { console.error(err); process.exit(1); });
}
