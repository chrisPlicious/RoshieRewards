import { useEffect, useState } from 'react';
import { supabase, cloudReady } from './lib/supabase';
import Workspace from './Workspace';
import AuthScreen from './ui/AuthScreen';
import Sprite from './components/Sprite';
import { BrandMark } from './ui/Shell';

const MODE_KEY = 'roshie-rewards-mode';
const readGuest = () => { try { return localStorage.getItem(MODE_KEY) === 'guest'; } catch { return false; } };
const writeGuest = on => { try { if (on) localStorage.setItem(MODE_KEY, 'guest'); else localStorage.removeItem(MODE_KEY); } catch { /* private mode */ } };

export default function Root() {
  const [session, setSession] = useState(cloudReady ? undefined : null);
  const [guest, setGuest] = useState(() => !cloudReady || readGuest());

  useEffect(() => {
    if (!cloudReady) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const user = session?.user ?? null;
  const mode = user ? 'cloud' : guest ? 'guest' : null;

  let screen;
  if (session === undefined) screen = <div className="boot" aria-busy="true"><div className="boot-inner"><BrandMark />Opening Teacher Rosh Tools…</div></div>;
  else if (mode) {
    screen = (
      <Workspace
        key={user?.id || 'guest'}
        mode={mode}
        user={user}
        onSignIn={() => { writeGuest(false); setGuest(false); }}
      />
    );
  } else screen = <AuthScreen onGuest={() => { writeGuest(true); setGuest(true); }} />;

  return (
    <>
      <Sprite />
      {screen}
    </>
  );
}
