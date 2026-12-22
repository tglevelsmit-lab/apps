import React, { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { bookmarkIds, toggleBookmark } from '../db';
import { useNav, QuizSpec } from '../nav';
import { SUBJECT_LABELS } from '../questions.ts';
import { Btn, C, Header, Row, s } from '../ui';

function mmss(sec: number): string {
  const m = Math.floor(sec / 60);
  const ss = sec % 60;
  return `${m}:${String(ss).padStart(2, '0')}`;
}

export default function Quiz({ spec }: { spec: QuizSpec }) {
  const nav = useNav();
  const qs = spec.questions;
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<number[]>(() => qs.map(() => -1));
  const [revealed, setRevealed] = useState<boolean[]>(() => qs.map(() => false));
  const [marks, setMarks] = useState<Set<string>>(() => new Set(bookmarkIds()));
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(Date.now());
  const finished = useRef(false);
  const limit = spec.minutes * 60;

  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - started.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (spec.timed && elapsed >= limit && !finished.current) {
      finish(true);
    }
  });

  const q = qs[i];
  const chosen = answers[i];
  const showFeedback = !spec.timed && revealed[i];

  function choose(opt: number) {
    if (showFeedback) return;
    setAnswers((a) => a.map((x, idx) => (idx === i ? opt : x)));
    if (!spec.timed) setRevealed((r) => r.map((x, idx) => (idx === i ? true : x)));
  }

  function finish(auto = false) {
    if (finished.current) return;
    const go = () => {
      finished.current = true;
      nav.replace({ name: 'result', spec, answers, seconds: Math.min(elapsed, spec.timed ? limit : elapsed) });
    };
    if (auto) {
      Alert.alert('Time is up', 'Your test has been submitted.');
      go();
      return;
    }
    const skipped = answers.filter((a) => a < 0).length;
    if (skipped > 0) {
      Alert.alert('Submit test?', `${skipped} question${skipped > 1 ? 's are' : ' is'} unanswered.`, [
        { text: 'Keep going', style: 'cancel' },
        { text: 'Submit', onPress: go },
      ]);
    } else go();
  }

  function quit() {
    Alert.alert('Leave this quiz?', 'Your progress in this quiz will be lost.', [
      { text: 'Stay', style: 'cancel' },
      { text: 'Leave', style: 'destructive', onPress: nav.pop },
    ]);
  }

  const remaining = Math.max(0, limit - elapsed);

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={spec.title}
        onBack={quit}
        right={
          spec.timed ? (
            <Text style={{ color: remaining < 60 ? '#fecaca' : '#fff', fontWeight: '800', fontSize: 16 }}>⏱ {mmss(remaining)}</Text>
          ) : (
            <Text style={{ color: '#fff', fontWeight: '700' }}>{i + 1}/{qs.length}</Text>
          )
        }
      />
      {/* progress dots */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: 10, gap: 6 }}>
        {qs.map((qq, idx) => {
          const a = answers[idx];
          const fb = !spec.timed && revealed[idx];
          const bg =
            idx === i ? C.primary : a < 0 ? '#fff' : fb ? (a === qq.a ? C.success : C.danger) : C.primaryLight;
          return (
            <Pressable
              key={qq.id}
              onPress={() => setI(idx)}
              style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: bg, borderWidth: 1, borderColor: C.border }}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: idx === i || (fb && a >= 0) ? '#fff' : C.text }}>{idx + 1}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 120 }}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <Text style={[s.muted, { fontWeight: '600' }]}>{SUBJECT_LABELS[q.s]}</Text>
          <Pressable onPress={() => setMarks(new Set(toggleBookmark(q.id) ? [...marks, q.id] : [...marks].filter((x) => x !== q.id)))} hitSlop={10}>
            <Text style={{ fontSize: 14, color: C.primary, fontWeight: '700' }}>{marks.has(q.id) ? '★ Saved' : '☆ Save'}</Text>
          </Pressable>
        </Row>
        <Text style={{ fontSize: 18, color: C.text, fontWeight: '600', lineHeight: 26 }}>
          Q{i + 1}. {q.q}
        </Text>
        <View style={{ marginTop: 16, gap: 10 }}>
          {q.o.map((opt, k) => {
            const isChosen = chosen === k;
            let border = C.border;
            let bg = '#fff';
            if (showFeedback && k === q.a) {
              border = C.success;
              bg = '#dcfce7';
            } else if (showFeedback && isChosen) {
              border = C.danger;
              bg = '#fee2e2';
            } else if (isChosen) {
              border = C.primary;
              bg = C.primaryLight;
            }
            return (
              <Pressable
                key={k}
                onPress={() => choose(k)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: border, backgroundColor: bg }}
              >
                <Text style={{ fontWeight: '800', color: C.muted, width: 18 }}>{'ABCD'[k]}</Text>
                <Text style={{ flex: 1, fontSize: 16, color: C.text }}>{opt}</Text>
              </Pressable>
            );
          })}
        </View>
        {showFeedback ? (
          <View style={{ marginTop: 16, padding: 14, borderRadius: 12, backgroundColor: chosen === q.a ? '#dcfce7' : '#fef3c7' }}>
            <Text style={{ fontWeight: '800', color: chosen === q.a ? C.success : C.warning, marginBottom: 4 }}>
              {chosen === q.a ? 'Correct! 🎉' : `Answer: ${'ABCD'[q.a]}. ${q.o[q.a]}`}
            </Text>
            <Text style={{ color: C.text, lineHeight: 21 }}>{q.e}</Text>
          </View>
        ) : null}
        {spec.timed && chosen >= 0 ? (
          <Pressable onPress={() => setAnswers((a) => a.map((x, idx) => (idx === i ? -1 : x)))} style={{ marginTop: 12 }}>
            <Text style={{ color: C.muted, textAlign: 'center' }}>Clear answer</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.border, flexDirection: 'row', gap: 10 }}>
        <Btn title="‹ Prev" kind="outline" style={{ flex: 1 }} disabled={i === 0} onPress={() => setI(i - 1)} />
        {i < qs.length - 1 ? (
          <Btn title="Next ›" style={{ flex: 1.5 }} onPress={() => setI(i + 1)} />
        ) : (
          <Btn title="Submit" style={{ flex: 1.5 }} onPress={() => finish()} />
        )}
      </View>
    </View>
  );
}
