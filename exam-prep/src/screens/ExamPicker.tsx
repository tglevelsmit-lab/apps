import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { getSettings, setExam } from '../db';
import { EXAMS } from '../exams.ts';
import { useNav } from '../nav';
import { SUBJECT_LABELS } from '../questions.ts';
import { C, Card, Header, Row, s } from '../ui';

export default function ExamPicker({ onboarding, onDone }: { onboarding?: boolean; onDone?: () => void }) {
  const nav = useNav();
  const current = getSettings().examId;

  function pick(id: string) {
    setExam(id);
    nav.bump();
    if (onDone) onDone();
    else nav.pop();
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title="Choose your exam" onBack={onboarding ? undefined : nav.pop} />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        {onboarding ? (
          <Text style={[s.muted, { margin: 16, marginBottom: 4, fontSize: 15 }]}>
            Pick the exam you are preparing for. You can switch anytime from the home screen.
          </Text>
        ) : null}
        {EXAMS.map((e) => (
          <Card key={e.id} onPress={() => pick(e.id)} style={current === e.id ? { borderColor: C.primary, borderWidth: 2 } : undefined}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={[s.h2, { fontSize: 18 }]}>{e.name}</Text>
                <Text style={s.muted}>{e.full}</Text>
                <Text style={[s.muted, { marginTop: 6, fontSize: 12 }]}>{e.subjects.map((x) => SUBJECT_LABELS[x]).join(' · ')}</Text>
              </View>
              {current === e.id ? <Text style={{ color: C.primary, fontWeight: '800' }}>✓</Text> : <Text style={{ fontSize: 22, color: C.muted }}>›</Text>}
            </Row>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}
