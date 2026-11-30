import type { DB } from './db.js';
import { listSessions } from './sessions.js';
import { listTasks } from './tasks.js';
import { listOutcomes } from './outcomes.js';

export interface WeekRange {
  start: string; // ISO (Monday 00:00 local)
  end: string;   // ISO (Sunday 23:59:59.999 local)
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

function toDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Returns Monday-Sunday range for the week containing `dateStr` (YYYY-MM-DD).
export function getWeekRange(dateStr: string): WeekRange {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) throw new Error('date must be YYYY-MM-DD');
  const d = new Date(dateStr + 'T00:00:00');
  if (Number.isNaN(d.getTime())) throw new Error('Invalid date');
  const dow = (d.getDay() + 6) % 7; // Monday=0
  const start = new Date(d);
  start.setDate(d.getDate() - dow);
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  const endEnd = new Date(end);
  endEnd.setHours(23, 59, 59, 999);
  return {
    start: start.toISOString(),
    end: endEnd.toISOString(),
    startDate: toDateStr(start),
    endDate: toDateStr(end),
  };
}

function fmtDuration(min: number | null): string {
  if (min == null) return 'open';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  return toDateStr(d);
}

export function exportWeekMarkdown(db: DB, dateStr: string): string {
  const range = getWeekRange(dateStr);
  const sessions = listSessions(db, { from: range.start, to: range.end });
  const tasks = listTasks(db).filter(t => {
    if (t.due_date && t.due_date >= range.startDate && t.due_date <= range.endDate) return true;
    // also include tasks with sessions in the week
    return sessions.some(s => s.task_id === t.id);
  });
  const sessionIds = new Set(sessions.map(s => s.id));
  const taskIds = new Set(tasks.map(t => t.id));
  const outcomes = listOutcomes(db).filter(o =>
    (o.session_id != null && sessionIds.has(o.session_id)) ||
    (o.task_id != null && taskIds.has(o.task_id))
  );

  const totalMin = sessions.reduce((acc, s) => acc + (s.duration_minutes ?? 0), 0);
  const lines: string[] = [];
  lines.push(`# ShiftLog Weekly Export`);
  lines.push('');
  lines.push(`**Week:** ${range.startDate} → ${range.endDate}`);
  lines.push(`**Total tracked:** ${fmtDuration(totalMin)} across ${sessions.length} session(s)`);
  lines.push('');

  lines.push(`## Sessions (${sessions.length})`);
  if (sessions.length === 0) lines.push('_No sessions this week._');
  for (const s of sessions) {
    const task = s.task_id != null ? listTasks(db).find(t => t.id === s.task_id) : null;
    lines.push(`- ${fmtDate(s.started_at)} **${s.title}** — ${fmtDuration(s.duration_minutes)}${task ? ` (task: ${task.title})` : ''}`);
  }
  lines.push('');

  lines.push(`## Tasks (${tasks.length})`);
  if (tasks.length === 0) lines.push('_No tasks this week._');
  for (const t of tasks) {
    const flags = [t.overdue ? 'overdue' : '', t.status].filter(Boolean).join(', ');
    lines.push(`- [${flags}] ${t.title}${t.due_date ? ` (due ${t.due_date})` : ''}`);
  }
  lines.push('');

  lines.push(`## Outcomes (${outcomes.length})`);
  if (outcomes.length === 0) lines.push('_No outcomes this week._');
  for (const o of outcomes) {
    const sess = o.session_id != null ? sessions.find(s => s.id === o.session_id) : null;
    const task = o.task_id != null ? tasks.find(t => t.id === o.task_id) : null;
    const ref = sess ? `session: ${sess.title}` : task ? `task: ${task.title}` : '';
    lines.push(`- ${o.description}${ref ? ` — _${ref}_` : ''}`);
  }
  lines.push('');
  return lines.join('\n');
}

function csvEscape(v: string | number | null | undefined): string {
  if (v == null) return '';
  const s = String(v);
  if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export function exportWeekCsv(db: DB, dateStr: string): string {
  const range = getWeekRange(dateStr);
  const sessions = listSessions(db, { from: range.start, to: range.end });
  const tasks = listTasks(db).filter(t => {
    if (t.due_date && t.due_date >= range.startDate && t.due_date <= range.endDate) return true;
    return sessions.some(s => s.task_id === t.id);
  });
  const sessionIds = new Set(sessions.map(s => s.id));
  const taskIds = new Set(tasks.map(t => t.id));
  const outcomes = listOutcomes(db).filter(o =>
    (o.session_id != null && sessionIds.has(o.session_id)) ||
    (o.task_id != null && taskIds.has(o.task_id))
  );

  const rows: string[] = [];
  rows.push(['section', 'id', 'title', 'date', 'duration_minutes', 'status', 'due_date', 'description', 'overdue'].map(csvEscape).join(','));
  for (const s of sessions) {
    rows.push(['session', s.id, s.title, fmtDate(s.started_at), s.duration_minutes ?? '', s.ended_at ? 'closed' : 'open', '', '', ''].map(csvEscape).join(','));
  }
  for (const t of tasks) {
    rows.push(['task', t.id, t.title, '', '', t.status, t.due_date ?? '', '', t.overdue ? 'yes' : 'no'].map(csvEscape).join(','));
  }
  for (const o of outcomes) {
    const sess = o.session_id != null ? sessions.find(s => s.id === o.session_id) : null;
    const task = o.task_id != null ? tasks.find(t => t.id === o.task_id) : null;
    const ref = sess ? `session: ${sess.title}` : task ? `task: ${task.title}` : '';
    rows.push(['outcome', o.id, ref, fmtDate(o.created_at), '', '', '', o.description, ''].map(csvEscape).join(','));
  }
  return rows.join('\n') + '\n';
}
