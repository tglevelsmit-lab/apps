import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { getSettings, setReminder } from './db';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Daily 7 PM nudge to take the daily quiz. */
export async function applyReminder(on: boolean): Promise<boolean> {
  const st = getSettings();
  if (st.reminderNotifId) await Notifications.cancelScheduledNotificationAsync(st.reminderNotifId).catch(() => {});
  if (!on) {
    setReminder(false, '');
    return true;
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('daily', { name: 'Daily quiz', importance: Notifications.AndroidImportance.DEFAULT });
  }
  let granted = (await Notifications.getPermissionsAsync()).granted;
  if (!granted) granted = (await Notifications.requestPermissionsAsync()).granted;
  if (!granted) {
    setReminder(false, '');
    return false;
  }
  const id = await Notifications.scheduleNotificationAsync({
    content: { title: 'Your daily quiz is ready 📅', body: '10 questions, 5 minutes. Keep your streak going!' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 19, minute: 0, channelId: 'daily' },
  });
  setReminder(true, id);
  return true;
}
