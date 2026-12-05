import { useEffect, useRef, useState } from 'react';
import { Presentation, Users, X } from 'lucide-react';
import { useStore } from '../lib/store';
import { board, update, startSession } from '../lib/board';
import { addStudent } from '../lib/students';
import { PAINTS, NAME_MAX, MAX_STUDENTS } from '../lib/constants';
import { navigate, Link } from '../lib/router';
import App from '../App';
import Scene from '../components/Scene';
import { MiniBox, MiniWheel } from '../components/MysteryBox';
import { Title } from '../components/Bits';
import { Topbar } from '../ui/Shell';
import { shell, setShell, session, toolByKey } from '../ui/tools';

const T = toolByKey.rewards;
const CHIPS = 40;

/** Right before class: pick today's reward system. The last pick has focus, so Enter or Space starts it again. */
function ChooseRewards({ s, onPick }) {
  const last = s.game === 'box' ? 'box' : 'wheel';
  const wheelRef = useRef(null), boxRef = useRef(null);
  useEffect(() => { (last === 'box' ? boxRef : wheelRef).current?.focus({ preventScroll: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sky = PAINTS.sky, purple = PAINTS.purple;
  return (
    <div className="app">
      <header className="topbar"><Title /></header>
      <main className="stage">
        <div className="who choose">
          <div className="card taped">
            <h2>Today’s rewards</h2>
            <p className="lead">How does your student win prizes this session?</p>
            <div className="choices">
              <button ref={wheelRef} className="choice" type="button" style={{ '--c': sky.c, '--t': sky.t }} onClick={() => onPick('wheel')}>
                <MiniWheel />
                <span className="choice-name">Star wheel</span>
                <small>{s.free ? 'Spin any time' : `${s.perSpin} ${s.perSpin === 1 ? 'star' : 'stars'} = 1 spin`}</small>
              </button>
              <button ref={boxRef} className="choice" type="button" style={{ '--c': purple.c, '--t': purple.t }} onClick={() => onPick('box')}>
                <MiniBox color="pink" />
                <span className="choice-name">Mystery box</span>
                <small>No stars. Pick 1 of 3 boxes!</small>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * Sessions are one-on-one: pick the student you're teaching, or type a new name to add them.
 * Typing also filters the list, so a long class list stays quick to search.
 */
function PickStudent({ kids, game, current, onPick, onBack }) {
  const [q, setQ] = useState('');
  const inputRef = useRef(null), currentRef = useRef(null);
  useEffect(() => { (currentRef.current || inputRef.current)?.focus({ preventScroll: true }); }, []);
  const needle = q.trim().toLowerCase();
  const sorted = [...kids].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  const shown = needle ? sorted.filter(k => k.name.toLowerCase().includes(needle)) : sorted;
  const exact = needle ? kids.find(k => k.name.trim().toLowerCase() === needle) : null;
  const full = kids.length >= MAX_STUDENTS;
  const submit = e => {
    e.preventDefault();
    if (!needle) return;
    if (exact) { onPick(exact.id); return; }
    const k = addStudent({ name: q });
    if (k) onPick(k.id);
  };
  return (
    <div className="app">
      <header className="topbar"><Title /></header>
      <main className="stage">
        <div className="who">
          <div className="card taped">
            <h2>Who are you teaching?</h2>
            <p className="lead">
              {kids.length ? 'Tap your student, or type a new name.' : 'Type your student’s name to start.'}{' '}
              <span className="who-mode">{game === 'box' ? 'Mystery box' : 'Star wheel'}</span>
            </p>
            <form className="who-find" onSubmit={submit}>
              <input
                ref={inputRef} className="who-input" value={q} maxLength={NAME_MAX} autoComplete="off" enterKeyHint="go"
                placeholder={kids.length ? 'Find or add a student' : 'Student’s name'} aria-label="Student’s name"
                onChange={e => setQ(e.target.value)}
              />
              <button className="btn gold" type="submit" disabled={!needle || (!exact && full)}>
                {exact ? `Start with ${exact.name}` : 'Add & start'}
              </button>
            </form>
            {shown.length > 0 && (
              <div className="roster-chips who-kids">
                {shown.slice(0, CHIPS).map(k => (
                  <button
                    key={k.id} ref={k.id === current ? currentRef : undefined} type="button" className="roster-chip"
                    aria-pressed={k.id === current} style={{ '--c': PAINTS[k.color].c, '--t': PAINTS[k.color].t }}
                    onClick={() => onPick(k.id)}
                  >
                    {k.name}
                  </button>
                ))}
              </div>
            )}
            {needle && !exact && (
              <p className="who-note">
                {full ? `Your class list is full (${MAX_STUDENTS}).` : <>Press <b>Add &amp; start</b> to add “{q.trim()}” as a new student.</>}
              </p>
            )}
            {!needle && shown.length > CHIPS && <p className="who-note">Type a name to find the other {shown.length - CHIPS} students.</p>}
            <div className="who-actions">
              <button className="btn plain" type="button" onClick={onBack}>Change reward</button>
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
  // Asked every time Rewards opens: the star wheel or the mystery box, then who the one-on-one session is with.
  const [game, setGame] = useState(null);
  const [student, setStudent] = useState(null);
  const pickGame = g => { if (board.get().game !== g) update(d => { d.game = g; }); setGame(g); };
  const pickStudent = id => { startSession(id); setStudent(id); };
  const kid = student && on.length === 1 && on[0].id === student ? on[0] : null;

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

  let body;
  if (!game) body = <ChooseRewards s={s} onPick={pickGame} />;
  else if (!kid) {
    body = (
      <PickStudent
        key={game} kids={s.kids} game={game} current={student || s.active}
        onPick={pickStudent} onBack={() => setGame(null)}
      />
    );
  } else {
    body = (
      <App
        key={`${game}:${kid.id}`} mode={mode} game={game} present={present} onPresent={togglePresent}
        onOpenSettings={() => navigate('/settings')}
        onSwitch={() => { setGame(null); setStudent(null); }}
        onChangeStudent={() => setStudent(null)}
      />
    );
  }

  return (
    <>
      <Topbar
        crumbs={[{ label: T.label, Icon: T.Icon, tone: T.tone }]}
        actions={(
          <>
            <Link className="button ghost sm" to="/students"><Users />Students</Link>
            <button type="button" className="button sm" onClick={togglePresent} disabled={!kid}><Presentation />Present</button>
          </>
        )}
      />
      <div className="content rewards">
        <div className="rw">
          <Scene />
          {body}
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
