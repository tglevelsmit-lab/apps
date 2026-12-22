import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { getSettings, initDb } from './src/db';
import { Nav, NavContext, Route, Tab } from './src/nav';
import { applyReminder } from './src/notify';
import ExamPicker from './src/screens/ExamPicker';
import Home from './src/screens/Home';
import Practice from './src/screens/Practice';
import Progress from './src/screens/Progress';
import Quiz from './src/screens/Quiz';
import Result from './src/screens/Result';
import SettingsScreen from './src/screens/SettingsScreen';
import { C } from './src/ui';

initDb();

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Home', icon: '⌂' },
  { key: 'practice', label: 'Practice', icon: '📚' },
  { key: 'progress', label: 'Progress', icon: '📈' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Route[]>([]);
  const [version, setVersion] = useState(0);
  const [picked, setPicked] = useState(() => getSettings().examId !== '');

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

  const top = stack[stack.length - 1];

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // Quiz screens handle leaving themselves via the header back button.
      if (top?.name === 'quiz') return true;
      if (stack.length > 0) {
        pop();
        return true;
      }
      if (tab !== 'home') {
        setTab('home');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab, pop, top]);

  let screen: React.ReactNode;
  if (!picked) {
    screen = (
      <ExamPicker
        onboarding
        onDone={() => {
          setPicked(true);
          if (getSettings().reminderOn && !getSettings().reminderNotifId) applyReminder(true).catch(() => {});
        }}
      />
    );
  } else if (top?.name === 'quiz') {
    screen = <Quiz key={`quiz-${stack.length}`} spec={top.spec} />;
  } else if (top?.name === 'result') {
    screen = <Result key={`res-${stack.length}`} spec={top.spec} answers={top.answers} seconds={top.seconds} />;
  } else if (top?.name === 'examPicker') {
    screen = <ExamPicker />;
  } else {
    screen = tab === 'home' ? <Home /> : tab === 'practice' ? <Practice /> : tab === 'progress' ? <Progress /> : <SettingsScreen />;
  }

  return (
    <SafeAreaProvider>
      <NavContext.Provider value={nav}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.primary }} edges={['top']}>
          <StatusBar style="light" />
          <View style={{ flex: 1, backgroundColor: C.bg }}>{screen}</View>
          {picked && !top ? (
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff' }}>
              <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border }}>
                {TABS.map((t) => {
                  const active = t.key === tab;
                  return (
                    <Pressable key={t.key} onPress={() => nav.setTab(t.key)} style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
                      <Text style={{ fontSize: 18, opacity: active ? 1 : 0.55 }}>{t.icon}</Text>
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
