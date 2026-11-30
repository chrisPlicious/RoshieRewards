import { useEffect, useRef, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { supabase } from './lib/supabase';
import { useStore } from './lib/store';
import { board, defaults, loadGuest, startGuestSave, setNote } from './lib/board';
import { loadCloud, startCloudSync } from './lib/cloud';
import { notes, lessons, events, loadGuestCollections, startGuestCollections, loadCloudCollections, startCloudCollections } from './lib/collections';
import { useRoute, navigate } from './lib/router';
import Shell, { BrandMark } from './ui/Shell';
import { Toasts } from './ui/kit';
import { setShell, toggleSidebar, session } from './ui/tools';
import QuickNote from './ui/QuickNote';
import Palette from './ui/Palette';
import Home from './pages/Home';
import RewardsPage from './pages/RewardsPage';
import CalendarPage from './pages/Calendar';
import { NotesPage, NoteDoc } from './pages/Notes';
import { LessonsPage, LessonDoc } from './pages/Lessons';
import { StudentsPage, StudentDoc } from './pages/Students';
import SettingsPage from './pages/Settings';

const typingIn = t => {
  const tag = (t?.tagName || '').toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || !!t?.isContentEditable;
};

/** Global shortcuts: Ctrl/Cmd+K search, Ctrl/Cmd+\ sidebar, N (or Alt+N while typing) for a quick note. */
function useShortcuts() {
  useEffect(() => {
    const onKey = e => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); setShell(s => ({ palette: !s.palette })); return; }
      if (mod && e.key === '\\') { e.preventDefault(); toggleSidebar(); return; }
      if (e.code === 'KeyN' && !mod && !e.shiftKey && (e.altKey || !typingIn(e.target))) {
        if (e.repeat || document.querySelector('.dialog-backdrop')) return;
        e.preventDefault();
        setShell({ quick: { at: Date.now() } });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

function Boot({ text = 'Opening your workspace…' }) {
  return (
    <div className="boot" aria-busy="true">
      <div className="boot-inner"><BrandMark /><LoaderCircle className="spin" width={16} height={16} aria-hidden="true" />{text}</div>
    </div>
  );
}

function Routes() {
  const r = useRoute();
  switch (r.name) {
    case 'rewards': return <RewardsPage />;
    case 'calendar': return <CalendarPage />;
    case 'notes': return r.id ? <NoteDoc id={r.id} key={r.id} /> : <NotesPage />;
    case 'lessons': return r.id ? <LessonDoc id={r.id} key={r.id} /> : <LessonsPage />;
    case 'students': return r.id ? <StudentDoc id={r.id} key={r.id} /> : <StudentsPage />;
    case 'settings': return <SettingsPage />;
    default: return null;
  }
}
const KNOWN = new Set(['home', 'rewards', 'calendar', 'notes', 'lessons', 'students', 'settings']);

/** Loads everything for this mode (guest: localStorage, cloud: Supabase), keeps it saved, then shows the tools. */
export default function Workspace({ mode, user, onSignIn }) {
  const s = useStore(board);
  const r = useRoute();
  const [phase, setPhase] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const syncRef = useRef(null);
  const handlers = useRef({});
  useShortcuts();

  useEffect(() => {
    let cancelled = false;
    const stops = [];
    setPhase('loading');
    session.set({ mode, user, signIn: () => handlers.current.signIn(), signOut: () => handlers.current.signOut() });
    (async () => {
      try {
        if (mode === 'guest') {
          board.set(loadGuest() || defaults());
          loadGuestCollections();
          stops.push(startGuestSave(), startGuestCollections());
        } else {
          const [{ state, base }, loaded] = await Promise.all([loadCloud(user), loadCloudCollections(user)]);
          if (cancelled) return;
          board.set(state);
          const a = startCloudSync(user, base);
          const b = startCloudCollections(user, loaded);
          syncRef.current = { flush: () => Promise.all([a.flush(), b.flush()]) };
          stops.push(() => a.stop(), () => b.stop());
        }
        if (!cancelled) setPhase('ready');
      } catch (err) {
        console.error('[tools] could not load the workspace', err);
        if (!cancelled) setPhase('error');
      }
    })();
    return () => {
      cancelled = true;
      stops.forEach(stop => stop());
      syncRef.current = null;
      board.set(null); notes.set([]); lessons.set([]); events.set([]);
      setNote('');
      setShell({ quick: null, palette: false, present: false });
    };
  }, [mode, user?.id, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (!KNOWN.has(r.name)) navigate('/', { replace: true }); }, [r.name]);

  const signOut = async () => {
    await syncRef.current?.flush();
    await supabase.auth.signOut({ scope: 'local' });
  };
  handlers.current = { signIn: onSignIn, signOut };

  if (phase === 'error') {
    return (
      <div className="auth-wrap">
        <div className="auth-card">
          <div className="auth-brand"><BrandMark lg /><b>Teacher Rosh Tools</b></div>
          <h1>Can’t open your workspace</h1>
          <p className="sub">Check the internet connection, then try again. Nothing you saved is lost.</p>
          <button className="button primary lg block" type="button" onClick={() => setAttempt(a => a + 1)}>Try again</button>
          <button className="button block" type="button" onClick={signOut}>Sign out</button>
        </div>
      </div>
    );
  }
  if (phase !== 'ready' || !s) return <Boot />;

  const overlays = <><QuickNote /><Palette /><Toasts /></>;
  if (r.name === 'home' || !KNOWN.has(r.name)) return <><Home mode={mode} user={user} onSignIn={onSignIn} onSignOut={signOut} />{overlays}</>;
  return (
    <>
      <Shell mode={mode} user={user} onSignIn={onSignIn} onSignOut={signOut}><Routes /></Shell>
      {overlays}
    </>
  );
}
