// The sounds of pressing something, all of them made here (no samples). Nothing else in the diner makes a sound but
// the jukebox (gen-tunes.mjs): no hum, no hiss, no clicks. Each of these is a tone that swells in and dies away.
// Output: public/sounds/*.ogg and .m4a (needs ffmpeg). Run with `node scripts/gen-sounds.mjs`.
import { TAU, exp, glide, note, rise, save, sin } from './synth.mjs';

const press = (name, samples, peak = 0.8) => save(name, [samples], { peak, cut: 7500, quality: 3 });
/** Notes one after another, each starting at its own time, as one sound. */
const row = (sec, notes) => {
  const o = new Float32Array(Math.round(sec * 44100));
  for (const [at, samples] of notes) for (let i = 0, k = Math.round(at * 44100); i < samples.length && k + i < o.length; i++) o[k + i] += samples[i];
  return o;
};

// a button: a fingertip on wood
press('tap', glide(0.1, 0.004, 0.05, (t) => 560 - 900 * t, (p, t) => sin(p) * exp(-t * 38) + 0.45 * sin(p * 0.5) * exp(-t * 26)), 0.55);
// a switch, a sign, a door: the same, lower and rounder
press('switch', glide(0.2, 0.004, 0.09, (t) => 176 + 90 * exp(-t * 45), (p, t) => sin(p) * exp(-t * 20) + 0.4 * sin(p * 2.6) * exp(-t * 42)));
// a lid lifted off a pizza: a bubble
press('pop', glide(0.14, 0.008, 0.06, (t) => 340 + 4300 * t, (p, t) => sin(p) * exp(-t * 13)), 0.6);
// a small bell
press('ding', note(1.1, 0.004, 0.4, (t) => sin(TAU * 1175 * t) * exp(-t * 4.4) + 0.4 * sin(TAU * 2350 * t) * exp(-t * 7) + 0.22 * sin(TAU * 3243 * t) * exp(-t * 11)), 0.5);
// a screen that comes on: two notes, the second a fifth up
const lit = (f, sec) => note(sec, 0.02, 0.2, (t) => sin(TAU * f * t) * exp(-t * 4.5) + 0.22 * sin(TAU * f * 2 * t) * exp(-t * 8));
press('chime', row(0.75, [[0, lit(523.25, 0.5)], [0.11, lit(783.99, 0.62)]]), 0.5);
// the robot says hello
const word = (f, sec) => glide(sec, 0.008, 0.05, (t) => f * (1 + 0.05 * t), (p) => sin(p) + 0.24 * sin(p * 3) + 0.08 * sin(p * 5));
press('blip', row(0.34, [[0, word(880, 0.09)], [0.1, word(1174.66, 0.08)], [0.19, word(987.77, 0.13)]]), 0.4);
// the car's horn: two brass notes a minor third apart
press('horn', note(0.5, 0.03, 0.09, (t) => {
  let s = 0;
  for (const f of [349.23, 415.3]) for (let h = 1; h <= 6; h++) s += (sin(TAU * f * h * t) / h ** 1.25) * (1 - 0.35 * exp(-t * 14) * (h > 2 ? 1 : 0));
  return Math.tanh(s * 0.9);
}), 0.7);
// the cat: a mew that rises and falls away
press('meow', glide(0.55, 0.05, 0.16, (t) => 500 + 430 * sin(Math.PI * (t / 0.55) ** 0.6) - 150 * (t / 0.55), (p, t) => (0.6 * sin(p) + 0.3 * sin(p * 2) + 0.16 * sin(p * 3)) * (0.92 + 0.08 * sin(TAU * 26 * t))));
// the rubber duck: a squeak out, a squeak back
const squeak = (from, to, sec) => glide(sec, 0.02, 0.05, (t) => from + ((to - from) * t) / sec, (p) => Math.tanh(1.5 * sin(p)) * 0.7 + 0.2 * sin(p * 2));
press('quack', row(0.36, [[0, squeak(1150, 1750, 0.15)], [0.17, squeak(1600, 980, 0.17)]]), 0.55);
