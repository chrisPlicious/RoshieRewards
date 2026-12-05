import { useEffect } from 'react';
import { Settings as Cog, LogOut, LogIn, Download, Keyboard, UserRound, Cloud, Trophy } from 'lucide-react';
import { useStore } from '../lib/store';
import { board, update } from '../lib/board';
import { notes, lessons, events } from '../lib/collections';
import { Link } from '../lib/router';
import { todayKey } from '../lib/dates';
import { Topbar, SyncState } from '../ui/Shell';
import { Kbd, MOD } from '../ui/kit';
import { session } from '../ui/tools';

function downloadBackup() {
  const s = board.get();
  const data = {
    app: 'Teacher Rosh Tools', exported: new Date().toISOString(),
    students: s.kids,
    rewards: {
      prizes: s.prizes.map(({ img, imagePath, ...p }) => p), boxPrizes: s.boxPrizes.map(({ img, imagePath, ...p }) => p),
      game: s.game, perSpin: s.perSpin, free: s.free,
    },
    notes: notes.get(), lessons: lessons.get(), events: events.get(),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `teacher-rosh-tools-${todayKey()}.json` });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const KEYS = [
  ['N', 'Quick note, from any tool'], ['Alt + N', 'Quick note while typing in a field'], [`${MOD} + K`, 'Search and jump anywhere'],
  [`${MOD} + \\`, 'Show or hide the sidebar'], ['1 – 5', 'Open a tool from Home'],
  ['1', 'Star wheel: give a star'], ['Shift + 1', 'Star wheel: take a star back'], ['Space', 'Star wheel: claim a reward, then spin'],
  ['1 – 3', 'Mystery box: pick a box, left to right'], ['Space', 'Mystery box: next round, shuffle the boxes'],
  ['C · T · M · W · L', 'Scheduler: new event, today, month, week, class list'],
];

export default function SettingsPage() {
  const s = useStore(board);
  const { mode, user, signIn, signOut } = useStore(session);
  useEffect(() => { document.title = 'Settings · Teacher Rosh Tools'; }, []);
  return (
    <>
      <Topbar crumbs={[{ label: 'Settings', Icon: Cog }]} />
      <div className="page doc settings tone-gray">
        <div className="page-icon"><Cog aria-hidden="true" /></div>
        <h1 className="page-title">Settings</h1>

        <section className="sec set-sec" aria-labelledby="sName">
          <div className="sec-head"><h2 id="sName"><UserRound aria-hidden="true" />Your name</h2></div>
          <label className="fld set-field">
            <span>Shown in the greeting and the workspace name</span>
            <input className="input" value={s.teacherName} maxLength={40} placeholder="Rosh" onChange={e => update(d => { d.teacherName = e.target.value.slice(0, 40); })} />
          </label>
        </section>

        <section className="sec set-sec" aria-labelledby="sAcct">
          <div className="sec-head"><h2 id="sAcct"><Cloud aria-hidden="true" />Account and saving</h2></div>
          {mode === 'cloud' ? (
            <div className="set-row">
              <div><b>{user?.email}</b><p className="muted">Everything saves to your account automatically and opens on any computer you sign in from.</p><SyncState /></div>
              <button type="button" className="button" onClick={signOut}><LogOut />Sign out</button>
            </div>
          ) : (
            <div className="set-row">
              <div><b>Saved on this computer only</b><p className="muted">Sign in to keep your students, lessons, notes and calendar safe on every computer. Everything here moves into your account the first time you sign in.</p></div>
              <button type="button" className="button primary" onClick={signIn}><LogIn />Sign in</button>
            </div>
          )}
        </section>

        <section className="sec set-sec" aria-labelledby="sRw">
          <div className="sec-head"><h2 id="sRw"><Trophy aria-hidden="true" />Rewards</h2></div>
          <div className="set-row">
            <div><b>Prizes, star goal and sound</b><p className="muted">These live in the board’s own “Prizes &amp; kids” drawer, so you can change them mid-lesson.</p></div>
            <Link className="button" to="/rewards">Open Rewards</Link>
          </div>
        </section>

        <section className="sec set-sec" aria-labelledby="sData">
          <div className="sec-head"><h2 id="sData"><Download aria-hidden="true" />Backup</h2></div>
          <div className="set-row">
            <div><b>Download everything</b><p className="muted">A JSON file with your students, prizes, notes, lesson plans and calendar. Prize photos are not included.</p></div>
            <button type="button" className="button" onClick={downloadBackup}><Download />Download backup</button>
          </div>
        </section>

        <section className="sec set-sec" aria-labelledby="sKeys">
          <div className="sec-head"><h2 id="sKeys"><Keyboard aria-hidden="true" />Keyboard shortcuts</h2></div>
          <dl className="key-list">
            {KEYS.map(([k, v]) => (
              <div key={v}><dt>{k.split(' ').map((part, i) => (['+', '–', '·'].includes(part) ? <span key={i} className="muted"> {part} </span> : <Kbd key={i}>{part}</Kbd>))}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>
      </div>
    </>
  );
}
