import { marked } from '../lib/marked';

/**
 * The loudspeaker. A sound that starts, stops or changes at once is heard as a crackle, so whatever is turned up or
 * down here takes a moment over it. For the same reason the browser is asked to keep eighty milliseconds of sound in
 * hand: with less, a busy moment of the 3D scene would tear a hole in the music.
 */
let ctx: AudioContext | undefined, out: GainNode | undefined;
let quiet = false;

/** Sends a gain to `to`, from wherever it is, within about `sec` seconds. */
function ease(gain: AudioParam, to: number, sec: number) {
  gain.cancelScheduledValues(ctx!.currentTime);
  gain.setTargetAtTime(to, ctx!.currentTime, sec / 4);
}

/** A browser may keep the loudspeaker shut until the visitor has pressed something, and a phone shuts it for a call: every press tries again. */
const wake = () => { if (ctx && !quiet && ctx.state !== 'running') ctx.resume().catch(() => { /* the next press will */ }); };

/** Opens the loudspeaker, once. Without one everything here does nothing. */
export function open() {
  if (ctx) return;
  try { ctx = new AudioContext({ latencyHint: 0.08 }); } catch { return; }
  out = ctx.createGain();
  out.connect(ctx.destination);
  for (const press of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(press, wake, { capture: true, passive: true });
}

/** Turns everything down, or up again. A loudspeaker that nobody hears is put to sleep. */
export function hush(on: boolean) {
  quiet = on;
  if (!ctx || !out) return;
  wake();
  ease(out.gain, on ? 0 : 1, on ? 0.12 : 0.3);
  if (on) window.setTimeout(() => { if (quiet) void ctx!.suspend(); }, 400);
}

const ready = new Map<string, AudioBuffer>();
const ogg = () => new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== '';

/** Fetches a sound by its name. Where Ogg is not understood (Safari, until 2025) the same sound comes as .m4a. */
export async function load(name: string) {
  if (!ctx || ready.has(name)) return;
  const get = async (type: string) => ctx!.decodeAudioData(await (await fetch(marked(`/sounds/${name}.${type}`))).arrayBuffer());
  ready.set(name, await (ogg() ? get('ogg').catch(() => get('m4a')) : get('m4a')));
}
/** A tune takes ten megabytes and more once it is unpacked: this lets go of it. */
export const unload = (name: string) => ready.delete(name);

function start(name: string, volume: number) {
  const buffer = ready.get(name);
  if (!buffer || !ctx || !out) return;
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = buffer;
  gain.gain.value = volume;
  source.connect(gain).connect(out);
  return { source, gain: gain.gain };
}

/** Plays a short sound. One that has not come yet, or that nobody would hear, is left out: late it would only puzzle. */
export function once(name: string, volume: number, rate = 1) {
  if (quiet || ctx?.state !== 'running') return;
  const s = start(name, volume);
  if (!s) return;
  s.source.playbackRate.value = rate;
  s.source.start();
}

/** Where in its file a tune jumps back: the file goes on into its own beginning for twice as long (LAP in scripts/synth.mjs). */
const JOIN = 0.1;

/** Plays a tune of `seconds` round and round, coming up within `fade` seconds. Returns what ends it, as gently. */
export function loop(name: string, seconds: number, volume: number, fade: number) {
  const s = start(name, 0);
  if (!s) return;
  s.source.loop = true;
  s.source.loopStart = JOIN;
  s.source.loopEnd = JOIN + seconds;
  s.source.start();
  s.gain.setTargetAtTime(volume, ctx!.currentTime, fade / 4);
  return (sec: number) => { ease(s.gain, 0, sec); s.source.stop(ctx!.currentTime + sec * 2); };
}
