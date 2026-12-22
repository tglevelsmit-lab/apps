import React, { useState } from 'react';
import { Alert, ScrollView, Switch, Text, View } from 'react-native';
import { getSettings } from '../db';
import { getExam } from '../exams.ts';
import { useNav } from '../nav';
import { applyReminder } from '../notify';
import { QUESTIONS } from '../questions.ts';
import { Btn, C, Card, Header, Row, s } from '../ui';

export default function SettingsScreen() {
  const nav = useNav();
  const [on, setOn] = useState(getSettings().reminderOn === 1);
  const exam = getExam(getSettings().examId);

  async function toggle(v: boolean) {
    setOn(v);
    const ok = await applyReminder(v).catch(() => false);
    if (v && !ok) {
      setOn(false);
      Alert.alert('Notifications are off', 'Allow notifications for Exam Prep in phone settings.');
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <Card>
          <Text style={s.muted}>Preparing for</Text>
          <Text style={[s.h2, { marginTop: 2 }]}>{exam.full}</Text>
          <Btn title="Change exam" kind="outline" style={{ marginTop: 12 }} onPress={() => nav.push({ name: 'examPicker' })} />
        </Card>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>Daily quiz reminder</Text>
              <Text style={s.muted}>Every evening at 7 PM</Text>
            </View>
            <Switch value={on} onValueChange={toggle} trackColor={{ true: C.primary }} />
          </Row>
        </Card>
        <Card>
          <Text style={s.h2}>Coming in Pro</Text>
          <Text style={[s.muted, { marginTop: 6, lineHeight: 20 }]}>
            Full test series with previous-year papers, section-wise mocks, and all-India rank.
          </Text>
        </Card>
        <Text style={[s.muted, { textAlign: 'center', marginTop: 16 }]}>
          {QUESTIONS.length} questions in this version · Exam Prep v1.0
        </Text>
      </ScrollView>
    </View>
  );
}
