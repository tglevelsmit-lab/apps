import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type RecordingOptions } from 'expo-audio';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, Text, View } from 'react-native';
import { FREE_MINUTES_PER_MONTH, MAX_RECORDING_SECONDS, createNote, listNotes, usedSecondsThisMonth } from '../db';
import { useNav } from '../nav';
import { processNote } from '../process';
import { C, Card, Header, Row, Search, s } from '../ui';

// Speech-friendly, small files: mono 16 kHz AAC (ADTS on Android so Gemini gets plain audio/aac).
const SPEECH: RecordingOptions = {
  ...RecordingPresets.LOW_QUALITY,
  directory: 'document',
  extension: '.aac',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { extension: '.aac', outputFormat: 'aac_adts', audioEncoder: 'aac', sampleRate: 16000 },
  ios: { ...RecordingPresets.LOW_QUALITY.ios, extension: '.m4a', sampleRate: 16000 },
};

export function fmt(sec: number): string {
  const m = Math.floor(sec / 60);
  return `${m}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
}

export default function NoteList() {
  const nav = useNav();
  const [q, setQ] = useState('');
  const notes = useMemo(() => listNotes(q.trim()), [q, nav.version]);
  const usedMin = useMemo(() => Math.floor(usedSecondsThisMonth() / 60), [nav.version]);
  const recorder = useAudioRecorder(SPEECH);
  const state = useAudioRecorderState(recorder, 250);
  const [starting, setStarting] = useState(false);
  const stopping = useRef(false);
  const seconds = Math.floor(state.durationMillis / 1000);

  useEffect(() => {
    if (state.isRecording && seconds >= MAX_RECORDING_SECONDS) stop();
  }, [seconds, state.isRecording]);

  async function start() {
    if (starting || state.isRecording) return;
    setStarting(true);
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Microphone needed', 'Allow microphone access in phone settings to record voice notes.');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch (e) {
      Alert.alert('Could not start recording', String(e instanceof Error ? e.message : e));
    } finally {
      setStarting(false);
    }
  }

  async function stop() {
    if (stopping.current) return;
    stopping.current = true;
    const secs = seconds;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri) throw new Error('No recording file');
      if (secs < 1) return;
      const id = createNote(uri, secs);
      nav.bump();
      nav.push({ name: 'note', id });
      const job = processNote(id); // marks the note "working" before its first await
      nav.bump();
      const err = await job;
      nav.bump();
      if (err) Alert.alert('Saved without transcript', err);
    } catch (e) {
      Alert.alert('Recording failed', String(e instanceof Error ? e.message : e));
    } finally {
      stopping.current = false;
    }
  }

  const recording = state.isRecording;

  return (
    <View style={{ flex: 1 }}>
      <Header title="Voice Notes AI" />
      {!recording ? <Search value={q} onChangeText={setQ} placeholder="Search notes and transcripts" /> : null}
      {recording ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ width: 160, height: 160, borderRadius: 80, backgroundColor: '#fee2e2', alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 110, height: 110, borderRadius: 55, backgroundColor: C.danger, opacity: 0.85 }} />
          </View>
          <Text style={{ fontSize: 44, fontWeight: '800', color: C.text, marginTop: 24 }}>{fmt(seconds)}</Text>
          <Text style={[s.muted, { marginTop: 6 }]}>Recording… speak naturally. Max {MAX_RECORDING_SECONDS / 60} min.</Text>
        </View>
      ) : (
        <FlatList
          data={notes}
          keyExtractor={(n) => String(n.id)}
          contentContainerStyle={{ paddingBottom: 130 }}
          ListHeaderComponent={
            <Text style={[s.muted, { marginHorizontal: 16, marginTop: 8, fontSize: 12 }]}>
              AI minutes used this month: {usedMin} / {FREE_MINUTES_PER_MONTH}
            </Text>
          }
          ListEmptyComponent={
            <View style={{ padding: 40, alignItems: 'center' }}>
              <Text style={{ fontSize: 48 }}>🎙️</Text>
              <Text style={[s.h2, { marginTop: 10 }]}>Record your first note</Text>
              <Text style={[s.muted, { textAlign: 'center', marginTop: 6, lineHeight: 20 }]}>
                Meetings, ideas, lectures, to-dos. AI writes the transcript, a summary and your action items.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Card onPress={() => nav.push({ name: 'note', id: item.id })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.h2} numberOfLines={1}>{item.title}</Text>
                  <Text style={s.muted} numberOfLines={2}>
                    {item.status === 'done' ? item.summary || item.transcript : item.status === 'working' ? 'Transcribing…' : item.status === 'error' ? 'Not transcribed yet. Tap to retry.' : 'Waiting…'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', marginLeft: 10 }}>
                  {item.status === 'working' ? <ActivityIndicator color={C.primary} /> : <Text style={{ fontWeight: '700', color: C.text }}>{fmt(item.seconds)}</Text>}
                  <Text style={[s.muted, { fontSize: 11 }]}>{item.createdAt.slice(5, 16).replace('-', '/')}</Text>
                </View>
              </Row>
            </Card>
          )}
        />
      )}
      <View style={{ position: 'absolute', bottom: 24, alignSelf: 'center', alignItems: 'center' }}>
        <Pressable
          onPress={recording ? stop : start}
          disabled={starting}
          style={({ pressed }) => ({
            width: 76,
            height: 76,
            borderRadius: 38,
            backgroundColor: recording ? C.danger : C.primary,
            alignItems: 'center',
            justifyContent: 'center',
            elevation: 6,
            opacity: pressed || starting ? 0.8 : 1,
          })}
        >
          {recording ? (
            <View style={{ width: 26, height: 26, borderRadius: 4, backgroundColor: '#fff' }} />
          ) : (
            <Text style={{ fontSize: 30 }}>🎙️</Text>
          )}
        </Pressable>
        <Text style={{ marginTop: 6, fontWeight: '700', color: recording ? C.danger : C.primary }}>{recording ? 'Tap to stop' : 'Tap to record'}</Text>
      </View>
    </View>
  );
}
