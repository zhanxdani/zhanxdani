// The jukebox's records: three original tunes in the manner of the fifties, synthesized from
// nothing (no samples, no existing melodies). Output: public/sounds/tune-*.ogg (or .wav without ffmpeg).
// Run alone with `node scripts/gen-tunes.mjs`, or as part of `node scripts/gen-sounds.mjs`.
import { writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SR = 22050;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sounds');
mkdirSync(out, { recursive: true });

let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
const TAU = Math.PI * 2;

/** A loop of `sec` seconds. Notes that ring past its end carry on at its start, so it joins without a seam. */
const tape = (sec) => new Float32Array(Math.round(sec * SR));
const put = (buf, at, note, gain = 1) => {
  const i0 = Math.round(at * SR);
  for (let i = 0; i < note.length; i++) buf[(i0 + i) % buf.length] += note[i] * gain;
};

// --- instruments: each returns the samples of one note ---

/** A plucked string (Karplus–Strong): a burst of noise going round a delay line, losing its top each time. */
function pluck(n, dur, bright = 0.5, damp = 0.996) {
  const N = Math.max(2, Math.round(SR / hz(n)));
  const ring = new Float32Array(N);
  let last = 0;
  for (let i = 0; i < N; i++) { last += (rnd() - last) * (0.25 + bright * 0.75); ring[i] = last; }
  const o = new Float32Array(Math.round(dur * SR));
  for (let i = 0; i < o.length; i++) {
    const j = i % N, v = ring[j];
    o[i] = v * Math.min(1, (o.length - i) / (0.02 * SR));
    ring[j] = (v + ring[(j + 1) % N]) * 0.5 * damp;
  }
  return o;
}
/** An electric piano: a sine with a bell on top that dies away faster than the note. */
function keys(n, dur) {
  const f = hz(n), o = new Float32Array(Math.round(dur * SR));
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, rel = Math.min(1, (dur - t) / 0.04);
    o[i] = (Math.sin(TAU * f * t) * Math.exp(-t * 2.2) + Math.sin(TAU * f * 2 * t) * 0.35 * Math.exp(-t * 6) + Math.sin(TAU * f * 4 * t) * 0.12 * Math.exp(-t * 14)) * Math.min(1, t / 0.004) * rel;
  }
  return o;
}
/** An upright bass: a round low note with a thump at the front. */
function bass(n, dur) {
  const f = hz(n), o = new Float32Array(Math.round(dur * SR));
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, rel = Math.min(1, (dur - t) / 0.03);
    o[i] = (Math.sin(TAU * f * t + Math.sin(TAU * f * t) * 0.5 * Math.exp(-t * 9)) * Math.exp(-t * 2.6) + Math.sin(TAU * f * 2 * t) * 0.2 * Math.exp(-t * 7)) * Math.min(1, t / 0.006) * rel;
  }
  return o;
}
/** A voice-like lead: a sine with slow vibrato that swells in. */
function croon(n, dur) {
  const f = hz(n), o = new Float32Array(Math.round(dur * SR));
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / SR, vib = 1 + 0.006 * Math.sin(TAU * 5.2 * t) * Math.min(1, t / 0.35);
    ph += (TAU * f * vib) / SR;
    o[i] = (Math.sin(ph) + 0.22 * Math.sin(ph * 2) + 0.08 * Math.sin(ph * 3)) * Math.min(1, t / 0.07) * Math.min(1, (dur - t) / 0.12);
  }
  return o;
}
/** A brush on a snare, a closed hat, a soft kick. */
function brush(dur = 0.16, tone = 0.5) {
  const o = new Float32Array(Math.round(dur * SR));
  let lp = 0;
  for (let i = 0; i < o.length; i++) { const t = i / SR, w = rnd(); lp += (w - lp) * tone; o[i] = (w - lp) * Math.exp(-t / (dur * 0.3)) * Math.min(1, t / 0.002); }
  return o;
}
function kick() {
  const o = new Float32Array(Math.round(0.22 * SR));
  let ph = 0;
  for (let i = 0; i < o.length; i++) { const t = i / SR; ph += (TAU * (48 + 90 * Math.exp(-t * 38))) / SR; o[i] = Math.sin(ph) * Math.exp(-t * 16); }
  return o;
}

function save(name, buf) {
  const n = buf.length, wavBuf = Buffer.alloc(44 + n * 2);
  wavBuf.write('RIFF', 0); wavBuf.writeUInt32LE(36 + n * 2, 4); wavBuf.write('WAVE', 8);
  wavBuf.write('fmt ', 12); wavBuf.writeUInt32LE(16, 16); wavBuf.writeUInt16LE(1, 20); wavBuf.writeUInt16LE(1, 22);
  wavBuf.writeUInt32LE(SR, 24); wavBuf.writeUInt32LE(SR * 2, 28); wavBuf.writeUInt16LE(2, 32); wavBuf.writeUInt16LE(16, 34);
  wavBuf.write('data', 36); wavBuf.writeUInt32LE(n * 2, 40);
  let peak = 0; for (const s of buf) peak = Math.max(peak, Math.abs(s));
  const g = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < n; i++) wavBuf.writeInt16LE(Math.round(buf[i] * g * 32767), 44 + i * 2);
  const wav = join(out, `${name}.wav`);
  writeFileSync(wav, wavBuf);
  try {
    execSync(`ffmpeg -y -loglevel error -i "${wav}" -c:a libvorbis -q:a 3 "${join(out, `${name}.ogg`)}"`);
    unlinkSync(wav);
    console.log('wrote', `${name}.ogg`, (n / SR).toFixed(2) + 's');
  } catch { console.log('ffmpeg not found: kept', `${name}.wav`); }
}

// --- 1. Reactor Boogie: a twelve-bar shuffle in F, walking bass, piano stabs and a climbing lick ---
{
  const beat = 60 / 132, bar = beat * 4, swing = beat * 0.66;
  const roots = [41, 41, 41, 41, 46, 46, 41, 41, 48, 46, 41, 48]; // F F F F | Bb Bb F F | C Bb F C
  const t = tape(bar * 12);
  const walk = [[0, 4, 7, 9], [10, 9, 7, 4]];
  const lick = [
    [[0, 0, 0.5], [0.66, 4, 0.3], [1, 7, 0.5], [1.66, 9, 0.3], [2, 10, 0.8], [3, 9, 0.4], [3.66, 7, 0.3]],
    [[0, 12, 0.3], [0.66, 10, 0.3], [1, 9, 0.5], [2, 7, 0.9], [3.66, 4, 0.3]],
  ];
  roots.forEach((r, b) => {
    const at = b * bar;
    for (let q = 0; q < 4; q++) {
      const n = r + walk[b % 2][q];
      put(t, at + q * beat, bass(n, beat * 0.62), 0.9);
      put(t, at + q * beat + swing, bass(n, beat * 0.3), 0.5);
      put(t, at + q * beat, brush(0.05, 0.8), 0.1);
      put(t, at + q * beat + swing, brush(0.04, 0.8), 0.07);
      if (q % 2 === 1) put(t, at + q * beat, brush(0.2, 0.45), 0.34);
    }
    // seventh chords, stabbed just behind beats two and four
    for (const q of [1, 3]) for (const iv of [0, 4, 7, 10]) put(t, at + q * beat + swing, keys(r + 24 + iv, beat * 0.5), 0.12);
    for (const [q, iv, len] of lick[b % 2]) put(t, at + q * beat, keys(r + 36 + iv, len * beat * 1.4), 0.3);
  });
  save('tune-boogie', t);
}

// --- 2. Half-Life Slow Dance: a 12/8 ballad in G, piano triplets under a crooned line ---
{
  const beat = 0.84, bar = beat * 4, trip = beat / 3;
  const chords = [[43, [59, 62, 67]], [40, [59, 64, 67]], [36, [60, 64, 67]], [38, [57, 62, 66]]]; // G Em C D
  const t = tape(bar * 8);
  // the tune: [beat in the eight bars, note, length in beats]
  const line = [
    [0, 71, 2], [2, 74, 1], [3, 71, 1], [4, 67, 3], [7, 69, 1], [8, 72, 2], [10, 76, 1], [11, 72, 1], [12, 69, 2], [14, 66, 1], [15, 69, 1],
    [16, 74, 2], [18, 71, 2], [20, 76, 3], [23, 74, 1], [24, 72, 1], [25, 71, 1], [26, 69, 1], [27, 67, 1], [28, 69, 3],
  ];
  for (let b = 0; b < 8; b++) {
    const [root, notes] = chords[b % 4], at = b * bar;
    put(t, at, bass(root, beat * 1.8), 0.8);
    put(t, at + beat * 2, bass(root + 7, beat * 0.9), 0.6);
    put(t, at + beat * 3 + trip * 2, bass(root + (b % 4 === 3 ? 5 : 7), trip), 0.5);
    for (let q = 0; q < 4; q++) {
      for (let k = 0; k < 3; k++) for (const n of notes) put(t, at + q * beat + k * trip, keys(n, trip * 1.6), k === 0 ? 0.1 : 0.065);
      if (q % 2 === 1) put(t, at + q * beat, brush(0.3, 0.3), 0.2);
      for (let k = 0; k < 3; k++) put(t, at + q * beat + k * trip, brush(0.04, 0.85), 0.04);
    }
  }
  for (const [q, n, len] of line) put(t, q * beat, croon(n, len * beat * 0.97), 0.3);
  save('tune-slowdance', t);
}

// --- 3. Isotope Twist: a twangy instrumental in E minor, picked guitar over a driving bass ---
{
  const beat = 60 / 152, bar = beat * 4, half = beat / 2;
  // [bass root, third above it] for sixteen bars: eight of picking, eight with the tune on top
  const E = [40, 3], G = [43, 4], A = [45, 3], B = [47, 4], D = [38, 4], C = [36, 4];
  const bars = [E, E, G, G, A, A, B, B, E, D, C, B, E, D, C, E];
  const t = tape(bar * 16);
  const tune = [
    [0, 76, 2], [2, 79, 1], [3, 76, 1], [4, 74, 2], [6, 78, 1], [7, 74, 1], [8, 72, 2], [10, 76, 1], [11, 72, 1], [12, 71, 3.5],
    [16, 76, 1], [17, 79, 1], [18, 83, 2], [20, 81, 2], [22, 78, 2], [24, 79, 1], [25, 76, 1], [26, 78, 1], [27, 75, 1], [28, 76, 3.5],
  ];
  const twang = (at, n, len, gain) => {
    const note = pluck(n, len, 0.9, 0.9975);
    put(t, at, note, gain);
    // the slap of a tape echo behind every note
    put(t, at + 0.13, note, gain * 0.32);
  };
  bars.forEach(([root, third], b) => {
    const at = b * bar;
    for (let e = 0; e < 8; e++) {
      put(t, at + e * half, pluck(root, half * 0.9, 0.35, 0.992), e % 2 ? 0.5 : 0.7);
      put(t, at + e * half, brush(0.03, 0.9), 0.06);
    }
    for (const q of [0, 2]) put(t, at + q * beat, kick(), 0.7);
    put(t, at + 2.5 * beat, kick(), 0.4);
    for (const q of [1, 3]) put(t, at + q * beat, brush(0.14, 0.55), 0.4);
    // the picking: root, fifth, octave, third, round and round
    const up = [12, 19, 24, 19, 24 + third, 19, 24, 19];
    for (let e = 0; e < 8; e++) twang(at + e * half, root + up[e], half * 1.8, b < 8 ? 0.34 : 0.2);
  });
  for (const [q, n, len] of tune) twang(8 * bar + q * beat, n, len * beat, 0.6);
  save('tune-twist', t);
}
