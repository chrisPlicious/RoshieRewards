import { Trophy, CalendarDays, StickyNote, BookOpen, Users } from 'lucide-react';
import { createStore } from '../lib/store';

/** The five tools, in launcher order. `tone` is the tool's Notion color. */
export const TOOLS = [
  { key: 'rewards', path: '/rewards', label: 'Rewards', Icon: Trophy, tone: 'orange' },
  { key: 'calendar', path: '/calendar', label: 'Scheduler', Icon: CalendarDays, tone: 'blue' },
  { key: 'notes', path: '/notes', label: 'Notes', Icon: StickyNote, tone: 'yellow' },
  { key: 'lessons', path: '/lessons', label: 'Lesson Planner', Icon: BookOpen, tone: 'green' },
  { key: 'students', path: '/students', label: 'Students', Icon: Users, tone: 'purple' },
];
export const toolByKey = Object.fromEntries(TOOLS.map(t => [t.key, t]));

const read = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v === '1'; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* private mode */ } };

/** Who is signed in: mode is 'cloud' (Supabase account) or 'guest' (this browser only). */
export const session = createStore({ mode: null, user: null });

/** Workspace chrome state: sidebar, present mode, command palette and the quick note. */
export const shell = createStore({ collapsed: read('trt-side-collapsed', false), sideOpen: false, present: false, palette: false, quick: null });
export const setShell = patch => shell.set(s => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }));
export function toggleSidebar() {
  if (matchMedia('(max-width: 900px)').matches) setShell(s => ({ sideOpen: !s.sideOpen }));
  else setShell(s => { write('trt-side-collapsed', !s.collapsed); return { collapsed: !s.collapsed }; });
}
