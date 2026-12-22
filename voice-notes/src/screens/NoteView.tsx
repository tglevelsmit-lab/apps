import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from 'react-native';
import { actionsOf, deleteNote, getNote, renameNote } from '../db';
import { useNav } from '../nav';
import { processNote } from '../process';
import { Btn, C, Card, Header, Row, s } from '../ui';
import { fmt } from './NoteList';

export default function NoteView({ id }: { id: number }) {
  const nav = useNav();
  const note = useMemo(() => getNote(id), [id, nav.version]);
  const player = useAudioPlayer(note?.audioUri ?? null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const [retrying, setRetrying] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState(note?.title ?? '');

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
  }, []);

  if (!note) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="Note" onBack={nav.pop} />
      </View>
    );
  }
  const actions = actionsOf(note);
  const duration = status.duration || note.seconds;
  const pos = status.currentTime || 0;

  function toggle() {
    if (status.playing) player.pause();
    else {
      if (duration && pos >= duration - 0.3) player.seekTo(0);
      player.play();
    }
  }

  async function retry() {
    setRetrying(true);
    const err = await processNote(id);
    setRetrying(false);
    nav.bump();
    if (err) Alert.alert('Could not transcribe', err);
  }

  function shareText() {
    const parts = [note!.title, '', note!.summary && `Summary:\n${note!.summary}`, actions.length ? `Action items:\n${actions.map((a) => `• ${a}`).join('\n')}` : '', note!.transcript && `Transcript:\n${note!.transcript}`]
      .filter(Boolean)
      .join('\n\n');
    Share.share({ message: parts });
  }

  async function shareAudio() {
    if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(note!.audioUri);
  }

  function remove() {
    Alert.alert('Delete note?', note!.title, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          player.pause();
          deleteNote(id);
          nav.bump();
          nav.pop();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={note.title} onBack={() => { player.pause(); nav.pop(); }} right={<Btn title="Rename" kind="ghost" small style={{ backgroundColor: '#ffffff22' }} onPress={() => { setTitle(note.title); setRenaming(true); }} />} />
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
        <Card>
          <Row>
            <Pressable onPress={toggle} style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{status.playing ? '❚❚' : '▶'}</Text>
            </Pressable>
            <View style={{ flex: 1 }}>
              <View style={{ height: 6, backgroundColor: C.border, borderRadius: 3, overflow: 'hidden' }}>
                <View style={{ width: `${duration ? Math.min(100, (pos / duration) * 100) : 0}%`, height: 6, backgroundColor: C.primary }} />
              </View>
              <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
                <Text style={s.muted}>{fmt(pos)}</Text>
                <Text style={s.muted}>{fmt(duration)}</Text>
              </Row>
            </View>
          </Row>
          <Row style={{ marginTop: 10, gap: 8 }}>
            {[1, 1.5, 2].map((r) => (
              <Pressable key={r} onPress={() => player.setPlaybackRate(r)} style={{ paddingVertical: 4, paddingHorizontal: 10, borderRadius: 8, backgroundColor: C.primaryLight }}>
                <Text style={{ color: C.primaryDark, fontWeight: '700' }}>{r}×</Text>
              </Pressable>
            ))}
            <Text style={[s.muted, { marginLeft: 'auto' }]}>{note.createdAt}</Text>
          </Row>
        </Card>

        {note.status === 'working' || retrying ? (
          <Card style={{ alignItems: 'center', paddingVertical: 24 }}>
            <ActivityIndicator color={C.primary} size="large" />
            <Text style={[s.muted, { marginTop: 10 }]}>AI is writing your transcript…</Text>
          </Card>
        ) : note.status !== 'done' ? (
          <Card>
            <Text style={s.h2}>Not transcribed yet</Text>
            <Text style={[s.muted, { marginTop: 4 }]}>Your recording is saved. Try again when you are online.</Text>
            <Btn title="Transcribe with AI" style={{ marginTop: 12 }} onPress={retry} />
          </Card>
        ) : (
          <>
            {note.summary ? (
              <Card>
                <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={s.h2}>✨ Summary</Text>
                  <Btn title="Copy" kind="ghost" small onPress={() => Clipboard.setStringAsync(note.summary)} />
                </Row>
                <Text selectable style={{ color: C.text, lineHeight: 21 }}>{note.summary}</Text>
              </Card>
            ) : null}
            {actions.length ? (
              <Card>
                <Text style={[s.h2, { marginBottom: 6 }]}>✅ Action items</Text>
                {actions.map((a, i) => (
                  <Text key={i} selectable style={{ color: C.text, lineHeight: 22 }}>• {a}</Text>
                ))}
              </Card>
            ) : null}
            <Card>
              <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                <Text style={s.h2}>📝 Transcript</Text>
                <Btn title="Copy" kind="ghost" small onPress={() => Clipboard.setStringAsync(note.transcript)} />
              </Row>
              <Text selectable style={{ color: C.text, lineHeight: 22 }}>{note.transcript || 'No speech was detected.'}</Text>
            </Card>
            <Text style={[s.muted, { fontSize: 11, marginHorizontal: 16, marginTop: 8 }]}>AI can make mistakes. Check important details against the recording.</Text>
          </>
        )}

        <View style={{ padding: 12, gap: 10 }}>
          {note.status === 'done' ? <Btn title="Share notes" onPress={shareText} /> : null}
          <Btn title="Share audio file" kind="outline" onPress={shareAudio} />
          {note.status === 'done' ? <Btn title="Re-transcribe" kind="ghost" onPress={retry} /> : null}
          <Btn title="Delete note" kind="ghost" onPress={remove} />
        </View>
      </ScrollView>

      <Modal visible={renaming} transparent animationType="fade" onRequestClose={() => setRenaming(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.4)', justifyContent: 'center', padding: 24 }}>
          <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 16 }}>
            <Text style={[s.h2, { marginBottom: 10 }]}>Rename note</Text>
            <TextInput value={title} onChangeText={setTitle} autoFocus style={s.input} />
            <Row style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <Btn title="Cancel" kind="ghost" small onPress={() => setRenaming(false)} />
              <Btn
                title="Save"
                small
                onPress={() => {
                  if (title.trim()) renameNote(id, title.trim());
                  setRenaming(false);
                  nav.bump();
                }}
              />
            </Row>
          </View>
        </View>
      </Modal>
    </View>
  );
}
