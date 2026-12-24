// What every sound and tune of the site is made with. A sound that starts or stops at once is heard as a crackle,
// so no note here can: each swells in and dies away, and what is written to disk is looked through for jumps first.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SR = 44100;
export const TAU = Math.PI * 2;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sounds');

/** The pitch of a note by its MIDI number. */
export const hz = (n) => 440 * 2 ** ((n - 69) / 12);
export const { sin, cos, exp, min, max } = Math;
/** From nothing to all of it, with no corner at either end. */
export const rise = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 0.5 - 0.5 * cos(Math.PI * k));
let seed = 11;
/** The same "random" numbers every time, 0 to 1. */
export const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** `sec` seconds of `wave(t)`, brought in over `attack` seconds and out over `release`. */
export function note(sec, attack, release, wave) {
  const o = new Float32Array(Math.round(sec * SR));
  for (let i = 0; i < o.length; i++) { const t = i / SR; o[i] = wave(t) * rise(t / attack) * rise((sec - t) / release); }
  return o;
}
/** The same for a pitch that changes on its way: `wave` gets the phase that `pitch(t)`, in hertz, has come to. */
export function glide(sec, attack, release, pitch, wave) {
  let phase = 0;
  return note(sec, attack, release, (t) => { const v = wave(phase, t); phase += (TAU * pitch(t)) / SR; return v; });
}

// --- the tape ---

/** An empty stereo loop. What rings past its end carries on at its start, so it joins without a seam. */
export const tape = (sec) => ({ l: new Float32Array(Math.round(sec * SR)), r: new Float32Array(Math.round(sec * SR)) });
/** Lays a note on the tape, `pan` from -1 (left) to 1 (right). */
export function put(t, at, samples, gain = 1, pan = 0) {
  const n = t.l.length, from = Math.round(at * SR) + n, a = ((pan + 1) * Math.PI) / 4, l = gain * cos(a) * Math.SQRT2, r = gain * sin(a) * Math.SQRT2;
  for (let i = 0; i < samples.length; i++) { const k = (from + i) % n; t.l[k] += samples[i] * l; t.r[k] += samples[i] * r; }
}

/** A small room round the band: eight delays that feed themselves, thinned out by three more. Played through twice, so that the loop starts in its own echo. */
export function room(t, wet = 0.16, long = 0.8, dull = 0.4) {
  const n = t.l.length, dry = [t.l.slice(), t.r.slice()];
  [t.l, t.r].forEach((side, s) => {
    const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => ({ ring: new Float32Array(d + s * 23), at: 0, last: 0 }));
    const alls = [556, 441, 341].map((d) => ({ ring: new Float32Array(d + s * 23), at: 0 }));
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) {
      const x = (dry[s][i] * 0.7 + dry[1 - s][i] * 0.3) * 0.12;
      let y = 0;
      for (const c of combs) {
        const v = c.ring[c.at];
        c.last = v * (1 - dull) + c.last * dull;
        c.ring[c.at] = x + c.last * long;
        c.at = (c.at + 1) % c.ring.length;
        y += v;
      }
      for (const a of alls) {
        const v = a.ring[a.at], w = y + v * 0.5;
        a.ring[a.at] = w;
        a.at = (a.at + 1) % a.ring.length;
        y = v - w * 0.5;
      }
      if (pass) side[i] = dry[s][i] + y * wet * 3;
    }
  });
}

// --- to disk ---

/** Takes the very top off, the way an old loudspeaker does. `loop` runs it in on the end of the loop. */
function mellow(x, cut, loop) {
  const k = 1 - exp((-TAU * cut) / SR);
  for (let stage = 0; stage < 2; stage++) {
    let y = 0;
    if (loop) for (let i = max(0, x.length - 2000); i < x.length; i++) y += (x[i] - y) * k;
    for (let i = 0; i < x.length; i++) { y += (x[i] - y) * k; x[i] = y; }
  }
}
/** The biggest jump in a sound: what is left of it above 11 kHz, where none of the instruments reaches. */
function jump(x, loop) {
  const w = (TAU * 11000) / SR, a = sin(w) / Math.SQRT2, b0 = (1 + cos(w)) / 2 / (1 + a), b1 = -(1 + cos(w)) / (1 + a), a1 = (-2 * cos(w)) / (1 + a), a2 = (1 - a) / (1 + a);
  let y = loop ? Float32Array.from([...x.slice(-4000), ...x]) : Float32Array.from([...new Float32Array(400), ...x, ...new Float32Array(400)]);
  for (let stage = 0; stage < 3; stage++) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    y = y.map((v) => { const o = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = o; return o; });
  }
  let top = 0;
  for (let i = loop ? 2000 : 0; i < y.length; i++) top = max(top, Math.abs(y[i]));
  return top;
}

/** A tune goes on for this many seconds into its own beginning: the player jumps back in there, and not at the file's edge, where an encoder is at its worst. */
const LAP = 0.2;

/**
 * Writes public/sounds/<name>.ogg, and .m4a for the browsers that cannot play that. `loud` is how loud it is on
 * average, for a tune; without it the highest peak goes to `peak`. Whatever has a jump in it is not written.
 */
export function save(name, sides, { loud, peak = 0.8, cut = 9000, quality = 2 } = {}) {
  const loop = !!loud;
  let all = sides.map((s) => Float32Array.from(s)), n = all[0].length;
  let sum = 0, top = 0;
  for (const s of all) { mellow(s, cut, loop); for (const v of s) { sum += v * v; top = max(top, Math.abs(v)); } }
  const gain = loud ? loud / Math.sqrt(sum / (n * all.length)) : peak / top;
  // the few peaks that stand out are leaned on, not cut off
  const lean = (v) => { const a = Math.abs(v); return a < 0.6 ? v : Math.sign(v) * (0.6 + 0.35 * Math.tanh((a - 0.6) / 0.35)); };
  for (const s of all) for (let i = 0; i < n; i++) s[i] = lean(s[i] * gain);
  const worst = max(...all.map((s) => jump(s, loop)));
  if (worst > 0.003) throw new Error(`${name} would crackle: it jumps by ${worst.toFixed(4)}`);
  const sec = n / SR;
  if (loop) { all = all.map((s) => Float32Array.from([...s, ...s.subarray(0, LAP * SR)])); n = all[0].length; }

  const wav = Buffer.alloc(44 + n * all.length * 2), ch = all.length;
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * ch * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(ch, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * ch * 2, 28); wav.writeUInt16LE(ch * 2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * ch * 2, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) wav.writeInt16LE(Math.round(all[c][i] * 32767 + luck() - 0.5), 44 + (i * ch + c) * 2);
  mkdirSync(out, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), 'sound-')), raw = join(work, `${name}.wav`);
  try {
    writeFileSync(raw, wav);
    const encode = (...how) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-map_metadata', '-1', ...how]);
    encode('-c:a', 'libvorbis', '-q:a', String(quality), join(out, `${name}.ogg`));
    encode('-c:a', 'aac', '-b:a', ch > 1 ? '96k' : '64k', join(out, `${name}.m4a`));
  } finally { rmSync(work, { recursive: true }); }
  console.log(`${name.padEnd(14)} ${sec.toFixed(4).padStart(8)} s  biggest jump ${worst.toFixed(5)}`);
}
