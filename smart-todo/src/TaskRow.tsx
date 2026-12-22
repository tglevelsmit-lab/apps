import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Task } from './db';
import { bucketOf, formatDue, REPEAT_LABELS } from './logic';
import { C, s } from './ui';

export const PRIORITY_COLORS = ['#9ca3af', '#f59e0b', '#dc2626'];
export const PRIORITY_LABELS = ['Normal', 'High', 'Urgent'];

export default function TaskRow({
  task,
  onToggle,
  onPress,
}: {
  task: Task;
  onToggle: () => void;
  onPress: () => void;
}) {
  const overdue = !task.done && task.due && bucketOf(task.due) === 'overdue';
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#fff',
          marginHorizontal: 12,
          marginTop: 8,
          borderRadius: 12,
          paddingVertical: 12,
          paddingRight: 12,
          borderWidth: 1,
          borderColor: C.border,
          borderLeftWidth: 4,
          borderLeftColor: PRIORITY_COLORS[task.priority] ?? PRIORITY_COLORS[0],
        },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Pressable onPress={onToggle} hitSlop={10} style={{ paddingHorizontal: 12 }}>
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 2,
            borderColor: task.done ? C.success : C.primary,
            backgroundColor: task.done ? C.success : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {task.done ? <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>✓</Text> : null}
        </View>
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 15,
            color: task.done ? C.muted : C.text,
            textDecorationLine: task.done ? 'line-through' : 'none',
            fontWeight: '600',
          }}
          numberOfLines={2}
        >
          {task.title}
        </Text>
        <Text style={[s.muted, { fontSize: 12, marginTop: 2 }, overdue ? { color: C.danger, fontWeight: '600' } : null]} numberOfLines={1}>
          {[
            task.due ? (task.remind ? '⏰ ' : '') + formatDue(task.due) : '',
            task.repeat !== 'none' ? '🔁 ' + REPEAT_LABELS[task.repeat].replace('Every ', '') : '',
            task.list,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
    </Pressable>
  );
}
