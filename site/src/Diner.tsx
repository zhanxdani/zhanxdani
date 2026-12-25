import { useStore } from './state/store';
import { setMuted, startAudio } from './audio/sound';
import './state/resume';

export { default } from './Pizzeria3D';

/** Whether the sound was on when the visitor last left the diner for the table. */
let wasOn = false;

/** The visitor is on the way in: a browser lets sound start only while a press is still fresh. */
export function arm() {
  if (useStore.getState().phase === 'ready') startAudio();
}

/**
 * The visitor asked for the diner from the table. If the scene finished warming up behind the
 * table, that click is the lever: the power comes on at once. Otherwise the loader is still
 * there and its own lever does it.
 */
export function enter() {
  const s = useStore.getState();
  if (s.phase === 'ready') { startAudio(); s.set({ phase: 'entering' }); }
  back();
}

/** The diner is in front again, by whichever button: it plays on, if it was playing. */
export function back() {
  if (wasOn) setMuted(false);
  wasOn = false;
}

/** Back to the table: the diner goes quiet, and remembers that it was playing. (Whoever takes a link there is seen leaving twice.) */
export function leave() {
  if (!useStore.getState().soundOn) return;
  wasOn = true;
  setMuted(true);
}

/** Calls back once the lever could be pulled; returns how to stop listening. */
export function whenReady(cb: () => void) {
  if (useStore.getState().phase !== 'loading') { cb(); return () => {}; }
  const off = useStore.subscribe((s) => { if (s.phase !== 'loading') { off(); cb(); } });
  return off;
}
