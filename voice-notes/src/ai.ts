// Gemini via Firebase AI Logic (no API key in the app; App Check protects requests).
import { GoogleAIBackend, getAI, getGenerativeModel } from '@react-native-firebase/ai';
import { getApp } from '@react-native-firebase/app';
import { ReactNativeFirebaseAppCheckProvider, initializeAppCheck } from '@react-native-firebase/app-check';

export const MODEL = 'gemini-3.5-flash-lite';

let model: ReturnType<typeof getGenerativeModel> | null = null;

function getModel() {
  if (model) return model;
  const app = getApp();
  const provider = new ReactNativeFirebaseAppCheckProvider();
  provider.configure({
    android: { provider: __DEV__ ? 'debug' : 'playIntegrity' },
    apple: { provider: __DEV__ ? 'debug' : 'appAttestWithDeviceCheckFallback' },
  });
  const appCheck = initializeAppCheck(app, { provider, isTokenAutoRefreshEnabled: true });
  const ai = getAI(app, { backend: new GoogleAIBackend(), appCheck });
  model = getGenerativeModel(ai, { model: MODEL, generationConfig: { responseMimeType: 'application/json' } });
  return model;
}

export interface NoteAI {
  title: string;
  transcript: string;
  summary: string;
  actions: string[];
}

const PROMPT = `You are given a voice recording. Return JSON with exactly these keys:
"title": a short title (max 8 words),
"transcript": a faithful transcript in the language spoken, with punctuation and paragraph breaks,
"summary": 2-4 sentences summarising the main points,
"actions": an array of short action items or to-dos mentioned (empty array if none).
If the audio has no speech, use an empty transcript and say so in the summary. Do not invent content.`;

export function parseNoteJson(text: string): NoteAI {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const j = JSON.parse(cleaned) as Partial<NoteAI>;
  return {
    title: typeof j.title === 'string' ? j.title.trim() : '',
    transcript: typeof j.transcript === 'string' ? j.transcript.trim() : '',
    summary: typeof j.summary === 'string' ? j.summary.trim() : '',
    actions: Array.isArray(j.actions) ? j.actions.filter((a): a is string => typeof a === 'string' && a.trim() !== '') : [],
  };
}

export async function transcribe(base64: string, mimeType: string): Promise<NoteAI> {
  const result = await getModel().generateContent([
    { type: 'text', text: PROMPT },
    { type: 'inlineData', inlineData: { mimeType, data: base64 } },
  ]);
  return parseNoteJson(result.response.text());
}

export function friendlyAiError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/network|fetch|timeout/i.test(msg)) return 'No internet connection. Please try again.';
  if (/quota|429|exhausted/i.test(msg)) return 'The AI service is busy or its free limit is used up. Please try again later.';
  if (/app.?check|403|permission/i.test(msg)) return 'This copy of the app could not be verified. Install it from Google Play to use AI features.';
  if (/JSON/i.test(msg)) return 'The AI reply could not be read. Please try again.';
  return 'Transcription is not available right now. Please try again later.';
}
