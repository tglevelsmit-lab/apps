import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { attemptDays, dailyDone, getSettings, totals } from '../db';
import { dailyQuiz, getExam, pickBalanced, questionsFor, streak, todayKey } from '../exams.ts';
import { useNav } from '../nav';
import { Btn, C, Card, Header, Row, s } from '../ui';

export default function Home() {
  const nav = useNav();
  const exam = useMemo(() => getExam(getSettings().examId), [nav.version]);
  const today = todayKey();
  const daily = useMemo(() => dailyDone(exam.id, today), [exam.id, today, nav.version]);
  const st = useMemo(() => streak(attemptDays(), today), [today, nav.version]);
  const t = useMemo(() => totals(exam.id), [exam.id, nav.version]);
  const acc = t.questions ? Math.round((t.correct / t.questions) * 100) : 0;

  function startDaily() {
    nav.push({
      name: 'quiz',
      spec: { mode: 'daily', title: 'Daily Quiz', subject: '', questions: dailyQuiz(exam.id, today), timed: false, minutes: 0 },
    });
  }

  function startMock() {
    const qs = pickBalanced(questionsFor(exam.subjects), exam.subjects, exam.mockQuestions);
    nav.push({
      name: 'quiz',
      spec: { mode: 'mock', title: `${exam.name} Mock Test`, subject: '', questions: qs, timed: true, minutes: exam.mockMinutes },
    });
  }

  return (
    <View style={{ flex: 1 }}>
      <Header
        title="Exam Prep"
        right={
          <Pressable onPress={() => nav.push({ name: 'examPicker' })} style={{ backgroundColor: '#ffffff26', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{exam.name} ▾</Text>
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <Row style={{ marginHorizontal: 12, marginTop: 12 }}>
          <MiniStat value={`🔥 ${st}`} label="Day streak" />
          <MiniStat value={String(t.questions)} label="Questions done" />
          <MiniStat value={`${acc}%`} label="Accuracy" />
        </Row>

        <Card style={{ backgroundColor: C.primary, borderColor: C.primary }}>
          <Text style={{ color: '#fff', fontSize: 18, fontWeight: '800' }}>📅 Daily Quiz</Text>
          <Text style={{ color: '#fff', opacity: 0.9, marginTop: 4 }}>
            {daily ? `Done today: ${daily.score}/${daily.maxScore}. Come back tomorrow for a new set!` : '10 questions from your exam syllabus. Keep your streak alive!'}
          </Text>
          <Btn
            title={daily ? 'Retake today’s quiz' : 'Start daily quiz'}
            kind="outline"
            style={{ backgroundColor: '#fff', borderColor: '#fff', marginTop: 12 }}
            onPress={startDaily}
          />
        </Card>

        <Card>
          <Text style={s.h2}>⏱ Full Mock Test</Text>
          <Text style={[s.muted, { marginTop: 4 }]}>
            {exam.mockQuestions} questions · {exam.mockMinutes} minutes · +{exam.correct} / −{Math.round(exam.negative * 100) / 100} marking
          </Text>
          <Btn title="Start mock test" style={{ marginTop: 12 }} onPress={startMock} />
        </Card>

        <Card onPress={() => nav.setTab('practice')}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>📚 Practice by subject</Text>
              <Text style={[s.muted, { marginTop: 4 }]}>Untimed, with instant answers and explanations</Text>
            </View>
            <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
          </Row>
        </Card>

        <Text style={[s.muted, { marginHorizontal: 16, marginTop: 16, fontSize: 12 }]}>
          Preparing for: {exam.full}. Marking scheme follows the usual pattern; check the official notification for your exam.
        </Text>
      </ScrollView>
    </View>
  );
}

function MiniStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border, alignItems: 'center' }}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: C.text }}>{value}</Text>
      <Text style={[s.muted, { fontSize: 11, marginTop: 2 }]}>{label}</Text>
    </View>
  );
}
