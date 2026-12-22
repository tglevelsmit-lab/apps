import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { activeTasks, addList, deleteList, listNames } from '../db';
import { useNav } from '../nav';
import TaskRow from '../TaskRow';
import { Btn, C, Empty, Fab, Header, Search, s as st } from '../ui';
import { toggleTask } from './Today';

export default function AllTasks() {
  const nav = useNav();
  const [list, setList] = useState('');
  const [q, setQ] = useState('');
  const lists = useMemo(() => listNames(), [nav.version]);
  const tasks = useMemo(() => activeTasks(list, q.trim()), [list, q, nav.version]);

  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');

  function saveList() {
    const name = newName.trim();
    if (name) {
      addList(name);
      setList(name);
      nav.bump();
    }
    setNewName('');
    setAdding(false);
  }

  function longPressList(name: string) {
    Alert.alert(`Delete “${name}”?`, 'Its tasks move to Personal.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteList(name);
          if (list === name) setList('');
          nav.bump();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title="All tasks" />
      <Search value={q} onChangeText={setQ} placeholder="Search tasks" />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingVertical: 8, gap: 8 }}>
          {['', ...lists].map((l) => {
            const active = l === list;
            return (
              <Pressable
                key={l || 'all'}
                onPress={() => setList(l)}
                onLongPress={l && l !== 'Personal' ? () => longPressList(l) : undefined}
                style={{
                  paddingVertical: 7,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  backgroundColor: active ? C.primary : '#fff',
                  borderWidth: 1,
                  borderColor: active ? C.primary : C.border,
                }}
              >
                <Text style={{ color: active ? '#fff' : C.text, fontWeight: '600' }}>{l || 'All'}</Text>
              </Pressable>
            );
          })}
          <Pressable onPress={() => setAdding(true)} style={{ paddingVertical: 7, paddingHorizontal: 14 }}>
            <Text style={{ color: C.primary, fontWeight: '700' }}>+ List</Text>
          </Pressable>
        </ScrollView>
        {adding ? (
          <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingBottom: 6 }}>
            <TextInput
              autoFocus
              value={newName}
              onChangeText={setNewName}
              onSubmitEditing={saveList}
              placeholder="List name, e.g. Office"
              placeholderTextColor="#9ca3af"
              style={[st.input, { flex: 1, paddingVertical: 8 }]}
            />
            <Btn title="Add" small onPress={saveList} />
          </View>
        ) : null}
        {lists.length > 1 ? <Text style={[st.muted, { fontSize: 11, marginLeft: 16 }]}>Long-press a list to delete it</Text> : null}
      </View>
      <FlatList
        data={tasks}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={{ paddingBottom: 96 }}
        ListEmptyComponent={<Empty text={list ? `No open tasks in ${list}.` : 'No open tasks.'} />}
        renderItem={({ item }) => (
          <TaskRow task={item} onToggle={() => toggleTask(item, nav.bump)} onPress={() => nav.push({ name: 'taskForm', id: item.id })} />
        )}
      />
      <Fab onPress={() => nav.push({ name: 'taskForm', list: list || undefined })} />
    </View>
  );
}
