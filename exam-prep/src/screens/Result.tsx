import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { getSettings, saveAttempt } from '../db';
import { getExam, scoreAttempt, todayKey } from '../exams.ts';
import { QuizSpec, useNav } from '../nav';
import { Btn, C, Card, Header, Row, s } from '../ui';

export default function Result({ spec, answers, seconds }: { spec: QuizSpec; answers: number[]; seconds: number }) {
  const nav = useNav();
  const exam = useMemo(() => getExam(getSettings().examId), []);
  const r = useMemo(() => scoreAttempt(spec.questions, answers, exam), [spec, answers, exam]);
  const saved = useRef(false);
  const [filter, setFilter] = useState<'all' | 'wrong'>('all');

  useEffect(() => {
    if (saved.current) return;
    saved.current = true;
    saveAttempt(
      { examId: exam.id, mode: spec.mode, subject: spec.subject, day: todayKey(), seconds },
      r,
      spec.questions.map((q, i) => ({ qid: q.id, subject: q.s, chosen: answers[i] ?? -1, isCorrect: answers[i] === q.a })),
    );
    nav.bump();
  }, []);

  const pct = r.maxScore ? Math.max(0, Math.round((r.score / r.maxScore) * 100)) : 0;
  const msg = pct >= 80 ? 'Excellent! 🏆' : pct >= 60 ? 'Good work! 👍' : pct >= 40 ? 'Keep practising 💪' : 'Don’t give up, review and retry 📚';

  const items = spec.questions
    .map((q, i) => ({ q, i, a: answers[i] ?? -1 }))
    .filter((x) => filter === 'all' || x.a !== x.q.a);

  return (
    <View style={{ flex: 1 }}>
      <Header title="Result" onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <Card style={{ alignItems: 'center', paddingVertical: 22 }}>
          <Text style={[s.muted, { fontWeight: '600' }]}>{spec.title}</Text>
          <Text style={{ fontSize: 44, fontWeight: '900', color: C.primary, marginVertical: 6 }}>
            {r.score}
            <Text style={{ fontSize: 20, color: C.muted }}> / {r.maxScore}</Text>
          </Text>
          <Text style={[s.h2, { marginBottom: 12 }]}>{msg}</Text>
          <Row style={{ gap: 18 }}>
            <Stat n={r.correct} label="Correct" color={C.success} />
            <Stat n={r.wrong} label="Wrong" color={C.danger} />
            <Stat n={r.skipped} label="Skipped" color={C.muted} />
            <Stat n={`${r.accuracy}%`} label="Accuracy" color={C.text} />
          </Row>
          <Text style={[s.muted, { marginTop: 10 }]}>
            Time: {Math.floor(seconds / 60)}m {seconds % 60}s
            {exam.negative ? ` · Negative marking: −${Math.round(exam.negative * 100) / 100} per wrong` : ''}
          </Text>
        </Card>

        <Row style={{ marginHorizontal: 12, marginTop: 14 }}>
          {(['all', 'wrong'] as const).map((f) => (
            <Pressable
              key={f}
              onPress={() => setFilter(f)}
              style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 999, backgroundColor: filter === f ? C.primary : '#fff', borderWidth: 1, borderColor: filter === f ? C.primary : C.border }}
            >
              <Text style={{ color: filter === f ? '#fff' : C.text, fontWeight: '600' }}>{f === 'all' ? 'All answers' : 'Wrong & skipped'}</Text>
            </Pressable>
          ))}
        </Row>

        {items.map(({ q, i, a }) => (
          <Card key={q.id}>
            <Text style={{ fontWeight: '700', color: C.text, marginBottom: 6 }}>
              Q{i + 1}. {q.q}
            </Text>
            <Text style={{ color: a === q.a ? C.success : a < 0 ? C.muted : C.danger }}>
              Your answer: {a < 0 ? 'Skipped' : q.o[a]}
            </Text>
            {a !== q.a ? <Text style={{ color: C.success, marginTop: 2 }}>Correct: {q.o[q.a]}</Text> : null}
            <Text style={[s.muted, { marginTop: 6, lineHeight: 19 }]}>{q.e}</Text>
          </Card>
        ))}

        <View style={{ padding: 12, gap: 10 }}>
          <Btn title="Back to home" onPress={() => nav.setTab('home')} />
        </View>
      </ScrollView>
    </View>
  );
}

function Stat({ n, label, color }: { n: number | string; label: string; color: string }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: 20, fontWeight: '800', color }}>{n}</Text>
      <Text style={[s.muted, { fontSize: 12 }]}>{label}</Text>
    </View>
  );
}
