import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { bookmarkIds, getSettings, wrongQuestionIds } from '../db';
import { getExam, questionsFor, shuffle } from '../exams.ts';
import { useNav } from '../nav';
import { QUESTIONS, Question, SUBJECT_LABELS, Subject } from '../questions.ts';
import { C, Card, Header, Row, s } from '../ui';

const ICONS: Record<Subject, string> = {
  quant: '🔢',
  reasoning: '🧩',
  english: '🔤',
  gk: '🌏',
  computer: '💻',
  gatecs: '⚙️',
};

export default function Practice() {
  const nav = useNav();
  const exam = useMemo(() => getExam(getSettings().examId), [nav.version]);
  const saved = useMemo(() => bookmarkIds(), [nav.version]);
  const wrong = useMemo(() => wrongQuestionIds(exam.id), [exam.id, nav.version]);

  function start(title: string, subject: string, qs: Question[]) {
    if (!qs.length) return;
    nav.push({ name: 'quiz', spec: { mode: subject === 'saved' ? 'bookmarks' : 'practice', title, subject, questions: qs, timed: false, minutes: 0 } });
  }

  const byId = (ids: string[]) => QUESTIONS.filter((q) => ids.includes(q.id));

  return (
    <View style={{ flex: 1 }}>
      <Header title={`Practice · ${exam.name}`} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        {exam.subjects.map((sub) => {
          const pool = questionsFor([sub]);
          return (
            <Card key={sub} onPress={() => start(SUBJECT_LABELS[sub], sub, shuffle(pool).slice(0, 15))}>
              <Row>
                <Text style={{ fontSize: 26 }}>{ICONS[sub]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.h2}>{SUBJECT_LABELS[sub]}</Text>
                  <Text style={s.muted}>{pool.length} questions · 15 per round</Text>
                </View>
                <Text style={{ fontSize: 22, color: C.muted }}>›</Text>
              </Row>
            </Card>
          );
        })}
        <Text style={[s.muted, { marginHorizontal: 16, marginTop: 18, fontWeight: '700' }]}>REVISION</Text>
        <Card onPress={() => start('Revise mistakes', 'mistakes', shuffle(byId(wrong)).slice(0, 20))}>
          <Row>
            <Text style={{ fontSize: 26 }}>❌</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>My mistakes</Text>
              <Text style={s.muted}>{wrong.length ? `${wrong.length} questions you got wrong` : 'Nothing yet. Questions you miss appear here.'}</Text>
            </View>
          </Row>
        </Card>
        <Card onPress={() => start('Saved questions', 'saved', byId(saved))}>
          <Row>
            <Text style={{ fontSize: 26 }}>★</Text>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>Saved questions</Text>
              <Text style={s.muted}>{saved.length ? `${saved.length} saved` : 'Tap “☆ Save” on any question to keep it here.'}</Text>
            </View>
          </Row>
        </Card>
      </ScrollView>
    </View>
  );
}
