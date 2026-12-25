import { create } from 'zustand';
import { typing } from '../lib/typing';
import { useStore } from '../state/store';

/**
 * The scene can be kept ready behind the table: built, its shaders compiled, and then left
 * alone. While parked it draws a frame only when something new has loaded, so it costs the
 * visitor who is reading the table next to nothing. The same goes for the breaker in front of
 * it: nobody sees the scene before the lever is pulled, and the lever moves the smoother for it.
 */
export const usePark = create<{ parked: boolean; out: null | 'once' | 'behind' | 'again' }>(() => ({
  parked: typeof window !== 'undefined' && window.location.pathname !== '/3d',
  out: null,
}));

const OUT = 'zp.gl';
/** Within so many milliseconds a second loss is no chance any more. */
const SOON = 90_000;
/**
 * The graphics card has taken the scene's picture away. A phone does that to a page it has put aside, and to one that asks
 * too much of it. Once, the page may try again: with somebody in the diner (`once`), or with the diner waiting behind
 * the table (`behind`). A second time soon after, and the diner is not for this device right now.
 * (Where nothing can be kept, nobody could tell the second time from the first: there it is the second at once.)
 */
export function wentOut() {
  if (usePark.getState().out) return;
  let again = true;
  try {
    const now = Date.now();
    again = now - +(sessionStorage.getItem(OUT) ?? 0) < SOON;
    sessionStorage.setItem(OUT, String(now));
  } catch { /* storage unavailable */ }
  usePark.setState({ out: again ? 'again' : usePark.getState().parked ? 'behind' : 'once' });
}

/** Whether anybody sees the scene. */
export const useSeen = () => {
  const parked = usePark((s) => s.parked), dark = useStore((s) => s.phase === 'loading' || s.phase === 'ready');
  return !parked && !dark;
};

/** Whether a key is not for the diner: it is typed into something, or pressed on the table while the diner waits behind that. */
export const notOurs = (e: KeyboardEvent) => usePark.getState().parked || typing(e.target);
