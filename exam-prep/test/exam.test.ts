import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EXAMS, dailyQuiz, pickBalanced, questionsFor, scoreAttempt, streak } from '../src/exams.ts';
import { QUESTIONS, SUBJECT_LABELS } from '../src/questions.ts';

test('question bank is well formed', () => {
  const ids = new Set<string>();
  for (const q of QUESTIONS) {
    assert.ok(!ids.has(q.id), `duplicate id ${q.id}`);
    ids.add(q.id);
    assert.equal(q.o.length, 4, q.id);
    assert.equal(new Set(q.o).size, 4, `duplicate options in ${q.id}`);
    assert.ok(q.a >= 0 && q.a <= 3, q.id);
    assert.ok(q.q.trim() && q.e.trim(), q.id);
    assert.ok(q.s in SUBJECT_LABELS, q.id);
  }
});

test('every exam has enough questions for a mock test', () => {
  for (const e of EXAMS) {
    assert.ok(questionsFor(e.subjects).length >= e.mockQuestions, e.id);
  }
});

test('daily quiz is stable for a day and differs between days', () => {
  const a = dailyQuiz('ssc', '2026-12-23').map((q) => q.id);
  const b = dailyQuiz('ssc', '2026-12-23').map((q) => q.id);
  const c = dailyQuiz('ssc', '2026-12-24').map((q) => q.id);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a.length, 10);
  assert.equal(new Set(a).size, 10);
});

test('balanced pick spreads subjects', () => {
  const e = EXAMS.find((x) => x.id === 'bank')!;
  const qs = pickBalanced(questionsFor(e.subjects), e.subjects, 10, () => 0.5);
  const subjects = new Set(qs.map((q) => q.s));
  assert.equal(subjects.size, 5);
});

test('scoring with negative marking', () => {
  const qs = QUESTIONS.slice(0, 4);
  const answers = [qs[0].a, (qs[1].a + 1) % 4, -1, qs[3].a];
  const r = scoreAttempt(qs, answers, { correct: 2, negative: 0.5 });
  assert.equal(r.correct, 2);
  assert.equal(r.wrong, 1);
  assert.equal(r.skipped, 1);
  assert.equal(r.score, 3.5);
  assert.equal(r.maxScore, 8);
  assert.equal(r.accuracy, 67);
});

test('streak', () => {
  assert.equal(streak(['2026-12-21', '2026-12-22', '2026-12-23'], '2026-12-23'), 3);
  assert.equal(streak(['2026-12-21', '2026-12-22'], '2026-12-23'), 2);
  assert.equal(streak(['2026-12-20'], '2026-12-23'), 0);
});
