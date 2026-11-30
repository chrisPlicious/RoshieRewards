import { board, update, updateKid, newKid, setOnBoard, onBoardCount, LIMITS } from './board';
import { events, forgetStudent } from './collections';
import { MAX_KIDS, MAX_STUDENTS, KID_PAINTS, NAME_MAX, uid } from './constants';
import { todayKey, occurrences, DAY } from './dates';

/** The student list is the board's kids; these helpers keep the student-facing edits in one place. */
export const students = () => board.get()?.kids || [];
export const studentById = id => students().find(k => k.id === id) || null;

export function addStudent({ name = '', ...fields } = {}) {
  const s = board.get();
  if (s.kids.length >= MAX_STUDENTS) return null;
  const used = new Set(s.kids.map(k => k.color));
  const color = KID_PAINTS.find(c => !used.has(c)) || KID_PAINTS[s.kids.length % KID_PAINTS.length];
  // a name is required (1-24 chars in the database), so a blank new student starts as "New student"
  const kid = newKid(name.trim().slice(0, NAME_MAX) || 'New student', s.kids.length, { color, onBoard: false, ...fields });
  update(d => { d.kids.push(kid); });
  return kid;
}
export function patchStudent(id, patch) {
  updateKid(id, k => { Object.assign(k, typeof patch === 'function' ? patch(k) : patch); });
}
export function deleteStudent(id) {
  update(d => { d.kids = d.kids.filter(k => k.id !== id); if (d.active === id) d.active = null; });
  forgetStudent(id);
}
export { setOnBoard, onBoardCount, MAX_KIDS };

/* ---------- goals ---------- */
export function addGoal(id, text) {
  const t = text.trim().slice(0, LIMITS.goalText);
  if (!t) return;
  patchStudent(id, k => ({ goals: [...k.goals, { id: uid(), text: t, done: false }].slice(0, LIMITS.goals) }));
}
export const toggleGoal = (id, gid) => patchStudent(id, k => ({ goals: k.goals.map(g => (g.id === gid ? { ...g, done: !g.done } : g)) }));
export const renameGoal = (id, gid, text) => patchStudent(id, k => ({ goals: k.goals.map(g => (g.id === gid ? { ...g, text: text.slice(0, LIMITS.goalText) } : g)) }));
export const removeGoal = (id, gid) => patchStudent(id, k => ({ goals: k.goals.filter(g => g.id !== gid) }));

/* ---------- lesson history ---------- */
const byDateDesc = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0);
export function addHistory(id, entry) {
  const e = {
    id: uid(), date: entry.date || todayKey(), topic: (entry.topic || '').slice(0, LIMITS.topic),
    comment: (entry.comment || '').slice(0, LIMITS.comment), lessonId: entry.lessonId || null,
  };
  patchStudent(id, k => ({ history: [e, ...k.history].sort(byDateDesc).slice(0, LIMITS.history) }));
  return e;
}
export const patchHistory = (id, hid, patch) => patchStudent(id, k => ({
  history: k.history.map(h => (h.id === hid ? { ...h, ...patch, topic: (patch.topic ?? h.topic).slice(0, LIMITS.topic), comment: (patch.comment ?? h.comment).slice(0, LIMITS.comment) } : h)).sort(byDateDesc),
}));
export const removeHistory = (id, hid) => patchStudent(id, k => ({ history: k.history.filter(h => h.id !== hid) }));

/**
 * "Mark as taught" from the calendar or a lesson plan: one history entry per student,
 * skipping students who already have this lesson (or this topic) on that day.
 */
export function logTaught({ studentIds, date, topic, lessonId = null, comment = '' }) {
  let added = 0;
  for (const sid of studentIds) {
    const k = studentById(sid);
    if (!k) continue;
    const dup = k.history.some(h => h.date === date && (lessonId ? h.lessonId === lessonId : h.topic === topic));
    if (dup) continue;
    addHistory(sid, { date, topic, lessonId, comment });
    added++;
  }
  return added;
}

/* ---------- derived ---------- */
export const goalStats = k => ({ done: k.goals.filter(g => g.done).length, total: k.goals.length });
export const lastLesson = k => k.history[0] || null;
/** The student's next calendar event in the coming 60 days. */
export function nextEventFor(k, list = events.get()) {
  const now = Date.now();
  return occurrences(list.filter(e => e.studentIds.includes(k.id)), now, now + 60 * DAY).find(o => o.end > now) || null;
}
export const initials = name => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
};
