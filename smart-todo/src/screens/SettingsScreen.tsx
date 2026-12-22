import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { getSettings, saveSettings } from '../db';
import { formatTime } from '../logic';
import { useNav } from '../nav';
import { scheduleDailySummary, setupNotifications } from '../notify';
import { C, Card, Header, Row, s } from '../ui';

export default function SettingsScreen() {
  const nav = useNav();
  const initial = useMemo(() => getSettings(), []);
  const [on, setOn] = useState(initial.summaryOn === 1);
  const [hour, setHour] = useState(initial.summaryHour);
  const [minute, setMinute] = useState(initial.summaryMinute);

  async function apply(next: { on: boolean; hour: number; minute: number }) {
    setOn(next.on);
    setHour(next.hour);
    setMinute(next.minute);
    saveSettings({ ...getSettings(), summaryOn: next.on ? 1 : 0, summaryHour: next.hour, summaryMinute: next.minute });
    if (next.on) {
      const ok = await setupNotifications().catch(() => false);
      if (!ok) Alert.alert('Notifications are off', 'Allow notifications in phone settings to get the daily summary.');
    }
    await scheduleDailySummary().catch(() => {});
    nav.bump();
  }

  function pickTime() {
    if (Platform.OS !== 'android') return;
    const d = new Date();
    d.setHours(hour, minute, 0, 0);
    DateTimePickerAndroid.open({
      value: d,
      mode: 'time',
      onValueChange: (_e, t) => apply({ on, hour: t.getHours(), minute: t.getMinutes() }),
    });
  }

  const time = new Date();
  time.setHours(hour, minute, 0, 0);

  return (
    <View style={{ flex: 1 }}>
      <Header title="Settings" />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>Daily plan reminder</Text>
              <Text style={s.muted}>A morning nudge to check today’s tasks</Text>
            </View>
            <Switch value={on} onValueChange={(v) => apply({ on: v, hour, minute })} trackColor={{ true: C.primary }} />
          </Row>
          {on ? (
            <Pressable onPress={pickTime} style={[s.input, { marginTop: 12 }]}>
              <Text style={{ fontSize: 15, color: C.text }}>Every day at {formatTime(time)}</Text>
            </Pressable>
          ) : null}
        </Card>
        <Card>
          <Text style={s.h2}>Tips</Text>
          <Text style={[s.muted, { marginTop: 6, lineHeight: 20 }]}>
            • Quick add understands times: “Pay rent tomorrow 10am”, “Gym at 6pm”.{'\n'}
            • Reminders have Done and Snooze buttons.{'\n'}
            • Repeating tasks create the next one when you complete them.{'\n'}
            • Long-press a list chip to delete the list.
          </Text>
        </Card>
        <Card>
          <Text style={s.h2}>Coming in Pro</Text>
          <Text style={[s.muted, { marginTop: 6, lineHeight: 20 }]}>
            Voice-to-task, shared lists with your team, and cloud backup.
          </Text>
        </Card>
        <Text style={[s.muted, { textAlign: 'center', marginTop: 16 }]}>
          Your tasks are stored only on this phone. Smart To-Do v1.0
        </Text>
      </ScrollView>
    </View>
  );
}
