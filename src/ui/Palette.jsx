import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, House, Settings, StickyNote, UserPlus, BookOpen, CalendarPlus, CornerDownLeft, FileText } from 'lucide-react';
import { useStore } from '../lib/store';
import { board } from '../lib/board';
import { notes, lessons, addRecord } from '../lib/collections';
import { addStudent } from '../lib/students';
import { navigate } from '../lib/router';
import { longDate } from '../lib/dates';
import { TOOLS, shell, setShell } from './tools';
import { Avatar, Kbd } from './kit';

/** Ctrl/Cmd+K: jump to a tool, a student, a lesson plan or a note, or start something new. */
function PaletteInner({ onClose }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef(null), listRef = useRef(null);
  const kids = useStore(board).kids, ns = useStore(notes), ls = useStore(lessons);
  const back = useRef(document.activeElement);
  useEffect(() => { inputRef.current?.focus(); const prev = back.current; return () => prev?.focus?.({ preventScroll: true }); }, []);

  const groups = useMemo(() => {
    const n = q.trim().toLowerCase();
    const has = s => !n || s.toLowerCase().includes(n);
    const go = path => () => navigate(path);
    const actions = [
      { id: 'a-note', label: 'Quick note', hint: <Kbd>N</Kbd>, icon: <StickyNote />, run: () => setShell({ quick: { at: Date.now() } }) },
      { id: 'a-event', label: 'New event', icon: <CalendarPlus />, run: go('/calendar?new=1') },
      { id: 'a-lesson', label: 'New lesson plan', icon: <BookOpen />, run: () => { const r = addRecord('lessons', { title: '' }); navigate(`/lessons/${r.id}?new=1`); } },
      { id: 'a-student', label: 'New student', icon: <UserPlus />, run: () => { const k = addStudent({ name: '' }); if (k) navigate(`/students/${k.id}?new=1`); } },
      { id: 'a-fullnote', label: 'New note', icon: <FileText />, run: () => { const r = addRecord('notes', { title: longDate(), color: 'yellow' }); navigate(`/notes/${r.id}?new=1`); } },
    ].filter(a => has(a.label));
    const places = [
      { id: 'p-home', label: 'Home', icon: <House />, run: go('/') },
      ...TOOLS.map(t => ({ id: `p-${t.key}`, label: t.label, icon: <t.Icon />, tone: t.tone, run: go(t.path) })),
      { id: 'p-settings', label: 'Settings', icon: <Settings />, run: go('/settings') },
    ].filter(p => has(p.label));
    const students = kids.filter(k => has(k.name) || (n && has(k.level))).slice(0, n ? 8 : 4)
      .map(k => ({ id: `s-${k.id}`, label: k.name, meta: k.level, icon: <Avatar kid={k} title="" />, run: go(`/students/${k.id}`) }));
    const plans = ls.filter(l => has(l.title || 'Untitled lesson') || (n && l.vocab.some(has))).sort((a, b) => b.editedAt - a.editedAt).slice(0, n ? 6 : 3)
      .map(l => ({ id: `l-${l.id}`, label: l.title || 'Untitled lesson', icon: <BookOpen />, tone: 'green', run: go(`/lessons/${l.id}`) }));
    const noteHits = ns.filter(x => has(x.title) || (n && has(x.body))).sort((a, b) => b.editedAt - a.editedAt).slice(0, n ? 6 : 3)
      .map(x => ({ id: `n-${x.id}`, label: x.title || 'Untitled', meta: n && !has(x.title) ? 'in note' : '', icon: <StickyNote />, tone: x.color, run: go(`/notes/${x.id}`) }));
    return [
      ['Go to', places], ['Create', actions], ['Students', students], ['Lesson plans', plans], ['Notes', noteHits],
    ].filter(([, items]) => items.length);
  }, [q, kids, ns, ls]);

  const flat = groups.flatMap(([, items]) => items);
  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);
  const run = item => { onClose(); item.run(); };

  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => (a + 1) % Math.max(1, flat.length)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a - 1 + flat.length) % Math.max(1, flat.length)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (flat[active]) run(flat[active]); }
    else if (e.key === 'Tab') e.preventDefault();
    if (!e.ctrlKey && !e.metaKey) e.stopPropagation();
  };

  let i = -1;
  return createPortal(
    <div className="dialog-backdrop palette-backdrop" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKey}>
        <div className="pal-input">
          <Search aria-hidden="true" />
          <input ref={inputRef} value={q} onChange={e => setQ(e.target.value)} placeholder="Search students, lessons, notes, or jump to a tool"
            role="combobox" aria-expanded="true" aria-controls="palList" aria-activedescendant={flat[active] ? `pal-${flat[active].id}` : undefined} aria-autocomplete="list" />
          <Kbd>Esc</Kbd>
        </div>
        <div className="pal-list" id="palList" role="listbox" ref={listRef} aria-label="Results">
          {!flat.length && <p className="pal-empty">Nothing matches “{q}”.</p>}
          {groups.map(([name, items]) => (
            <div key={name} role="group" aria-label={name}>
              <div className="pal-group">{name}</div>
              {items.map(item => {
                i++;
                const idx = i;
                return (
                  <button key={item.id} id={`pal-${item.id}`} type="button" role="option" aria-selected={idx === active} data-active={idx === active}
                    className={'pal-item' + (item.tone ? ` tone-${item.tone}` : '')} onMouseMove={() => setActive(idx)} onClick={() => run(item)} tabIndex={-1}>
                    <span className="pal-ic">{item.icon}</span>
                    <span className="pal-label">{item.label}</span>
                    {item.meta && <span className="pal-meta">{item.meta}</span>}
                    {item.hint}
                    {idx === active && <CornerDownLeft className="pal-enter" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function Palette() {
  const { palette } = useStore(shell);
  if (!palette) return null;
  return <PaletteInner onClose={() => setShell({ palette: false })} />;
}
