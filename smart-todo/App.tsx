import * as Notifications from 'expo-notifications';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { getSettings, initDb } from './src/db';
import { Nav, NavContext, Route, Tab } from './src/nav';
import { handleResponse, scheduleDailySummary, setupNotifications } from './src/notify';
import AllTasks from './src/screens/AllTasks';
import Done from './src/screens/Done';
import SettingsScreen from './src/screens/SettingsScreen';
import TaskForm from './src/screens/TaskForm';
import Today from './src/screens/Today';
import { C } from './src/ui';

initDb();

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Today', icon: '☀' },
  { key: 'all', label: 'Lists', icon: '☰' },
  { key: 'done', label: 'Done', icon: '✓' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('today');
  const [stack, setStack] = useState<Route[]>([]);
  const [version, setVersion] = useState(0);

  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);

  const nav: Nav = useMemo(
    () => ({
      push: (r) => setStack((s) => [...s, r]),
      pop,
      replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
      setTab: (t) => {
        setStack([]);
        setTab(t);
      },
      version,
      bump,
    }),
    [version, bump, pop],
  );

  // First launch: ask for notification permission and set up the daily summary.
  useEffect(() => {
    (async () => {
      await setupNotifications().catch(() => false);
      if (getSettings().summaryOn && !getSettings().summaryNotifId) await scheduleDailySummary().catch(() => {});
    })();
  }, []);

  // Done / Snooze buttons on reminders, including the one that launched the app.
  useEffect(() => {
    const onResponse = async (r: Notifications.NotificationResponse) => {
      if (await handleResponse(r).catch(() => false)) bump();
      await Notifications.clearLastNotificationResponseAsync().catch(() => {});
    };
    Notifications.getLastNotificationResponseAsync().then((r) => r && onResponse(r));
    const sub = Notifications.addNotificationResponseReceivedListener(onResponse);
    return () => sub.remove();
  }, [bump]);

  // Refresh "overdue / today" when the app comes back to the foreground.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => st === 'active' && bump());
    return () => sub.remove();
  }, [bump]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 0) {
        pop();
        return true;
      }
      if (tab !== 'today') {
        setTab('today');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop]);

  const top = stack[stack.length - 1];
  const screen = top ? (
    <TaskForm key={`tf-${top.id ?? 'new'}-${stack.length}`} id={top.id} list={top.list} />
  ) : tab === 'today' ? (
    <Today />
  ) : tab === 'all' ? (
    <AllTasks />
  ) : tab === 'done' ? (
    <Done />
  ) : (
    <SettingsScreen />
  );

  return (
    <SafeAreaProvider>
      <NavContext.Provider value={nav}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.primary }} edges={['top']}>
          <StatusBar style="light" />
          <View style={{ flex: 1, backgroundColor: C.bg }}>{screen}</View>
          {!top ? (
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff' }}>
              <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border }}>
                {TABS.map((t) => {
                  const active = t.key === tab;
                  return (
                    <Pressable key={t.key} onPress={() => nav.setTab(t.key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
                      <Text style={{ fontSize: 18, color: active ? C.primary : C.muted }}>{t.icon}</Text>
                      <Text style={{ fontSize: 11, color: active ? C.primary : C.muted, fontWeight: active ? '700' : '500' }}>{t.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </SafeAreaView>
          ) : (
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.bg }} />
          )}
        </SafeAreaView>
      </NavContext.Provider>
    </SafeAreaProvider>
  );
}
