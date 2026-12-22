import { openDatabaseSync } from 'expo-sqlite';
import type { ScoreResult } from './exams.ts';
import type { Subject } from './questions.ts';

export const db = openDatabaseSync('examprep.db');

export type Mode = 'daily' | 'practice' | 'mock' | 'bookmarks';

export interface Attempt {
  id: number;
  examId: string;
  mode: Mode;
  subject: string;
  day: string;
  total: number;
  correct: number;
  wrong: number;
  score: number;
  maxScore: number;
  seconds: number;
  createdAt: string;
}

export function initDb(): void {
  db.execSync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      examId TEXT NOT NULL DEFAULT '',
      reminderOn INTEGER NOT NULL DEFAULT 1,
      reminderNotifId TEXT NOT NULL DEFAULT ''
    );
    INSERT OR IGNORE INTO settings (id) VALUES (1);
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      examId TEXT NOT NULL,
      mode TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT '',
      day TEXT NOT NULL,
      total INTEGER NOT NULL,
      correct INTEGER NOT NULL,
      wrong INTEGER NOT NULL,
      score REAL NOT NULL,
      maxScore REAL NOT NULL,
      seconds INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS answers (
      attemptId INTEGER NOT NULL REFERENCES attempts(id) ON DELETE CASCADE,
      qid TEXT NOT NULL,
      subject TEXT NOT NULL,
      chosen INTEGER NOT NULL,
      isCorrect INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_answers_attempt ON answers(attemptId);
    CREATE TABLE IF NOT EXISTS bookmarks (qid TEXT PRIMARY KEY);
  `);
}

export function getSettings(): { examId: string; reminderOn: number; reminderNotifId: string } {
  return db.getFirstSync('SELECT examId, reminderOn, reminderNotifId FROM settings WHERE id = 1')!;
}

export function setExam(examId: string): void {
  db.runSync('UPDATE settings SET examId = ? WHERE id = 1', examId);
}

export function setReminder(on: boolean, notifId: string): void {
  db.runSync('UPDATE settings SET reminderOn = ?, reminderNotifId = ? WHERE id = 1', on ? 1 : 0, notifId);
}

export function saveAttempt(
  a: { examId: string; mode: Mode; subject: string; day: string; seconds: number },
  r: ScoreResult,
  answers: { qid: string; subject: Subject; chosen: number; isCorrect: boolean }[],
): number {
  let id = 0;
  db.withTransactionSync(() => {
    const res = db.runSync(
      'INSERT INTO attempts (examId, mode, subject, day, total, correct, wrong, score, maxScore, seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      a.examId, a.mode, a.subject, a.day, r.total, r.correct, r.wrong, r.score, r.maxScore, a.seconds,
    );
    id = res.lastInsertRowId;
    for (const x of answers) {
      db.runSync(
        'INSERT INTO answers (attemptId, qid, subject, chosen, isCorrect) VALUES (?, ?, ?, ?, ?)',
        id, x.qid, x.subject, x.chosen, x.isCorrect ? 1 : 0,
      );
    }
  });
  return id;
}

export function recentAttempts(examId: string, limit = 30): Attempt[] {
  return db.getAllSync<Attempt>('SELECT * FROM attempts WHERE examId = ? ORDER BY id DESC LIMIT ?', examId, limit);
}

export function attemptDays(): string[] {
  return db.getAllSync<{ day: string }>('SELECT DISTINCT day FROM attempts').map((r) => r.day);
}

export function dailyDone(examId: string, day: string): Attempt | null {
  return db.getFirstSync<Attempt>(
    "SELECT * FROM attempts WHERE examId = ? AND mode = 'daily' AND day = ? ORDER BY id DESC LIMIT 1",
    examId, day,
  );
}

export function subjectAccuracy(examId: string): { subject: string; attempted: number; correct: number }[] {
  return db.getAllSync(
    `SELECT a.subject AS subject, COUNT(*) AS attempted, SUM(a.isCorrect) AS correct
     FROM answers a JOIN attempts t ON t.id = a.attemptId
     WHERE t.examId = ? AND a.chosen >= 0
     GROUP BY a.subject`,
    examId,
  );
}

export function totals(examId: string): { questions: number; correct: number; tests: number } {
  const r = db.getFirstSync<{ questions: number | null; correct: number | null; tests: number }>(
    'SELECT SUM(total) AS questions, SUM(correct) AS correct, COUNT(*) AS tests FROM attempts WHERE examId = ?',
    examId,
  );
  return { questions: r?.questions ?? 0, correct: r?.correct ?? 0, tests: r?.tests ?? 0 };
}

export function wrongQuestionIds(examId: string): string[] {
  return db
    .getAllSync<{ qid: string }>(
      `SELECT DISTINCT a.qid FROM answers a JOIN attempts t ON t.id = a.attemptId
       WHERE t.examId = ? AND a.chosen >= 0 AND a.isCorrect = 0`,
      examId,
    )
    .map((r) => r.qid);
}

export function bookmarkIds(): string[] {
  return db.getAllSync<{ qid: string }>('SELECT qid FROM bookmarks').map((r) => r.qid);
}

export function toggleBookmark(qid: string): boolean {
  const has = db.getFirstSync('SELECT qid FROM bookmarks WHERE qid = ?', qid);
  if (has) db.runSync('DELETE FROM bookmarks WHERE qid = ?', qid);
  else db.runSync('INSERT INTO bookmarks (qid) VALUES (?)', qid);
  return !has;
}
