import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Task, getSettings, getTask, markDone, saveSettings, saveTask, setNotifId } from './db';
import { fromLocalISO, nextOccurrence } from './logic';

const CHANNEL = 'reminders';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupNotifications(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Task reminders',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      sound: 'default',
    });
    await Notifications.setNotificationCategoryAsync('task', [
      { identifier: 'done', buttonTitle: '✓ Done', options: { opensAppToForeground: true } },
      { identifier: 'snooze', buttonTitle: 'Snooze 15 min', options: { opensAppToForeground: true } },
    ]);
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

/** Cancels any old reminder for the task and schedules a new one if it has a future due time. */
export async function scheduleTask(task: Task): Promise<void> {
  if (task.notifId) {
    await Notifications.cancelScheduledNotificationAsync(task.notifId).catch(() => {});
  }
  let notifId = '';
  if (!task.done && task.remind && task.due) {
    const when = fromLocalISO(task.due);
    if (when.getTime() > Date.now()) {
      notifId = await Notifications.scheduleNotificationAsync({
        content: {
          title: task.priority >= 2 ? `🔴 ${task.title}` : task.title,
          body: task.notes || `Reminder · ${task.list}`,
          data: { taskId: task.id },
          categoryIdentifier: 'task',
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
      });
    }
  }
  setNotifId(task.id, notifId);
}

export async function cancelTask(task: Task): Promise<void> {
  if (task.notifId) await Notifications.cancelScheduledNotificationAsync(task.notifId).catch(() => {});
}

/**
 * Completes a task. For repeating tasks, a fresh copy is created for the next
 * occurrence so history stays in "Done".
 */
export async function completeTask(task: Task): Promise<void> {
  markDone(task.id, true);
  await cancelTask(task);
  const next = nextOccurrence(task.due, task.repeat);
  if (next) {
    const id = saveTask({
      title: task.title,
      notes: task.notes,
      list: task.list,
      priority: task.priority,
      due: next,
      remind: task.remind,
      repeat: task.repeat,
    });
    const created = getTask(id);
    if (created) await scheduleTask(created);
  }
}

export async function snoozeTask(task: Task, minutes: number): Promise<void> {
  const d = new Date(Date.now() + minutes * 60000);
  const p = (n: number) => String(n).padStart(2, '0');
  const due = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  saveTask({ ...task, due, remind: 1 });
  const updated = getTask(task.id);
  if (updated) await scheduleTask(updated);
}

/** Daily morning summary at the chosen time. */
export async function scheduleDailySummary(): Promise<void> {
  const s = getSettings();
  if (s.summaryNotifId) await Notifications.cancelScheduledNotificationAsync(s.summaryNotifId).catch(() => {});
  let id = '';
  if (s.summaryOn) {
    id = await Notifications.scheduleNotificationAsync({
      content: { title: 'Plan your day ☀️', body: 'Open Smart To-Do to see today’s tasks.', data: { summary: true } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: s.summaryHour,
        minute: s.summaryMinute,
        channelId: CHANNEL,
      },
    });
  }
  saveSettings({ ...s, summaryNotifId: id });
}

/** Handles the Done / Snooze buttons on a reminder. Returns true if the data changed. */
export async function handleResponse(r: Notifications.NotificationResponse): Promise<boolean> {
  const taskId = r.notification.request.content.data?.taskId;
  if (typeof taskId !== 'number') return false;
  const task = getTask(taskId);
  if (!task || task.done) return false;
  if (r.actionIdentifier === 'done') {
    await completeTask(task);
    return true;
  }
  if (r.actionIdentifier === 'snooze') {
    await snoozeTask(task, 15);
    return true;
  }
  return false;
}
