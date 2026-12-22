import React, { useMemo, useState } from 'react';
import { Alert, FlatList, View } from 'react-native';
import { clearDone, doneTasks, getTask, markDone } from '../db';
import { useNav } from '../nav';
import { scheduleTask } from '../notify';
import TaskRow from '../TaskRow';
import { Btn, Empty, Header, Search } from '../ui';

export default function Done() {
  const nav = useNav();
  const [q, setQ] = useState('');
  const tasks = useMemo(() => doneTasks(q.trim()), [q, nav.version]);

  async function undo(id: number) {
    markDone(id, false);
    const t = getTask(id);
    if (t) await scheduleTask(t).catch(() => {});
    nav.bump();
  }

  function clearAll() {
    Alert.alert('Clear completed tasks?', 'This permanently deletes all completed tasks.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          clearDone();
          nav.bump();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header
        title="Done"
        right={tasks.length ? <Btn title="Clear all" kind="ghost" small style={{ backgroundColor: '#ffffff22' }} onPress={clearAll} /> : null}
      />
      <Search value={q} onChangeText={setQ} placeholder="Search completed tasks" />
      <FlatList
        data={tasks}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={{ paddingBottom: 40 }}
        ListEmptyComponent={<Empty text="Completed tasks show up here. Tap the circle on a task to undo." />}
        renderItem={({ item }) => <TaskRow task={item} onToggle={() => undo(item.id)} onPress={() => undo(item.id)} />}
      />
    </View>
  );
}
