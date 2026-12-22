import * as Clipboard from 'expo-clipboard';
import { File } from 'expo-file-system';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { OCR_PROMPT, SUMMARY_PROMPT, askAboutImages, friendlyAiError } from '../ai';
import { addPages, deleteDoc, getDoc, pagesOf, removePage, renameDoc, saveSummary, saveText } from '../db';
import { useNav } from '../nav';
import { shareImage, sharePdf } from '../pdf';
import { scanPages } from '../scan';
import { Btn, C, Card, Header, Row, s } from '../ui';

// Keep AI requests under the 20 MB inline limit.
const MAX_AI_PAGES = 10;

export default function DocView({ id }: { id: number }) {
  const nav = useNav();
  const doc = useMemo(() => getDoc(id), [id, nav.version]);
  const [busy, setBusy] = useState<'' | 'pdf' | 'ocr' | 'summary' | 'scan'>('');
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(doc?.title ?? '');
  const [viewer, setViewer] = useState<string | null>(null);

  if (!doc) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="Document" onBack={nav.pop} />
      </View>
    );
  }
  const pages = pagesOf(doc);

  async function runAi(kind: 'ocr' | 'summary') {
    if (busy) return;
    if (!pages.length) return;
    setBusy(kind);
    try {
      const images = await Promise.all(
        pages.slice(0, MAX_AI_PAGES).map(async (p) => ({ base64: await new File(p).base64(), mimeType: 'image/jpeg' })),
      );
      const out = await askAboutImages(kind === 'ocr' ? OCR_PROMPT : SUMMARY_PROMPT, images);
      if (kind === 'ocr') saveText(id, out);
      else saveSummary(id, out);
      nav.bump();
      if (pages.length > MAX_AI_PAGES) Alert.alert('Note', `AI read the first ${MAX_AI_PAGES} pages.`);
    } catch (e) {
      Alert.alert('AI error', friendlyAiError(e));
    } finally {
      setBusy('');
    }
  }

  async function pdf() {
    if (busy) return;
    setBusy('pdf');
    try {
      await sharePdf(doc!.title, pages);
    } catch (e) {
      Alert.alert('Could not create PDF', String(e instanceof Error ? e.message : e));
    } finally {
      setBusy('');
    }
  }

  async function more() {
    if (busy) return;
    setBusy('scan');
    try {
      const added = await scanPages();
      if (added.length) {
        addPages(id, added);
        nav.bump();
      }
    } catch (e) {
      Alert.alert('Scanner unavailable', String(e instanceof Error ? e.message : e));
    } finally {
      setBusy('');
    }
  }

  function pageMenu(uri: string, index: number) {
    Alert.alert(`Page ${index + 1}`, undefined, [
      { text: 'Share image', onPress: () => shareImage(uri) },
      {
        text: 'Delete page',
        style: 'destructive',
        onPress: () => {
          removePage(id, uri);
          nav.bump();
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }

  function remove() {
    Alert.alert('Delete document?', doc!.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteDoc(id);
          nav.bump();
          nav.pop();
        },
      },
    ]);
  }

  function copy(text: string, what: string) {
    Clipboard.setStringAsync(text);
    Alert.alert('Copied', `${what} copied to clipboard.`);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={doc.title} onBack={nav.pop} right={<Btn title="Rename" kind="ghost" small style={{ backgroundColor: '#ffffff22' }} onPress={() => { setTitle(doc.title); setRenaming(true); }} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 12, gap: 10 }}>
          {pages.map((p, i) => (
            <Pressable key={p} onPress={() => setViewer(p)} onLongPress={() => pageMenu(p, i)}>
              <Image source={{ uri: p }} style={{ width: 130, height: 175, borderRadius: 8, backgroundColor: '#eef2f7', borderWidth: 1, borderColor: C.border }} />
              <Text style={[s.muted, { textAlign: 'center', marginTop: 4, fontSize: 12 }]}>{i + 1}</Text>
            </Pressable>
          ))}
          <Pressable onPress={more} style={{ width: 110, height: 175, borderRadius: 8, borderWidth: 2, borderStyle: 'dashed', borderColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
            {busy === 'scan' ? <ActivityIndicator color={C.primary} /> : <Text style={{ color: C.primary, fontWeight: '700', textAlign: 'center' }}>+ Add{'\n'}pages</Text>}
          </Pressable>
        </ScrollView>
        <Text style={[s.muted, { marginHorizontal: 16, fontSize: 12 }]}>Tap a page to view · long-press for options</Text>

        <View style={{ padding: 12, gap: 10 }}>
          <Btn title={busy === 'pdf' ? 'Creating PDF…' : '📤  Share as PDF'} onPress={pdf} disabled={!!busy || !pages.length} />
          <Row>
            <Btn title={busy === 'summary' ? 'Summarising…' : '✨ AI Summary'} kind="outline" style={{ flex: 1 }} onPress={() => runAi('summary')} disabled={!!busy || !pages.length} />
            <Btn title={busy === 'ocr' ? 'Reading…' : '🔤 Extract text'} kind="outline" style={{ flex: 1 }} onPress={() => runAi('ocr')} disabled={!!busy || !pages.length} />
          </Row>
        </View>

        {doc.summary ? (
          <Card>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={s.h2}>✨ Summary</Text>
              <Btn title="Copy" kind="ghost" small onPress={() => copy(doc.summary, 'Summary')} />
            </Row>
            <Text selectable style={{ color: C.text, lineHeight: 21 }}>{doc.summary}</Text>
          </Card>
        ) : null}
        {doc.text ? (
          <Card>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={s.h2}>🔤 Text</Text>
              <Btn title="Copy" kind="ghost" small onPress={() => copy(doc.text, 'Text')} />
            </Row>
            <Text selectable style={{ color: C.text, lineHeight: 21 }}>{doc.text}</Text>
          </Card>
        ) : null}
        {doc.summary || doc.text ? (
          <Text style={[s.muted, { fontSize: 11, marginHorizontal: 16, marginTop: 8 }]}>AI can make mistakes. Check important details against the original.</Text>
        ) : null}

        <Btn title="Delete document" kind="ghost" style={{ marginTop: 16 }} onPress={remove} />
      </ScrollView>

      <Modal visible={renaming} transparent animationType="fade" onRequestClose={() => setRenaming(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.4)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 16 }}>
            <Text style={[s.h2, { marginBottom: 10 }]}>Rename document</Text>
            <TextInput value={title} onChangeText={setTitle} autoFocus style={s.input} />
            <Row style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <Btn title="Cancel" kind="ghost" small onPress={() => setRenaming(false)} />
              <Btn
                title="Save"
                small
                onPress={() => {
                  if (title.trim()) renameDoc(id, title.trim());
                  setRenaming(false);
                  nav.bump();
                }}
              />
            </Row>
          </View>
        </View>
      </Modal>

      <Modal visible={!!viewer} animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#000', justifyContent: 'center' }} onPress={() => setViewer(null)}>
          {viewer ? <Image source={{ uri: viewer }} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : null}
        </Pressable>
      </Modal>
    </View>
  );
}
