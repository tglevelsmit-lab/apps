import React, { useMemo, useState } from 'react';
import { Alert, Pressable, SectionList, Text, TextInput, View } from 'react-native';
import { Task, activeTasks, getTask, saveTask, stats } from '../db';
import { Bucket, bucketOf, formatDue, parseQuickAdd } from '../logic';
import { useNav } from '../nav';
import { completeTask, scheduleTask } from '../notify';
import TaskRow from '../TaskRow';
import { C, Header, s } from '../ui';

const SECTION_TITLES: Record<Bucket, string> = {
  overdue: 'Overdue',
  today: 'Today',
  tomorrow: 'Tomorrow',
  upcoming: 'Upcoming',
  someday: 'No date',
};
const ORDER: Bucket[] = ['overdue', 'today', 'tomorrow', 'upcoming', 'someday'];

export async function toggleTask(task: Task, bump: () => void) {
  try {
    await completeTask(task);
  } catch (e) {
    Alert.alert('Could not update', String(e));
  }
  bump();
}

export default function Today() {
  const nav = useNav();
  const [text, setText] = useState('');
  const tasks = useMemo(() => activeTasks(), [nav.version]);
  const st = useMemo(() => stats(), [nav.version]);

  const sections = useMemo(() => {
    const groups: Record<Bucket, Task[]> = { overdue: [], today: [], tomorrow: [], upcoming: [], someday: [] };
    for (const t of tasks) groups[bucketOf(t.due)].push(t);
    return ORDER.filter((b) => groups[b].length).map((b) => ({ key: b, title: SECTION_TITLES[b], data: groups[b] }));
  }, [tasks]);

  const preview = text.trim() ? parseQuickAdd(text) : null;

  async function quickAdd() {
    const p = parseQuickAdd(text);
    if (!p.title) return;
    const id = saveTask({ title: p.title, notes: '', list: 'Personal', priority: 0, due: p.due, remind: p.due ? 1 : 0, repeat: 'none' });
    const t = getTask(id);
    if (t) await scheduleTask(t).catch(() => {});
    setText('');
    nav.bump();
  }

  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <View style={{ flex: 1 }}>
      <Header title="Smart To-Do" />
      <View style={{ backgroundColor: C.primary, paddingHorizontal: 16, paddingBottom: 14 }}>
        <Text style={{ color: '#fff', fontSize: 15, opacity: 0.9 }}>{greet} 👋</Text>
        <Text style={{ color: '#fff', fontSize: 13, opacity: 0.8, marginTop: 2 }}>
          {st.open} open · {st.doneToday} done today{st.overdue ? ` · ${st.overdue} overdue` : ''}
        </Text>
      </View>
      <View style={{ padding: 12, paddingBottom: 4 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={text}
            onChangeText={setText}
            onSubmitEditing={quickAdd}
            returnKeyType="done"
            placeholder='Quick add: "Call Ravi tomorrow at 5pm"'
            placeholderTextColor="#9ca3af"
            style={[s.input, { flex: 1 }]}
          />
          <Pressable
            onPress={quickAdd}
            style={{ backgroundColor: C.primary, borderRadius: 10, paddingHorizontal: 16, justifyContent: 'center' }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 20 }}>+</Text>
          </Pressable>
        </View>
        {preview?.due ? (
          <Text style={[s.muted, { marginTop: 4, marginLeft: 4 }]}>⏰ Reminder: {formatDue(preview.due)}</Text>
        ) : null}
      </View>
      <SectionList
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={{ paddingBottom: 40 }}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text
            style={{
              marginTop: 16,
              marginHorizontal: 16,
              fontWeight: '800',
              fontSize: 13,
              letterSpacing: 0.5,
              color: section.key === 'overdue' ? C.danger : C.muted,
              textTransform: 'uppercase',
            }}
          >
            {section.title} · {section.data.length}
          </Text>
        )}
        renderItem={({ item }) => (
          <TaskRow task={item} onToggle={() => toggleTask(item, nav.bump)} onPress={() => nav.push({ name: 'taskForm', id: item.id })} />
        )}
        ListEmptyComponent={
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 40 }}>✅</Text>
            <Text style={[s.h2, { marginTop: 8 }]}>All clear!</Text>
            <Text style={[s.muted, { textAlign: 'center', marginTop: 4 }]}>
              Type a task above. Add “tomorrow at 5pm” and you’ll get a reminder.
            </Text>
          </View>
        }
      />
      <Pressable
        onPress={() => nav.push({ name: 'taskForm' })}
        style={({ pressed }) => ({
          position: 'absolute',
          right: 18,
          bottom: 18,
          backgroundColor: C.primary,
          borderRadius: 28,
          height: 56,
          paddingHorizontal: 20,
          justifyContent: 'center',
          elevation: 4,
          opacity: pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>+ Detailed task</Text>
      </Pressable>
    </View>
  );
}
