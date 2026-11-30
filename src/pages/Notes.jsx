import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Pin, PinOff, Ellipsis, Trash2, StickyNote, Check, CornerDownRight } from 'lucide-react';
import { useStore } from '../lib/store';
import { notes, addRecord, patchRecord, removeRecord, NOTE_COLORS } from '../lib/collections';
import { Link, navigate, useRoute } from '../lib/router';
import { ago, longDate, fmtTime } from '../lib/dates';
import { Topbar } from '../ui/Shell';
import { MenuButton, MenuItem, EmptyState, AutoText, Kbd, toast } from '../ui/kit';
import { toolByKey, setShell } from '../ui/tools';

const T = toolByKey.notes;
const crumbsBase = [{ label: T.label, Icon: T.Icon, tone: T.tone, to: '/notes' }];
export const COLOR_NAMES = { yellow: 'Yellow', blue: 'Blue', green: 'Green', pink: 'Pink', purple: 'Purple', orange: 'Orange', gray: 'Gray' };

export function deleteNoteWithUndo(n) {
  removeRecord('notes', n.id);
  toast(`Deleted “${n.title || 'Untitled'}”`, { undo: () => notes.set(list => (list.some(x => x.id === n.id) ? list : [n, ...list])) });
}
const newNote = () => {
  const rec = addRecord('notes', { title: longDate(), body: '', color: 'yellow', source: null });
  navigate(`/notes/${rec.id}?new=1`);
};

function NoteCard({ n }) {
  return (
    <article className={`ncard tone-${n.color}`}>
      <Link className="ncard-link" to={`/notes/${n.id}`}>
        <b className="nc-title">{n.title || 'Untitled'}</b>
        <span className="nc-body">{n.body.trim() || <span className="muted">Empty note</span>}</span>
      </Link>
      <footer className="nc-foot">
        {n.source && <Link className="nc-src" to={n.source.path} title={`Written in ${n.source.label}`}><CornerDownRight aria-hidden="true" /><span>{n.source.label}</span></Link>}
        <span className="nc-time">{ago(n.editedAt)}</span>
        <button type="button" className="ibtn sm nc-pin" aria-pressed={n.pinned} aria-label={n.pinned ? `Unpin ${n.title}` : `Pin ${n.title}`} onClick={() => patchRecord('notes', n.id, { pinned: !n.pinned })}>
          {n.pinned ? <PinOff /> : <Pin />}
        </button>
      </footer>
    </article>
  );
}

export function NotesPage() {
  const list = useStore(notes);
  const [q, setQ] = useState('');
  const [view, setView] = useState('all');
  const [color, setColor] = useState('');
  useEffect(() => { document.title = 'Notes · Teacher Rosh Tools'; }, []);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return list
      .filter(n => (view === 'pinned' ? n.pinned : true) && (!color || n.color === color) && (!needle || n.title.toLowerCase().includes(needle) || n.body.toLowerCase().includes(needle)))
      .sort((a, b) => b.editedAt - a.editedAt);
  }, [list, q, view, color]);
  const pinned = view === 'all' ? shown.filter(n => n.pinned) : [];
  const rest = view === 'all' ? shown.filter(n => !n.pinned) : shown;

  return (
    <>
      <Topbar crumbs={[{ label: T.label, Icon: T.Icon, tone: T.tone }]} />
      <div className="page wide">
        <header className={`page-head tone-${T.tone}`}>
          <div className="page-icon"><T.Icon aria-hidden="true" /></div>
          <h1 className="page-title">Notes</h1>
          <p className="page-sub">Press <Kbd>N</Kbd> in any tool for a sticky note (<Kbd>Alt</Kbd> + <Kbd>N</Kbd> while typing). It saves itself here, named with the date.</p>
        </header>
        <div className="toolbar">
          <div className="views" role="tablist" aria-label="Show">
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'all'} onClick={() => setView('all')}>All notes <span className="cnt">{list.length}</span></button>
            <button type="button" role="tab" className="view-tab" aria-selected={view === 'pinned'} onClick={() => setView('pinned')}><Pin />Pinned</button>
          </div>
          <div className="color-filter" role="group" aria-label="Filter by color">
            {NOTE_COLORS.map(c => (
              <button key={c} type="button" className={`cf-dot tone-${c}`} aria-pressed={color === c} aria-label={`${COLOR_NAMES[c]} notes`} title={COLOR_NAMES[c]} onClick={() => setColor(color === c ? '' : c)} />
            ))}
          </div>
          <span className="spacer" />
          <label className="search-box">
            <Search aria-hidden="true" />
            <input className="input" type="search" placeholder="Search notes" value={q} onChange={e => setQ(e.target.value)} aria-label="Search notes" />
          </label>
          <button type="button" className="button sm" onClick={() => setShell({ quick: { at: Date.now() } })}><StickyNote />Quick note</button>
          <button type="button" className="button primary sm" onClick={newNote}><Plus />New note</button>
        </div>

        {!list.length ? (
          <EmptyState icon={<T.Icon />} tone={T.tone} title="No notes yet"
            actions={<button type="button" className="button primary" onClick={() => setShell({ quick: { at: Date.now() } })}><StickyNote />Write a quick note</button>}>
            Try it now: press N. A sticky note opens wherever you are, and everything you type is saved here with today’s date as its name.
          </EmptyState>
        ) : !shown.length ? (
          <p className="db-empty">No notes match{q ? ` “${q}”` : ''}{color ? ` in ${COLOR_NAMES[color].toLowerCase()}` : ''}{view === 'pinned' ? ' among pinned notes' : ''}.</p>
        ) : (
          <>
            {pinned.length > 0 && (
              <>
                <h2 className="group-h"><Pin aria-hidden="true" />Pinned</h2>
                <div className="note-grid">{pinned.map(n => <NoteCard key={n.id} n={n} />)}</div>
                <h2 className="group-h">Everything else</h2>
              </>
            )}
            <div className="note-grid">{rest.map(n => <NoteCard key={n.id} n={n} />)}</div>
          </>
        )}
      </div>
    </>
  );
}

export function NoteDoc({ id }) {
  const n = useStore(notes).find(x => x.id === id);
  const r = useRoute();
  useEffect(() => { if (n) document.title = `${n.title || 'Untitled'} · Notes`; }, [n?.title]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!n) {
    return (
      <>
        <Topbar crumbs={[...crumbsBase, { label: 'Not found' }]} />
        <div className="page doc"><EmptyState icon={<StickyNote />} title="This note isn’t here" actions={<Link className="button" to="/notes">Back to Notes</Link>}>It may have been deleted.</EmptyState></div>
      </>
    );
  }
  const p = patch => patchRecord('notes', n.id, patch);
  return (
    <>
      <Topbar
        crumbs={[...crumbsBase, { label: n.title || 'Untitled' }]}
        actions={(
          <>
            <button type="button" className="ibtn" aria-pressed={n.pinned} aria-label={n.pinned ? 'Unpin note' : 'Pin note'} title={n.pinned ? 'Unpin' : 'Pin to sidebar'} onClick={() => p({ pinned: !n.pinned })}>{n.pinned ? <PinOff /> : <Pin />}</button>
            <MenuButton className="ibtn" label="Note options" icon={<Ellipsis />} align="end">
              {done => (
                <>
                  <div className="menu-label">Color</div>
                  {NOTE_COLORS.map(c => (
                    <MenuItem key={c} icon={<span className={`swatch-dot tone-${c}`} />} checked={n.color === c} onClick={() => { p({ color: c }); done(); }}>{COLOR_NAMES[c]}</MenuItem>
                  ))}
                  <div className="menu-sep" />
                  <MenuItem icon={<Trash2 />} danger onClick={() => { done(); navigate('/notes'); deleteNoteWithUndo(n); }}>Delete note</MenuItem>
                </>
              )}
            </MenuButton>
          </>
        )}
      />
      <article className={`page doc note-doc tone-${n.color}`}>
        <div className="note-sheet">
          <AutoText className="bare doc-title" value={n.title} maxLength={200} placeholder="Untitled" onChange={v => p({ title: v.replace(/\n/g, ' ') })} aria-label="Note title" />
          <p className="note-meta">
            Created {longDate(new Date(n.createdAt))}, {fmtTime(n.createdAt)}
            {n.source && <> · written in <Link to={n.source.path}>{n.source.label}</Link></>}
            <span className="muted"> · edited {ago(n.editedAt)}</span>
          </p>
          <div className="note-colors" role="group" aria-label="Note color">
            {NOTE_COLORS.map(c => (
              <button key={c} type="button" className={`cf-dot tone-${c}`} aria-pressed={n.color === c} aria-label={COLOR_NAMES[c]} title={COLOR_NAMES[c]} onClick={() => p({ color: c })}>
                {n.color === c && <Check aria-hidden="true" />}
              </button>
            ))}
          </div>
          <AutoText className="bare note-body" value={n.body} maxLength={50000} minRows={8} placeholder="Start writing…" onChange={v => p({ body: v })} aria-label="Note" autoFocus={!!r.query.get('new')} />
        </div>
      </article>
    </>
  );
}
