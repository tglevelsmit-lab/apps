// Exam catalogue and pure quiz helpers (no React Native imports, unit-tested with Node).
import { QUESTIONS, type Question, type Subject } from './questions.ts';

export interface Exam {
  id: string;
  name: string;
  full: string;
  subjects: Subject[];
  correct: number; // marks for a correct answer
  negative: number; // marks deducted for a wrong answer
  mockQuestions: number;
  mockMinutes: number;
}

// Marking follows the commonly used pattern for each exam. Always confirm with the
// latest official notification; patterns can change.
export const EXAMS: Exam[] = [
  { id: 'mpsc', name: 'MPSC', full: 'MPSC Group B & C (Prelims)', subjects: ['gk', 'reasoning', 'quant', 'english'], correct: 1, negative: 0.25, mockQuestions: 25, mockMinutes: 20 },
  { id: 'ssc', name: 'SSC', full: 'SSC CGL / CHSL (Tier 1)', subjects: ['quant', 'reasoning', 'english', 'gk'], correct: 2, negative: 0.5, mockQuestions: 25, mockMinutes: 15 },
  { id: 'rrb', name: 'Railways', full: 'RRB NTPC / Group D', subjects: ['quant', 'reasoning', 'gk'], correct: 1, negative: 1 / 3, mockQuestions: 25, mockMinutes: 20 },
  { id: 'bank', name: 'Banking', full: 'IBPS / SBI PO & Clerk (Prelims)', subjects: ['quant', 'reasoning', 'english', 'computer', 'gk'], correct: 1, negative: 0.25, mockQuestions: 25, mockMinutes: 15 },
  { id: 'gate', name: 'GATE CS', full: 'GATE Computer Science', subjects: ['gatecs', 'quant', 'reasoning'], correct: 1, negative: 1 / 3, mockQuestions: 20, mockMinutes: 25 },
];

export function getExam(id: string): Exam {
  return EXAMS.find((e) => e.id === id) ?? EXAMS[0];
}

export function questionsFor(subjects: Subject[], bank: Question[] = QUESTIONS): Question[] {
  return bank.filter((q) => subjects.includes(q.s));
}

/** Deterministic PRNG so the daily quiz is the same for the whole day. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function shuffle<T>(arr: T[], rand: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Picks `n` questions spread across subjects as evenly as possible. */
export function pickBalanced(pool: Question[], subjects: Subject[], n: number, rand: () => number = Math.random): Question[] {
  const bySubject = subjects.map((s) => shuffle(pool.filter((q) => q.s === s), rand));
  const out: Question[] = [];
  let i = 0;
  while (out.length < n && bySubject.some((b) => b.length)) {
    const bucket = bySubject[i % bySubject.length];
    const q = bucket.shift();
    if (q) out.push(q);
    i++;
  }
  return shuffle(out, rand);
}

export function dailyQuiz(examId: string, dateKey: string, n = 10): Question[] {
  const exam = getExam(examId);
  const rand = mulberry32(hashString(`${examId}:${dateKey}`));
  return pickBalanced(questionsFor(exam.subjects), exam.subjects, n, rand);
}

export interface ScoreResult {
  total: number;
  attempted: number;
  correct: number;
  wrong: number;
  skipped: number;
  score: number;
  maxScore: number;
  accuracy: number; // % of attempted that were correct
}

/** answers[i] = chosen option index for questions[i], or -1 if skipped. */
export function scoreAttempt(questions: Question[], answers: number[], exam: Pick<Exam, 'correct' | 'negative'>): ScoreResult {
  let correct = 0;
  let wrong = 0;
  questions.forEach((q, i) => {
    const a = answers[i] ?? -1;
    if (a < 0) return;
    if (a === q.a) correct++;
    else wrong++;
  });
  const attempted = correct + wrong;
  const score = Math.round((correct * exam.correct - wrong * exam.negative) * 100) / 100;
  return {
    total: questions.length,
    attempted,
    correct,
    wrong,
    skipped: questions.length - attempted,
    score,
    maxScore: questions.length * exam.correct,
    accuracy: attempted ? Math.round((correct / attempted) * 100) : 0,
  };
}

/** Consecutive days (ending today or yesterday) that have at least one attempt. */
export function streak(dayKeys: string[], today: string): number {
  const set = new Set(dayKeys);
  const d = new Date(today + 'T00:00:00');
  const key = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (!set.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(key(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function todayKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
