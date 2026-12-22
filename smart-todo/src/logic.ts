// Pure helpers (no React Native imports) so they can be unit-tested with Node.

export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly';

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: 'Does not repeat',
  daily: 'Every day',
  weekdays: 'Every weekday (Mon–Fri)',
  weekly: 'Every week',
  monthly: 'Every month',
};

const p = (n: number) => String(n).padStart(2, '0');

/** Local date-time as "YYYY-MM-DDTHH:mm". */
export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function fromLocalISO(s: string): Date {
  const [date, time = '00:00'] = s.split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm);
}

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Next occurrence strictly after `from` (defaults to the due time itself). */
export function nextOccurrence(dueISO: string, repeat: Repeat, now: Date = new Date()): string | null {
  if (repeat === 'none' || !dueISO) return null;
  const due = fromLocalISO(dueISO);
  const origDay = due.getDate();
  const step = (d: Date, i: number): Date => {
    if (repeat === 'monthly') {
      // Keep the original day of month, clamped to the month's length (31st -> 30th/28th).
      const target = new Date(d.getFullYear(), d.getMonth() + i, 1, d.getHours(), d.getMinutes());
      const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
      target.setDate(Math.min(origDay, last));
      return target;
    }
    const n = new Date(d);
    n.setDate(n.getDate() + (repeat === 'weekly' ? 7 : 1));
    if (repeat === 'weekdays') {
      while (n.getDay() === 0 || n.getDay() === 6) n.setDate(n.getDate() + 1);
    }
    return n;
  };
  let next = step(due, 1);
  let i = 1;
  // Skip forward past occurrences already in the past (e.g. completed late).
  while (next.getTime() <= now.getTime() && i < 1000) {
    i += 1;
    next = repeat === 'monthly' ? step(due, i) : step(next, 1);
  }
  return toLocalISO(next);
}

export type Bucket = 'overdue' | 'today' | 'tomorrow' | 'upcoming' | 'someday';

export function bucketOf(dueISO: string, now: Date = new Date()): Bucket {
  if (!dueISO) return 'someday';
  const due = fromLocalISO(dueISO);
  const today = dayKey(now);
  const tm = new Date(now);
  tm.setDate(tm.getDate() + 1);
  const dk = dayKey(due);
  if (due.getTime() < now.getTime() && dk <= today) return dk < today ? 'overdue' : 'today';
  if (dk === today) return 'today';
  if (dk === dayKey(tm)) return 'tomorrow';
  return 'upcoming';
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatTime(d: Date): string {
  const h = d.getHours();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${p(d.getMinutes())} ${h < 12 ? 'AM' : 'PM'}`;
}

export function formatDue(dueISO: string, now: Date = new Date()): string {
  if (!dueISO) return '';
  const d = fromLocalISO(dueISO);
  const b = bucketOf(dueISO, now);
  const time = formatTime(d);
  if (b === 'today') return `Today, ${time}`;
  if (b === 'tomorrow') return `Tomorrow, ${time}`;
  const sameYear = d.getFullYear() === now.getFullYear();
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? '' : ' ' + d.getFullYear()}, ${time}`;
}

/**
 * Quick-add parsing: understands a trailing "today", "tomorrow", "at 5pm", "5:30 pm", "18:00".
 * "Call Ravi tomorrow at 5pm" -> { title: "Call Ravi", due: tomorrow 17:00 }.
 */
export function parseQuickAdd(text: string, now: Date = new Date()): { title: string; due: string } {
  let t = ` ${text.trim()} `;
  let day: Date | null = null;
  const lower = () => t.toLowerCase();
  if (/\stomorrow\s/.test(lower())) {
    day = new Date(now);
    day.setDate(day.getDate() + 1);
    t = t.replace(/\stomorrow\s/i, ' ');
  } else if (/\stoday\s|\stonight\s/.test(lower())) {
    day = new Date(now);
    t = t.replace(/\s(today|tonight)\s/i, ' ');
  }
  let hour: number | null = null;
  let minute = 0;
  const m = /\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s/i.exec(t) ?? /\sat\s+(\d{1,2})(?::(\d{2}))?()\s/i.exec(t) ?? /\s(\d{1,2}):(\d{2})()\s/.exec(t);
  if (m) {
    hour = Number(m[1]);
    minute = m[2] ? Number(m[2]) : 0;
    const ap = (m[3] || '').toLowerCase();
    if (ap === 'pm' && hour < 12) hour += 12;
    if (ap === 'am' && hour === 12) hour = 0;
    if (hour > 23 || minute > 59) hour = null;
    else t = t.replace(m[0], ' ');
  }
  const title = t.replace(/\s+/g, ' ').trim();
  if (!day && hour === null) return { title, due: '' };
  const due = new Date(day ?? now);
  due.setHours(hour ?? 9, minute, 0, 0);
  // A time without a day that has already passed today means tomorrow.
  if (!day && due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
  return { title: title || text.trim(), due: toLocalISO(due) };
}
