import { File } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';

export const db = openDatabaseSync('voicenotes.db');

// Free plan: minutes of AI transcription per calendar month.
export const FREE_MINUTES_PER_MONTH = 30;
// Longest single recording (keeps AI requests well under the 20 MB limit).
export const MAX_RECORDING_SECONDS = 20 * 60;

export type Status = 'new' | 'working' | 'done' | 'error';

export interface Note {
  id: number;
  title: string;
  createdAt: string;
  seconds: number;
  audioUri: string;
  transcript: string;
  summary: string;
  actions: string; // JSON array
  status: Status;
}

export function initDb(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      seconds INTEGER NOT NULL DEFAULT 0,
      audioUri TEXT NOT NULL,
      transcript TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      actions TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'new'
    );
    CREATE TABLE IF NOT EXISTS usage (month TEXT PRIMARY KEY, seconds INTEGER NOT NULL DEFAULT 0);
  `);
  // A transcription interrupted by closing the app should be retryable.
  db.runSync("UPDATE notes SET status = 'error' WHERE status = 'working'");
}

const p = (n: number) => String(n).padStart(2, '0');

export function nowStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function monthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}`;
}

export function createNote(audioUri: string, seconds: number): number {
  const r = db.runSync(
    'INSERT INTO notes (title, createdAt, seconds, audioUri) VALUES (?, ?, ?, ?)',
    `Voice note ${nowStamp()}`, nowStamp(), seconds, audioUri,
  );
  return r.lastInsertRowId;
}

export function listNotes(search = ''): Note[] {
  return db.getAllSync<Note>(
    'SELECT * FROM notes WHERE title LIKE ? OR transcript LIKE ? ORDER BY id DESC',
    `%${search}%`, `%${search}%`,
  );
}

export function getNote(id: number): Note | null {
  return db.getFirstSync<Note>('SELECT * FROM notes WHERE id = ?', id);
}

export function setStatus(id: number, status: Status): void {
  db.runSync('UPDATE notes SET status = ? WHERE id = ?', status, id);
}

export function saveResult(id: number, r: { title: string; transcript: string; summary: string; actions: string[] }): void {
  const n = getNote(id);
  db.runSync(
    "UPDATE notes SET title = ?, transcript = ?, summary = ?, actions = ?, status = 'done' WHERE id = ?",
    r.title || n?.title || 'Voice note', r.transcript, r.summary, JSON.stringify(r.actions), id,
  );
}

export function renameNote(id: number, title: string): void {
  db.runSync('UPDATE notes SET title = ? WHERE id = ?', title, id);
}

export function deleteNote(id: number): void {
  const n = getNote(id);
  if (n) {
    try {
      new File(n.audioUri).delete();
    } catch {}
  }
  db.runSync('DELETE FROM notes WHERE id = ?', id);
}

export function actionsOf(n: Note): string[] {
  try {
    const a = JSON.parse(n.actions);
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
}

export function usedSecondsThisMonth(): number {
  return db.getFirstSync<{ seconds: number }>('SELECT seconds FROM usage WHERE month = ?', monthKey())?.seconds ?? 0;
}

export function addUsage(seconds: number): void {
  db.runSync(
    'INSERT INTO usage (month, seconds) VALUES (?, ?) ON CONFLICT(month) DO UPDATE SET seconds = seconds + excluded.seconds',
    monthKey(), seconds,
  );
}
