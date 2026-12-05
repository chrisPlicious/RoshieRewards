import { createStore } from './store';
import {
  PAINTS, STARTER, STARTER_BOX, OLD_STARTER_BOX, FIRST_TOY_BOX, TOYS, TOY_KEYS, GAMES, KID_PAINTS, PAINT_KEYS, ICON_KEYS, cleanIcon,
  MAX_KIDS, MAX_STUDENTS, MAX_PRIZES, MIN_PRIZES, NAME_MAX, clamp, uid, isUuid,
} from './constants';
import { dayKey, todayKey } from './dates';

/**
 * The teacher's workspace core: every student (the Rewards board shows the ones with onBoard), the prize wheel, the mystery box and settings.
 * { kids:[Student], prizes:[Prize], boxPrizes:[Prize], game, perSpin, free, sound, active, teacherName }
 * Prize: {id,name,icon,color,img,imagePath}. `prizes` are on the wheel, `boxPrizes` hide in the mystery box.
 * `game` is the reward system last picked before class: 'wheel' (stars win spins) or 'box' (no stars, just open it); 'both' = not picked yet.
 * Student: { id,name,color,stars,spent,won, onBoard, level,birthday,guardian,contact,about, goals,history,wins,starDays, lifeStars,lifeWon }
 * `stars/spent/won` belong to the current lesson (cleared by "New lesson"); `life*`, `wins` and `starDays` are kept for progress.
 * `img` is what we display (a data: URL for a fresh photo, or a signed URL from cloud storage);
 * `imagePath` is the photo's location in Supabase Storage once uploaded (cloud mode only).
 */
export const board = createStore(null);

/** Screen-level notes: drawer message + overall save status ('idle' | 'saving' | 'saved' | 'error'). */
export const ui = createStore({ note: null, sync: 'idle' });
export const setNote = (msg, warn = false) => ui.set(u => ({ ...u, note: msg ? { msg, warn } : null }));

/** Each synced part (board, notes, lessons, events) reports here; the app shows one combined status. */
const syncParts = new Map();
export function setSync(sync, part = 'board') {
  if (sync === 'idle') syncParts.delete(part); else syncParts.set(part, sync);
  const v = [...syncParts.values()];
  const all = !v.length ? 'idle' : v.includes('error') ? 'error' : v.includes('saving') ? 'saving' : 'saved';
  ui.set(u => (u.sync === all ? u : { ...u, sync: all }));
}

/** Mutate a shallow copy of the board (kids and prizes are copied too), then publish it. */
export function update(fn) {
  board.set(s => {
    if (!s) return s;
    const d = { ...s, kids: s.kids.map(k => ({ ...k })), prizes: s.prizes.map(p => ({ ...p })), boxPrizes: s.boxPrizes.map(p => ({ ...p })) };
    fn(d);
    return d;
  });
}
/** A prize by id, from the wheel or the box (ids are unique across both). */
export const findPrize = (s, id) => s.prizes.find(p => p.id === id) || s.boxPrizes.find(p => p.id === id);
/** Change one student by id. */
export function updateKid(id, fn) {
  update(d => { const k = d.kids.find(x => x.id === id); if (k) fn(k, d); });
}

/** The Rewards board sees only the students who are on it, in roster order. Cached so React sees a stable object. */
const views = new WeakMap();
export function boardView(s) {
  if (!s) return s;
  let v = views.get(s);
  if (!v) { v = { ...s, kids: s.kids.filter(k => k.onBoard) }; views.set(s, v); }
  return v;
}

export function starterPrizes() {
  return STARTER.map(p => ({ ...p, id: uid(), img: null, imagePath: null }));
}
export function starterBoxPrizes() {
  return STARTER_BOX.map(p => ({ ...p, id: uid(), img: null, imagePath: null }));
}
/**
 * Bring an untouched starter box up to today's twelve 3D toys:
 * the first starter list (stickers and activities) becomes the toys, keeping its ids so cloud mode saves small row updates;
 * a box with exactly the first six toys gets the newer six added. Anything the teacher changed stays as it is.
 */
export function upgradeBoxPrizes(list) {
  const same = (ref, match) => list.length === ref.length && list.every((p, i) => !p.img && !p.imagePath && match(p, ref[i]));
  const more = () => STARTER_BOX.slice(list.length).map(p => ({ ...p, id: uid(), img: null, imagePath: null }));
  if (same(OLD_STARTER_BOX, (p, [name, icon]) => p.name === name && p.icon === icon)) {
    return [...list.map((p, i) => ({ ...p, ...STARTER_BOX[i] })), ...more()];
  }
  if (same(FIRST_TOY_BOX, (p, t) => p.name === t.name && p.icon === t.icon)) return [...list, ...more()];
  return list;
}
export const cleanGame = v => (GAMES.includes(v) ? v : 'both');
export function newKid(name, i, extra = {}) {
  return {
    id: uid(), name, color: KID_PAINTS[i % KID_PAINTS.length], stars: 0, spent: 0, won: 0,
    onBoard: true, level: '', birthday: '', guardian: '', contact: '', about: '',
    goals: [], history: [], wins: [], starDays: {}, lifeStars: 0, lifeWon: 0,
    ...extra,
  };
}
export function defaults() {
  return { kids: [], prizes: starterPrizes(), boxPrizes: starterBoxPrizes(), game: 'both', perSpin: 5, free: false, sound: true, active: null, teacherName: '' };
}

/* ---------- cleaning data from storage (guest localStorage and Postgres rows share this) ---------- */
const str = (v, max) => (typeof v === 'string' ? v : '').slice(0, max);
const int0 = v => Math.max(0, parseInt(v, 10) || 0);
export const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);

export const LIMITS = { goals: 100, goalText: 200, history: 200, topic: 200, comment: 1000, wins: 40, starDays: 120, about: 4000 };

export function cleanKid(r, i) {
  const stars = int0(r.stars), won = int0(r.won);
  const days = {};
  if (r.starDays && typeof r.starDays === 'object' && !Array.isArray(r.starDays)) {
    Object.keys(r.starDays).filter(isDay).sort().slice(-LIMITS.starDays).forEach(k => { const n = int0(r.starDays[k]); if (n) days[k] = n; });
  }
  return {
    id: String(r.id || uid()),
    name: str(r.name, NAME_MAX) || `Student ${i + 1}`,
    color: PAINTS[r.color] ? r.color : KID_PAINTS[i % KID_PAINTS.length],
    stars, spent: int0(r.spent), won,
    onBoard: r.onBoard !== false,
    level: str(r.level, 40), birthday: isDay(r.birthday) ? r.birthday : '',
    guardian: str(r.guardian, 80), contact: str(r.contact, 120), about: str(r.about, LIMITS.about),
    goals: list(r.goals, LIMITS.goals).filter(g => g && typeof g.text === 'string')
      .map(g => ({ id: String(g.id || uid()), text: g.text.slice(0, LIMITS.goalText), done: !!g.done })),
    history: list(r.history, LIMITS.history).filter(h => h && isDay(h.date))
      .map(h => ({ id: String(h.id || uid()), date: h.date, topic: str(h.topic, LIMITS.topic), comment: str(h.comment, LIMITS.comment), lessonId: isUuid(h.lessonId) ? h.lessonId : null })),
    wins: list(r.wins, LIMITS.wins).filter(w => w && typeof w.prize === 'string')
      .map(w => ({ prize: w.prize.slice(0, NAME_MAX), at: Math.max(0, Number(w.at) || 0) })),
    starDays: days,
    lifeStars: Math.max(stars, int0(r.lifeStars)), lifeWon: Math.max(won, int0(r.lifeWon)),
  };
}

/* ---------- derived ---------- */
export const spinsLeft = (s, k) => (s.free ? Infinity : Math.max(0, Math.floor(k.stars / s.perSpin) - k.spent));
export const needFor = (s, k) => Math.max(1, (k.spent + 1) * s.perSpin - k.stars);
export const canUndo = (s, k) => k.stars > (s.free ? 0 : k.spent * s.perSpin);
export const canSpin = (s, k) => !!k && spinsLeft(s, k) > 0 && s.prizes.length >= MIN_PRIZES;
export function railOf(s, k) {
  const n = s.free ? 10 : s.perSpin;
  let filled = k.stars % n;
  if (s.free && k.stars > 0 && filled === 0) filled = n;
  return { n, filled };
}
/** Index of the active kid among the kids in `s` (pass the board view). */
export function activeIndex(s) {
  let i = s.kids.findIndex(k => k.id === s.active);
  if (i < 0) i = s.kids.findIndex(k => spinsLeft(s, k) > 0);
  return i < 0 ? 0 : i;
}
export const kidVars = k => {
  const p = PAINTS[k.color];
  return { '--kid': p.c, '--kid-lo': p.lo, '--kid-t': p.t };
};
export const onBoardCount = s => s.kids.reduce((n, k) => n + (k.onBoard ? 1 : 0), 0);

/* ---------- board edits shared by the drawer and the lanes ---------- */
function freshKidColor(s) {
  const used = new Set(s.kids.filter(k => k.onBoard).map(k => k.color));
  return KID_PAINTS.find(c => !used.has(c)) || KID_PAINTS[s.kids.length % KID_PAINTS.length];
}
/** A brand-new student, straight onto the board. */
export function addKid() {
  const s = board.get();
  if (onBoardCount(s) >= MAX_KIDS || s.kids.length >= MAX_STUDENTS) return null;
  const kid = newKid(`Kid ${onBoardCount(s) + 1}`, s.kids.length, { color: freshKidColor(s) });
  update(d => { d.kids.push(kid); });
  return kid;
}
/** Put a student on the board (they join at the end) or take them off it. Returns false when the board is full. */
export function setOnBoard(id, on) {
  const s = board.get();
  const k = s.kids.find(x => x.id === id);
  if (!k || k.onBoard === on) return true;
  if (on && onBoardCount(s) >= MAX_KIDS) return false;
  update(d => {
    const i = d.kids.findIndex(x => x.id === id);
    const [kid] = d.kids.splice(i, 1);
    kid.onBoard = on;
    if (on) d.kids.push(kid); else d.kids.splice(i, 0, kid);
    if (!on && d.active === id) d.active = null;
  });
  return true;
}
/**
 * Rewards sessions are one-on-one: put only this student on the board.
 * A student with nothing from today starts fresh (stars and the session's prize list cleared);
 * coming back to them later the same day keeps what they earned.
 */
export function startSession(id) {
  const day = todayKey();
  update(d => {
    const k = d.kids.find(x => x.id === id);
    if (!k) return;
    d.kids.forEach(x => { x.onBoard = x.id === id; });
    const today = !!k.starDays?.[day] || k.wins.slice(0, k.won || 0).some(w => dayKey(w.at) === day);
    if (!today) { k.stars = 0; k.spent = 0; k.won = 0; }
    d.active = id;
  });
}
export function renameKid(id, name) {
  const v = name.trim().slice(0, NAME_MAX);
  if (!v) return;
  updateKid(id, k => { k.name = v; });
}
export function freshPrizeLook(prizes) {
  const used = prizes.map(p => p.color);
  const color = PAINT_KEYS.find(c => !used.includes(c)) || PAINT_KEYS[prizes.length % PAINT_KEYS.length];
  const icon = ICON_KEYS.find(ic => !prizes.some(p => p.icon === ic)) || 'star';
  return { color, icon };
}
/** Add a prize to the wheel (`list` 'prizes') or the mystery box ('boxPrizes'). The box adds a 3D toy it doesn't hold yet. */
export function addPrize(list = 'prizes') {
  const s = board.get();
  if (s[list].length >= MAX_PRIZES) return null;
  const toy = list === 'boxPrizes' && TOY_KEYS.find(t => !s.boxPrizes.some(p => p.icon === t));
  const { color, icon } = toy ? { color: TOYS[toy].color, icon: toy } : freshPrizeLook(s[list]);
  const prize = { id: uid(), name: toy ? TOYS[toy].name : 'New prize', icon, color, img: null, imagePath: null };
  update(d => { d[list].push(prize); });
  return prize;
}

/* ---------- guest mode: the workspace lives in this browser only (same key as the old single-file app) ---------- */
const GUEST_KEY = 'roshie-rewards-v1';
const validImg = s => typeof s === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(s) && s.length < 700000;

export function loadGuest() {
  try {
    const raw = localStorage.getItem(GUEST_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    const d = defaults();
    const kids = Array.isArray(s.kids)
      ? s.kids.filter(k => k && typeof k.name === 'string').slice(0, MAX_STUDENTS).map(cleanKid)
      : [];
    let seen = 0; // never more than 8 on the board
    kids.forEach(k => { if (k.onBoard && ++seen > MAX_KIDS) k.onBoard = false; });
    const cleanPrizes = list => (Array.isArray(list) ? list.filter(p => p && typeof p.name === 'string').slice(0, MAX_PRIZES).map(p => ({
      id: String(p.id || uid()), name: p.name.slice(0, NAME_MAX), icon: cleanIcon(p.icon), color: PAINTS[p.color] ? p.color : 'yellow',
      img: validImg(p.img) ? p.img : null, imagePath: null,
    })) : []);
    const prizes = cleanPrizes(s.prizes), boxPrizes = upgradeBoxPrizes(cleanPrizes(s.boxPrizes));
    return {
      kids,
      prizes: prizes.length >= MIN_PRIZES ? prizes : d.prizes,
      boxPrizes: boxPrizes.length >= MIN_PRIZES ? boxPrizes : d.boxPrizes,
      game: cleanGame(s.game),
      perSpin: clamp(parseInt(s.perSpin, 10) || 5, 1, 10),
      free: !!s.free, sound: s.sound !== false, active: s.active || null,
      teacherName: str(s.teacherName, 40),
    };
  } catch {
    return null;
  }
}

/** Save the guest workspace to localStorage whenever it changes. Returns a stop function. */
export function startGuestSave() {
  let t = 0, failed = false;
  const write = () => {
    const s = board.get();
    if (!s) return;
    try {
      const { kids, prizes, boxPrizes, game, perSpin, free, sound, active, teacherName } = s;
      const noPath = list => list.map(({ imagePath, ...p }) => p);
      localStorage.setItem(GUEST_KEY, JSON.stringify({ kids, prizes: noPath(prizes), boxPrizes: noPath(boxPrizes), game, perSpin, free, sound, active, teacherName }));
      if (failed) { failed = false; setNote(''); }
    } catch (e) {
      const full = e && (e.name === 'QuotaExceededError' || e.code === 22);
      if (full && !failed) {
        failed = true;
        setNote('Too many photos to remember. They work now, but remove a photo or two so your wheel is saved for next time. Or sign in to save them online.', true);
      }
    }
  };
  const unsub = board.subscribe(() => { clearTimeout(t); t = setTimeout(write, 120); });
  return () => { unsub(); clearTimeout(t); write(); };
}
