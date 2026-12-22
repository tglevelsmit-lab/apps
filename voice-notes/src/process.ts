import { File } from 'expo-file-system';
import { friendlyAiError, transcribe } from './ai';
import { FREE_MINUTES_PER_MONTH, addUsage, getNote, saveResult, setStatus, usedSecondsThisMonth } from './db';

export function mimeFor(uri: string): string {
  if (uri.endsWith('.aac')) return 'audio/aac';
  if (uri.endsWith('.m4a') || uri.endsWith('.mp4')) return 'audio/mp4';
  if (uri.endsWith('.wav')) return 'audio/wav';
  return 'audio/aac';
}

export function remainingFreeSeconds(): number {
  return Math.max(0, FREE_MINUTES_PER_MONTH * 60 - usedSecondsThisMonth());
}

/** Transcribes a note. Returns an error message, or '' on success. */
export async function processNote(id: number): Promise<string> {
  const n = getNote(id);
  if (!n) return 'Note not found.';
  if (n.seconds > remainingFreeSeconds()) {
    return `This note is longer than the free AI minutes left this month (${Math.floor(remainingFreeSeconds() / 60)} min). The recording is saved; you can transcribe it next month.`;
  }
  setStatus(id, 'working');
  try {
    const base64 = await new File(n.audioUri).base64();
    const r = await transcribe(base64, mimeFor(n.audioUri));
    saveResult(id, r);
    addUsage(Math.max(1, n.seconds));
    return '';
  } catch (e) {
    setStatus(id, 'error');
    return friendlyAiError(e);
  }
}
