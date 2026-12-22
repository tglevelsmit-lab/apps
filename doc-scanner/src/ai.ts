// Gemini via Firebase AI Logic. No API key ships in the app: requests go through
// Firebase, and App Check (Play Integrity) proves they come from the real app.
import { GoogleAIBackend, getAI, getGenerativeModel } from '@react-native-firebase/ai';
import { getApp } from '@react-native-firebase/app';
import { ReactNativeFirebaseAppCheckProvider, initializeAppCheck } from '@react-native-firebase/app-check';

// Free-tier Flash-Lite model. Change here if Google retires it.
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
  model = getGenerativeModel(ai, { model: MODEL });
  return model;
}

export type ImagePart = { base64: string; mimeType: string };

export async function askAboutImages(prompt: string, images: ImagePart[]): Promise<string> {
  const parts = [
    { type: 'text' as const, text: prompt },
    ...images.map((img) => ({ type: 'inlineData' as const, inlineData: { mimeType: img.mimeType, data: img.base64 } })),
  ];
  const result = await getModel().generateContent(parts);
  return result.response.text().trim();
}

export function friendlyAiError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/network|fetch|timeout/i.test(msg)) return 'No internet connection. Please try again.';
  if (/quota|429|exhausted/i.test(msg)) return 'The free AI limit is used up for now. Please try again later.';
  if (/app.?check|403|permission/i.test(msg)) return 'This copy of the app could not be verified. Install it from Google Play to use AI features.';
  return 'AI is not available right now. Please try again later.';
}

export const OCR_PROMPT =
  'Extract all text from these scanned document pages, in reading order. ' +
  'Keep line breaks and table rows. Return only the text, no commentary.';

export const SUMMARY_PROMPT =
  'Summarise this scanned document for a busy reader. Start with one line saying what the document is. ' +
  'Then give up to 6 short bullet points with the key facts: names, dates, amounts, deadlines. ' +
  'Write in the same language as the document. Do not invent anything that is not on the page.';
