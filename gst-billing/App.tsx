import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { initDb, isBusinessSetUp } from './src/db';
import { Nav, NavContext, Route, Tab } from './src/nav';
import { Customers, CustomerForm } from './src/screens/Customers';
import Home from './src/screens/Home';
import InvoiceForm from './src/screens/InvoiceForm';
import Invoices from './src/screens/Invoices';
import InvoiceView from './src/screens/InvoiceView';
import { ItemForm, Items } from './src/screens/Items';
import Settings from './src/screens/Settings';
import { C } from './src/ui';

initDb();

const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'home', label: 'Home', icon: '⌂' },
  { key: 'invoices', label: 'Invoices', icon: '🧾' },
  { key: 'customers', label: 'Customers', icon: '👥' },
  { key: 'items', label: 'Items', icon: '📦' },
  { key: 'settings', label: 'Settings', icon: '⚙' },
];

export default function App() {
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Route[]>([]);
  const [version, setVersion] = useState(0);
  const [setUp, setSetUp] = useState(() => isBusinessSetUp());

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

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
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
  }, [stack.length, tab, pop]);

  const top = stack[stack.length - 1];

  let screen: React.ReactNode;
  if (!setUp) {
    screen = <Settings onboarding onDone={() => setSetUp(true)} />;
  } else if (top) {
    switch (top.name) {
      case 'invoiceForm':
        screen = <InvoiceForm key={`if-${top.id ?? 'new'}-${stack.length}`} id={top.id} customerId={top.customerId} />;
        break;
      case 'invoiceView':
        screen = <InvoiceView key={`iv-${top.id}`} id={top.id} />;
        break;
      case 'customerForm':
        screen = <CustomerForm key={`cf-${top.id ?? 'new'}`} id={top.id} />;
        break;
      case 'itemForm':
        screen = <ItemForm key={`itf-${top.id ?? 'new'}`} id={top.id} />;
        break;
    }
  } else {
    screen =
      tab === 'home' ? <Home /> :
      tab === 'invoices' ? <Invoices /> :
      tab === 'customers' ? <Customers /> :
      tab === 'items' ? <Items /> :
      <Settings key={`settings-${version}`} />;
  }

  return (
    <SafeAreaProvider>
      <NavContext.Provider value={nav}>
        <SafeAreaView style={{ flex: 1, backgroundColor: C.primary }} edges={['top']}>
          <StatusBar style="light" />
          <View style={{ flex: 1, backgroundColor: C.bg }}>{screen}</View>
          {setUp && !top ? (
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff' }}>
              <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.border, backgroundColor: '#fff' }}>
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
