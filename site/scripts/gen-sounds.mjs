// Generates every sound used by the site procedurally (no third-party samples).
// Output: public/sounds/*.wav  — run with `node scripts/gen-sounds.mjs`.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './gen-tunes.mjs'; // the jukebox's records

const SR = 22050;
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'sounds');
mkdirSync(out, { recursive: true });

function wav(name, samples) {
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  let peak = 0; for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const g = peak > 0 ? 0.9 / peak : 1;
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(samples[i] * g * 32767), 44 + i * 2);
  writeFileSync(join(out, name), buf);
  console.log('wrote', name, (n / SR).toFixed(2) + 's');
}
const gen = (sec, fn) => Float32Array.from({ length: Math.floor(sec * SR) }, (_, i) => fn(i / SR, i));
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
const lerp = (a, b, t) => a + (b - a) * t;
const env = (t, a, d) => Math.min(1, t / a) * Math.exp(-Math.max(0, t - a) / d);

// Reactor hum: low drone with slow throb (loop 4s)
wav('reactor-hum.wav', gen(4, (t) => {
  const throb = 0.7 + 0.3 * Math.sin(t * Math.PI * 2 * 0.5);
  return (Math.sin(t * 2 * Math.PI * 55) * 0.5 + Math.sin(t * 2 * Math.PI * 110) * 0.3 + Math.sin(t * 2 * Math.PI * 165) * 0.1 + rnd() * 0.04) * throb;
}));
// Neon buzz (loop 2s)
wav('neon-buzz.wav', gen(2, (t) => {
  let s = 0; for (let h = 1; h <= 6; h++) s += Math.sin(t * 2 * Math.PI * 120 * h) / (h * h);
  return s * (0.8 + 0.2 * Math.sin(t * 2 * Math.PI * 7)) + rnd() * 0.02;
}));
// Geiger click
wav('geiger.wav', gen(0.03, (t) => rnd() * Math.exp(-t * 300) + Math.sin(t * 2 * Math.PI * 3000) * Math.exp(-t * 500) * 0.5));
// Switch clack
wav('switch.wav', gen(0.25, (t) => rnd() * Math.exp(-t * 80) * 0.8 + Math.sin(t * 2 * Math.PI * 90) * Math.exp(-t * 25)));
// Camera whoosh
let lp = 0;
wav('whoosh.wav', gen(1.2, (t) => { lp += (rnd() - lp) * lerp(0.05, 0.4, Math.sin(t / 1.2 * Math.PI)); return lp * Math.sin(t / 1.2 * Math.PI) ** 1.5; }));
// TV power on: rising whine + pop
wav('tv-on.wav', gen(0.9, (t) => Math.sin(t * 2 * Math.PI * lerp(200, 1800, t / 0.9)) * env(t, 0.05, 0.3) * 0.5 + (t < 0.03 ? rnd() * Math.exp(-t * 200) : 0)));
// Siren (loop 2s, slow sweep)
wav('siren.wav', gen(2, (t) => Math.sin(t * 2 * Math.PI * (650 + 250 * Math.sin(t * Math.PI))) * 0.6));
// Glitch burst
wav('glitch.wav', gen(0.18, (t, i) => ((i >> 5) & 1 ? 1 : -1) * rnd() * Math.exp(-t * 20) * 0.6));
// Hover pop
wav('pop.wav', gen(0.08, (t) => Math.sin(t * 2 * Math.PI * lerp(900, 300, t / 0.08)) * Math.exp(-t * 60)));
// Robot blip
wav('blip.wav', gen(0.12, (t) => Math.sign(Math.sin(t * 2 * Math.PI * 880)) * 0.3 * Math.exp(-t * 30)));
// Pizza rain ding
wav('ding.wav', gen(0.5, (t) => Math.sin(t * 2 * Math.PI * 1320) * Math.exp(-t * 8) * 0.5 + Math.sin(t * 2 * Math.PI * 1980) * Math.exp(-t * 12) * 0.2));

// Background melody: a soft 50s diner progression (I–vi–IV–V in C), triangle chords + walking bass + brush noise. Loop 16s.
const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const chords = [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]]; // C Am F G
const bass = [[48, 52, 55, 52], [45, 48, 52, 48], [41, 45, 48, 45], [43, 47, 50, 47]];
const lead = [72, 71, 69, 67, 69, 71, 72, 74, 76, 74, 72, 71, 69, 67, 65, 67, 72, 71, 69, 67, 69, 71, 72, 74, 79, 77, 76, 74, 72, 74, 72, 71];
const tri = (ph) => 2 * Math.abs(2 * (ph - Math.floor(ph + 0.5))) - 1;
wav('melody.wav', gen(16, (t) => {
  const bar = Math.floor(t / 4) % 4, beat = Math.floor(t / 1) % 4, eighth = Math.floor(t / 0.5) % 32;
  const tb = t % 1, te = t % 0.5;
  let s = 0;
  for (const n of chords[bar]) s += tri(t * NOTE(n)) * 0.08 * (0.6 + 0.4 * Math.exp(-tb * 3));
  s += Math.sin(t * 2 * Math.PI * NOTE(bass[bar][beat])) * 0.22 * Math.exp(-tb * 2.5);
  const ln = lead[eighth];
  s += (Math.sin(t * 2 * Math.PI * NOTE(ln)) + 0.3 * Math.sin(t * 2 * Math.PI * NOTE(ln) * 2)) * 0.09 * Math.exp(-te * 4);
  if (beat % 2 === 1) s += rnd() * 0.03 * Math.exp(-tb * 20);
  return s;
}));

// The delivery car. Engine: a lumpy idle of pulses at the firing rate, a seamless 2s loop whose pitch the game bends with speed.
const saw = (ph) => 2 * (ph - Math.floor(ph + 0.5));
let elp = 0;
wav('engine.wav', gen(2, (t) => {
  const fire = 36; // pulses a second: a whole number of them fits the loop
  const ph = (t * fire) % 1;
  const thump = Math.exp(-ph * 7) * (1 + 0.25 * Math.sin(2 * Math.PI * t * 9));
  const body = saw(t * fire) * 0.35 + saw(t * fire * 2) * 0.18 + Math.sin(2 * Math.PI * t * fire * 0.5) * 0.5;
  elp += (rnd() - elp) * 0.12;
  return body * (0.55 + 0.45 * thump) + elp * 0.25 * thump;
}));
// Horn: two brassy notes a minor third apart, the way a fifties two-tone horn sounds
wav('horn.wav', gen(0.42, (t) => {
  const a = Math.min(1, t / 0.015) * Math.min(1, (0.42 - t) / 0.05);
  let s = 0;
  for (const f of [349, 415]) for (let h = 1; h <= 7; h += 2) s += Math.sin(2 * Math.PI * f * h * t) / h;
  return Math.tanh(s * 1.4) * a * 0.6;
}));
// Flying saucer: a wobbling pair of tones, loop 2s
wav('ufo.wav', gen(2, (t) => {
  const wob = Math.sin(2 * Math.PI * 6 * t) * 26;
  return (Math.sin(2 * Math.PI * (310 + wob) * t + Math.sin(2 * Math.PI * 3 * t) * 2) * 0.5 + Math.sin(2 * Math.PI * (466 + wob * 1.5) * t) * 0.3) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 1 * t));
}));
// Cat: a short mew, the pitch rising and falling away
let mph = 0;
wav('meow.wav', gen(0.5, (t) => {
  const k = t / 0.5;
  mph += (2 * Math.PI * (520 + 420 * Math.sin(Math.PI * Math.pow(k, 0.6)) - 160 * k)) / SR;
  const a = Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 0.7;
  return (Math.sin(mph) * 0.6 + Math.sin(mph * 2) * 0.28 + Math.sin(mph * 3) * 0.16) * a * (0.9 + 0.1 * Math.sin(2 * Math.PI * 28 * t));
}));
// Rubber duck: a squeak out and a squeak back
wav('quack.wav', gen(0.3, (t) => {
  const half = t < 0.14 ? t / 0.14 : (t - 0.16) / 0.14;
  if (half < 0 || half > 1) return 0;
  const f = t < 0.14 ? lerp(1500, 2300, half) : lerp(2100, 1300, half);
  return Math.sign(Math.sin(2 * Math.PI * f * t)) * 0.3 * Math.sin(Math.PI * half) + Math.sin(2 * Math.PI * f * t) * 0.4 * Math.sin(Math.PI * half);
}));

// Encode to OGG (smaller than WAV) when ffmpeg is available; the WAVs are removed afterwards.
import { execSync } from 'node:child_process';
import { readdirSync, unlinkSync } from 'node:fs';
try {
  execSync('ffmpeg -version', { stdio: 'ignore' });
  for (const f of readdirSync(out).filter((f) => f.endsWith('.wav'))) {
    const src = join(out, f), dst = src.replace(/\.wav$/, '.ogg');
    execSync(`ffmpeg -y -loglevel error -i "${src}" -c:a libvorbis -q:a 3 "${dst}"`);
    unlinkSync(src);
  }
  console.log('encoded to ogg');
} catch { console.log('ffmpeg not found: keeping wav'); }
