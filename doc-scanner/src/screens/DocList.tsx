import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Image, Pressable, Text, View } from 'react-native';
import { createDoc, listDocs, pagesOf } from '../db';
import { useNav } from '../nav';
import { scanPages } from '../scan';
import { C, Header, Search, s } from '../ui';

export default function DocList() {
  const nav = useNav();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const docs = useMemo(() => listDocs(q.trim()), [q, nav.version]);

  async function scan() {
    if (busy) return;
    setBusy(true);
    try {
      const pages = await scanPages();
      if (pages.length) {
        const id = createDoc(pages);
        nav.bump();
        nav.push({ name: 'doc', id });
      }
    } catch (e) {
      Alert.alert('Scanner unavailable', 'This phone needs Google Play services to scan documents.\n\n' + String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title="Doc Scanner AI" />
      <Search value={q} onChangeText={setQ} placeholder="Search documents and scanned text" />
      <FlatList
        data={docs}
        keyExtractor={(d) => String(d.id)}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 12 }}
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 8, gap: 12 }}
        ListEmptyComponent={
          <View style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 48 }}>📄</Text>
            <Text style={[s.h2, { marginTop: 10 }]}>No scans yet</Text>
            <Text style={[s.muted, { textAlign: 'center', marginTop: 6, lineHeight: 20 }]}>
              Tap “Scan” to capture bills, IDs, notes or any paper. Edges are detected automatically, and AI can read and summarise it.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const pages = pagesOf(item);
          return (
            <Pressable
              onPress={() => nav.push({ name: 'doc', id: item.id })}
              style={({ pressed }) => ({ flex: 1, maxWidth: '50%', backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: C.border, overflow: 'hidden', opacity: pressed ? 0.85 : 1 })}
            >
              {pages[0] ? (
                <Image source={{ uri: pages[0] }} style={{ width: '100%', aspectRatio: 0.75, backgroundColor: '#eef2f7' }} resizeMode="cover" />
              ) : (
                <View style={{ width: '100%', aspectRatio: 0.75, backgroundColor: '#eef2f7' }} />
              )}
              <View style={{ padding: 10 }}>
                <Text style={{ fontWeight: '700', color: C.text }} numberOfLines={1}>{item.title}</Text>
                <Text style={[s.muted, { fontSize: 12 }]}>
                  {pages.length} page{pages.length === 1 ? '' : 's'}
                  {item.summary ? ' · ✨ AI' : ''}
                </Text>
              </View>
            </Pressable>
          );
        }}
      />
      <Pressable
        onPress={scan}
        disabled={busy}
        style={({ pressed }) => ({
          position: 'absolute',
          alignSelf: 'center',
          bottom: 24,
          backgroundColor: C.primary,
          borderRadius: 32,
          height: 60,
          paddingHorizontal: 34,
          justifyContent: 'center',
          elevation: 5,
          opacity: pressed || busy ? 0.8 : 1,
        })}
      >
        <Text style={{ color: '#fff', fontWeight: '800', fontSize: 17 }}>📷  Scan</Text>
      </Pressable>
    </View>
  );
}
