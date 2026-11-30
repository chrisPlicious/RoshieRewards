import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus, Search, Ellipsis, Trash2, Copy, CircleCheck, CalendarPlus, CalendarDays, Layers, Users, Timer, Target, Languages,
  ListOrdered, Package, PencilLine, MessageSquareText, X, ArrowUp, ArrowDown, CircleDot, Clock, BookOpen,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { board } from '../lib/board';
import { lessons, events, addRecord, patchRecord, removeRecord, forgetLesson, LESSON_STATUS } from '../lib/collections';
import { logTaught } from '../lib/students';
import { uid } from '../lib/constants';
import { Link, navigate, useRoute } from '../lib/router';
import { fmtDay, relDay, todayKey, occurrences, fmtTime, DAY } from '../lib/dates';
import { Topbar } from '../ui/Shell';
import { AvatarStack, MenuButton, MenuItem, EmptyState, AutoText, StudentPicker, toast } from '../ui/kit';
import { toolByKey } from '../ui/tools';

const T = toolByKey.lessons;
const crumbsBase = [{ label: T.label, Icon: T.Icon, tone: T.tone, to: '/lessons' }];
export const STATUS = {
  draft: { label: 'Draft', tone: 'gray' },
  ready: { label: 'Ready', tone: 'blue' },
  taught: { label: 'Taught', tone: 'green' },
};
const ACT_TONES = ['blue', 'green', 'orange', 'purple', 'pink', 'yellow', 'brown', 'red'];
const QUICK_ACTS = [
  { title: 'Warm-up', minutes: 5 }, { title: 'New language', minutes: 10 }, { title: 'Practice', minutes: 10 },
  { title: 'Game', minutes: 10 }, { title: 'Song or story', minutes: 5 }, { title: 'Wrap-up', minutes: 5 },
];
const minutesOf = l => l.activities.reduce((n, a) => n + a.minutes, 0);

export function newLesson(fields = {}) {
  const rec = addRecord('lessons', { title: '', ...fields });
  navigate(`/lessons/${rec.id}?new=1`);
  return rec;
}
function duplicate(l) {
  const { id, createdAt, editedAt, ...rest } = l;
  const rec = addRecord('lessons', { ...rest, title: l.title ? `${l.title} (copy)` : '', status: 'draft', reflection: '', activities: l.activities.map(a => ({ ...a, id: uid() })) });
  navigate(`/lessons/${rec.id}`);
  toast('Lesson plan duplicated');
}
function deleteWithUndo(l) {
  const linked = events.get().filter(e => e.lessonId === l.id).map(e => e.id);
  removeRecord('lessons', l.id);
  forgetLesson(l.id);
  toast(`Deleted “${l.title || 'Untitled lesson'}”`, {
    undo: () => {
      lessons.set(list => (list.some(x => x.id === l.id) ? list : [l, ...list]));
      events.set(list => list.map(e => (linked.includes(e.id) ? { ...e, lessonId: l.id } : e)));
    },
  });
}
export function markTaught(l) {
  // taught now: a plan dated in the future (or not dated) is logged as taught today
  const today = todayKey();
  const date = l.date && l.date <= today ? l.date : today;
  patchRecord('lessons', l.id, { status: 'taught', date });
  const n = logTaught({ studentIds: l.studentIds, date, topic: l.title || 'Lesson', lessonId: l.id });
  toast(n ? `Marked taught and added to ${n} ${n === 1 ? 'student’s' : 'students’'} history` : 'Marked as taught');
}

/* ======================= board ======================= */
function LessonCard({ l, kids, onDragStart }) {
  const ks = l.studentIds.map(id => kids.find(k => k.id === id)).filter(Boolean);
  const mins = minutesOf(l);
  return (
    <Link className="kcard" to={`/lessons/${l.id}`} draggable onDragStart={e => onDragStart(e, l.id)}>
      <b className="kc-title">{l.title || 'Untitled lesson'}</b>
      {l.objectives.trim() && <span className="kc-obj">{l.objectives.trim().split('\n')[0]}</span>}
      <span className="kc-meta">
        {l.date && <span className={l.date === todayKey() ? 'kc-today' : ''}><CalendarDays aria-hidden="true" />{relDay(l.date) === 'Today' || relDay(l.date) === 'Tomorrow' ? relDay(l.date) : fmtDay(l.date)}</span>}
        {mins > 0 && <span><Clock aria-hidden="true" />{mins} min</span>}
        {l.level && <span className="pill tone-blue"><span>{l.level}</span></span>}
        <AvatarStack kids={ks} max={3} />
      </span>
    </Link>
  );
}

export function LessonsPage() {
  const list = useStore(lessons);
  const kids = useStore(board).kids;
  const [q, setQ] = useState('');
  const [over, setOver] = useState(null);
  useEffect(() => { document.title = 'Lesson Planner · Teacher Rosh Tools'; }, []);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return list
      .filter(l => !n || l.title.toLowerCase().includes(n) || l.level.toLowerCase().includes(n) || l.vocab.some(v => v.toLowerCase().includes(n)))
      .sort((a, b) => (a.date && b.date ? (a.date < b.date ? -1 : a.date > b.date ? 1 : 0) : a.date ? -1 : b.date ? 1 : b.editedAt - a.editedAt));
  }, [list, q]);

  const onDragStart = (e, id) => { e.dataTransfer.setData('text/x-lesson', id); e.dataTransfer.effectAllowed = 'move'; };
  const drop = (e, status) => {
    const id = e.dataTransfer.getData('text/x-lesson');
    setOver(null);
    if (!id) return;
    e.preventDefault();
    const l = list.find(x => x.id === id);
    if (!l || l.status === status) return;
    if (status === 'taught') markTaught(l); else patchRecord('lessons', id, { status });
  };

  return (
    <>
      <Topbar crumbs={[{ label: T.label, Icon: T.Icon, tone: T.tone }]} />
      <div className="page wide">
        <header className={`page-head tone-${T.tone}`}>
          <div className="page-icon"><T.Icon aria-hidden="true" /></div>
          <h1 className="page-title">Lesson Planner</h1>
          <p className="page-sub">Plan objectives, vocabulary and timed activities. Drag a plan to Taught after class and it’s added to each student’s history.</p>
        </header>
        <div className="toolbar">
          <div className="views" role="tablist" aria-label="View"><span role="tab" className="view-tab" aria-selected="true"><ListOrdered />Board</span></div>
          <span className="spacer" />
          <label className="search-box">
            <Search aria-hidden="true" />
            <input className="input" type="search" placeholder="Search plans or words" value={q} onChange={e => setQ(e.target.value)} aria-label="Search lesson plans" />
          </label>
          <button type="button" className="button primary sm" onClick={() => newLesson()}><Plus />New lesson plan</button>
        </div>

        {!list.length ? (
          <EmptyState icon={<T.Icon />} tone={T.tone} title="Plan your first lesson"
            actions={<button type="button" className="button primary" onClick={() => newLesson()}><Plus />New lesson plan</button>}>
            A plan holds objectives, vocabulary, materials and a timed list of activities. Link students and it shows on their profile.
          </EmptyState>
        ) : (
          <div className="kanban">
            {LESSON_STATUS.map(st => {
              const col = shown.filter(l => l.status === st);
              return (
                <section key={st} className={'kcol' + (over === st ? ' over' : '')} aria-labelledby={`col-${st}`}
                  onDragOver={e => { if ([...e.dataTransfer.types].includes('text/x-lesson')) { e.preventDefault(); setOver(st); } }}
                  onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(null); }}
                  onDrop={e => drop(e, st)}>
                  <header className="kcol-head">
                    <span className={`pill tone-${STATUS[st].tone}`} id={`col-${st}`}><CircleDot aria-hidden="true" /><span>{STATUS[st].label}</span></span>
                    <span className="cnt">{col.length}</span>
                  </header>
                  <div className="kcol-cards">
                    {col.map(l => <LessonCard key={l.id} l={l} kids={kids} onDragStart={onDragStart} />)}
                    {!col.length && <p className="kcol-empty">{st === 'taught' ? 'Drag a plan here after class.' : st === 'ready' ? 'Plans you’re ready to teach.' : 'Ideas and plans in progress.'}</p>}
                  </div>
                  {st !== 'taught' && <button type="button" className="kcol-add" onClick={() => newLesson({ status: st })}><Plus aria-hidden="true" />New</button>}
                </section>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}

/* ======================= lesson plan document ======================= */
function VocabField({ l }) {
  const [text, setText] = useState('');
  const add = raw => {
    const words = raw.split(/[,\n]/).map(w => w.trim()).filter(Boolean);
    if (!words.length) return;
    patchRecord('lessons', l.id, r => ({ vocab: [...r.vocab, ...words.filter(w => !r.vocab.includes(w))] }));
    setText('');
  };
  return (
    <div className="chips-input" onClick={e => e.currentTarget.querySelector('input')?.focus()}>
      {l.vocab.map(w => (
        <span key={w} className="pill lg tone-yellow">
          <span>{w}</span>
          <button type="button" className="pill-x" aria-label={`Remove ${w}`} onClick={() => patchRecord('lessons', l.id, r => ({ vocab: r.vocab.filter(x => x !== w) }))}><X /></button>
        </span>
      ))}
      <input
        className="bare" value={text} placeholder={l.vocab.length ? 'Add a word' : 'Type a word and press Enter, or paste a list'} aria-label="Add vocabulary"
        onChange={e => { if (/[,\n]/.test(e.target.value)) add(e.target.value); else setText(e.target.value); }}
        onKeyDown={e => {
          if (e.key === 'Enter') { e.preventDefault(); add(text); }
          if (e.key === 'Backspace' && !text && l.vocab.length) patchRecord('lessons', l.id, r => ({ vocab: r.vocab.slice(0, -1) }));
        }}
        onBlur={() => add(text)}
      />
    </div>
  );
}

function Activities({ l }) {
  const total = minutesOf(l);
  const set = acts => patchRecord('lessons', l.id, { activities: acts });
  const patch = (id, p) => set(l.activities.map(a => (a.id === id ? { ...a, ...p } : a)));
  const move = (i, d) => { const a = [...l.activities]; const [x] = a.splice(i, 1); a.splice(i + d, 0, x); set(a); };
  const add = (p = {}) => { const a = { id: uid(), title: '', minutes: 5, notes: '', ...p }; set([...l.activities, a]); return a; };
  const lastRef = useRef(null);
  return (
    <section className="sec" aria-labelledby="secActs">
      <div className="sec-head">
        <h2 id="secActs"><ListOrdered aria-hidden="true" />Activities</h2>
        {total > 0 && <span className="cnt">{l.activities.length} · {total} min</span>}
      </div>
      {total > 0 && (
        <div className="time-strip" role="img" aria-label={`Lesson timing: ${l.activities.map(a => `${a.title || 'Activity'} ${a.minutes} minutes`).join(', ')}`}>
          {l.activities.filter(a => a.minutes > 0).map((a, i) => (
            <span key={a.id} className={`ts-seg tone-${ACT_TONES[l.activities.indexOf(a) % ACT_TONES.length]}`} style={{ flexGrow: a.minutes }} title={`${a.title || 'Activity'} · ${a.minutes} min`}>
              <span>{a.minutes >= Math.max(4, total / 12) ? (a.title || 'Activity') : ''}</span>
            </span>
          ))}
        </div>
      )}
      <ol className="acts">
        {l.activities.map((a, i) => (
          <li key={a.id} className={`act tone-${ACT_TONES[i % ACT_TONES.length]}`}>
            <span className="act-n" aria-hidden="true">{i + 1}</span>
            <div className="act-main">
              <div className="act-top">
                <input ref={i === l.activities.length - 1 ? lastRef : null} className="bare act-title" value={a.title} maxLength={120} placeholder="Activity" aria-label={`Activity ${i + 1}`} onChange={e => patch(a.id, { title: e.target.value })} />
                <label className="mins">
                  <input className="bare" type="number" min="0" max="240" inputMode="numeric" value={a.minutes} aria-label={`Minutes for activity ${i + 1}`}
                    onChange={e => patch(a.id, { minutes: Math.max(0, Math.min(240, parseInt(e.target.value, 10) || 0)) })} />
                  <span>min</span>
                </label>
                <span className="act-tools">
                  <button type="button" className="ibtn sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></button>
                  <button type="button" className="ibtn sm" aria-label="Move down" disabled={i === l.activities.length - 1} onClick={() => move(i, 1)}><ArrowDown /></button>
                  <button type="button" className="ibtn sm" aria-label={`Remove ${a.title || 'activity'}`} onClick={() => set(l.activities.filter(x => x.id !== a.id))}><Trash2 /></button>
                </span>
              </div>
              <AutoText className="bare act-notes" value={a.notes} maxLength={2000} placeholder="Steps, questions to ask, materials" onChange={v => patch(a.id, { notes: v })} aria-label={`Notes for ${a.title || 'activity'}`} />
            </div>
          </li>
        ))}
      </ol>
      <div className="act-add">
        <button type="button" className="button ghost sm" onClick={() => { add(); requestAnimationFrame(() => lastRef.current?.focus()); }}><Plus />Add activity</button>
        <span className="muted qa-label">Quick add</span>
        {QUICK_ACTS.map(q => (
          <button key={q.title} type="button" className="chip-btn" onClick={() => add(q)}>{q.title}<span className="muted">{q.minutes}′</span></button>
        ))}
      </div>
    </section>
  );
}

function TextSection({ id, icon: I, title, value, placeholder, onChange, max = 10000 }) {
  return (
    <section className="sec" aria-labelledby={id}>
      <div className="sec-head"><h2 id={id}><I aria-hidden="true" />{title}</h2></div>
      <AutoText className="bare prose" value={value} maxLength={max} minRows={2} placeholder={placeholder} onChange={onChange} aria-label={title} />
    </section>
  );
}

export function LessonDoc({ id }) {
  const l = useStore(lessons).find(x => x.id === id);
  const kids = useStore(board).kids;
  const ev = useStore(events);
  const r = useRoute();
  const titleRef = useRef(null);
  useEffect(() => { if (l) document.title = `${l.title || 'Untitled lesson'} · Lesson Planner`; }, [l?.title]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (r.query.get('new')) titleRef.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!l) {
    return (
      <>
        <Topbar crumbs={[...crumbsBase, { label: 'Not found' }]} />
        <div className="page doc"><EmptyState icon={<BookOpen />} title="This lesson plan isn’t here" actions={<Link className="button" to="/lessons">Back to Lesson Planner</Link>}>It may have been deleted.</EmptyState></div>
      </>
    );
  }
  const p = patch => patchRecord('lessons', l.id, patch);
  const mins = minutesOf(l);
  const now = Date.now();
  const onCal = occurrences(ev.filter(e => e.lessonId === l.id), now - 365 * DAY, now + 365 * DAY);
  const nextCal = onCal.find(o => o.end > now) || onCal[onCal.length - 1];
  const toCalendar = () => navigate(`/calendar?new=1&lesson=${l.id}${l.date ? `&d=${l.date}` : ''}`);

  return (
    <>
      <Topbar
        crumbs={[...crumbsBase, { label: l.title || 'Untitled lesson' }]}
        actions={(
          <>
            {l.status !== 'taught'
              ? <button type="button" className="button sm" onClick={() => markTaught(l)}><CircleCheck />Mark as taught</button>
              : <span className="pill lg tone-green"><CircleCheck /><span>Taught</span></span>}
            <MenuButton className="ibtn" label="Lesson plan options" icon={<Ellipsis />} align="end">
              {done => (
                <>
                  <MenuItem icon={<CalendarPlus />} onClick={() => { done(); toCalendar(); }}>Add to calendar</MenuItem>
                  <MenuItem icon={<Copy />} onClick={() => { done(); duplicate(l); }}>Duplicate</MenuItem>
                  <div className="menu-sep" />
                  <MenuItem icon={<Trash2 />} danger onClick={() => { done(); navigate('/lessons'); deleteWithUndo(l); }}>Delete lesson plan</MenuItem>
                </>
              )}
            </MenuButton>
          </>
        )}
      />
      <article className={`page doc lesson tone-${T.tone}`}>
        <div className="page-icon"><T.Icon aria-hidden="true" /></div>
        <AutoText className="bare doc-title" value={l.title} maxLength={200} placeholder="Untitled lesson" onChange={v => p({ title: v.replace(/\n/g, ' ') })} aria-label="Lesson title"
          ref={titleRef} />

        <div className="props">
          <span className="prop-label"><CircleDot aria-hidden="true" />Status</span>
          <span className="prop-value">
            <MenuButton className={`pill lg as-btn tone-${STATUS[l.status].tone}`} label="Status" text={<span>{STATUS[l.status].label}</span>}>
              {done => LESSON_STATUS.map(st => (
                <MenuItem key={st} checked={l.status === st} icon={<span className={`dot tone-${STATUS[st].tone}`} />}
                  onClick={() => { done(); if (st === 'taught') markTaught(l); else p({ status: st }); }}>{STATUS[st].label}</MenuItem>
              ))}
            </MenuButton>
          </span>

          <span className="prop-label"><CalendarDays aria-hidden="true" />Date</span>
          <span className="prop-value">
            <input className="bare date" type="date" value={l.date} onChange={e => p({ date: e.target.value })} aria-label="Lesson date" />
            {l.date && <span className="muted">{relDay(l.date)}</span>}
          </span>

          <span className="prop-label"><Layers aria-hidden="true" />Level</span>
          <span className="prop-value"><input className="bare" value={l.level} maxLength={40} placeholder="Empty" onChange={e => p({ level: e.target.value })} aria-label="Level" /></span>

          <span className="prop-label"><Users aria-hidden="true" />Students</span>
          <span className="prop-value"><StudentPicker all={kids} value={l.studentIds} onChange={ids => p({ studentIds: ids })} /></span>

          <span className="prop-label"><Timer aria-hidden="true" />Duration</span>
          <span className="prop-value">{mins ? <span>{mins} min <span className="muted">from {l.activities.length} {l.activities.length === 1 ? 'activity' : 'activities'}</span></span> : <span className="empty">Add activities below</span>}</span>

          <span className="prop-label"><CalendarPlus aria-hidden="true" />Calendar</span>
          <span className="prop-value">
            {nextCal
              ? <Link className="pill lg tone-blue" to={`/calendar?d=${nextCal.occ}`}><CalendarDays /><span>{relDay(nextCal.occ)}{!nextCal.allDay && `, ${fmtTime(nextCal.start)}`}</span></Link>
              : <button type="button" className="button ghost sm" onClick={toCalendar}><CalendarPlus />Add to calendar</button>}
          </span>
        </div>

        <TextSection id="secObj" icon={Target} title="Objectives" value={l.objectives} placeholder="By the end of the lesson, students can…" onChange={v => p({ objectives: v })} />
        <section className="sec" aria-labelledby="secVocab">
          <div className="sec-head"><h2 id="secVocab"><Languages aria-hidden="true" />Vocabulary</h2>{l.vocab.length > 0 && <span className="cnt">{l.vocab.length}</span>}</div>
          <VocabField l={l} />
        </section>
        <Activities l={l} />
        <TextSection id="secMat" icon={Package} title="Materials" value={l.materials} placeholder="Flashcards, worksheet, song link…" onChange={v => p({ materials: v })} />
        <TextSection id="secHw" icon={PencilLine} title="Homework" value={l.homework} placeholder="What students practise at home" onChange={v => p({ homework: v })} />
        <TextSection id="secRef" icon={MessageSquareText} title="Reflection" value={l.reflection} placeholder="After class: what worked, what to change next time" onChange={v => p({ reflection: v })} />
      </article>
    </>
  );
}

export { minutesOf };
