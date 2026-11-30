import type { DB } from './db.js';
import { addManualSession, startSession, type SessionWithDuration } from './sessions.js';

export interface QuickAddParsed {
  duration_minutes: number | null;
  title: string;
}

/**
 * Parse a plain-text quick-add like "2h fix login bug" or "1h30m ship release".
 * Returns the parsed duration (minutes) and remaining title.
 * Throws if the text is empty or has no title.
 */
export function parseQuickAdd(text: string): QuickAddParsed {
  const raw = (text ?? '').trim();
  if (!raw) throw new Error('Quick-add text is required');

  // Split leading duration token(s): e.g. "2h", "1h30m", "45m", "1.5h"
  const m = raw.match(/^(\d+(?:\.\d+)?\s*h(?:ours?|rs?)?(?:\s*\d+(?:\.\d+)?\s*m(?:in(?:utes?)?)?)?|\d+(?:\.\d+)?\s*m(?:in(?:utes?)?)?)\s+(.+)$/i)
    ?? raw.match(/^(\d+(?:\.\d+)?\s*h(?:ours?|rs?)?(?:\s*\d+(?:\.\d+)?\s*m(?:in(?:utes?)?)?)?|\d+(?:\.\d+)?\s*m(?:in(?:utes?)?)?)$/i);
  if (!m) {
    // No leading duration — treat whole text as title
    return { duration_minutes: null, title: raw };
  }
  const durPart = m[1];
  const title = (m[2] ?? '').trim();
  const hm = durPart.match(/(\d+(?:\.\d+)?)\s*h/i);
  const mm = durPart.match(/(\d+(?:\.\d+)?)\s*m/i);
  let minutes = 0;
  if (hm) minutes += parseFloat(hm[1]) * 60;
  if (mm) minutes += parseFloat(mm[1]);
  minutes = Math.round(minutes);
  if (minutes <= 0) throw new Error('Invalid duration in quick-add');
  if (!title) throw new Error('Quick-add requires a title after the duration');
  return { duration_minutes: minutes, title };
}

export interface QuickAddOptions {
  task_id?: number | null;
  ended_at?: string; // ISO; defaults to now
}

/**
 * Quick-add: parse text and create a manual session of the parsed duration
 * ending at ended_at (defaults to now). If no duration is given, creates an
 * open session instead.
 */
export function quickAddSession(db: DB, text: string, opts: QuickAddOptions = {}): SessionWithDuration {
  const parsed = parseQuickAdd(text);
  const ended_at = opts.ended_at ?? new Date().toISOString();
  if (Number.isNaN(new Date(ended_at).getTime())) throw new Error('Invalid ended_at');
  if (parsed.duration_minutes == null) {
    // Open session: start now, no end
    return startSession(db, { title: parsed.title, task_id: opts.task_id ?? null, started_at: ended_at });
  }
  const start = new Date(new Date(ended_at).getTime() - parsed.duration_minutes * 60000);
  return addManualSession(db, {
    title: parsed.title,
    started_at: start.toISOString(),
    ended_at,
    task_id: opts.task_id ?? null,
  });
}
