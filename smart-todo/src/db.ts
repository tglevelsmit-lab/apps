import { openDatabaseSync } from 'expo-sqlite';
import { Repeat, toLocalISO } from './logic';

export const db = openDatabaseSync('smarttodo.db');

export interface Task {
  id: number;
  title: string;
  notes: string;
  list: string;
  priority: number; // 0 normal, 1 high, 2 urgent
  due: string; // local "YYYY-MM-DDTHH:mm" or ''
  remind: number; // 0/1 — send a notification at the due time
  repeat: Repeat;
  done: number; // 0/1
  doneAt: string;
  notifId: string;
  createdAt: string;
}

export interface Settings {
  summaryOn: number;
  summaryHour: number;
  summaryMinute: number;
  summaryNotifId: string;
}

export const DEFAULT_LISTS = ['Personal', 'Work', 'Shopping', 'Health', 'Bills'];

export function initDb(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      list TEXT NOT NULL DEFAULT 'Personal',
      priority INTEGER NOT NULL DEFAULT 0,
      due TEXT NOT NULL DEFAULT '',
      remind INTEGER NOT NULL DEFAULT 1,
      repeat TEXT NOT NULL DEFAULT 'none',
      done INTEGER NOT NULL DEFAULT 0,
      doneAt TEXT NOT NULL DEFAULT '',
      notifId TEXT NOT NULL DEFAULT '',
      createdAt TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_tasks_done_due ON tasks(done, due);
    CREATE TABLE IF NOT EXISTS lists (name TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      summaryOn INTEGER NOT NULL DEFAULT 1,
      summaryHour INTEGER NOT NULL DEFAULT 8,
      summaryMinute INTEGER NOT NULL DEFAULT 0,
      summaryNotifId TEXT NOT NULL DEFAULT ''
    );
    INSERT OR IGNORE INTO settings (id) VALUES (1);
  `);
  const n = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM lists');
  if (!n?.n) for (const l of DEFAULT_LISTS) db.runSync('INSERT OR IGNORE INTO lists (name) VALUES (?)', l);
}

export function listNames(): string[] {
  return db.getAllSync<{ name: string }>('SELECT name FROM lists ORDER BY rowid').map((r) => r.name);
}

export function addList(name: string): void {
  db.runSync('INSERT OR IGNORE INTO lists (name) VALUES (?)', name.trim());
}

export function deleteList(name: string): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM lists WHERE name = ?', name);
    db.runSync("UPDATE tasks SET list = 'Personal' WHERE list = ?", name);
  });
}

export function activeTasks(list = '', search = ''): Task[] {
  const where = ['done = 0', '(title LIKE ? OR notes LIKE ?)'];
  const params: (string | number)[] = [`%${search}%`, `%${search}%`];
  if (list) {
    where.push('list = ?');
    params.push(list);
  }
  return db.getAllSync<Task>(
    `SELECT * FROM tasks WHERE ${where.join(' AND ')}
     ORDER BY CASE WHEN due = '' THEN 1 ELSE 0 END, due, priority DESC, id DESC`,
    ...params,
  );
}

export function doneTasks(search = ''): Task[] {
  return db.getAllSync<Task>(
    'SELECT * FROM tasks WHERE done = 1 AND title LIKE ? ORDER BY doneAt DESC LIMIT 300',
    `%${search}%`,
  );
}

export function getTask(id: number): Task | null {
  return db.getFirstSync<Task>('SELECT * FROM tasks WHERE id = ?', id);
}

export type TaskInput = Pick<Task, 'title' | 'notes' | 'list' | 'priority' | 'due' | 'remind' | 'repeat'> & { id?: number };

export function saveTask(t: TaskInput): number {
  if (t.id) {
    db.runSync(
      'UPDATE tasks SET title=?, notes=?, list=?, priority=?, due=?, remind=?, repeat=? WHERE id=?',
      t.title, t.notes, t.list, t.priority, t.due, t.remind, t.repeat, t.id,
    );
    return t.id;
  }
  const r = db.runSync(
    'INSERT INTO tasks (title, notes, list, priority, due, remind, repeat, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    t.title, t.notes, t.list, t.priority, t.due, t.remind, t.repeat, toLocalISO(new Date()),
  );
  return r.lastInsertRowId;
}

export function setNotifId(id: number, notifId: string): void {
  db.runSync('UPDATE tasks SET notifId = ? WHERE id = ?', notifId, id);
}

export function markDone(id: number, done: boolean): void {
  db.runSync('UPDATE tasks SET done = ?, doneAt = ? WHERE id = ?', done ? 1 : 0, done ? toLocalISO(new Date()) : '', id);
}

export function deleteTask(id: number): void {
  db.runSync('DELETE FROM tasks WHERE id = ?', id);
}

export function clearDone(): void {
  db.runSync('DELETE FROM tasks WHERE done = 1');
}

export function countFutureReminders(): number {
  const r = db.getFirstSync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM tasks WHERE done = 0 AND remind = 1 AND due > ?",
    toLocalISO(new Date()),
  );
  return r?.n ?? 0;
}

export function getSettings(): Settings {
  return db.getFirstSync<Settings>('SELECT * FROM settings WHERE id = 1')!;
}

export function saveSettings(s: Settings): void {
  db.runSync(
    'UPDATE settings SET summaryOn=?, summaryHour=?, summaryMinute=?, summaryNotifId=? WHERE id = 1',
    s.summaryOn, s.summaryHour, s.summaryMinute, s.summaryNotifId,
  );
}

export function stats(): { open: number; doneToday: number; overdue: number } {
  const now = toLocalISO(new Date());
  const today = now.slice(0, 10);
  const open = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM tasks WHERE done = 0')?.n ?? 0;
  const doneToday =
    db.getFirstSync<{ n: number }>("SELECT COUNT(*) AS n FROM tasks WHERE done = 1 AND substr(doneAt, 1, 10) = ?", today)?.n ?? 0;
  const overdue =
    db.getFirstSync<{ n: number }>("SELECT COUNT(*) AS n FROM tasks WHERE done = 0 AND due != '' AND due < ?", now)?.n ?? 0;
  return { open, doneToday, overdue };
}
