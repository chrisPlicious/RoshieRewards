import { useEffect } from 'react';
import { Presentation, Users, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { board, addKid, setOnBoard } from '../lib/board';
import { PAINTS } from '../lib/constants';
import { navigate, Link } from '../lib/router';
import App from '../App';
import Scene from '../components/Scene';
import { Title, Icon } from '../components/Bits';
import { Topbar } from '../ui/Shell';
import { shell, setShell, session, toolByKey } from '../ui/tools';

const T = toolByKey.rewards;

/** Before a lesson: nobody is on the board yet, so the teacher picks who is in class (still on the craft-paper board). */
function WhoIsInClass({ kids }) {
  return (
    <div className="app">
      <header className="topbar"><Title /></header>
      <main className="stage">
        <div className="who">
          <div className="card taped">
            <h2>Who’s in class?</h2>
            <p className="lead">
              {kids.length ? 'Tap the kids in today’s lesson to put them on the star board.' : 'Add the kids in today’s lesson. Each one gets their own star strip.'}
            </p>
            {kids.length > 0 && (
              <div className="roster-chips">
                {kids.slice(0, 40).map(k => (
                  <button key={k.id} type="button" className="roster-chip" style={{ '--c': PAINTS[k.color].c, '--t': PAINTS[k.color].t }} onClick={() => setOnBoard(k.id, true)}>
                    <Icon id="i-plus" />{k.name}
                  </button>
                ))}
              </div>
            )}
            <div className="who-actions">
              <button className="btn" type="button" onClick={() => addKid()}>Add a new kid</button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function RewardsPage() {
  const s = useStore(board);
  const { present } = useStore(shell);
  const { mode } = useStore(session);
  const on = s.kids.filter(k => k.onBoard);

  const togglePresent = () => {
    if (!shell.get().present) {
      setShell({ present: true, sideOpen: false });
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      setShell({ present: false });
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    }
  };
  useEffect(() => {
    const change = () => { if (!document.fullscreenElement && shell.get().present) setShell({ present: false }); };
    document.addEventListener('fullscreenchange', change);
    return () => {
      document.removeEventListener('fullscreenchange', change);
      if (shell.get().present) setShell({ present: false });
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  return (
    <>
      <Topbar
        crumbs={[{ label: T.label, Icon: T.Icon, tone: T.tone }]}
        actions={(
          <>
            <Link className="button ghost sm" to="/students"><Users />Students</Link>
            <button type="button" className="button sm" onClick={togglePresent} disabled={!on.length}><Presentation />Present</button>
          </>
        )}
      />
      <div className="content rewards">
        <div className="rw">
          <Scene />
          {on.length
            ? <App mode={mode} present={present} onPresent={togglePresent} onOpenSettings={() => navigate('/settings')} />
            : <WhoIsInClass kids={s.kids} />}
        </div>
        {present && (
          <button type="button" className="present-exit" onClick={togglePresent} aria-label="Stop presenting">
            <X aria-hidden="true" /><span>Stop presenting</span>
          </button>
        )}
      </div>
    </>
  );
}
