import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus, Search, Ellipsis, Trash2, ArrowUpDown, Layers, Cake, UserRound, Phone, Palette, Trophy, Target, History,
  NotebookText, CalendarClock, ExternalLink, X, Check, Gift, BookOpen,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { board, update, onBoardCount } from '../lib/board';
import { lessons, events } from '../lib/collections';
import { PAINTS, PAINT_KEYS, MAX_KIDS, NAME_MAX } from '../lib/constants';
import {
  addStudent, patchStudent, deleteStudent, setOnBoard, addGoal, toggleGoal, renameGoal, removeGoal,
  addHistory, patchHistory, removeHistory, goalStats, nextEventFor,
} from '../lib/students';
import { Link, navigate, useRoute } from '../lib/router';
import { fmtDay, relDay, todayKey, fmtTime, parseDay, ago } from '../lib/dates';
import { Topbar } from '../ui/Shell';
import { Avatar, Toggle, MenuButton, MenuItem, EmptyState, AutoText, Popover, toast } from '../ui/kit';
import { toolByKey } from '../ui/tools';

const T = toolByKey.students;
const crumbsBase = [{ label: T.label, Icon: T.Icon, tone: T.tone, to: '/students' }];

const GoldStar = () => (
  <svg viewBox="0 0 24 24" className="gstar" aria-hidden="true"><path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" /></svg>
);

/** Delete a student and offer Undo (puts them back, with their links to lessons and events). */
function deleteWithUndo(k) {
  const index = board.get().kids.findIndex(x => x.id === k.id);
  const inLessons = lessons.get().filter(l => l.studentIds.includes(k.id)).map(l => l.id);
  const inEvents = events.get().filter(e => e.studentIds.includes(k.id)).map(e => e.id);
  const copy = { ...k };
  deleteStudent(k.id);
  toast(`Deleted ${k.name}`, {
    undo: () => {
      update(d => {
        if (d.kids.some(x => x.id === copy.id)) return;
        const kid = { ...copy, onBoard: copy.onBoard && d.kids.filter(x => x.onBoard).length < MAX_KIDS };
        d.kids.splice(Math.min(index, d.kids.length), 0, kid);
      });
      const relink = list => list.map(r => ((inLessons.includes(r.id) || inEvents.includes(r.id)) && !r.studentIds.includes(copy.id) ? { ...r, studentIds: [...r.studentIds, copy.id] } : r));
      lessons.set(relink); events.set(relink);
    },
  });
}

function boardToggle(k) {
  if (!setOnBoard(k.id, !k.onBoard)) toast(`The Rewards board is full (${MAX_KIDS} kids). Take someone off first.`);
}

const SORTS = {
  name: { label: 'Name', fn: (a, b) => a.name.localeCompare(b.name) },
  stars: { label: 'Most stars', fn: (a, b) => b.lifeStars - a.lifeStars || a.name.localeCompare(b.name) },
  recent: { label: 'Last lesson', fn: (a, b) => (b.history[0]?.date || '').localeCompare(a.history[0]?.date || '') || a.name.localeCompare(b.name) },
  added: { label: 'Order added', fn: null },
};

/* ======================= list ======================= */
export function StudentsPage() {
  const s = useStore(board);
  const ev = useStore(events);
  const [q, setQ] = useState('');
  const [view, setView] = useState('all');
  const [sort, setSort] = useState('name');
  useEffect(() => { document.title = 'Students · Teacher Rosh Tools'; }, []);

  const kids = s.kids;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = kids.filter(k => (view === 'board' ? k.onBoard : true) && (!needle || k.name.toLowerCase().includes(needle) || k.level.toLowerCase().includes(needle) || k.guardian.toLowerCase().includes(needle)));
    if (SORTS[sort].fn) list = [...list].sort(SORTS[sort].fn);
    return list;
  }, [kids, q, view, sort]);

  const create = () => { const k = addStudent({ name: '' }); if (k) navigate(`/students/${k.id}?new=1`); };

  return (
    <>
      <Topbar crumbs={[{ label: T.label, Icon: T.Icon, tone: T.tone }]} />
      <div className="page wide">
        <header className={`page-head tone-${T.tone}`}>
          <div className="page-icon"><T.Icon aria-hidden="true" /></div>
          <h1 className="page-title">Students</h1>
          <p className="page-sub">Everyone you teach. The Rewards board, lesson plans and the calendar all use this list.</p>
        </header>

        <div className="toolbar">
          <div className="views" role="tablist" aria-label="Show">
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'all'} onClick={() => setView('all')}>All students <span className="cnt">{kids.length}</span></button>
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'board'} onClick={() => setView('board')}><Trophy />On the board <span className="cnt">{onBoardCount(s)}</span></button>
          </div>
          <span className="spacer" />
          <label className="search-box">
            <Search aria-hidden="true" />
            <input className="input" type="search" placeholder="Search students" value={q} onChange={e => setQ(e.target.value)} aria-label="Search students" />
          </label>
          <MenuButton className="button ghost sm" label="Sort" icon={<ArrowUpDown />} text={SORTS[sort].label} align="end">
            {done => Object.entries(SORTS).map(([key, v]) => (
              <MenuItem key={key} checked={sort === key} onClick={() => { setSort(key); done(); }}>{v.label}</MenuItem>
            ))}
          </MenuButton>
          <button type="button" className="button primary sm" onClick={create}><Plus />New student</button>
        </div>

        {!kids.length ? (
          <EmptyState icon={<T.Icon />} tone={T.tone} title="Add your first student"
            actions={<button type="button" className="button primary" onClick={create}><Plus />Add a student</button>}>
            Each student gets a profile with goals, lesson history, and the stars and prizes they earn on the Rewards board.
          </EmptyState>
        ) : (
          <div className="db" role="table" aria-label="Students">
            <div className="db-row db-head" role="row">
              <span role="columnheader">Name</span>
              <span role="columnheader">Level</span>
              <span role="columnheader">On board</span>
              <span role="columnheader">Stars</span>
              <span role="columnheader">Goals</span>
              <span role="columnheader">Last lesson</span>
              <span role="columnheader">Next</span>
              <span role="columnheader"><span className="sr-only">Actions</span></span>
            </div>
            {shown.map(k => {
              const g = goalStats(k);
              const last = k.history[0];
              const next = nextEventFor(k, ev);
              return (
                <div key={k.id} className="db-row" role="row" onClick={e => { if (!e.target.closest('a,button,input,label')) navigate(`/students/${k.id}`); }}>
                  <span role="cell" className="c-name">
                    <Avatar kid={k} title="" />
                    <Link to={`/students/${k.id}`}>{k.name}</Link>
                  </span>
                  <span role="cell" className="c-level" data-label="Level">{k.level ? <span className="pill tone-blue"><span>{k.level}</span></span> : <span className="muted">—</span>}</span>
                  <span role="cell" data-label="On board"><Toggle checked={k.onBoard} onChange={() => boardToggle(k)} label={`${k.name} on the Rewards board`} /></span>
                  <span role="cell" className="c-stars" data-label="Stars"><GoldStar />{k.lifeStars}{k.lifeWon > 0 && <span className="muted"> · <Gift aria-hidden="true" />{k.lifeWon}</span>}</span>
                  <span role="cell" className="c-goals" data-label="Goals">
                    {g.total ? <><span className="mini-bar" aria-hidden="true"><span style={{ width: `${(g.done / g.total) * 100}%` }} /></span>{g.done}/{g.total}</> : <span className="muted">—</span>}
                  </span>
                  <span role="cell" className="c-last" data-label="Last lesson">{last ? <><span>{fmtDay(last.date)}</span><span className="muted ellip">{last.topic}</span></> : <span className="muted">—</span>}</span>
                  <span role="cell" className="c-next" data-label="Next">{next ? <span>{relDay(next.occ)}{!next.allDay && ` · ${fmtTime(next.start)}`}</span> : <span className="muted">—</span>}</span>
                  <span role="cell" className="c-act">
                    <MenuButton className="ibtn sm" label={`More for ${k.name}`} icon={<Ellipsis />} align="end">
                      {done => (
                        <>
                          <MenuItem icon={<ExternalLink />} onClick={() => { done(); navigate(`/students/${k.id}`); }}>Open profile</MenuItem>
                          <MenuItem icon={<Trophy />} onClick={() => { done(); boardToggle(k); }}>{k.onBoard ? 'Take off the board' : 'Put on the board'}</MenuItem>
                          <div className="menu-sep" />
                          <MenuItem icon={<Trash2 />} danger onClick={() => { done(); deleteWithUndo(k); }}>Delete student</MenuItem>
                        </>
                      )}
                    </MenuButton>
                  </span>
                </div>
              );
            })}
            {!shown.length && <div className="db-empty">No students match “{q}”{view === 'board' ? ' on the board' : ''}.</div>}
            <button type="button" className="db-add" onClick={create}><Plus aria-hidden="true" />New student</button>
          </div>
        )}
      </div>
    </>
  );
}

/* ======================= profile ======================= */
function ColorButton({ k }) {
  const [anchor, setAnchor] = useState(null);
  const p = PAINTS[k.color];
  return (
    <>
      <button type="button" className="bare swatch-btn" onClick={e => setAnchor(e.currentTarget)} aria-haspopup="true" aria-label={`Color: ${p.name}. Change color`}>
        <span className="swatch" style={{ background: p.c }} aria-hidden="true" />{p.name}
      </button>
      {anchor && (
        <Popover anchor={anchor} onClose={() => setAnchor(null)} label="Color" className="menu swatch-menu">
          {PAINT_KEYS.map(key => (
            <button key={key} type="button" className="swatch-pick" style={{ background: PAINTS[key].c }} aria-label={PAINTS[key].name} aria-pressed={key === k.color}
              onClick={() => { patchStudent(k.id, { color: key }); setAnchor(null); }}>
              {key === k.color && <Check style={{ color: PAINTS[key].t }} aria-hidden="true" />}
            </button>
          ))}
        </Popover>
      )}
    </>
  );
}

function ageOn(birthday) {
  if (!birthday) return null;
  const b = parseDay(birthday), now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--;
  return a >= 0 && a < 120 ? a : null;
}

function StarChart({ k }) {
  const days = Object.keys(k.starDays).sort().slice(-14);
  if (!days.length) return null;
  const max = Math.max(...days.map(d => k.starDays[d]));
  return (
    <figure className="star-chart" aria-label="Stars per lesson day">
      <div className="sc-bars">
        {days.map(d => {
          const v = k.starDays[d];
          return (
            <div key={d} className="sc-col" title={`${fmtDay(d)}: ${v} ${v === 1 ? 'star' : 'stars'}`}>
              <span className="sc-track">
                <span className="sc-val">{v}</span>
                <span className="sc-bar" style={{ height: `${Math.max(6, (v / max) * 100)}%` }} />
              </span>
              <span className="sc-day">{fmtDay(d, { year: false })}</span>
            </div>
          );
        })}
      </div>
      <figcaption className="sr-only">{days.map(d => `${fmtDay(d)}: ${k.starDays[d]} stars`).join('; ')}</figcaption>
    </figure>
  );
}

function Goals({ k }) {
  const [text, setText] = useState('');
  const g = goalStats(k);
  return (
    <section className="sec" aria-labelledby="secGoals">
      <div className="sec-head">
        <h2 id="secGoals"><Target aria-hidden="true" />Goals</h2>
        {g.total > 0 && <span className="cnt">{g.done} of {g.total} done</span>}
      </div>
      {g.total > 0 && <div className="goal-bar wide" aria-hidden="true"><span style={{ width: `${(g.done / g.total) * 100}%` }} /></div>}
      <ul className="checklist">
        {k.goals.map(goal => (
          <li key={goal.id} className={goal.done ? 'done' : ''}>
            <input type="checkbox" className="check" checked={goal.done} onChange={() => toggleGoal(k.id, goal.id)} aria-label={`Done: ${goal.text}`} />
            <input className="bare" value={goal.text} maxLength={200} onChange={e => renameGoal(k.id, goal.id, e.target.value)}
              onBlur={e => { if (!e.target.value.trim()) removeGoal(k.id, goal.id); }} aria-label="Goal" />
            <button type="button" className="ibtn sm hover-only" aria-label={`Remove goal: ${goal.text}`} onClick={() => removeGoal(k.id, goal.id)}><X /></button>
          </li>
        ))}
        <li className="add-line">
          <Plus aria-hidden="true" />
          <input className="bare" placeholder={k.goals.length ? 'Add a goal' : 'Add a goal, like “Says the days of the week”'} value={text} maxLength={200}
            onChange={e => setText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && text.trim()) { e.preventDefault(); addGoal(k.id, text); setText(''); } }}
            aria-label="New goal" />
        </li>
      </ul>
    </section>
  );
}

function StarsAndRewards({ k }) {
  return (
    <section className="sec" aria-labelledby="secStars">
      <div className="sec-head">
        <h2 id="secStars"><Trophy aria-hidden="true" />Stars &amp; rewards</h2>
        <span className="spacer" />
        <Link className="button ghost sm" to="/rewards">Open Rewards</Link>
      </div>
      {k.lifeStars === 0 && !k.wins.length ? (
        <p className="sec-empty">Stars and prizes {k.name} earns on the Rewards board show up here. {k.onBoard ? `${k.name} is on today’s board.` : 'Put them on the board to start.'}</p>
      ) : (
        <>
          <p className="stars-line">
            <GoldStar /><b>{k.lifeStars}</b> {k.lifeStars === 1 ? 'star' : 'stars'} all time
            <span className="muted"> · </span><Gift aria-hidden="true" /><b>{k.lifeWon}</b> {k.lifeWon === 1 ? 'prize' : 'prizes'} won
            {k.stars > 0 && <><span className="muted"> · </span>{k.stars} in the current lesson</>}
          </p>
          <StarChart k={k} />
          {k.wins.length > 0 && (
            <ul className="wins">
              {k.wins.slice(0, 8).map((w, i) => (
                <li key={i}><Gift aria-hidden="true" /><span>{w.prize}</span><span className="muted">{w.at ? ago(w.at) : ''}</span></li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function LessonHistory({ k, plans }) {
  const ev = useStore(events);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ date: todayKey(), topic: '', comment: '', lessonId: '' });
  const next = nextEventFor(k, ev);
  const planFor = id => plans.find(p => p.id === id);
  const save = e => {
    e.preventDefault();
    if (!form.topic.trim() && !form.lessonId) return;
    const plan = planFor(form.lessonId);
    addHistory(k.id, { date: form.date || todayKey(), topic: form.topic.trim() || plan?.title || 'Lesson', comment: form.comment, lessonId: form.lessonId || null });
    setForm({ date: todayKey(), topic: '', comment: '', lessonId: '' });
    setAdding(false);
  };
  return (
    <section className="sec" aria-labelledby="secHist">
      <div className="sec-head">
        <h2 id="secHist"><History aria-hidden="true" />Lesson history</h2>
        {k.history.length > 0 && <span className="cnt">{k.history.length}</span>}
        <span className="spacer" />
        {!adding && <button type="button" className="button ghost sm" onClick={() => setAdding(true)}><Plus />Log a lesson</button>}
      </div>
      {next && (
        <Link className="next-up" to={`/calendar?d=${next.occ}`}>
          <CalendarClock aria-hidden="true" />
          <span>Next: <b>{next.title || 'Untitled'}</b> · {relDay(next.occ)}{!next.allDay && `, ${fmtTime(next.start)}`}</span>
        </Link>
      )}
      {adding && (
        <form className="log-form" onSubmit={save}>
          <div className="lf-row">
            <label className="fld"><span>Date</span><input className="input" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} required /></label>
            <label className="fld grow"><span>Topic</span><input className="input" value={form.topic} maxLength={200} placeholder="What you worked on" onChange={e => setForm(f => ({ ...f, topic: e.target.value }))} data-autofocus autoFocus /></label>
          </div>
          {plans.length > 0 && (
            <label className="fld"><span>Lesson plan <small>(optional)</small></span>
              <select className="select" value={form.lessonId} onChange={e => setForm(f => ({ ...f, lessonId: e.target.value }))}>
                <option value="">None</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.title || 'Untitled lesson'}</option>)}
              </select>
            </label>
          )}
          <label className="fld"><span>Comment</span><textarea className="textarea" rows={2} maxLength={1000} placeholder="How it went, what to review next time" value={form.comment} onChange={e => setForm(f => ({ ...f, comment: e.target.value }))} /></label>
          <div className="lf-actions">
            <button type="submit" className="button primary sm" disabled={!form.topic.trim() && !form.lessonId}>Add to history</button>
            <button type="button" className="button ghost sm" onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </form>
      )}
      {!k.history.length && !adding ? (
        <p className="sec-empty">No lessons logged yet. Use “Log a lesson”, or mark a calendar lesson or lesson plan as taught and it lands here.</p>
      ) : (
        <ol className="timeline">
          {k.history.map(h => {
            const plan = h.lessonId ? planFor(h.lessonId) : null;
            return (
              <li key={h.id}>
                <span className="tl-date">{fmtDay(h.date)}</span>
                <div className="tl-body">
                  <div className="tl-top">
                    <input className="bare tl-topic" value={h.topic} maxLength={200} onChange={e => patchHistory(k.id, h.id, { topic: e.target.value })} aria-label="Topic" />
                    {plan && <Link className="pill tone-green" to={`/lessons/${plan.id}`}><BookOpen /><span>{plan.title || 'Untitled lesson'}</span></Link>}
                    <button type="button" className="ibtn sm hover-only" aria-label="Remove from history" onClick={() => removeHistory(k.id, h.id)}><Trash2 /></button>
                  </div>
                  <AutoText className="bare tl-comment" value={h.comment} maxLength={1000} placeholder="Add a comment" onChange={v => patchHistory(k.id, h.id, { comment: v })} aria-label="Comment" />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function StudentDoc({ id }) {
  const s = useStore(board);
  const plans = useStore(lessons);
  const r = useRoute();
  const k = s.kids.find(x => x.id === id);
  const nameRef = useRef(null);
  const [nameDraft, setNameDraft] = useState(k?.name === 'New student' && r.query.get('new') ? '' : k?.name || '');
  useEffect(() => { if (k) document.title = `${k.name} · Students`; }, [k?.name]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (r.query.get('new') && nameRef.current) { nameRef.current.focus(); nameRef.current.select(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!k) {
    return (
      <>
        <Topbar crumbs={[...crumbsBase, { label: 'Not found' }]} />
        <div className="page doc"><EmptyState icon={<UserRound />} title="This student isn’t here" actions={<Link className="button" to="/students">Back to Students</Link>}>They may have been deleted.</EmptyState></div>
      </>
    );
  }
  const age = ageOn(k.birthday);
  const myPlans = plans.filter(p => p.studentIds.includes(k.id));
  const commitName = v => { const t = v.trim().slice(0, NAME_MAX); patchStudent(k.id, { name: t || 'New student' }); setNameDraft(t || 'New student'); };

  return (
    <>
      <Topbar
        crumbs={[...crumbsBase, { label: k.name }]}
        actions={(
          <MenuButton className="ibtn" label="Student options" icon={<Ellipsis />} align="end">
            {done => (
              <>
                <MenuItem icon={<Trophy />} onClick={() => { done(); boardToggle(k); }}>{k.onBoard ? 'Take off the Rewards board' : 'Put on the Rewards board'}</MenuItem>
                <div className="menu-sep" />
                <MenuItem icon={<Trash2 />} danger onClick={() => { done(); navigate('/students'); deleteWithUndo(k); }}>Delete student</MenuItem>
              </>
            )}
          </MenuButton>
        )}
      />
      <article className="page doc student">
        <div className="doc-avatar"><Avatar kid={{ ...k, name: nameDraft || k.name }} size="lg" title="" /></div>
        <input
          ref={nameRef} className="bare doc-title" value={nameDraft} maxLength={NAME_MAX} placeholder="Student name" aria-label="Student name"
          onChange={e => { setNameDraft(e.target.value); if (e.target.value.trim()) patchStudent(k.id, { name: e.target.value.slice(0, NAME_MAX) }); }}
          onBlur={e => commitName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        />

        <div className="props">
          <span className="prop-label"><Layers aria-hidden="true" />Level</span>
          <span className="prop-value"><input className="bare" value={k.level} maxLength={40} placeholder="Empty, e.g. Starters or A1" onChange={e => patchStudent(k.id, { level: e.target.value })} aria-label="Level" /></span>

          <span className="prop-label"><Cake aria-hidden="true" />Birthday</span>
          <span className="prop-value">
            <input className="bare date" type="date" value={k.birthday} onChange={e => patchStudent(k.id, { birthday: e.target.value })} aria-label="Birthday" />
            {age !== null && <span className="muted">{age} years old</span>}
          </span>

          <span className="prop-label"><UserRound aria-hidden="true" />Parent</span>
          <span className="prop-value"><input className="bare" value={k.guardian} maxLength={80} placeholder="Empty" onChange={e => patchStudent(k.id, { guardian: e.target.value })} aria-label="Parent or guardian" /></span>

          <span className="prop-label"><Phone aria-hidden="true" />Contact</span>
          <span className="prop-value"><input className="bare" value={k.contact} maxLength={120} placeholder="Empty, phone or email" onChange={e => patchStudent(k.id, { contact: e.target.value })} aria-label="Contact" /></span>

          <span className="prop-label"><Trophy aria-hidden="true" />Rewards board</span>
          <span className="prop-value">
            <Toggle checked={k.onBoard} onChange={() => boardToggle(k)} label="On the Rewards board" />
            <span className={k.onBoard ? '' : 'muted'}>{k.onBoard ? 'On today’s board' : 'Not on the board'}</span>
          </span>

          <span className="prop-label"><Palette aria-hidden="true" />Color</span>
          <span className="prop-value"><ColorButton k={k} /></span>
        </div>

        <Goals k={k} />
        <StarsAndRewards k={k} />
        <LessonHistory k={k} plans={plans} />

        {myPlans.length > 0 && (
          <section className="sec" aria-labelledby="secPlans">
            <div className="sec-head"><h2 id="secPlans"><BookOpen aria-hidden="true" />Lesson plans</h2><span className="cnt">{myPlans.length}</span></div>
            <ul className="link-list">
              {myPlans.map(p => (
                <li key={p.id}><Link to={`/lessons/${p.id}`}><BookOpen aria-hidden="true" /><span>{p.title || 'Untitled lesson'}</span><span className="muted">{p.date ? fmtDay(p.date) : ''}</span></Link></li>
              ))}
            </ul>
          </section>
        )}

        <section className="sec" aria-labelledby="secAbout">
          <div className="sec-head"><h2 id="secAbout"><NotebookText aria-hidden="true" />About {k.name}</h2></div>
          <AutoText className="bare about" value={k.about} maxLength={4000} minRows={3} placeholder="Interests, strengths, things to remember…" onChange={v => patchStudent(k.id, { about: v })} aria-label={`About ${k.name}`} />
        </section>
      </article>
    </>
  );
}
