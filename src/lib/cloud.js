import { supabase, PHOTO_BUCKET } from './supabase';
import { board, update, defaults, loadGuest, starterPrizes, starterBoxPrizes, upgradeBoxPrizes, cleanGame, findPrize, setSync, setNote, cleanKid } from './board';
import { PAINTS, cleanIcon, MAX_KIDS, MAX_STUDENTS, MAX_PRIZES, MIN_PRIZES, NAME_MAX, clamp, uid, isUuid } from './constants';
import { stable } from './stable';

const SIGNED_URL_TTL = 60 * 60 * 24 * 7;
const KID_COLS = 'id, user_id, position, name, color, stars, spent, won, on_board, level, birthday, guardian, contact, about, goals, history, wins, star_days, life_stars, life_won';

/**
 * Does the database have the mystery-box columns (prizes.kind, boards.reward_game)?
 * A database from before that migration still loads and saves everything else; only the box and the prize game stay unsaved.
 */
let boxCols = true;
const missingColumn = e => e?.code === '42703' || e?.code === 'PGRST204';

/** Board state -> the rows we keep in Postgres. Rows are compared with stable() so key order never matters. */
function toRows(userId, s) {
  const prizeRows = (list, kind) => list.map((p, i) => ({
    id: p.id, user_id: userId, ...(boxCols ? { kind } : {}), position: i, name: p.name, icon: p.icon, color: p.color, image_path: p.imagePath || null,
  }));
  return {
    board: {
      user_id: userId, per_spin: s.perSpin, free_spins: s.free, sound: s.sound, active_kid: isUuid(s.active) ? s.active : null, teacher_name: s.teacherName || '',
      ...(boxCols ? { reward_game: s.game } : {}),
    },
    kids: s.kids.map((k, i) => ({
      id: k.id, user_id: userId, position: i, name: k.name, color: k.color, stars: k.stars, spent: k.spent, won: k.won,
      on_board: k.onBoard, level: k.level, birthday: k.birthday || null, guardian: k.guardian, contact: k.contact, about: k.about,
      goals: k.goals, history: k.history, wins: k.wins, star_days: k.starDays, life_stars: k.lifeStars, life_won: k.lifeWon,
    })),
    prizes: boxCols ? [...prizeRows(s.prizes, 'wheel'), ...prizeRows(s.boxPrizes, 'box')] : prizeRows(s.prizes),
  };
}

function baseFrom(rows) {
  return {
    board: rows.board ? stable(rows.board) : null,
    kids: new Map(rows.kids.map(k => [k.id, stable(k)])),
    prizes: new Map(rows.prizes.map(p => [p.id, { json: stable(p), path: p.image_path }])),
  };
}

/** A guest board from this browser, with fresh uuids so it can move into the cloud. */
function adoptGuestBoard(local) {
  const ids = new Map();
  const fresh = id => { if (isUuid(id)) return id; if (!ids.has(id)) ids.set(id, uid()); return ids.get(id); };
  return {
    ...local,
    kids: local.kids.map(k => ({ ...k, id: fresh(k.id) })),
    prizes: local.prizes.map(p => ({ ...p, id: fresh(p.id), imagePath: null })),
    boxPrizes: local.boxPrizes.map(p => ({ ...p, id: fresh(p.id), imagePath: null })),
    active: local.active ? fresh(local.active) : null,
  };
}

/** Load the signed-in teacher's board. Returns { state, base } where base is what the database already holds. */
export async function loadCloud(user) {
  const read = withBox => Promise.all([
    supabase.from('boards').select(`user_id, per_spin, free_spins, sound, active_kid, teacher_name${withBox ? ', reward_game' : ''}`).eq('user_id', user.id).maybeSingle(),
    supabase.from('kids').select(KID_COLS).eq('user_id', user.id).order('position'),
    supabase.from('prizes').select(`id, user_id, ${withBox ? 'kind, ' : ''}position, name, icon, color, image_path`).eq('user_id', user.id).order('position'),
  ]);
  let rows = await read(true);
  boxCols = !rows.some(r => missingColumn(r.error));
  if (!boxCols) {
    console.warn('[tools] the database has no mystery-box columns yet (apply migration mystery_box); the box will not be saved');
    rows = await read(false);
  }
  const [b, k, p] = rows;
  for (const r of rows) if (r.error) throw r.error;
  if (!boxCols) setNote('Mystery box prizes and the prize game can’t be saved to your account yet. Everything else saves as usual.', true);

  // Brand-new teacher: start from this browser's guest workspace if there is one, otherwise the starter board.
  if (!b.data && !k.data.length && !p.data.length) {
    const local = loadGuest();
    return { state: local ? adoptGuestBoard(local) : defaults(), base: baseFrom({ board: null, kids: [], prizes: [] }), fresh: true };
  }

  const paths = p.data.map(r => r.image_path).filter(Boolean);
  const signed = new Map();
  if (paths.length) {
    const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(paths, SIGNED_URL_TTL);
    if (!error) data.forEach(d => { if (d.signedUrl) signed.set(d.path, d.signedUrl); });
  }

  const prizesOf = kind => p.data.filter(r => (r.kind || 'wheel') === kind).slice(0, MAX_PRIZES).map(r => ({
    id: r.id, name: (r.name ?? '').slice(0, NAME_MAX), icon: cleanIcon(r.icon), color: PAINTS[r.color] ? r.color : 'yellow',
    img: r.image_path ? signed.get(r.image_path) || null : null, imagePath: r.image_path || null,
  }));
  let seen = 0;
  const state = {
    kids: k.data.slice(0, MAX_STUDENTS).map((r, i) => {
      const kid = cleanKid({
        id: r.id, name: r.name, color: r.color, stars: r.stars, spent: r.spent, won: r.won,
        onBoard: r.on_board, level: r.level, birthday: r.birthday, guardian: r.guardian, contact: r.contact, about: r.about,
        goals: r.goals, history: r.history, wins: r.wins, starDays: r.star_days, lifeStars: r.life_stars, lifeWon: r.life_won,
      }, i);
      if (kid.onBoard && ++seen > MAX_KIDS) kid.onBoard = false;
      return kid;
    }),
    prizes: prizesOf('wheel'),
    boxPrizes: upgradeBoxPrizes(prizesOf('box')),
    game: cleanGame(b.data?.reward_game),
    perSpin: clamp(b.data?.per_spin || 5, 1, 10),
    free: !!b.data?.free_spins,
    sound: b.data ? b.data.sound !== false : true,
    active: b.data?.active_kid || null,
    teacherName: (b.data?.teacher_name || '').slice(0, 40),
  };
  // What the database holds right now; anything we cleaned up above differs and gets re-saved.
  const base = baseFrom({ board: b.data, kids: k.data, prizes: p.data });
  if (state.prizes.length < MIN_PRIZES) state.prizes = starterPrizes();
  if (state.boxPrizes.length < MIN_PRIZES) state.boxPrizes = starterBoxPrizes(); // boards from before the mystery box
  return { state, base, fresh: false };
}

async function uploadPhoto(userId, prizeId, dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
  const path = `${userId}/${prizeId}-${Date.now().toString(36)}.${ext}`;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return path;
}
function removePhotos(paths) {
  if (paths.length) supabase.storage.from(PHOTO_BUCKET).remove(paths).catch(() => {});
}

/**
 * Keep the database in step with the board: after each change, upsert the rows that changed,
 * delete the rows that are gone, and upload new prize photos. Failed saves retry with backoff,
 * so a wobbly classroom connection never loses a star.
 */
export function startCloudSync(user, base) {
  const userId = user.id;
  let timer = 0, running = false, again = false, stopped = false, delay = 1500, lastError = null;
  const uploading = new Map(); // prizeId -> data URL being uploaded

  const status = () => setSync(lastError ? 'error' : timer || running || uploading.size ? 'saving' : 'saved', 'board');
  const schedule = ms => { if (stopped) return; clearTimeout(timer); timer = setTimeout(run, ms); status(); };

  function startUploads(s) {
    for (const p of boxCols ? [...s.prizes, ...s.boxPrizes] : s.prizes) { // no row to keep a box photo's path in without the migration
      if (!p.img || !p.img.startsWith('data:') || p.imagePath || uploading.get(p.id) === p.img) continue;
      const img = p.img, id = p.id;
      uploading.set(id, img);
      uploadPhoto(userId, id, img).then(path => {
        uploading.delete(id);
        const s1 = board.get(), cur = s1 && findPrize(s1, id);
        if (stopped || !cur || cur.img !== img) { removePhotos([path]); status(); return; }
        update(d => { const q = findPrize(d, id); if (q) q.imagePath = path; });
      }, err => {
        uploading.delete(id);
        console.warn('[tools] photo upload failed', err);
        lastError = err; schedule(delay); delay = Math.min(delay * 2, 30000);
      });
    }
  }

  async function run() {
    if (stopped) return;
    if (running) { again = true; return; }
    clearTimeout(timer); timer = 0; running = true; status();
    try {
      const s = board.get();
      if (!s) return;
      startUploads(s);
      const r = toRows(userId, s);
      const gone = [];

      // the board row first: kids may point at it through active_kid
      const bj = stable(r.board);
      if (bj !== base.board) {
        const { error } = await supabase.from('boards').upsert(r.board); if (error) throw error;
        base.board = bj;
      }

      const kidUp = r.kids.filter(k => base.kids.get(k.id) !== stable(k));
      const kidDel = [...base.kids.keys()].filter(id => !r.kids.some(k => k.id === id));
      if (kidUp.length) {
        const { error } = await supabase.from('kids').upsert(kidUp); if (error) throw error;
        kidUp.forEach(k => base.kids.set(k.id, stable(k)));
      }
      if (kidDel.length) {
        const { error } = await supabase.from('kids').delete().in('id', kidDel); if (error) throw error;
        kidDel.forEach(id => base.kids.delete(id));
      }

      const prizeUp = r.prizes.filter(p => base.prizes.get(p.id)?.json !== stable(p));
      const prizeDel = [...base.prizes.keys()].filter(id => !r.prizes.some(p => p.id === id));
      if (prizeUp.length) {
        const { error } = await supabase.from('prizes').upsert(prizeUp); if (error) throw error;
        prizeUp.forEach(p => {
          const old = base.prizes.get(p.id)?.path;
          if (old && old !== p.image_path) gone.push(old);
          base.prizes.set(p.id, { json: stable(p), path: p.image_path });
        });
      }
      if (prizeDel.length) {
        const { error } = await supabase.from('prizes').delete().in('id', prizeDel); if (error) throw error;
        prizeDel.forEach(id => { const old = base.prizes.get(id)?.path; if (old) gone.push(old); base.prizes.delete(id); });
      }
      removePhotos(gone);
      lastError = null; delay = 1500;
    } catch (e) {
      console.warn('[tools] save failed, will retry', e);
      lastError = e;
      timer = setTimeout(run, delay); delay = Math.min(delay * 2, 30000);
    } finally {
      running = false;
      if (again && !stopped) { again = false; run(); } else status();
    }
  }

  const unsub = board.subscribe(() => schedule(400));
  const onHide = () => { if (document.visibilityState === 'hidden' && timer) run(); };
  const onOnline = () => { if (lastError) run(); };
  const onLeave = e => { if (lastError || timer || running || uploading.size) { e.preventDefault(); e.returnValue = ''; } };
  document.addEventListener('visibilitychange', onHide);
  addEventListener('online', onOnline);
  addEventListener('beforeunload', onLeave);
  schedule(0);

  return {
    /** Save now and resolve true once everything is in the database. */
    async flush() {
      for (let i = 0; i < 20; i++) {
        if (!timer && !running && !uploading.size) return !lastError;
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
      setSync('idle', 'board');
    },
  };
}
