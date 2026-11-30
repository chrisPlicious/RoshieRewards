import { useEffect, useState } from 'react';
import {
  House, Search, Settings, ChevronsUpDown, PanelLeftClose, PanelLeftOpen, Menu, StickyNote, LogOut, LogIn,
  CloudCheck, CloudOff, LoaderCircle, HardDrive, Pin,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { ui, board, onBoardCount } from '../lib/board';
import { notes, events, lessons } from '../lib/collections';
import { Link, useRoute } from '../lib/router';
import { occurrences, startOfDay, DAY } from '../lib/dates';
import { TOOLS, shell, setShell, toggleSidebar, session } from './tools';
import { Kbd, MOD, MenuButton, MenuItem } from './kit';

export const BrandMark = ({ lg }) => (
  <span className={'mark' + (lg ? ' lg' : '')} aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.8l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.6l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" /></svg>
  </span>
);

const SYNC = {
  saving: { Icon: LoaderCircle, text: 'Saving…', cls: 'saving' },
  saved: { Icon: CloudCheck, text: 'Saved', cls: 'saved' },
  error: { Icon: CloudOff, text: 'Not saved yet', cls: 'error', title: 'Can’t reach the internet. Your changes will save when it’s back.' },
};
export function SyncState({ className = 'sync-state' }) {
  const { sync } = useStore(ui);
  const { mode } = useStore(session);
  if (mode !== 'cloud') return <span className={className} title="Everything is saved in this browser only"><HardDrive aria-hidden="true" /><span className="label">On this computer</span></span>;
  const s = SYNC[sync] || SYNC.saved;
  return <span className={`${className} ${s.cls}`} title={s.title} role="status"><s.Icon aria-hidden="true" /><span className="label">{s.text}</span></span>;
}

function useCounts() {
  const b = useStore(board), n = useStore(notes), e = useStore(events), l = useStore(lessons);
  const t0 = startOfDay(new Date()).getTime();
  return {
    rewards: onBoardCount(b) || '',
    calendar: occurrences(e, t0, t0 + DAY).length || '',
    notes: n.length || '',
    lessons: l.filter(x => x.status !== 'taught').length || '',
    students: b.kids.length || '',
  };
}

export function Sidebar({ mode, user, onSignIn, onSignOut }) {
  const r = useRoute();
  const counts = useCounts();
  const pinned = useStore(notes).filter(n => n.pinned).slice(0, 8);
  const teacher = useStore(board).teacherName;
  const close = () => setShell({ sideOpen: false });
  return (
    <aside className="side" aria-label="Workspace">
      <div className="side-top">
        <MenuButton
          className="ws-switch" label="Workspace menu" width={260}
          icon={<BrandMark />}
          text={<><span className="ws-name">{teacher ? `Teacher ${teacher}` : 'Teacher Rosh'} Tools</span><ChevronsUpDown className="chev" aria-hidden="true" /></>}
        >
          {done => (
            <>
              <div className="menu-label">{mode === 'cloud' ? user?.email : 'Saved on this computer only'}</div>
              <Link className="menu-item" to="/settings" onClick={() => { done(); close(); }}><Settings /><span className="mi-label">Settings</span></Link>
              <div className="menu-sep" />
              {mode === 'cloud'
                ? <MenuItem icon={<LogOut />} onClick={() => { done(); onSignOut(); }}>Sign out</MenuItem>
                : <MenuItem icon={<LogIn />} onClick={() => { done(); onSignIn(); }}>Sign in to save online</MenuItem>}
            </>
          )}
        </MenuButton>
      </div>
      <nav className="side-scroll">
        <button type="button" className="nav-item" onClick={() => { close(); setShell({ palette: true }); }}>
          <Search className="ni-icon" aria-hidden="true" /><span className="ni-label">Search</span><Kbd>{MOD} K</Kbd>
        </button>
        <Link className="nav-item" to="/" aria-current={r.name === 'home' ? 'page' : undefined} onClick={close}>
          <House className="ni-icon" aria-hidden="true" /><span className="ni-label">Home</span>
        </Link>
        <button type="button" className="nav-item" onClick={() => { close(); setShell({ quick: { at: Date.now() } }); }}>
          <StickyNote className="ni-icon" aria-hidden="true" /><span className="ni-label">Quick note</span><Kbd>N</Kbd>
        </button>

        <div className="side-group">
          <div className="side-label">Tools</div>
          {TOOLS.map(t => (
            <Link key={t.key} className={`nav-item tone-${t.tone}`} to={t.path} aria-current={r.name === t.key ? 'page' : undefined} onClick={close}>
              <t.Icon className="ni-icon toned" aria-hidden="true" /><span className="ni-label">{t.label}</span>
              {counts[t.key] !== '' && <span className="ni-meta">{counts[t.key]}</span>}
            </Link>
          ))}
        </div>

        {pinned.length > 0 && (
          <div className="side-group">
            <div className="side-label">Pinned notes <Pin aria-hidden="true" className="side-pin" /></div>
            {pinned.map(n => (
              <Link key={n.id} className={`nav-item sub tone-${n.color}`} to={`/notes/${n.id}`} aria-current={r.name === 'notes' && r.id === n.id ? 'page' : undefined} onClick={close}>
                <span className="dot" aria-hidden="true" /><span className="ni-label">{n.title || 'Untitled'}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>
      <div className="side-foot">
        <SyncState />
        <Link className="nav-item" to="/settings" aria-current={r.name === 'settings' ? 'page' : undefined} onClick={close}>
          <Settings className="ni-icon" aria-hidden="true" /><span className="ni-label">Settings</span>
        </Link>
      </div>
    </aside>
  );
}

/** Page top bar: sidebar toggle, breadcrumbs, save status and the page's own actions. */
export function Topbar({ crumbs = [], actions }) {
  const { collapsed } = useStore(shell);
  const [edge, setEdge] = useState(false);
  useEffect(() => {
    const on = () => setEdge(scrollY > 2);
    on(); addEventListener('scroll', on, { passive: true });
    return () => removeEventListener('scroll', on);
  }, []);
  return (
    <header className={'tbar' + (edge ? ' edge' : '')}>
      <button type="button" className="ibtn side-toggle" aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'} title={`${collapsed ? 'Open' : 'Close'} sidebar (${MOD}+\\)`} onClick={toggleSidebar}>
        <Menu className="only-narrow" aria-hidden="true" />
        {collapsed ? <PanelLeftOpen className="only-wide" aria-hidden="true" /> : <PanelLeftClose className="only-wide" aria-hidden="true" />}
      </button>
      <nav className="crumbs" aria-label="Breadcrumb">
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          const inner = <>{c.Icon && <c.Icon aria-hidden="true" />}<span>{c.label}</span></>;
          return (
            <span key={i} style={{ display: 'contents' }}>
              {i > 0 && <span className="crumb-sep" aria-hidden="true">/</span>}
              {c.to && !last
                ? <Link className={'crumb' + (c.tone ? ` tone-${c.tone}` : '')} to={c.to}>{inner}</Link>
                : <span className={'crumb here' + (c.tone ? ` tone-${c.tone}` : '')} aria-current={last ? 'page' : undefined}>{inner}</span>}
            </span>
          );
        })}
      </nav>
      <div className="top-actions">
        <SyncState className="top-status" />
        {actions}
      </div>
    </header>
  );
}

/** Sidebar + main column. */
export default function Shell({ children, mode, user, onSignIn, onSignOut }) {
  const { collapsed, sideOpen, present } = useStore(shell);
  return (
    <div className={'t-app' + (collapsed ? ' collapsed' : '') + (sideOpen ? ' side-open' : '') + (present ? ' present' : '')}>
      <Sidebar mode={mode} user={user} onSignIn={onSignIn} onSignOut={onSignOut} />
      {sideOpen && <div className="side-scrim" onClick={() => setShell({ sideOpen: false })} />}
      <main className="main" id="main">{children}</main>
    </div>
  );
}
