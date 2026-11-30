/** Local-time date helpers. Days are 'YYYY-MM-DD' keys in the teacher's own time zone. */
const pad = n => String(n).padStart(2, '0');
export const DAY = 86400000;

export const dayKey = (d = new Date()) => {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};
export const todayKey = () => dayKey(new Date());
export const parseDay = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const addMonths = (d, n) => { const x = new Date(d); x.setDate(1); x.setMonth(x.getMonth() + n); return x; };
export const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const sameDay = (a, b) => dayKey(a) === dayKey(b);

/** Weeks run Monday to Sunday (the teacher's own timetable does), whatever the browser's locale says. */
export const WEEK_START = 1;
export const startOfWeek = d => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() - WEEK_START + 7) % 7)); return x; };

const fmt = (opts) => new Intl.DateTimeFormat(undefined, opts);
const F = {
  long: fmt({ month: 'long', day: 'numeric', year: 'numeric' }),
  weekdayLong: fmt({ weekday: 'long', month: 'long', day: 'numeric' }),
  short: fmt({ month: 'short', day: 'numeric' }),
  shortYear: fmt({ month: 'short', day: 'numeric', year: 'numeric' }),
  weekdayShort: fmt({ weekday: 'short', month: 'short', day: 'numeric' }),
  monthYear: fmt({ month: 'long', year: 'numeric' }),
  time: fmt({ hour: 'numeric', minute: '2-digit' }),
  hour: fmt({ hour: 'numeric' }),
  wd: fmt({ weekday: 'short' }),
  wdNarrow: fmt({ weekday: 'narrow' }),
};
/** "November 30, 2026": the default name of a quick note. */
export const longDate = (d = new Date()) => F.long.format(d);
export const weekdayLong = (d = new Date()) => F.weekdayLong.format(d);
export const monthYear = d => F.monthYear.format(d);
export const fmtTime = t => F.time.format(new Date(t));
export const fmtHour = h => F.hour.format(new Date(2000, 0, 1, h));
export const weekdayShort = d => F.wd.format(d);
export const weekdayNarrow = d => F.wdNarrow.format(d);
export function fmtDay(key, { year } = {}) {
  if (!key) return '';
  const d = parseDay(key);
  const showYear = year ?? d.getFullYear() !== new Date().getFullYear();
  return (showYear ? F.shortYear : F.short).format(d);
}
/** Today / Tomorrow / Yesterday, or "Tue, Dec 1". */
export function relDay(key) {
  if (!key) return '';
  const diff = Math.round((parseDay(key) - startOfDay(new Date())) / DAY);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return F.weekdayShort.format(parseDay(key));
}
/** "Edited 5 min ago", "Edited Nov 28". */
export function ago(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)} min ago`;
  if (s < 86400 && sameDay(t, Date.now())) return `${Math.round(s / 3600)} h ago`;
  if (sameDay(t, Date.now() - DAY)) return 'yesterday';
  return fmtDay(dayKey(new Date(t)));
}
export const greeting = (d = new Date()) => {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};
/** 'HH:MM' for <input type="time"> */
export const timeValue = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const withTime = (key, hhmm) => { const d = parseDay(key); const [h, m] = hhmm.split(':').map(Number); d.setHours(h || 0, m || 0, 0, 0); return d.getTime(); };

/**
 * Every occurrence of the events that overlaps [from, to). Weekly events repeat on the same weekday and local time
 * until their `until` day. Each occurrence keeps the event's fields plus `occ` (its day), `start`, `end` and `key`.
 */
export function occurrences(list, from, to) {
  const out = [];
  for (const ev of list) {
    const dur = Math.max(0, ev.end - ev.start);
    if (ev.repeat !== 'weekly') {
      if (ev.start < to && Math.max(ev.end, ev.start + 1) > from) out.push({ ...ev, occ: dayKey(ev.start), key: ev.id });
      continue;
    }
    const first = new Date(ev.start);
    const until = ev.until ? addDays(parseDay(ev.until), 1).getTime() : Infinity;
    let k = Math.max(0, Math.floor((from - ev.start - dur) / (7 * DAY)) - 1);
    for (let guard = 0; guard < 600; guard++, k++) {
      const s = new Date(first); s.setDate(first.getDate() + 7 * k);
      const st = s.getTime();
      if (st >= to || st >= until) break;
      if (st + Math.max(dur, 1) > from) out.push({ ...ev, occ: dayKey(s), start: st, end: st + dur, key: `${ev.id}:${dayKey(s)}`, seriesStart: ev.start });
    }
  }
  return out.sort((a, b) => (b.allDay - a.allDay) || a.start - b.start || a.title.localeCompare(b.title));
}
