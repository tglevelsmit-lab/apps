import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { getSettings, recentAttempts, subjectAccuracy } from '../db';
import { getExam } from '../exams.ts';
import { useNav } from '../nav';
import { SUBJECT_LABELS, Subject } from '../questions.ts';
import { C, Card, Empty, Header, Row, s } from '../ui';

const MODE_LABEL: Record<string, string> = { daily: 'Daily quiz', practice: 'Practice', mock: 'Mock test', bookmarks: 'Saved questions' };

export default function Progress() {
  const nav = useNav();
  const exam = useMemo(() => getExam(getSettings().examId), [nav.version]);
  const subj = useMemo(() => subjectAccuracy(exam.id), [exam.id, nav.version]);
  const history = useMemo(() => recentAttempts(exam.id), [exam.id, nav.version]);

  return (
    <View style={{ flex: 1 }}>
      <Header title={`Progress · ${exam.name}`} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <Card>
          <Text style={[s.h2, { marginBottom: 10 }]}>Accuracy by subject</Text>
          {subj.length === 0 ? (
            <Text style={s.muted}>Attempt a quiz to see your strong and weak subjects.</Text>
          ) : (
            subj.map((x) => {
              const pct = x.attempted ? Math.round((x.correct / x.attempted) * 100) : 0;
              const color = pct >= 70 ? C.success : pct >= 40 ? C.warning : C.danger;
              return (
                <View key={x.subject} style={{ marginBottom: 12 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Text style={{ color: C.text, fontWeight: '600' }}>{SUBJECT_LABELS[x.subject as Subject] ?? x.subject}</Text>
                    <Text style={{ color, fontWeight: '700' }}>{pct}% <Text style={s.muted}>({x.correct}/{x.attempted})</Text></Text>
                  </Row>
                  <View style={{ height: 8, backgroundColor: C.border, borderRadius: 4, marginTop: 5, overflow: 'hidden' }}>
                    <View style={{ width: `${pct}%`, height: 8, backgroundColor: color }} />
                  </View>
                </View>
              );
            })
          )}
        </Card>
        <Text style={[s.muted, { marginHorizontal: 16, marginTop: 16, fontWeight: '700' }]}>RECENT ATTEMPTS</Text>
        {history.length === 0 ? <Empty text="No attempts yet." /> : null}
        {history.map((a) => (
          <Card key={a.id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.h2}>{MODE_LABEL[a.mode] ?? a.mode}{a.subject && SUBJECT_LABELS[a.subject as Subject] ? ` · ${SUBJECT_LABELS[a.subject as Subject]}` : ''}</Text>
                <Text style={s.muted}>{a.day.split('-').reverse().join('-')} · {a.correct}/{a.total} correct</Text>
              </View>
              <Text style={{ fontSize: 17, fontWeight: '800', color: C.primary }}>{a.score}/{a.maxScore}</Text>
            </Row>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}
