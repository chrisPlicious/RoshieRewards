import { createStore, useStore } from './store';

/** Tiny history router: /tool or /tool/:id, plus the query string. */
function parse() {
  const parts = location.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  return { path: '/' + parts.join('/'), name: parts[0] || 'home', id: parts[1] || null, query: new URLSearchParams(location.search) };
}
export const route = createStore(parse());

export function navigate(to, { replace = false, keepScroll = false } = {}) {
  const next = new URL(to, location.origin);
  if (next.pathname + next.search === location.pathname + location.search) return;
  history[replace ? 'replaceState' : 'pushState'](null, '', next.pathname + next.search + next.hash);
  route.set(parse());
  if (!keepScroll) scrollTo(0, 0);
}
addEventListener('popstate', () => route.set(parse()));

export const useRoute = () => useStore(route);

/** An <a> that routes inside the app (and still opens in a new tab with Ctrl/Cmd-click). */
export function Link({ to, onClick, replace, ...rest }) {
  return (
    <a
      href={to}
      onClick={e => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to, { replace });
      }}
      {...rest}
    />
  );
}
