import { useStore } from '../state/store';
import { startMusic } from './jukebox';
import { hush, load, once, open } from './player';

/**
 * What the diner sounds like: the record on the jukebox and, when something is pressed, one short sound of it.
 * Nothing else makes a noise by itself. All of it is made by scripts/gen-sounds.mjs and gen-tunes.mjs.
 */
const LOUD = { tap: 0.35, switch: 0.5, pop: 0.45, ding: 0.35, chime: 0.4, blip: 0.35, horn: 0.4, meow: 0.45, quack: 0.4 };
type Press = keyof typeof LOUD;

let started = false, last = -1e9;

/** Opens the loudspeaker: the lever's clunk, if it is there in time, and the music. */
export function startAudio() {
  if (started) return;
  started = true;
  open();
  const pulled = performance.now();
  for (const name of Object.keys(LOUD) as Press[]) {
    load(name).then(() => { if (name === 'switch' && performance.now() - pulled < 700) play('switch', 0.85); }, () => { /* pressed in silence */ });
  }
  void startMusic();
  // every button and link that has no sound of its own; React has already done what it does when this hears of it
  document.addEventListener('click', (e) => { if ((e.target as Element).closest?.('button, a, label, select')) play('tap'); });
  useStore.getState().set({ soundOn: true });
  hush(document.hidden);
}

/** The sound of pressing something. A tap that comes with another sound is left out. */
export function play(name: Press, rate = 1) {
  if (!started || !useStore.getState().soundOn) return;
  const now = performance.now();
  if (name === 'tap' && now - last < 90) return;
  last = now;
  once(name, LOUD[name], rate);
}

export function setMuted(muted: boolean) {
  useStore.getState().set({ soundOn: !muted });
  hush(muted || document.hidden);
}

export function toggleMute() {
  const on = useStore.getState().soundOn;
  setMuted(on);
  // it takes the loudspeaker a moment to wake up and answer
  if (!on) window.setTimeout(() => play('tap'), 150);
}

// a tab that nobody looks at keeps quiet
document.addEventListener('visibilitychange', () => { if (started) hush(document.hidden || !useStore.getState().soundOn); });
