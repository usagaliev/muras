const timeFmt = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' });
const dayFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' });
const fullDayFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

export function formatTime(ts: number): string {
  return timeFmt.format(ts);
}

/** Время для списка чатов: сегодня — часы, иначе — дата. */
export function formatListTime(ts: number): string {
  const d = new Date(ts);
  return isSameDay(d, new Date()) ? timeFmt.format(d) : dayFmt.format(d);
}

export function formatDayLabel(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  if (isSameDay(d, now)) return 'Сегодня';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(d, yesterday)) return 'Вчера';
  return fullDayFmt.format(d);
}

export function dayKey(ts: number): string {
  return new Date(ts).toDateString();
}
