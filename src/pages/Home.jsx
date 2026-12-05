import { useEffect } from 'react';
import { Search, StickyNote, CalendarPlus, BookOpen, UserPlus, ArrowRight, Settings, LogOut, LogIn, Clock } from 'lucide-react';
import { useStore } from '../lib/store';
import { board, railOf } from '../lib/board';
import { notes, events, lessons, addRecord } from '../lib/collections';
import { addStudent } from '../lib/students';
import { Link, navigate } from '../lib/router';
import { occurrences, startOfDay, addDays, DAY, greeting, weekdayLong, fmtTime, relDay, dayKey, fmtDay, todayKey } from '../lib/dates';
import { TOOLS, setShell, toolByKey } from '../ui/tools';
import { BrandMark, SyncState } from '../ui/Shell';
import { Avatar, AvatarStack, Kbd, MOD, MenuButton, MenuItem } from '../ui/kit';

const GoldStar = ({ off }) => (
  <svg viewBox="0 0 24 24" className={'gstar' + (off ? ' off' : '')} aria-hidden="true"><path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" /></svg>
);

function Panel({ tool, n, sub, className = '', children, foot }) {
  const t = toolByKey[tool];
  return (
    <section className={`panel tone-${t.tone} ${className}`} aria-labelledby={`p-${tool}`}>
      <Link className="panel-head" to={t.path}>
        <span className="panel-icon"><t.Icon aria-hidden="true" /></span>
        <span className="panel-name">
          <span id={`p-${tool}`}>{t.label}</span>
          <small>{sub}</small>
        </span>
        <Kbd>{n}</Kbd>
        <ArrowRight className="panel-go" aria-hidden="true" />
      </Link>
      <div className="panel-body">{children}</div>
      {foot && <div className="panel-foot">{foot}</div>}
    </section>
  );
}

function RewardsPanel({ s }) {
  const on = s.kids.filter(k => k.onBoard);
  return (
    <Panel tool="rewards" n="1" sub="Star board and prize wheel" className="span-5"
      foot={<Link className="button sm" to="/rewards">{on.length ? 'Open the board' : 'Pick who’s in class'}</Link>}>
      {on.length ? (
        <ul className="board-list">
          {on.map(k => {
            const goal = s.free ? 0 : s.perSpin;
            const filled = goal ? railOf(s, k).filled : 0;
            return (
              <li key={k.id}>
                <Avatar kid={k} size="md" title="" />
                <span className="bl-name">{k.name}</span>
                {goal > 0 && goal <= 10 && (
                  <span className="bl-rail" aria-hidden="true">
                    {Array.from({ length: goal }, (_, j) => <GoldStar key={j} off={j >= filled} />)}
                  </span>
                )}
                <span className="bl-count" aria-label={`${k.stars} stars today`}><GoldStar />{k.stars}</span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="panel-empty">Nobody is on the board yet. Put today’s kids on it and every answer earns a star.</p>
      )}
      <p className="panel-note">{s.prizes.length} prizes on the wheel · {s.boxPrizes.length} in the mystery box · {s.free ? 'free spins' : `${s.perSpin} stars for a spin`}</p>
    </Panel>
  );
}

function SchedulerPanel({ list, kids }) {
  const t0 = startOfDay(new Date()).getTime();
  const now = Date.now();
  const upcoming = occurrences(list, t0, t0 + 3 * DAY).filter(o => o.allDay || o.end > now).slice(0, 6);
  const todayCount = occurrences(list, t0, t0 + DAY).length;
  const byId = new Map(kids.map(k => [k.id, k]));
  let lastDay = '';
  return (
    <Panel tool="calendar" n="2" sub={todayCount ? `${todayCount} ${todayCount === 1 ? 'thing' : 'things'} today` : 'Lessons, meetings and reminders'} className="span-7"
      foot={<Link className="button sm" to="/calendar?new=1"><CalendarPlus />New event</Link>}>
      {upcoming.length ? (
        <ol className="agenda">
          {upcoming.map(o => {
            const head = o.occ !== lastDay ? (lastDay = o.occ) : null;
            const ks = o.studentIds.map(id => byId.get(id)).filter(Boolean);
            return (
              <li key={o.key} className={head ? 'first' : ''}>
                {head && <div className="ag-day">{relDay(head)}{(head === todayKey() || head === dayKey(addDays(new Date(), 1))) && <span className="muted"> · {fmtDay(head)}</span>}</div>}
                <Link className={`ag-item tone-${o.color}`} to={`/calendar?d=${o.occ}`}>
                  <span className="ag-time">{o.allDay ? 'All day' : fmtTime(o.start)}</span>
                  <span className="dot" aria-hidden="true" />
                  <span className="ag-title">{o.title || 'Untitled'}</span>
                  <AvatarStack kids={ks} max={3} />
                </Link>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="panel-empty">Nothing on the calendar for the next three days.</p>
      )}
    </Panel>
  );
}

function NotesPanel({ list }) {
  const recent = [...list].sort((a, b) => b.editedAt - a.editedAt).slice(0, 3);
  return (
    <Panel tool="notes" n="3" sub={list.length ? `${list.length} ${list.length === 1 ? 'note' : 'notes'}` : 'Quick notes from anywhere'} className="span-4"
      foot={<button type="button" className="button sm" onClick={() => setShell({ quick: { at: Date.now() } })}><StickyNote />Quick note <Kbd>N</Kbd></button>}>
      {recent.length ? (
        <div className="mini-notes">
          {recent.map(n => (
            <Link key={n.id} className={`mini-note tone-${n.color}`} to={`/notes/${n.id}`}>
              <b>{n.title || 'Untitled'}</b>
              <span>{n.body.trim() || 'Empty note'}</span>
            </Link>
          ))}
        </div>
      ) : (
        <p className="panel-empty">Press <Kbd>N</Kbd> in any tool and a sticky note opens. It saves itself, named with today’s date.</p>
      )}
    </Panel>
  );
}

function LessonsPanel({ list, kids, onNew }) {
  const today = todayKey();
  const open = list.filter(l => l.status !== 'taught');
  const next = open.filter(l => l.date && l.date >= today).sort((a, b) => (a.date < b.date ? -1 : 1))[0]
    || [...open].sort((a, b) => b.editedAt - a.editedAt)[0];
  const drafts = list.filter(l => l.status === 'draft').length, ready = list.filter(l => l.status === 'ready').length;
  const ks = next ? next.studentIds.map(id => kids.find(k => k.id === id)).filter(Boolean) : [];
  const mins = next ? next.activities.reduce((n, a) => n + a.minutes, 0) : 0;
  return (
    <Panel tool="lessons" n="4" sub={list.length ? `${drafts} draft${drafts === 1 ? '' : 's'} · ${ready} ready` : 'Plans with activities and timing'} className="span-4"
      foot={<button type="button" className="button sm" onClick={onNew}><BookOpen />New lesson plan</button>}>
      {next ? (
        <Link className="next-lesson" to={`/lessons/${next.id}`}>
          <span className="nl-when">{next.date ? `${relDay(next.date)} · ${fmtDay(next.date)}` : 'No date yet'}</span>
          <b>{next.title || 'Untitled lesson'}</b>
          <span className="nl-meta">
            <span className={`pill tone-${next.status === 'ready' ? 'blue' : 'gray'}`}>{next.status === 'ready' ? 'Ready' : 'Draft'}</span>
            {mins > 0 && <span className="muted"><Clock aria-hidden="true" />{mins} min</span>}
            <AvatarStack kids={ks} max={4} />
          </span>
        </Link>
      ) : (
        <p className="panel-empty">{list.length ? 'Every plan has been taught. Time for a new one.' : 'Write objectives, vocabulary and timed activities, then mark the lesson taught.'}</p>
      )}
    </Panel>
  );
}

function StudentsPanel({ s, onNew }) {
  const kids = s.kids;
  const goalsDone = kids.reduce((n, k) => n + k.goals.filter(g => g.done).length, 0);
  const goalsAll = kids.reduce((n, k) => n + k.goals.length, 0);
  return (
    <Panel tool="students" n="5" sub={kids.length ? `${kids.length} ${kids.length === 1 ? 'student' : 'students'}` : 'Profiles, goals and progress'} className="span-4"
      foot={<button type="button" className="button sm" onClick={onNew}><UserPlus />Add student</button>}>
      {kids.length ? (
        <>
          <div className="avatar-cloud">
            {kids.slice(0, 14).map(k => <Link key={k.id} to={`/students/${k.id}`} title={k.name}><Avatar kid={k} size="md" title="" /><span className="sr-only">{k.name}</span></Link>)}
            {kids.length > 14 && <Link className="ac-more" to="/students">+{kids.length - 14}</Link>}
          </div>
          {goalsAll > 0 && (
            <div className="goal-bar" aria-label={`${goalsDone} of ${goalsAll} goals done`}>
              <span style={{ width: `${(goalsDone / goalsAll) * 100}%` }} />
            </div>
          )}
          <p className="panel-note">{goalsAll ? `${goalsDone} of ${goalsAll} goals done across your class` : 'Add goals on a student’s page to track progress.'}</p>
        </>
      ) : (
        <p className="panel-empty">Add your students once. The Rewards board, lessons and calendar all use the same list.</p>
      )}
    </Panel>
  );
}

/** The first page after signing in: pick a tool, with a live glance at each one. */
export default function Home({ mode, user, onSignIn, onSignOut }) {
  const s = useStore(board), n = useStore(notes), e = useStore(events), l = useStore(lessons);
  const name = s.teacherName || 'Rosh';
  const t0 = startOfDay(new Date()).getTime();
  const today = occurrences(e, t0, t0 + DAY);
  const lessonsToday = today.filter(o => o.kind === 'lesson').length;
  const newLesson = () => { const rec = addRecord('lessons', { title: '' }); navigate(`/lessons/${rec.id}`); };
  const newStudent = () => { const k = addStudent({ name: '' }); if (k) navigate(`/students/${k.id}?new=1`); };

  useEffect(() => {
    document.title = 'Teacher Rosh Tools';
    const key = ev => {
      const tag = (ev.target.tagName || '').toLowerCase();
      if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.shiftKey || tag === 'input' || tag === 'textarea' || document.querySelector('.dialog-backdrop, .qnote')) return;
      const i = '12345'.indexOf(ev.key);
      if (i >= 0) { ev.preventDefault(); navigate(TOOLS[i].path); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);

  const summary = today.length
    ? `${lessonsToday ? `${lessonsToday} ${lessonsToday === 1 ? 'lesson' : 'lessons'}` : ''}${lessonsToday && today.length > lessonsToday ? ' and ' : ''}${today.length > lessonsToday ? `${today.length - lessonsToday} other ${today.length - lessonsToday === 1 ? 'event' : 'events'}` : ''} today`
    : 'Nothing scheduled today';

  return (
    <div className="home">
      <header className="home-bar">
        <div className="home-brand"><BrandMark /><b>{s.teacherName ? `Teacher ${s.teacherName}` : 'Teacher Rosh'} Tools</b></div>
        <div className="spacer" />
        <button type="button" className="button ghost sm search-btn" aria-label="Search" onClick={() => setShell({ palette: true })}><Search /><span className="search-label">Search</span><Kbd>{MOD} K</Kbd></button>
        <SyncState className="top-status" />
        <MenuButton className="ibtn acct" label="Account" align="end" width={240} icon={<span className="acct-dot" aria-hidden="true">{name[0].toUpperCase()}</span>}>
          {done => (
            <>
              <div className="menu-label">{mode === 'cloud' ? user?.email : 'Saved on this computer only'}</div>
              <Link className="menu-item" to="/settings" onClick={done}><Settings /><span className="mi-label">Settings</span></Link>
              <div className="menu-sep" />
              {mode === 'cloud'
                ? <MenuItem icon={<LogOut />} onClick={() => { done(); onSignOut(); }}>Sign out</MenuItem>
                : <MenuItem icon={<LogIn />} onClick={() => { done(); onSignIn(); }}>Sign in to save online</MenuItem>}
            </>
          )}
        </MenuButton>
      </header>

      <main className="home-main" id="main">
        <section className="home-hello">
          <h1>{greeting()}, {name}</h1>
          <p className="home-date">{weekdayLong()} · {summary}</p>
          <div className="quick-actions">
            <button type="button" className="button" onClick={() => setShell({ quick: { at: Date.now() } })}><StickyNote />Quick note<Kbd>N</Kbd></button>
            <Link className="button" to="/calendar?new=1"><CalendarPlus />New event</Link>
            <button type="button" className="button" onClick={newLesson}><BookOpen />New lesson plan</button>
            <button type="button" className="button" onClick={newStudent}><UserPlus />Add student</button>
          </div>
        </section>

        <h2 className="home-h2">Your tools <span className="muted">Press 1–5 to open one</span></h2>
        <div className="launch">
          <RewardsPanel s={s} />
          <SchedulerPanel list={e} kids={s.kids} />
          <NotesPanel list={n} />
          <LessonsPanel list={l} kids={s.kids} onNew={newLesson} />
          <StudentsPanel s={s} onNew={newStudent} />
        </div>
      </main>
    </div>
  );
}
