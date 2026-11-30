import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft, ChevronRight, Plus, Repeat, MapPin, Users, BookOpen, Trash2, CircleCheck, Clock, AlignLeft, Check, CalendarRange, Columns3, LayoutList,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { board } from '../lib/board';
import { events, lessons, addRecord, patchRecord, removeRecord, EVENT_KINDS, EVENT_COLORS } from '../lib/collections';
import { logTaught } from '../lib/students';
import { navigate, useRoute, Link } from '../lib/router';
import {
  dayKey, parseDay, todayKey, addDays, addMonths, startOfWeek, startOfDay, monthYear, weekdayShort, weekdayNarrow, weekdayLong,
  fmtTime, fmtHour, occurrences, timeValue, withTime, DAY, relDay, fmtDay,
} from '../lib/dates';
import { Topbar } from '../ui/Shell';
import { AvatarStack, Dialog, StudentPicker, Toggle, toast } from '../ui/kit';
import { toolByKey } from '../ui/tools';

const T = toolByKey.calendar;
export const KIND = {
  lesson: { label: 'Lesson', color: 'blue' },
  open: { label: 'Open slot', color: 'gray' },
  meeting: { label: 'Meeting', color: 'purple' },
  reminder: { label: 'Reminder', color: 'orange' },
  personal: { label: 'Personal', color: 'pink' },
  other: { label: 'Other', color: 'gray' },
};
const HOUR_PX = 48;
const isUrl = s => /^https?:\/\//i.test(s.trim());
const VIEWS = ['month', 'week', 'list'];
const VIEW_KEY = 'trt-cal-view';
const savedView = () => { try { const v = localStorage.getItem(VIEW_KEY); return VIEWS.includes(v) ? v : 'month'; } catch { return 'month'; } };
export const labelOf = o => o.title || (o.kind === 'open' ? 'Open slot' : 'Untitled');

/** Mark one occurrence of a lesson taught (or not). Marking it adds the lesson to each student's history. */
function setTaught(o, on) {
  if (!on) { patchRecord('events', o.id, r => ({ done: r.done.filter(d => d !== o.occ) })); return 0; }
  patchRecord('events', o.id, r => ({ done: r.done.includes(o.occ) ? r.done : [...r.done, o.occ] }));
  const plan = o.lessonId ? lessons.get().find(p => p.id === o.lessonId) : null;
  const n = logTaught({ studentIds: o.studentIds, date: o.occ, topic: plan?.title || o.title || 'Lesson', lessonId: o.lessonId || null });
  if (plan && plan.status !== 'taught' && o.repeat !== 'weekly') patchRecord('lessons', plan.id, { status: 'taught', date: plan.date || o.occ });
  return n;
}

/* ---------- create / edit dialog ---------- */
function blankDraft({ day, hour, lesson }) {
  const now = new Date();
  let start;
  if (hour != null) start = withTime(day, `${String(Math.floor(hour)).padStart(2, '0')}:${hour % 1 ? '30' : '00'}`);
  else if (day === todayKey()) { const d = new Date(now); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); start = d.getTime(); }
  else start = withTime(day, '09:00');
  const mins = lesson ? lesson.activities.reduce((n, a) => n + a.minutes, 0) || 60 : 60;
  return {
    id: null, title: lesson?.title || '', kind: 'lesson', color: 'blue', allDay: false,
    date: dayKey(start), from: timeValue(start), to: timeValue(start + mins * 60000),
    repeat: 'none', until: '', studentIds: lesson?.studentIds || [], lessonId: lesson?.id || '', location: '', notes: '', occ: null, seriesStart: null,
  };
}
function draftFrom(o) {
  return {
    id: o.id, title: o.title, kind: o.kind, color: o.color, allDay: o.allDay,
    date: o.occ, from: timeValue(o.start), to: timeValue(o.end),
    repeat: o.repeat, until: o.until, studentIds: o.studentIds, lessonId: o.lessonId || '', location: o.location, notes: o.notes,
    occ: o.occ, seriesStart: o.seriesStart ?? o.start,
  };
}

function EventDialog({ draft: initial, onClose }) {
  const [d, setD] = useState(initial);
  const kids = useStore(board).kids;
  const plans = useStore(lessons);
  const ev = useStore(events).find(e => e.id === d.id);
  const set = p => setD(x => ({ ...x, ...p }));
  const startMs = d.allDay ? parseDay(d.date || todayKey()).getTime() : withTime(d.date || todayKey(), d.from || '09:00');
  let endMs = d.allDay ? startMs : withTime(d.date || todayKey(), d.to || d.from || '10:00');
  if (endMs < startMs) endMs = startMs + 3600000;
  const badTime = !d.allDay && d.to && d.from && d.to <= d.from;
  const plan = plans.find(p => p.id === d.lessonId);
  const occDone = ev && d.occ && ev.done.includes(d.occ);
  const canTeach = d.kind === 'lesson' && d.id && d.occ && d.occ <= todayKey();

  const save = e => {
    e?.preventDefault();
    let start = startMs, end = endMs;
    if (d.id && d.repeat === 'weekly' && ev?.repeat === 'weekly' && d.seriesStart != null && d.occ) {
      // moving one occurrence of a weekly event moves the whole series by the same amount
      const occStart = startOfDay(parseDay(d.occ)).getTime() + (ev.start - startOfDay(new Date(ev.start)).getTime());
      const delta = startMs - occStart;
      start = ev.start + delta; end = start + (endMs - startMs);
    }
    // putting a student into an open slot books it: it becomes a lesson
    const booked = d.kind === 'open' && d.studentIds.length > 0;
    const fields = {
      title: d.title.trim() || (plan?.title ?? ''), kind: booked ? 'lesson' : d.kind,
      color: booked && d.color === KIND.open.color ? KIND.lesson.color : d.color, allDay: d.allDay, start, end,
      repeat: d.repeat, until: d.repeat === 'weekly' ? d.until : '', studentIds: d.studentIds, lessonId: d.lessonId || null,
      location: d.location.trim(), notes: d.notes,
    };
    if (d.id) { patchRecord('events', d.id, fields); toast(booked ? 'Slot booked as a lesson' : 'Event saved'); }
    else { addRecord('events', fields); toast(`Added to ${relDay(dayKey(start)) === 'Today' ? 'today' : fmtDay(dayKey(start))}`); }
    onClose();
  };
  const remove = () => {
    const copy = ev;
    removeRecord('events', d.id);
    toast(`Deleted “${labelOf(copy)}”${copy.repeat === 'weekly' ? ' (every week)' : ''}`, { undo: () => events.set(list => (list.some(x => x.id === copy.id) ? list : [copy, ...list])) });
    onClose();
  };
  const teach = () => {
    const n = setTaught({ ...ev, occ: d.occ, title: d.title, studentIds: d.studentIds, lessonId: d.lessonId || null }, true);
    toast(n ? `Marked taught · added to ${n} ${n === 1 ? 'student’s' : 'students’'} history` : 'Marked as taught');
    onClose();
  };

  return (
    <Dialog
      title={d.id ? 'Edit event' : 'New event'} onClose={onClose} width={560}
      footer={(
        <>
          {d.id && <button type="button" className="button ghost danger sm" onClick={remove}><Trash2 />{ev?.repeat === 'weekly' ? 'Delete series' : 'Delete'}</button>}
          {canTeach && (occDone
            ? <span className="pill lg tone-green"><CircleCheck /><span>Taught</span></span>
            : <button type="button" className="button sm" onClick={teach}><CircleCheck />Mark as taught</button>)}
          <span className="spacer" />
          <button type="button" className="button sm" onClick={onClose}>Cancel</button>
          <button type="submit" form="evForm" className="button primary sm" disabled={badTime}>{d.id ? 'Save' : 'Add event'}</button>
        </>
      )}
    >
      <form id="evForm" className="dialog-body ev-form" onSubmit={save}>
        <input className="bare ev-title" value={d.title} maxLength={200} placeholder={plan?.title || 'Add a title'} aria-label="Title" onChange={e => set({ title: e.target.value })} data-autofocus />
        <div className="seg" role="radiogroup" aria-label="Kind">
          {EVENT_KINDS.map(k => (
            <button key={k} type="button" role="radio" aria-checked={d.kind === k} className={`seg-btn tone-${KIND[k].color}`}
              onClick={() => set({ kind: k, color: d.color === KIND[d.kind].color ? KIND[k].color : d.color })}>
              <span className="dot" aria-hidden="true" />{KIND[k].label}
            </button>
          ))}
        </div>

        <div className="ev-row">
          <Clock className="ev-ic" aria-hidden="true" />
          <div className="ev-when">
            <input className="input" type="date" value={d.date} required aria-label="Date" onChange={e => set({ date: e.target.value })} />
            {!d.allDay && (
              <>
                <input className={'input' + (badTime ? ' invalid' : '')} type="time" value={d.from} aria-label="Start time" step="300"
                  onChange={e => { const f = e.target.value; const dur = withTime('2000-01-01', d.to) - withTime('2000-01-01', d.from); set({ from: f, to: dur > 0 ? timeValue(withTime(d.date || todayKey(), f) + dur) : d.to }); }} />
                <span className="muted" aria-hidden="true">–</span>
                <input className={'input' + (badTime ? ' invalid' : '')} type="time" value={d.to} aria-label="End time" step="300" onChange={e => set({ to: e.target.value })} />
              </>
            )}
            <label className="inline-toggle"><Toggle checked={d.allDay} onChange={v => set({ allDay: v })} label="All day" /><span>All day</span></label>
          </div>
        </div>
        {badTime && <p className="form-error">The end time is before the start time.</p>}

        <div className="ev-row">
          <Repeat className="ev-ic" aria-hidden="true" />
          <div className="ev-when">
            <select className="select" value={d.repeat} aria-label="Repeat" onChange={e => set({ repeat: e.target.value })}>
              <option value="none">Does not repeat</option>
              <option value="weekly">Every week on {weekdayLong(parseDay(d.date || todayKey())).split(',')[0]}</option>
            </select>
            {d.repeat === 'weekly' && (
              <label className="until"><span className="muted">until</span><input className="input" type="date" value={d.until} min={d.date} aria-label="Repeat until (optional)" onChange={e => set({ until: e.target.value })} /></label>
            )}
          </div>
        </div>

        <div className="ev-row">
          <Users className="ev-ic" aria-hidden="true" />
          <div className="ev-people"><StudentPicker all={kids} value={d.studentIds} onChange={ids => set({ studentIds: ids })} /></div>
        </div>

        <div className="ev-row">
          <BookOpen className="ev-ic" aria-hidden="true" />
          <div className="ev-when">
            <select className="select" value={d.lessonId} aria-label="Lesson plan" onChange={e => {
              const p = plans.find(x => x.id === e.target.value);
              set({ lessonId: e.target.value, ...(p && !d.studentIds.length ? { studentIds: p.studentIds } : {}) });
            }}>
              <option value="">No lesson plan</option>
              {plans.map(p => <option key={p.id} value={p.id}>{p.title || 'Untitled lesson'}{p.date ? ` · ${fmtDay(p.date)}` : ''}</option>)}
            </select>
            {plan && <Link className="button ghost sm" to={`/lessons/${plan.id}`} onClick={onClose}>Open plan</Link>}
          </div>
        </div>

        <div className="ev-row">
          <MapPin className="ev-ic" aria-hidden="true" />
          <input className="input" value={d.location} maxLength={300} placeholder="Room, Zoom or Meet link" aria-label="Location or link" onChange={e => set({ location: e.target.value })} />
        </div>
        <div className="ev-row top">
          <AlignLeft className="ev-ic" aria-hidden="true" />
          <textarea className="textarea" rows={2} maxLength={10000} value={d.notes} placeholder="Notes" aria-label="Notes" onChange={e => set({ notes: e.target.value })} />
        </div>
        <div className="ev-row">
          <span className="ev-ic" aria-hidden="true" />
          <div className="color-filter" role="radiogroup" aria-label="Color">
            {EVENT_COLORS.map(c => (
              <button key={c} type="button" role="radio" aria-checked={d.color === c} className={`cf-dot tone-${c}`} aria-label={c} title={c} onClick={() => set({ color: c })}>
                {d.color === c && <Check aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      </form>
    </Dialog>
  );
}

/* ---------- month view ---------- */
function MonthView({ cursor, occ, onPickDay, onNew, onOpen, selected }) {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = startOfWeek(first);
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
  const byDay = useMemo(() => {
    const m = new Map();
    for (const o of occ) {
      // multi-day events show on each day they cover
      const end = o.allDay ? o.end : Math.max(o.end - 1, o.start);
      for (let t = startOfDay(new Date(o.start)); t.getTime() <= end; t = addDays(t, 1)) {
        const k = dayKey(t); if (!m.has(k)) m.set(k, []); m.get(k).push(o);
        if (m.size > 60) break;
      }
    }
    return m;
  }, [occ]);
  const today = todayKey();
  const weeks = days[35].getMonth() !== cursor.getMonth() ? 5 : 6;
  return (
    <div className="month" role="grid" aria-label={monthYear(cursor)} style={{ '--weeks': weeks }}>
      <div className="m-head" role="row">
        {days.slice(0, 7).map(d => <span key={d} role="columnheader"><span className="wide-only">{weekdayShort(d)}</span><span className="narrow-only">{weekdayNarrow(d)}</span></span>)}
      </div>
      <div className="m-grid">
        {days.slice(0, weeks * 7).map(d => {
          const k = dayKey(d), list = byDay.get(k) || [];
          const out = d.getMonth() !== cursor.getMonth();
          return (
            <div key={k} role="gridcell" className={'m-cell' + (out ? ' out' : '') + (k === today ? ' today' : '') + (k === selected ? ' sel' : '')}
              onClick={e => { if (!e.target.closest('.m-ev, .m-add')) onPickDay(k); }}
              onDoubleClick={e => { if (!e.target.closest('.m-ev')) onNew(k); }}>
              <div className="m-top">
                <button type="button" className="m-num" onClick={() => onPickDay(k)} aria-label={`${weekdayLong(d)}${list.length ? `, ${list.length} ${list.length === 1 ? 'event' : 'events'}` : ''}`} aria-pressed={k === selected}>{d.getDate()}</button>
                <button type="button" className="m-add ibtn sm" aria-label={`New event on ${weekdayLong(d)}`} onClick={() => onNew(k)}><Plus /></button>
              </div>
              <div className="m-evs">
                {list.slice(0, 3).map(o => (
                  <button key={o.key + k} type="button" className={`m-ev tone-${o.color}${o.kind === 'open' ? ' open' : ''}` + (o.done.includes(o.occ) ? ' done' : '')} onClick={() => onOpen(o)} title={o.title}>
                    {!o.allDay && <span className="m-time">{fmtTime(o.start).replace(':00', '').replace(/\s/g, '').toLowerCase()}</span>}
                    <span className="m-title">{labelOf(o)}</span>
                  </button>
                ))}
                {list.length > 3 && <button type="button" className="m-more" onClick={() => onPickDay(k)}>{list.length - 3} more</button>}
              </div>
              {list.length > 0 && <span className="m-dots" aria-hidden="true">{list.slice(0, 4).map(o => <span key={o.key} className={`dot tone-${o.color}`} />)}</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- week view ---------- */
function layoutDay(list) {
  const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end);
  const out = []; let cluster = [], cols = [], clusterEnd = -1;
  const flush = () => { cluster.forEach(c => { c.n = cols.length; }); out.push(...cluster); cluster = []; cols = []; };
  for (const o of sorted) {
    const end = Math.max(o.end, o.start + 20 * 60000);
    if (cluster.length && o.start >= clusterEnd) { flush(); clusterEnd = -1; }
    let col = cols.findIndex(e => e <= o.start);
    if (col < 0) { col = cols.length; cols.push(end); } else cols[col] = end;
    cluster.push({ o, col }); clusterEnd = Math.max(clusterEnd, end);
  }
  flush();
  return out;
}
function WeekView({ cursor, occ, onNew, onOpen, selected, onPickDay }) {
  const start = startOfWeek(cursor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const scroller = useRef(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  const today = todayKey();
  const allDay = occ.filter(o => o.allDay || o.end - o.start >= DAY);
  const timed = occ.filter(o => !o.allDay && o.end - o.start < DAY);
  // open the week at the earliest event (or 8 AM), so the morning's lessons are in view
  const firstHour = Math.min(8, ...timed.map(o => new Date(o.start).getHours()));
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, firstHour - 0.5) * HOUR_PX;
  }, [dayKey(start)]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="week">
      <div className="w-head">
        <span className="w-gutter" />
        {days.map(d => {
          const k = dayKey(d);
          return (
            <button key={k} type="button" className={'w-day' + (k === today ? ' today' : '') + (k === selected ? ' sel' : '')} onClick={() => onPickDay(k)}>
              <span className="w-wd">{weekdayShort(d)}</span><span className="w-num">{d.getDate()}</span>
            </button>
          );
        })}
      </div>
      {allDay.length > 0 && (
        <div className="w-allday">
          <span className="w-gutter muted">All day</span>
          {days.map(d => {
            const k = dayKey(d), t0 = d.getTime(), t1 = t0 + DAY;
            return (
              <div key={k} className="w-ad-cell">
                {allDay.filter(o => o.start < t1 && Math.max(o.end, o.start + 1) > t0).map(o => (
                  <button key={o.key} type="button" className={`m-ev tone-${o.color}${o.kind === 'open' ? ' open' : ''}`} onClick={() => onOpen(o)}><span className="m-title">{labelOf(o)}</span></button>
                ))}
              </div>
            );
          })}
        </div>
      )}
      <div className="w-scroll" ref={scroller}>
        <div className="w-grid" style={{ height: 24 * HOUR_PX }}>
          <div className="w-hours" aria-hidden="true">
            {Array.from({ length: 24 }, (_, h) => <span key={h} style={{ top: h * HOUR_PX }}>{h ? fmtHour(h) : ''}</span>)}
          </div>
          {days.map(d => {
            const k = dayKey(d), t0 = d.getTime();
            const mine = layoutDay(timed.filter(o => o.start < t0 + DAY && o.end > t0));
            return (
              <div key={k} className={'w-col' + (k === today ? ' today' : '')}
                onClick={e => {
                  if (e.target !== e.currentTarget) return;
                  const y = e.nativeEvent.offsetY; onNew(k, Math.floor((y / HOUR_PX) * 2) / 2);
                }}>
                {mine.map(({ o, col, n }) => {
                  const s = Math.max(o.start, t0), en = Math.min(Math.max(o.end, o.start + 20 * 60000), t0 + DAY);
                  const top = ((s - t0) / 3600000) * HOUR_PX, h = Math.max(20, ((en - s) / 3600000) * HOUR_PX - 2);
                  return (
                    <button key={o.key} type="button" className={`w-ev tone-${o.color}${o.kind === 'open' ? ' open' : ''}` + (o.done.includes(o.occ) ? ' done' : '') + (h < 34 ? ' short' : h < 56 ? ' compact' : '')}
                      title={`${labelOf(o)} · ${fmtTime(o.start)} – ${fmtTime(o.end)}`}
                      style={{ top, height: h, left: `calc(${(col / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)` }} onClick={() => onOpen(o)}>
                      <span className="w-ev-title">{o.done.includes(o.occ) && <Check aria-hidden="true" />}{labelOf(o)}</span>
                      <span className="w-ev-time">{fmtTime(o.start)} – {fmtTime(o.end)}</span>
                    </button>
                  );
                })}
                {k === today && <span className="now-line" style={{ top: ((now - t0) / 3600000) * HOUR_PX }} aria-hidden="true" />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ---------- day agenda ---------- */
function DayAgenda({ day, occ, kids, onOpen, onNew, firstRun }) {
  const t0 = parseDay(day).getTime();
  const list = occ.filter(o => o.start < t0 + DAY && Math.max(o.end, o.start + 1) > t0);
  const byId = new Map(kids.map(k => [k.id, k]));
  return (
    <aside className="agenda-side" aria-label={`Agenda for ${weekdayLong(parseDay(day))}`}>
      <div className="as-head">
        <div>
          <h2>{relDay(day) === 'Today' || relDay(day) === 'Tomorrow' || relDay(day) === 'Yesterday' ? relDay(day) : weekdayShort(parseDay(day))}</h2>
          <p className="muted">{weekdayLong(parseDay(day))}</p>
        </div>
        <button type="button" className="ibtn" aria-label="New event on this day" onClick={() => onNew(day)}><Plus /></button>
      </div>
      {list.length ? (
        <ol className="as-list">
          {list.map(o => {
            const ks = o.studentIds.map(id => byId.get(id)).filter(Boolean);
            return (
              <li key={o.key}>
                <button type="button" className={`as-item tone-${o.color}${o.kind === 'open' ? ' open' : ''}`} onClick={() => onOpen(o)}>
                  <span className="as-time">{o.allDay ? 'All day' : <>{fmtTime(o.start)}<br /><span className="muted">{fmtTime(o.end)}</span></>}</span>
                  <span className="as-main">
                    <b>{o.done.includes(o.occ) && <CircleCheck className="as-done" aria-label="Taught" />}{labelOf(o)}</b>
                    <span className="as-meta">
                      <span className="pill"><span>{KIND[o.kind].label}</span></span>
                      {o.repeat === 'weekly' && <span className="muted"><Repeat aria-hidden="true" />Weekly</span>}
                      <AvatarStack kids={ks} max={4} />
                    </span>
                    {o.location && (isUrl(o.location)
                      ? <a className="as-loc" href={o.location.trim()} target="_blank" rel="noreferrer noopener" onClick={e => e.stopPropagation()}><MapPin aria-hidden="true" />Join link</a>
                      : <span className="as-loc"><MapPin aria-hidden="true" />{o.location}</span>)}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        firstRun ? (
          <div className="as-first">
            <p className="as-empty">Your calendar is empty. Add lessons with their students and lesson plan, parent meetings or reminders. Weekly classes repeat on their own.</p>
            <button type="button" className="button primary sm" onClick={() => onNew(day)}><Plus />Add your first event</button>
          </div>
        ) : (
          <p className="as-empty">Nothing planned. <button type="button" className="linkish" onClick={() => onNew(day)}>Add an event</button></p>
        )
      )}
    </aside>
  );
}

/* ---------- class list: one column per day, Monday to Sunday, each class as a row ---------- */
const MD = new Intl.DateTimeFormat(undefined, { month: 'numeric', day: 'numeric' });
const firstNames = ks => ks.map(k => k.name.split(/\s+/)[0]).join(', ');

/** How a day went: taught / total lessons, coloured by how many finished lessons were marked taught. */
function dayStatus(items, now) {
  const lessonsOf = items.filter(o => o.kind === 'lesson');
  const n = lessonsOf.length;
  const done = lessonsOf.filter(o => o.done.includes(o.occ)).length;
  const due = lessonsOf.filter(o => o.end <= now);
  if (!n) return { n, done, st: 'none' };
  if (!due.length) return { n, done, st: 'upcoming' };
  const ok = due.filter(o => o.done.includes(o.occ)).length / due.length;
  return { n, done, pct: Math.round((done / n) * 100), st: ok >= 0.9 ? 'good' : ok >= 0.6 ? 'part' : 'low' };
}
const ST_LABEL = { good: 'All taught', part: 'Some not marked yet', low: 'Most not marked yet', upcoming: 'Coming up', none: 'No classes' };

function ClassCard({ o, kids, plans, now, today }) {
  const ks = o.studentIds.map(id => kids.find(k => k.id === id)).filter(Boolean);
  const plan = o.lessonId ? plans.find(p => p.id === o.lessonId) : null;
  const time = o.allDay ? 'All day' : timeValue(o.start);
  const open = o.kind === 'open';
  const name = open ? (o.title || 'Open') : ks.length ? firstNames(ks) : labelOf(o);
  const taught = o.done.includes(o.occ);
  const state = taught ? 'taught' : o.end <= now ? 'due' : 'upcoming';
  const canMark = o.kind === 'lesson' && o.occ <= today;
  const stateText = taught ? 'Taught' : state === 'due' ? 'Not marked as taught' : 'Coming up';
  return (
    <li className={`cl-card tone-${o.color}` + (open ? ' open' : '') + (taught ? ' taught' : '')}>
      <button type="button" className="cl-main" data-open={o.key} title={`${time} · ${labelOf(o)}${ks.length ? ` · ${ks.map(k => k.name).join(', ')}` : ''}`}>
        <span className="cl-time">{time}</span>
        <span className="cl-name">{name}</span>
      </button>
      {plan && (
        <Link className="cl-plan" to={`/lessons/${plan.id}`} aria-label={`Lesson plan: ${plan.title || 'Untitled lesson'}`} title={plan.title || 'Lesson plan'}>
          <BookOpen aria-hidden="true" />
        </Link>
      )}
      {o.kind === 'lesson' && (canMark
        ? <button type="button" className={`cl-state ${state}`} data-mark={o.key} aria-pressed={taught} aria-label={taught ? `${name}: taught. Unmark` : `Mark ${name} as taught`} title={taught ? 'Taught (click to unmark)' : 'Mark as taught'} />
        : <span className={`cl-state ${state}`} role="img" aria-label={stateText} title={stateText} />)}
    </li>
  );
}

function ClassList({ cursor, occ, kids, plans, onOpen, onNew, onPickDay, selected }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  const start = startOfWeek(cursor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const today = todayKey();
  const byKey = new Map(occ.map(o => [o.key, o]));
  // one listener for every card: open the event, or tick it taught
  const onClick = e => {
    const mark = e.target.closest('[data-mark]');
    if (mark) {
      const o = byKey.get(mark.dataset.mark);
      if (!o) return;
      const on = !o.done.includes(o.occ);
      const n = setTaught(o, on);
      toast(on ? (n ? `Marked taught · added to ${n} ${n === 1 ? 'student’s' : 'students’'} history` : 'Marked as taught') : 'No longer marked as taught');
      return;
    }
    const card = e.target.closest('[data-open]');
    if (card) { const o = byKey.get(card.dataset.open); if (o) onOpen(o); }
  };
  return (
    <div className="clist" onClick={onClick}>
      {days.map(d => {
        const k = dayKey(d);
        const items = occ.filter(o => o.occ === k);
        const s = dayStatus(items, now);
        return (
          <section key={k} className={`cl-day st-${s.st}` + (k === today ? ' today' : '') + (k === selected ? ' sel' : '')} aria-label={weekdayLong(d)}>
            <header className="cl-head">
              <button type="button" className="cl-date" onClick={() => onPickDay(k)} aria-pressed={k === selected}>
                <span className="cl-wd">{weekdayShort(d)}</span>
                <span className="cl-md">{MD.format(d)}</span>
                <span className="cl-dot" role="img" aria-label={ST_LABEL[s.st]} title={ST_LABEL[s.st]} />
              </button>
              <span className="cl-ratio">
                {s.st === 'none' ? 'No classes' : s.st === 'upcoming' ? `${s.n} ${s.n === 1 ? 'class' : 'classes'}` : `${s.done}/${s.n} (${s.pct}%)`}
              </span>
              <button type="button" className="ibtn sm cl-add" aria-label={`New event on ${weekdayLong(d)}`} title="New event" onClick={() => onNew(k)}><Plus /></button>
            </header>
            {items.length ? (
              <ol className="cl-items">
                {items.map(o => <ClassCard key={o.key} o={o} kids={kids} plans={plans} now={now} today={today} />)}
              </ol>
            ) : (
              <button type="button" className="cl-free" onClick={() => onNew(k)}><Plus aria-hidden="true" />Add</button>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* ---------- page ---------- */
export default function CalendarPage() {
  const r = useRoute();
  const list = useStore(events);
  const kids = useStore(board).kids;
  const plans = useStore(lessons);
  const qDay = r.query.get('d');
  const [day, setDay] = useState(() => (qDay && /^\d{4}-\d{2}-\d{2}$/.test(qDay) ? qDay : todayKey()));
  const [view, setViewState] = useState(() => (VIEWS.includes(r.query.get('v')) ? r.query.get('v') : savedView()));
  const setView = v => { setViewState(v); try { localStorage.setItem(VIEW_KEY, v); } catch { /* private mode */ } };
  const teacher = useStore(board).teacherName || 'Rosh';
  const [draft, setDraft] = useState(null);
  useEffect(() => { document.title = 'Scheduler · Teacher Rosh Tools'; }, []);
  useEffect(() => { if (qDay && /^\d{4}-\d{2}-\d{2}$/.test(qDay)) setDay(qDay); }, [qDay]);

  // ?new=1 (from Home, a lesson plan, or the command palette) opens a fresh event once
  useEffect(() => {
    if (!r.query.get('new')) return;
    const lesson = plans.find(p => p.id === r.query.get('lesson'));
    setDraft(blankDraft({ day: qDay && /^\d{4}-\d{2}-\d{2}$/.test(qDay) ? qDay : todayKey(), lesson }));
    navigate(`/calendar${qDay ? `?d=${qDay}` : ''}`, { replace: true, keepScroll: true });
  }, [r.query.get('new')]); // eslint-disable-line react-hooks/exhaustive-deps

  const cursor = parseDay(day);
  const range = view === 'month'
    ? [startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1)).getTime(), addDays(startOfWeek(new Date(cursor.getFullYear(), cursor.getMonth(), 1)), 42).getTime()]
    : [startOfWeek(cursor).getTime(), addDays(startOfWeek(cursor), 7).getTime()];
  const occ = useMemo(() => occurrences(list, range[0], range[1]), [list, range[0], range[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  // this week's open slots (free) and lessons (booked), as on the teacher's booking platform
  const weekOcc = view === 'month' ? occurrences(list, startOfWeek(cursor).getTime(), addDays(startOfWeek(cursor), 7).getTime()) : occ;
  const free = weekOcc.filter(o => o.kind === 'open').length;
  const booked = weekOcc.filter(o => o.kind === 'lesson').length;

  const step = n => setDay(dayKey(view === 'month' ? addMonths(cursor, n) : addDays(cursor, 7 * n)));
  const onNew = (k, hour) => setDraft(blankDraft({ day: k, hour }));
  const onOpen = o => setDraft(draftFrom(o));
  const title = view === 'month' ? monthYear(cursor) : (() => {
    const a = startOfWeek(cursor), b = addDays(a, 6);
    return a.getMonth() === b.getMonth() ? monthYear(a) : `${fmtDay(dayKey(a))} – ${fmtDay(dayKey(b))}`;
  })();

  useEffect(() => {
    const key = e => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (draft || e.ctrlKey || e.metaKey || e.altKey || tag === 'input' || tag === 'textarea' || tag === 'select' || document.querySelector('.dialog-backdrop, .qnote')) return;
      if (e.key === 't' || e.key === 'T') { setDay(todayKey()); e.preventDefault(); }
      else if (e.key === 'm' || e.key === 'M') setView('month');
      else if (e.key === 'w' || e.key === 'W') setView('week');
      else if (e.key === 'l' || e.key === 'L') setView('list');
      else if (e.key === 'c' || e.key === 'C') { e.preventDefault(); onNew(day); }
      else if (e.key === 'ArrowLeft' && !e.target.closest('.m-grid')) step(-1);
      else if (e.key === 'ArrowRight' && !e.target.closest('.m-grid')) step(1);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });

  return (
    <>
      <Topbar crumbs={[{ label: T.label, Icon: T.Icon, tone: T.tone }]} />
      <div className="page wide cal-page">
        <header className={`page-head compact tone-${T.tone}`}>
          <div className="page-icon"><T.Icon aria-hidden="true" /></div>
          <div>
            <h1 className="page-title">Scheduler</h1>
            <p className="page-sub">Lessons, open slots, meetings and reminders. <kbd className="kbd">C</kbd> new event · <kbd className="kbd">T</kbd> today · <kbd className="kbd">L</kbd> class list</p>
          </div>
        </header>
        <div className="toolbar cal-bar">
          <button type="button" className="button sm" onClick={() => setDay(todayKey())}>Today</button>
          <button type="button" className="ibtn" aria-label={view === 'month' ? 'Previous month' : 'Previous week'} onClick={() => step(-1)}><ChevronLeft /></button>
          <button type="button" className="ibtn" aria-label={view === 'month' ? 'Next month' : 'Next week'} onClick={() => step(1)}><ChevronRight /></button>
          <h2 className="cal-title" aria-live="polite">{title}</h2>
          <span className="spacer" />
          <div className="views" role="tablist" aria-label="Calendar view">
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'month'} onClick={() => setView('month')} title="Month (M)"><CalendarRange />Month</button>
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'week'} onClick={() => setView('week')} title="Week with hours (W)"><Columns3 />Week</button>
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'list'} onClick={() => setView('list')} title="Class list, Monday to Sunday (L)"><LayoutList />Class list</button>
          </div>
          <span className="cal-stats" aria-label={`This week: ${free} free, ${booked} booked`}>
            <span className="cs-teacher">T.{teacher}</span>
            <span className="cs-chip">Free {free}</span>
            <span className="cs-chip booked">Booked {booked}</span>
          </span>
          <button type="button" className="button primary sm" onClick={() => onNew(day)}><Plus />New event</button>
        </div>
        {view === 'list' ? (
          <ClassList cursor={cursor} occ={occ} kids={kids} plans={plans} selected={day} onPickDay={setDay} onNew={onNew} onOpen={onOpen} />
        ) : (
          <div className={'cal-layout' + (view === 'week' ? ' is-week' : '')}>
            <div className="cal-main">
              {view === 'month'
                ? <MonthView cursor={cursor} occ={occ} selected={day} onPickDay={setDay} onNew={onNew} onOpen={onOpen} />
                : <WeekView cursor={cursor} occ={occ} selected={day} onPickDay={setDay} onNew={onNew} onOpen={onOpen} />}
            </div>
            <DayAgenda day={day} occ={occurrences(list, parseDay(day).getTime() - DAY, parseDay(day).getTime() + DAY)} kids={kids} onOpen={onOpen} onNew={onNew} firstRun={!list.length} />
          </div>
        )}
      </div>
      {draft && <EventDialog key={draft.id || 'new'} draft={draft} onClose={() => setDraft(null)} />}
    </>
  );
}
