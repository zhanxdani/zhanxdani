import { create } from 'zustand';
import { typing } from '../lib/typing';
import { useStore } from '../state/store';

/**
 * The scene can be kept ready behind the table: built, its shaders compiled, and then left
 * alone. While parked it draws a frame only when something new has loaded, so it costs the
 * visitor who is reading the table next to nothing. The same goes for the breaker in front of
 * it: nobody sees the scene before the lever is pulled, and the lever moves the smoother for it.
 */
export const usePark = create<{ parked: boolean }>(() => ({
  parked: typeof window !== 'undefined' && window.location.pathname !== '/3d',
}));

/** Whether anybody sees the scene. */
export const useSeen = () => {
  const parked = usePark((s) => s.parked), dark = useStore((s) => s.phase === 'loading' || s.phase === 'ready');
  return !parked && !dark;
};

/** Whether a key is not for the diner: it is typed into something, or pressed on the table while the diner waits behind that. */
export const notOurs = (e: KeyboardEvent) => usePark.getState().parked || typing(e.target);
