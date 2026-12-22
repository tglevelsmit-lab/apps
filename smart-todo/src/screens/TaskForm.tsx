import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import React, { useMemo, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { deleteTask, getTask, listNames, saveTask } from '../db';
import { REPEAT_LABELS, Repeat, formatDue, fromLocalISO, toLocalISO } from '../logic';
import { useNav } from '../nav';
import { cancelTask, completeTask, scheduleTask, setupNotifications } from '../notify';
import { PRIORITY_COLORS, PRIORITY_LABELS } from '../TaskRow';
import { Btn, C, Card, Field, Header, Picker, Row, s } from '../ui';

const QUICK_TIMES: { label: string; make: () => Date }[] = [
  { label: 'In 1 hour', make: () => new Date(Date.now() + 3600000) },
  {
    label: 'This evening',
    make: () => {
      const d = new Date();
      d.setHours(18, 0, 0, 0);
      if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
      return d;
    },
  },
  {
    label: 'Tomorrow 9 AM',
    make: () => {
      const d = new Date();
      d.setDate(d.getDate() + 1);
      d.setHours(9, 0, 0, 0);
      return d;
    },
  },
  {
    label: 'Next Monday',
    make: () => {
      const d = new Date();
      d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7));
      d.setHours(9, 0, 0, 0);
      return d;
    },
  },
];

export default function TaskForm({ id, list: initialList }: { id?: number; list?: string }) {
  const nav = useNav();
  const existing = useMemo(() => (id ? getTask(id) : null), [id]);
  const lists = useMemo(() => listNames(), []);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [list, setList] = useState(existing?.list ?? initialList ?? 'Personal');
  const [priority, setPriority] = useState(existing?.priority ?? 0);
  const [due, setDue] = useState(existing?.due ?? '');
  const [remind, setRemind] = useState(existing ? existing.remind === 1 : true);
  const [repeat, setRepeat] = useState<Repeat>(existing?.repeat ?? 'none');
  const [iosPicker, setIosPicker] = useState(false);

  function pickDateTime() {
    const base = due ? fromLocalISO(due) : new Date(Date.now() + 3600000);
    if (Platform.OS !== 'android') {
      setIosPicker(true);
      return;
    }
    DateTimePickerAndroid.open({
      value: base,
      mode: 'date',
      onValueChange: (_e, date) => {
        DateTimePickerAndroid.open({
          value: date,
          mode: 'time',
          onValueChange: (_e2, time) => {
            const d = new Date(date);
            d.setHours(time.getHours(), time.getMinutes(), 0, 0);
            setDue(toLocalISO(d));
          },
        });
      },
    });
  }

  async function save() {
    if (!title.trim()) return Alert.alert('Task name needed', 'What do you need to do?');
    if (repeat !== 'none' && !due) return Alert.alert('Pick a date', 'Repeating tasks need a date and time.');
    const taskId = saveTask({ id, title: title.trim(), notes: notes.trim(), list, priority, due, remind: remind ? 1 : 0, repeat });
    if (remind && due) {
      const ok = await setupNotifications().catch(() => false);
      if (!ok) Alert.alert('Notifications are off', 'Allow notifications for Smart To-Do in phone settings to get reminders.');
    }
    const t = getTask(taskId);
    if (t) await scheduleTask(t).catch(() => {});
    nav.bump();
    nav.pop();
  }

  async function markDone() {
    if (!existing) return;
    await completeTask(existing);
    nav.bump();
    nav.pop();
  }

  function remove() {
    if (!existing) return;
    Alert.alert('Delete task?', existing.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await cancelTask(existing);
          deleteTask(existing.id);
          nav.bump();
          nav.pop();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={existing ? 'Edit task' : 'New task'} onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Field label="Task *" value={title} onChangeText={setTitle} placeholder="e.g. Pay electricity bill" />
          <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Details, links, phone numbers…" />
          <Picker label="List" valueLabel={list} options={lists} getLabel={(l) => l} onSelect={setList} />
          <Text style={s.label}>Priority</Text>
          <Row>
            {PRIORITY_LABELS.map((label, i) => (
              <Pressable
                key={label}
                onPress={() => setPriority(i)}
                style={{
                  flex: 1,
                  paddingVertical: 9,
                  borderRadius: 10,
                  alignItems: 'center',
                  borderWidth: 1.5,
                  borderColor: priority === i ? PRIORITY_COLORS[i] : C.border,
                  backgroundColor: priority === i ? PRIORITY_COLORS[i] + '22' : '#fff',
                }}
              >
                <Text style={{ fontWeight: '700', color: C.text }}>{label}</Text>
              </Pressable>
            ))}
          </Row>
        </Card>

        <Card>
          <Text style={[s.h2, { marginBottom: 8 }]}>When</Text>
          <Pressable onPress={pickDateTime} style={[s.input, { marginBottom: 10 }]}>
            <Text style={{ fontSize: 15, color: due ? C.text : '#9ca3af' }}>{due ? formatDue(due) : 'Pick date & time'}</Text>
          </Pressable>
          {iosPicker ? (
            <DateTimePicker
              value={due ? fromLocalISO(due) : new Date()}
              mode="datetime"
              onValueChange={(_e, d) => setDue(toLocalISO(d))}
              onDismiss={() => setIosPicker(false)}
            />
          ) : null}
          <Row style={{ flexWrap: 'wrap', gap: 8 }}>
            {QUICK_TIMES.map((q) => (
              <Pressable
                key={q.label}
                onPress={() => setDue(toLocalISO(q.make()))}
                style={{ paddingVertical: 6, paddingHorizontal: 10, borderRadius: 8, backgroundColor: C.primaryLight }}
              >
                <Text style={{ color: C.primaryDark, fontWeight: '600' }}>{q.label}</Text>
              </Pressable>
            ))}
            {due ? (
              <Pressable onPress={() => { setDue(''); setRepeat('none'); }} style={{ paddingVertical: 6, paddingHorizontal: 10 }}>
                <Text style={{ color: C.danger, fontWeight: '600' }}>Clear</Text>
              </Pressable>
            ) : null}
          </Row>
          {due ? (
            <>
              <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
                <Text style={{ fontSize: 15, color: C.text }}>⏰ Remind me at this time</Text>
                <Switch value={remind} onValueChange={setRemind} trackColor={{ true: C.primary }} />
              </Row>
              <View style={{ marginTop: 12 }}>
                <Picker
                  label="Repeat"
                  valueLabel={REPEAT_LABELS[repeat]}
                  options={Object.keys(REPEAT_LABELS) as Repeat[]}
                  getLabel={(r) => REPEAT_LABELS[r]}
                  onSelect={setRepeat}
                />
              </View>
            </>
          ) : null}
        </Card>

        <View style={{ padding: 12, gap: 10 }}>
          <Btn title={existing ? 'Save changes' : 'Add task'} onPress={save} />
          {existing && !existing.done ? <Btn title="✓ Mark as done" kind="outline" onPress={markDone} /> : null}
          {existing ? <Btn title="Delete task" kind="ghost" onPress={remove} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}
