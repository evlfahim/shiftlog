export type TaskStatus = 'pending' | 'in_progress' | 'done';

export interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  due_date: string | null; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export interface Session {
  id: number;
  task_id: number | null;
  title: string;
  started_at: string; // ISO
  ended_at: string | null; // ISO
  created_at: string;
}

export interface Outcome {
  id: number;
  session_id: number | null;
  task_id: number | null;
  description: string;
  created_at: string;
}

export interface Note {
  id: number;
  path: string; // relative path to markdown file
  title: string;
  created_at: string;
  updated_at: string;
}

export interface SessionNoteLink {
  session_id: number;
  note_id: number;
}

export function sessionDurationMinutes(s: Pick<Session, 'started_at' | 'ended_at'>): number | null {
  if (!s.ended_at) return null;
  const ms = new Date(s.ended_at).getTime() - new Date(s.started_at).getTime();
  return Math.max(0, Math.round(ms / 60000));
}
