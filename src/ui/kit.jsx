import { useEffect, useLayoutEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { Check, Plus, Search, X } from 'lucide-react';
import { PAINTS } from '../lib/constants';
import { initials } from '../lib/students';
import { createStore, useStore } from '../lib/store';

/* ---------- avatar: the student's own Rewards strip color ---------- */
export function Avatar({ kid, size = '', title }) {
  if (!kid) return null;
  const p = PAINTS[kid.color] || PAINTS.blue;
  return (
    <span className={`avatar ${size}`} style={{ '--av': p.c, '--av-t': p.t }} title={title ?? kid.name} aria-hidden={title === '' ? true : undefined}>
      {initials(kid.name)}
    </span>
  );
}
export function AvatarStack({ kids, max = 4, size = '' }) {
  if (!kids.length) return null;
  return (
    <span className="avatars" aria-label={kids.map(k => k.name).join(', ')}>
      {kids.slice(0, max).map(k => <Avatar key={k.id} kid={k} size={size} title="" />)}
      {kids.length > max && <span className="more">+{kids.length - max}</span>}
    </span>
  );
}

export const Kbd = ({ children }) => <kbd className="kbd">{children}</kbd>;
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const MOD = isMac ? '⌘' : 'Ctrl';

export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <label className="toggle" title={label}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} aria-label={label} onChange={e => onChange(e.target.checked)} />
      <span aria-hidden="true" />
    </label>
  );
}

/** Textarea that grows with its text (field-sizing where supported, scrollHeight elsewhere). */
export function AutoText({ value, onChange, className = 'bare', minRows = 1, ref: outer, ...rest }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || CSS.supports?.('field-sizing', 'content')) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }, [value]);
  const setRef = el => {
    ref.current = el;
    if (typeof outer === 'function') outer(el); else if (outer) outer.current = el;
  };
  return <textarea ref={setRef} rows={minRows} className={className} value={value} onChange={e => onChange(e.target.value)} {...rest} />;
}

/** Text input that keeps the teacher's typing while focused and follows the store otherwise. */
export function useDraft(value) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  useEffect(() => { if (!focused.current) setDraft(value); }, [value]);
  return { draft, setDraft, bind: { onFocus: () => { focused.current = true; }, onBlur: () => { focused.current = false; } } };
}

/* ---------- popover / menu (fixed position, portal, never clipped) ---------- */
export function Popover({ anchor, onClose, children, align = 'start', className = 'menu', width, label }) {
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  useLayoutEffect(() => {
    if (!anchor) return;
    const place = () => {
      const r = anchor.getBoundingClientRect(), el = ref.current;
      if (!el) return;
      const w = el.offsetWidth, h = el.offsetHeight;
      let left = align === 'end' ? r.right - w : r.left;
      left = Math.max(8, Math.min(left, innerWidth - w - 8));
      let top = r.bottom + 4;
      if (top + h > innerHeight - 8 && r.top - h - 4 > 8) top = r.top - h - 4;
      setPos({ left, top: Math.max(8, Math.min(top, innerHeight - h - 8)) });
    };
    place();
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
    return () => { removeEventListener('resize', place); removeEventListener('scroll', place, true); };
  }, [anchor, align]);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current;
    (el?.querySelector('[data-autofocus]') || el?.querySelector('input, .menu-item, button'))?.focus({ preventScroll: true });
    const down = e => { if (!el?.contains(e.target) && !anchor?.contains(e.target)) closeRef.current(); };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeRef.current(); anchor?.focus?.(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = [...el.querySelectorAll('.menu-item:not(:disabled)')];
        if (!items.length) return;
        e.preventDefault();
        const i = items.indexOf(document.activeElement);
        items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
      }
    };
    document.addEventListener('pointerdown', down, true);
    el?.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down, true); el?.removeEventListener('keydown', key); };
  }, [anchor]);
  return createPortal(
    <div ref={ref} className={className} role="dialog" aria-label={label} style={{ left: pos?.left ?? -9999, top: pos?.top ?? -9999, ...(width ? { width } : {}) }}>
      {children}
    </div>,
    document.body,
  );
}

/** A button that opens a menu. `children` is (close) => menu contents. */
export function MenuButton({ children, className = 'ibtn', label, icon, text, align = 'start', width, disabled, title }) {
  const [anchor, setAnchor] = useState(null);
  const close = () => setAnchor(null);
  return (
    <>
      <button
        type="button" className={className} aria-label={text ? undefined : label} title={title ?? label} aria-haspopup="true" aria-expanded={!!anchor} disabled={disabled}
        onClick={e => setAnchor(a => (a ? null : e.currentTarget))}
      >
        {icon}{text}
      </button>
      {anchor && <Popover anchor={anchor} onClose={close} align={align} width={width} label={label}>{children(close)}</Popover>}
    </>
  );
}
export function MenuItem({ icon, children, meta, onClick, danger, checked, ...rest }) {
  return (
    <button type="button" className={'menu-item' + (danger ? ' danger' : '')} onClick={onClick} {...rest}>
      {icon}<span className="mi-label">{children}</span>
      {meta && <span className="mi-meta">{meta}</span>}
      {checked && <Check className="mi-check" />}
    </button>
  );
}

/* ---------- dialog: only where focus must be protected ---------- */
export function Dialog({ title, onClose, children, footer, width, labelId }) {
  const ref = useRef(null);
  const id = useId();
  const back = useRef(document.activeElement);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const el = ref.current;
    (el.querySelector('[data-autofocus]') || el.querySelector('input, textarea, select, button'))?.focus({ preventScroll: true });
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeRef.current(); return; }
      if (e.key === 'Tab') {
        const f = [...el.querySelectorAll('button, input, textarea, select, a[href], [tabindex="0"]')].filter(x => !x.disabled && x.getClientRects().length);
        if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    el.addEventListener('keydown', key);
    const prev = back.current;
    return () => { el.removeEventListener('keydown', key); prev?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className="dialog-backdrop" onPointerDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="dialog" role="dialog" aria-modal="true" aria-labelledby={labelId || id} style={width ? { width: `min(${width}px, 100%)` } : undefined}>
        {title && (
          <div className="dialog-head">
            <h2 id={id}>{title}</h2>
            <button type="button" className="ibtn" aria-label="Close" onClick={onClose}><X /></button>
          </div>
        )}
        {children}
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function EmptyState({ icon, tone, title, children, actions, center }) {
  return (
    <div className={'empty-state' + (center ? ' center' : '') + (tone ? ` tone-${tone}` : '')}>
      {icon && <div className="es-art" aria-hidden="true">{icon}</div>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {actions && <div className="es-row">{actions}</div>}
    </div>
  );
}

/* ---------- student picker (lessons and calendar events) ---------- */
export function StudentPicker({ all, value, onChange, label = 'Students' }) {
  const [anchor, setAnchor] = useState(null);
  const [q, setQ] = useState('');
  const chosen = value.map(id => all.find(k => k.id === id)).filter(Boolean);
  const shown = all.filter(k => k.name.toLowerCase().includes(q.trim().toLowerCase()));
  const toggle = id => onChange(value.includes(id) ? value.filter(x => x !== id) : [...value, id]);
  return (
    <>
      {chosen.map(k => (
        <span key={k.id} className="pill lg student-pill">
          <Avatar kid={k} title="" /><span>{k.name}</span>
          <button type="button" className="pill-x" aria-label={`Remove ${k.name}`} onClick={() => toggle(k.id)}><X /></button>
        </span>
      ))}
      <button type="button" className="button ghost sm" aria-haspopup="true" aria-expanded={!!anchor} onClick={e => { setQ(''); setAnchor(e.currentTarget); }}>
        <Plus />{chosen.length ? 'Add' : `Add ${label.toLowerCase()}`}
      </button>
      {anchor && (
        <Popover anchor={anchor} onClose={() => setAnchor(null)} label={label} width={260}>
          <div className="menu-search-wrap">
            <Search aria-hidden="true" />
            <input className="input menu-search" placeholder="Find a student" value={q} onChange={e => setQ(e.target.value)} data-autofocus />
          </div>
          {!all.length && <p className="menu-empty">No students yet. Add them in Students.</p>}
          {all.length > 0 && !shown.length && <p className="menu-empty">No student called “{q}”.</p>}
          {shown.slice(0, 60).map(k => (
            <MenuItem key={k.id} icon={<Avatar kid={k} title="" />} checked={value.includes(k.id)} onClick={() => toggle(k.id)}>{k.name}</MenuItem>
          ))}
        </Popover>
      )}
    </>
  );
}

/* ---------- toasts with undo ---------- */
export const toasts = createStore([]);
let toastSeq = 0;
export function toast(text, { undo, ms = undo ? 8000 : 4000 } = {}) {
  const id = ++toastSeq;
  toasts.set(list => [...list.slice(-2), { id, text, undo }]);
  setTimeout(() => toasts.set(list => list.filter(t => t.id !== id)), ms);
}
export function Toasts() {
  const list = useStore(toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {list.map(t => (
        <div key={t.id} className="toast">
          <Check aria-hidden="true" /><span>{t.text}</span>
          {t.undo && <button type="button" onClick={() => { t.undo(); toasts.set(l => l.filter(x => x.id !== t.id)); }}>Undo</button>}
        </div>
      ))}
    </div>
  );
}
