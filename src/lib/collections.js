import { createStore } from './store';
import { supabase } from './supabase';
import { setSync, isDay } from './board';
import { stable } from './stable';
import { uid, isUuid } from './constants';

/**
 * Notes, lesson plans and calendar events. Each lives in its own store as an array of records,
 * is saved to this browser (guest) or to its own Postgres table (signed in), and syncs the same way the board does:
 * after a change, upsert the rows that changed and delete the rows that are gone, retrying with backoff.
 */
export const notes = createStore([]);
export const lessons = createStore([]);
export const events = createStore([]);

export const NOTE_COLORS = ['yellow', 'blue', 'green', 'pink', 'purple', 'orange', 'gray'];
export const LESSON_STATUS = ['draft', 'ready', 'taught'];
export const EVENT_KINDS = ['lesson', 'open', 'meeting', 'reminder', 'personal', 'other'];
export const EVENT_COLORS = ['blue', 'green', 'purple', 'orange', 'pink', 'red', 'yellow', 'gray', 'brown'];

const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
const ms = v => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
const ids = (v, max = 60) => (Array.isArray(v) ? [...new Set(v.filter(isUuid))].slice(0, max) : []);
const pick = (v, allowed, dflt) => (allowed.includes(v) ? v : dflt);

/* ---------- record shapes ---------- */
export function cleanNote(r) {
  const now = Date.now();
  const src = r.source && typeof r.source === 'object' && typeof r.source.path === 'string'
    ? { label: str(r.source.label, 80), path: str(r.source.path, 100) } : null;
  return {
    id: isUuid(r.id) ? r.id : uid(),
    title: str(r.title, 200), body: str(r.body, 50000), color: pick(r.color, NOTE_COLORS, 'yellow'),
    pinned: !!r.pinned, source: src,
    createdAt: ms(r.createdAt) || now, editedAt: ms(r.editedAt) || ms(r.createdAt) || now,
  };
}
export function cleanLesson(r) {
  const now = Date.now();
  return {
    id: isUuid(r.id) ? r.id : uid(),
    title: str(r.title, 200), status: pick(r.status, LESSON_STATUS, 'draft'), date: isDay(r.date) ? r.date : '',
    level: str(r.level, 40), studentIds: ids(r.studentIds),
    objectives: str(r.objectives, 10000),
    vocab: (Array.isArray(r.vocab) ? r.vocab : []).filter(w => typeof w === 'string' && w.trim()).map(w => w.trim().slice(0, 60)).slice(0, 80),
    materials: str(r.materials, 10000),
    activities: (Array.isArray(r.activities) ? r.activities : []).filter(a => a && typeof a === 'object').slice(0, 40).map(a => ({
      id: String(a.id || uid()), title: str(a.title, 120), minutes: Math.max(0, Math.min(240, parseInt(a.minutes, 10) || 0)), notes: str(a.notes, 2000),
    })),
    homework: str(r.homework, 10000), reflection: str(r.reflection, 10000),
    createdAt: ms(r.createdAt) || now, editedAt: ms(r.editedAt) || ms(r.createdAt) || now,
  };
}
export function cleanEvent(r) {
  const start = ms(r.start) || Date.now();
  return {
    id: isUuid(r.id) ? r.id : uid(),
    title: str(r.title, 200), kind: pick(r.kind, EVENT_KINDS, 'lesson'), color: pick(r.color, EVENT_COLORS, 'blue'),
    start, end: Math.max(start, ms(r.end) || start + 3600000), allDay: !!r.allDay,
    repeat: r.repeat === 'weekly' ? 'weekly' : 'none', until: isDay(r.until) ? r.until : '',
    studentIds: ids(r.studentIds), lessonId: isUuid(r.lessonId) ? r.lessonId : null,
    location: str(r.location, 300), notes: str(r.notes, 10000),
    done: (Array.isArray(r.done) ? r.done : []).filter(isDay).slice(-400),
    editedAt: ms(r.editedAt) || Date.now(),
  };
}

/* ---------- table mappings: record <-> row ---------- */
const DEFS = {
  notes: {
    store: notes, table: 'notes', guestKey: 'trt-notes-v1', clean: cleanNote,
    cols: 'id, user_id, title, body, color, pinned, source, created_ms, edited_ms',
    toRow: (u, n) => ({ id: n.id, user_id: u, title: n.title, body: n.body, color: n.color, pinned: n.pinned, source: n.source, created_ms: n.createdAt, edited_ms: n.editedAt }),
    fromRow: r => ({ id: r.id, title: r.title, body: r.body, color: r.color, pinned: r.pinned, source: r.source, createdAt: r.created_ms, editedAt: r.edited_ms }),
  },
  lessons: {
    store: lessons, table: 'lessons', guestKey: 'trt-lessons-v1', clean: cleanLesson,
    cols: 'id, user_id, title, status, date, level, student_ids, objectives, vocab, materials, activities, homework, reflection, created_ms, edited_ms',
    toRow: (u, l) => ({
      id: l.id, user_id: u, title: l.title, status: l.status, date: l.date || null, level: l.level, student_ids: l.studentIds,
      objectives: l.objectives, vocab: l.vocab, materials: l.materials, activities: l.activities, homework: l.homework, reflection: l.reflection,
      created_ms: l.createdAt, edited_ms: l.editedAt,
    }),
    fromRow: r => ({
      id: r.id, title: r.title, status: r.status, date: r.date, level: r.level, studentIds: r.student_ids, objectives: r.objectives,
      vocab: r.vocab, materials: r.materials, activities: r.activities, homework: r.homework, reflection: r.reflection,
      createdAt: r.created_ms, editedAt: r.edited_ms,
    }),
  },
  events: {
    store: events, table: 'events', guestKey: 'trt-events-v1', clean: cleanEvent,
    cols: 'id, user_id, title, kind, color, starts_ms, ends_ms, all_day, repeat, repeat_until, student_ids, lesson_id, location, notes, done, edited_ms',
    toRow: (u, e) => ({
      id: e.id, user_id: u, title: e.title, kind: e.kind, color: e.color, starts_ms: e.start, ends_ms: e.end, all_day: e.allDay,
      repeat: e.repeat, repeat_until: e.until || null, student_ids: e.studentIds, lesson_id: e.lessonId, location: e.location,
      notes: e.notes, done: e.done, edited_ms: e.editedAt,
    }),
    fromRow: r => ({
      id: r.id, title: r.title, kind: r.kind, color: r.color, start: r.starts_ms, end: r.ends_ms, allDay: r.all_day,
      repeat: r.repeat, until: r.repeat_until, studentIds: r.student_ids, lessonId: r.lesson_id, location: r.location,
      notes: r.notes, done: r.done, editedAt: r.edited_ms,
    }),
  },
};
const ALL = Object.entries(DEFS);

/* ---------- edits ---------- */
const stamp = rec => ({ ...rec, editedAt: Date.now() });
export function addRecord(kind, fields = {}) {
  const def = DEFS[kind];
  const rec = def.clean({ ...fields, id: uid(), createdAt: Date.now(), editedAt: Date.now() });
  def.store.set(list => [rec, ...list]);
  return rec;
}
export function patchRecord(kind, id, patch) {
  const def = DEFS[kind];
  def.store.set(list => list.map(r => (r.id === id ? def.clean(stamp({ ...r, ...(typeof patch === 'function' ? patch(r) : patch) })) : r)));
}
export function removeRecord(kind, id) {
  DEFS[kind].store.set(list => list.filter(r => r.id !== id));
}
/** Drop a deleted student or lesson from every record that points at it. */
export function forgetStudent(studentId) {
  for (const kind of ['lessons', 'events']) {
    DEFS[kind].store.set(list => list.map(r => (r.studentIds.includes(studentId) ? { ...r, studentIds: r.studentIds.filter(x => x !== studentId) } : r)));
  }
}
export function forgetLesson(lessonId) {
  events.set(list => list.map(e => (e.lessonId === lessonId ? { ...e, lessonId: null } : e)));
}

/* ---------- guest mode ---------- */
function readGuest(def) {
  try {
    const raw = localStorage.getItem(def.guestKey);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter(x => x && typeof x === 'object').map(def.clean) : [];
  } catch { return []; }
}
export function loadGuestCollections() {
  for (const [, def] of ALL) def.store.set(readGuest(def));
}
export function startGuestCollections() {
  const stops = ALL.map(([, def]) => {
    let t = 0;
    const write = () => { try { localStorage.setItem(def.guestKey, JSON.stringify(def.store.get())); } catch { /* storage full or blocked */ } };
    const unsub = def.store.subscribe(() => { clearTimeout(t); t = setTimeout(write, 250); });
    return () => { unsub(); clearTimeout(t); write(); };
  });
  return () => stops.forEach(s => s());
}

/* ---------- signed in ---------- */
/** Load all three tables. A table that is still empty takes this browser's guest records (they move into the account). */
export async function loadCloudCollections(user) {
  const results = await Promise.all(ALL.map(([, def]) => supabase.from(def.table).select(def.cols).eq('user_id', user.id)));
  return ALL.map(([kind, def], i) => {
    const { data, error } = results[i];
    if (error) throw error;
    if (!data.length) {
      const guest = readGuest(def);
      return { kind, list: guest, base: new Map(), adopted: guest.length > 0 };
    }
    return {
      kind,
      list: data.map(r => def.clean(def.fromRow(r))),
      base: new Map(data.map(r => [r.id, stable(r)])),
      adopted: false,
    };
  });
}

export function startCloudCollections(user, loaded) {
  const syncs = loaded.map(({ kind, list, base, adopted }) => {
    const def = DEFS[kind];
    def.store.set(list);
    return startListSync({ part: kind, def, userId: user.id, base, onSaved: adopted ? () => { try { localStorage.removeItem(def.guestKey); } catch { /* ignore */ } } : null });
  });
  return {
    flush: () => Promise.all(syncs.map(s => s.flush())).then(r => r.every(Boolean)),
    stop: () => syncs.forEach(s => s.stop()),
  };
}

function startListSync({ part, def, userId, base, onSaved }) {
  let timer = 0, running = false, again = false, stopped = false, delay = 1500, lastError = null, firstSaved = false;
  const status = () => setSync(lastError ? 'error' : timer || running ? 'saving' : 'saved', part);
  const schedule = t => { if (stopped) return; clearTimeout(timer); timer = setTimeout(run, t); status(); };

  async function run() {
    if (stopped) return;
    if (running) { again = true; return; }
    clearTimeout(timer); timer = 0; running = true; status();
    try {
      const rows = def.store.get().map(r => def.toRow(userId, r));
      const up = rows.filter(r => base.get(r.id) !== stable(r));
      const keep = new Set(rows.map(r => r.id));
      const del = [...base.keys()].filter(id => !keep.has(id));
      if (up.length) {
        const { error } = await supabase.from(def.table).upsert(up); if (error) throw error;
        up.forEach(r => base.set(r.id, stable(r)));
      }
      if (del.length) {
        const { error } = await supabase.from(def.table).delete().in('id', del); if (error) throw error;
        del.forEach(id => base.delete(id));
      }
      lastError = null; delay = 1500;
      if (!firstSaved) { firstSaved = true; onSaved?.(); }
    } catch (e) {
      console.warn(`[tools] saving ${part} failed, will retry`, e);
      lastError = e;
      timer = setTimeout(run, delay); delay = Math.min(delay * 2, 30000);
    } finally {
      running = false;
      if (again && !stopped) { again = false; run(); } else status();
    }
  }

  const unsub = def.store.subscribe(() => schedule(600));
  const onHide = () => { if (document.visibilityState === 'hidden' && timer) run(); };
  const onOnline = () => { if (lastError) run(); };
  const onLeave = e => { if (lastError || timer || running) { e.preventDefault(); e.returnValue = ''; } };
  document.addEventListener('visibilitychange', onHide);
  addEventListener('online', onOnline);
  addEventListener('beforeunload', onLeave);
  schedule(0);

  return {
    async flush() {
      for (let i = 0; i < 20; i++) {
        if (!timer && !running) return !lastError;
        if (timer) run();
        await new Promise(r => setTimeout(r, 150));
      }
      return false;
    },
    stop() {
      stopped = true; unsub(); clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
      removeEventListener('online', onOnline);
      removeEventListener('beforeunload', onLeave);
      setSync('idle', part);
    },
  };
}
