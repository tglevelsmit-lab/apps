import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDb } from './src/db';
import { Nav, NavContext, Route } from './src/nav';
import NoteList from './src/screens/NoteList';
import NoteView from './src/screens/NoteView';
import { C } from './src/ui';

initDb();

export default function App() {
  const [stack, setStack] = useState<Route[]>([]);
  const [version, setVersion] = useState(0);
  const bump = useCallback(() => setVersion((v) => v + 1), []);
  const pop = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const nav: Nav = useMemo(() => ({ push: (r) => setStack((s) => [...s, r]), pop, version, bump }), [version, bump, pop]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length) {
        pop();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, pop]);

  const top = stack[stack.length - 1];
  return (
    <SafeAreaProvider>
      <NavContext.Provider value={nav}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.primary }} edges={['top']}>
          <StatusBar style="light" />
          <View style={{ flex: 1, backgroundColor: C.bg }}>{top ? <NoteView key={top.id} id={top.id} /> : <NoteList />}</View>
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: C.bg }} />
        </SafeAreaView>
      </NavContext.Provider>
    </SafeAreaProvider>
  );
}
