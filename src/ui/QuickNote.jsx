import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Maximize2, GripHorizontal } from 'lucide-react';
import { useStore } from '../lib/store';
import { board } from '../lib/board';
import { notes, lessons, addRecord, patchRecord, removeRecord, NOTE_COLORS } from '../lib/collections';
import { route, navigate } from '../lib/router';
import { longDate } from '../lib/dates';
import { shell, setShell, toolByKey } from './tools';
import { Kbd, toast } from './kit';

/** Where the note was written, so Notes can link back ("Students · Mia"). */
function sourceFor(r) {
  const tool = toolByKey[r.name];
  if (!tool) return r.name === 'settings' ? { label: 'Settings', path: '/settings' } : { label: 'Home', path: '/' };
  let label = tool.label;
  if (r.id && r.name === 'students') label += ` · ${board.get()?.kids.find(k => k.id === r.id)?.name || 'student'}`;
  if (r.id && r.name === 'lessons') label += ` · ${lessons.get().find(l => l.id === r.id)?.title || 'Untitled lesson'}`;
  if (r.id && r.name === 'notes') label += ` · ${notes.get().find(n => n.id === r.id)?.title || 'Untitled'}`;
  return { label: label.slice(0, 80), path: r.path.slice(0, 100) };
}

const START = { x: 24, y: 24 };

function Sticky({ at, onClosed }) {
  const [title] = useState(() => longDate());
  const [draft, setDraft] = useState(() => ({ id: null, title, body: '', color: 'yellow', source: sourceFor(route.get()) }));
  const [pos, setPos] = useState(START);
  const [flash, setFlash] = useState(false);
  const ref = useRef(null), bodyRef = useRef(null);
  const live = useRef(draft);
  live.current = draft;

  useEffect(() => { bodyRef.current?.focus(); }, []);
  // pressing N again while the note is open just brings focus back
  useEffect(() => {
    bodyRef.current?.focus();
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 300);
    return () => clearTimeout(t);
  }, [at]);

  // the note is only created once there is something in it, so an opened-and-closed sticky leaves nothing behind
  const change = patch => {
    const next = { ...live.current, ...patch };
    const worth = next.body.trim() || next.title.trim() !== title;
    if (!next.id && worth) next.id = addRecord('notes', { title: next.title, body: next.body, color: next.color, source: next.source }).id;
    else if (next.id) patchRecord('notes', next.id, { title: next.title, body: next.body, color: next.color });
    live.current = next;
    setDraft(next);
  };
  const close = () => {
    const d = live.current;
    if (d.id && !d.body.trim() && (d.title.trim() === title || !d.title.trim())) removeRecord('notes', d.id);
    else if (d.id) toast(`Saved to Notes as “${d.title.trim() || 'Untitled'}”`);
    onClosed();
  };
  const openFull = () => {
    let id = live.current.id;
    if (!id) { const rec = addRecord('notes', { title: live.current.title, body: live.current.body, color: live.current.color, source: live.current.source }); id = rec.id; }
    onClosed();
    navigate(`/notes/${id}`);
  };

  const drag = e => {
    if (e.button !== 0 || e.target.closest('button, input')) return;
    const el = ref.current, sx = e.clientX, sy = e.clientY, p0 = pos;
    el.setPointerCapture(e.pointerId);
    const move = ev => {
      const w = el.offsetWidth, h = el.offsetHeight;
      setPos({
        x: Math.max(8, Math.min(innerWidth - w - 8, p0.x - (ev.clientX - sx))),
        y: Math.max(8, Math.min(innerHeight - h - 8, p0.y - (ev.clientY - sy))),
      });
    };
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  };

  return createPortal(
    <div
      ref={ref}
      className={`qnote tone-${draft.color}` + (flash ? ' flash' : '')}
      role="dialog" aria-label="Quick note"
      style={{ right: pos.x, bottom: pos.y }}
      onKeyDown={e => {
        if (e.key === 'Escape' || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) { e.preventDefault(); e.stopPropagation(); close(); return; }
        if (!e.ctrlKey && !e.metaKey) e.stopPropagation(); // keep typing away from the Rewards board and page shortcuts
      }}
    >
      <div className="qn-head" onPointerDown={drag}>
        <GripHorizontal className="qn-grip" aria-hidden="true" />
        <span className="qn-label">Quick note</span>
        <span className="qn-colors" role="radiogroup" aria-label="Color">
          {NOTE_COLORS.slice(0, 5).map(c => (
            <button key={c} type="button" role="radio" aria-checked={draft.color === c} aria-label={c} className={`qn-dot tone-${c}`} onClick={() => change({ color: c })} />
          ))}
        </span>
        <button type="button" className="ibtn sm" aria-label="Open in Notes" title="Open in Notes" onClick={openFull}><Maximize2 /></button>
        <button type="button" className="ibtn sm" aria-label="Close note" title="Close (Esc)" onClick={close}><X /></button>
      </div>
      <input className="qn-title" value={draft.title} maxLength={200} aria-label="Note title" onChange={e => change({ title: e.target.value })} />
      <textarea ref={bodyRef} className="qn-body" value={draft.body} maxLength={50000} placeholder="Write anything. It saves as you type." aria-label="Note" onChange={e => change({ body: e.target.value })} />
      <div className="qn-foot">
        <span>{draft.id ? 'Saved to Notes' : `From ${draft.source.label}`}</span>
        <span className="qn-keys"><Kbd>Esc</Kbd> close</span>
      </div>
    </div>,
    document.body,
  );
}

/** The sticky note that opens over any tool (N, or Alt+N while typing). */
export default function QuickNote() {
  const { quick } = useStore(shell);
  if (!quick) return null;
  return <Sticky at={quick.at} onClosed={() => setShell({ quick: null })} />;
}
