// A tiny "router": the whole app state that matters lives in the URL query,
// e.g. ?view=entry&id=5 or ?q=port&tag=node. Refresh and Back keep working.
import { reactive, readonly } from 'vue';

const parse = () => Object.fromEntries(new URLSearchParams(window.location.search));

const state = reactive({ params: parse() });

// Browser Back/Forward buttons.
window.addEventListener('popstate', () => {
  state.params = parse();
});

function go(params, { replace = false } = {}) {
  // URL values are always strings, so store them as strings too (id 5 → "5").
  const clean = Object.fromEntries(
    Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '')
      .map(([k, v]) => [k, String(v)]),
  );
  const qs = new URLSearchParams(clean).toString();
  const url = qs ? `?${qs}` : window.location.pathname;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
  state.params = clean;
  if (!replace) window.scrollTo(0, 0);
}

export function useRoute() {
  return { route: readonly(state), go };
}
