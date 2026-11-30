import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { buildServer } from '../src/server.js';
import type { FastifyInstance } from 'fastify';

describe('Fastify API', () => {
  let app: FastifyInstance;
  let notesDir: string;

  beforeEach(async () => {
    notesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shiftlog-api-'));
    app = buildServer({ dbPath: ':memory:', notesDir });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    fs.rmSync(notesDir, { recursive: true, force: true });
  });

  it('health check', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json().ok).toBe(true);
  });

  it('full session lifecycle', async () => {
    const start = await app.inject({ method: 'POST', url: '/sessions', payload: { title: 'Deep work' } });
    expect(start.statusCode).toBe(200);
    const s = start.json();
    expect(s.id).toBeGreaterThan(0);
    expect(s.ended_at).toBeNull();

    const stop = await app.inject({ method: 'POST', url: `/sessions/${s.id}/stop`, payload: {} });
    expect(stop.statusCode).toBe(200);
    expect(stop.json().ended_at).toBeTruthy();

    const list = await app.inject({ method: 'GET', url: '/sessions' });
    expect(list.json()).toHaveLength(1);

    const del = await app.inject({ method: 'DELETE', url: `/sessions/${s.id}` });
    expect(del.statusCode).toBe(200);
  });

  it('task lifecycle with overdue flag', async () => {
    const create = await app.inject({ method: 'POST', url: '/tasks', payload: { title: 'Fix bug', due_date: '2020-01-01' } });
    expect(create.statusCode).toBe(200);
    const t = create.json();
    expect(t.overdue).toBe(true);

    const patch = await app.inject({ method: 'PATCH', url: `/tasks/${t.id}`, payload: { status: 'done' } });
    expect(patch.json().status).toBe('done');
    expect(patch.json().overdue).toBe(false);
  });

  it('outcome linked to session', async () => {
    const s = (await app.inject({ method: 'POST', url: '/sessions', payload: { title: 'Work' } })).json();
    const o = await app.inject({ method: 'POST', url: '/outcomes', payload: { description: 'Shipped fix', session_id: s.id } });
    expect(o.statusCode).toBe(200);
    expect(o.json().session_title).toBe('Work');

    const list = await app.inject({ method: 'GET', url: `/outcomes?session_id=${s.id}` });
    expect(list.json()).toHaveLength(1);
  });

  it('notes round-trip and session link', async () => {
    const n = await app.inject({ method: 'POST', url: '/notes', payload: { title: 'My Note', content: '# Hello' } });
    expect(n.statusCode).toBe(200);
    const note = n.json();

    const s = (await app.inject({ method: 'POST', url: '/sessions', payload: { title: 'Work' } })).json();
    const link = await app.inject({ method: 'POST', url: `/sessions/${s.id}/notes/${note.id}` });
    expect(link.statusCode).toBe(200);

    const linked = await app.inject({ method: 'GET', url: `/sessions/${s.id}/notes` });
    expect(linked.json()).toHaveLength(1);
    expect(linked.json()[0].content).toBe('# Hello');
  });

  it('weekly export markdown and csv', async () => {
    await app.inject({ method: 'POST', url: '/sessions', payload: { title: 'Work', started_at: '2026-11-30T09:00:00.000Z', ended_at: '2026-11-30T10:00:00.000Z', manual: true } });
    const md = await app.inject({ method: 'GET', url: '/export/week?date=2026-11-30&format=md' });
    expect(md.statusCode).toBe(200);
    expect(md.headers['content-type']).toContain('text/markdown');
    expect(md.body).toContain('Weekly Export');

    const csv = await app.inject({ method: 'GET', url: '/export/week?date=2026-11-30&format=csv' });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.body).toContain('session');
  });

  it('returns 404 for missing entities', async () => {
    const res = await app.inject({ method: 'GET', url: '/tasks/999' });
    expect(res.statusCode).toBe(404);
  });

  it('returns 400 for invalid input', async () => {
    const res = await app.inject({ method: 'POST', url: '/tasks', payload: { title: '' } });
    expect(res.statusCode).toBe(400);
  });
});
