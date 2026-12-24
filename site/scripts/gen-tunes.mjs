// The diner's four records: our own tunes in the manner of the fifties, written as notes and played by synthesized
// instruments (no samples, no existing melodies). There is nothing in them that hisses or clicks: no brushes, no cymbals.
// Output: public/sounds/tune-*.ogg and .m4a (needs ffmpeg). Run with `node scripts/gen-tunes.mjs [name …]`.
import { TAU, cos, exp, glide, hz, luck, min, note, put, rise, room, save, sin, tape } from './synth.mjs';

// --- the band ---

/** A vibraphone: bars of metal with a slowly turning motor under them. */
const vibes = (n, sec) => {
  const f = hz(n);
  return note(sec, 0.007, 0.16, (t) => ((sin(TAU * f * t) + 0.35 * sin(TAU * f * 1.0016 * t)) * exp(-t * 1.5) + 0.16 * sin(TAU * f * 3.98 * t) * exp(-t * 8)) * (1 - 0.09 * (1 - cos(TAU * 4.6 * t))));
};
/** An electric piano: a tine that rings under a softer bell. */
const keys = (n, sec) => {
  const f = hz(n);
  return note(sec, 0.009, 0.08, (t) => sin(TAU * f * t + 0.7 * exp(-t * 6) * sin(TAU * f * t)) * exp(-t * 1.9) + 0.07 * sin(TAU * f * 4 * t) * exp(-t * 13));
};
/** An upright bass, with enough of its overtones for a laptop to play it at all. */
const bass = (n, sec) => {
  const f = hz(n);
  return note(sec, 0.014, 0.07, (t) => sin(TAU * f * t + 0.7 * exp(-t * 8) * sin(TAU * f * t)) * exp(-t * 1.7) + 0.32 * sin(TAU * f * 2 * t) * exp(-t * 4) + 0.12 * sin(TAU * f * 3 * t) * exp(-t * 7));
};
/** Somebody humming the tune. */
const croon = (n, sec) => {
  const f = hz(n);
  return glide(sec, 0.09, 0.16, (t) => f * (1 + 0.0055 * sin(TAU * 5.1 * t) * rise((t - 0.15) / 0.4)), (p) => sin(p) + 0.2 * sin(p * 2) + 0.07 * sin(p * 3));
};
/** Strings far behind, each note three players who do not quite agree. */
const strings = (n, sec) => {
  const f = hz(n);
  return note(sec, 0.5, 0.7, (t) => [0.9975, 1, 1.0028].reduce((s, d, i) => s + sin(TAU * f * d * t + i) + 0.3 * sin(TAU * f * d * 2 * t + i * 2) + 0.1 * sin(TAU * f * d * 3 * t), 0) / 3);
};
/** A guitar string: its overtones one by one, the high ones the first to go. `at` is where along it the pick hits. */
const guitar = (n, sec, at = 0.13, hold = 1) => {
  const f = hz(n), up = Array.from({ length: min(16, Math.floor(6200 / f)) }, (_, i) => i + 1).map((h) => [h, sin(h * Math.PI * at) / h ** 1.15, (1.5 + 0.5 * h) / hold]);
  return glide(sec, 0.005, min(0.06, sec / 3), (t) => f * (1 + 0.0022 * sin(TAU * 5.6 * t) * rise(t / 0.25)), (p, t) => { let s = 0; for (const [h, a, d] of up) s += a * sin(p * h) * exp(-t * d); return s; });
};
/** A soft foot on the bass drum. */
const kick = () => glide(0.3, 0.006, 0.12, (t) => 47 + 62 * exp(-t * 30), (p, t) => sin(p) * exp(-t * 11));

/** Nobody plays like a clock: a few milliseconds early or late, a little louder or softer. */
const late = () => (luck() - 0.5) * 0.011;
const touch = () => 0.92 + luck() * 0.16;

const TUNES = {
  /** A lullaby in C for vibraphone: two feet of bass to the bar, sixteen bars that lead back into themselves. */
  'tune-lullaby'() {
    const beat = 60 / 90, bar = beat * 4, off = 0.66;
    const t = tape(bar * 16);
    // for every bar: the piano's chords as [beat, notes], the bass as [beat, note], the tune as [beat, note, how many beats it rings]
    const C6 = [52, 55, 57, 62], Am = [55, 60, 64], Dm = [53, 57, 60, 62], G13 = [53, 57, 59, 64], Em = [55, 59, 62, 64], A7 = [55, 58, 61, 64], D9 = [54, 57, 60, 64];
    const song = [
      [[[0, C6], [1 + off, C6]], [[0, 36], [2, 43]], [[0, 67, 0.7], [off, 72, 0.5], [1, 76, 2], [3, 74, 0.7], [3 + off, 72, 0.5]]],
      [[[0, Am], [2 + off, Am]], [[0, 45], [2, 40]], [[0, 71, 2.4], [2 + off, 69, 0.4], [3, 67, 1.1]]],
      [[[0, Dm], [1 + off, Dm]], [[0, 38], [2, 45]], [[0, 69, 0.7], [off, 74, 0.5], [1, 77, 2], [3, 76, 0.7], [3 + off, 74, 0.5]]],
      [[[0, G13], [2 + off, G13]], [[0, 43], [2, 38], [3 + off, 39]], [[0, 76, 2.4], [2 + off, 74, 0.4], [3, 71, 1.1]]],
      [[[0, Em], [1 + off, Em]], [[0, 40], [2, 47], [3 + off, 46]], [[0, 71, 0.7], [off, 76, 0.5], [1, 79, 2], [3, 76, 0.7], [3 + off, 74, 0.5]]],
      [[[0, A7], [2 + off, A7]], [[0, 45], [2, 40], [3 + off, 37]], [[0, 73, 2], [2, 76, 1], [3, 79, 1.1]]],
      [[[0, Dm], [2, [53, 57, 59, 62]]], [[0, 38], [2, 43]], [[0, 77, 1.7], [1 + off, 76, 0.4], [2, 74, 1], [3, 71, 1.1]]],
      [[[0, [52, 55, 57, 60]], [2, [53, 55, 60, 62]]], [[0, 36], [2, 43], [3 + off, 40]], [[0, 72, 3], [3, 76, 0.7], [3 + off, 79, 0.5]]],
      [[[0, [57, 60, 62, 67]], [1 + off, [57, 60, 62, 67]]], [[0, 41], [2, 36]], [[0, 81, 2.2], [2, 79, 1.1], [3, 76, 1.1]]],
      [[[0, [56, 60, 62, 65]], [2 + off, [56, 60, 62, 65]]], [[0, 41], [2, 44]], [[0, 80, 2.2], [2, 77, 1.1], [3, 74, 1.1]]],
      [[[0, C6], [1 + off, C6]], [[0, 40], [2, 36]], [[0, 79, 2.2], [2, 76, 1.1], [3, 72, 1.1]]],
      [[[0, A7], [2 + off, A7]], [[0, 45], [2, 40], [3 + off, 39]], [[0, 73, 1.7], [1 + off, 76, 0.5], [2, 79, 1.7], [3 + off, 76, 0.5]]],
      [[[0, D9], [1 + off, D9]], [[0, 38], [2, 45]], [[0, 78, 2.2], [2, 81, 1.1], [3, 76, 1.1]]],
      [[[0, D9], [2 + off, D9]], [[0, 38], [2, 42]], [[0, 74, 2.5], [2 + off, 76, 0.5], [3, 78, 1.1]]],
      [[[0, Dm], [1 + off, Dm]], [[0, 38], [2, 45]], [[0, 77, 2], [2, 76, 0.7], [2 + off, 74, 0.5], [3, 72, 1.1]]],
      [[[0, G13], [2 + off, G13]], [[0, 43], [2, 38], [3 + off, 35]], [[0, 71, 1.7], [1 + off, 74, 0.5], [2, 76, 1.6]]],
    ];
    song.forEach(([chords, low, tune], b) => {
      const at = b * bar;
      chords.forEach(([q, notes], c) => {
        const long = ((chords[c + 1]?.[0] ?? 4) - q) * beat;
        notes.forEach((n, i) => put(t, at + q * beat + i * 0.014 + late(), keys(n, min(long + 0.2, 1.9)), 0.085 * touch(), -0.35 + i * 0.12));
      });
      for (const n of [chords[0][1][1], chords[0][1].at(-1)]) put(t, at - 0.15, strings(n + 12, bar + 0.6), 0.03, n % 2 ? 0.6 : -0.6);
      low.forEach(([q, n], i) => put(t, at + q * beat + late(), bass(n, ((low[i + 1]?.[0] ?? 4) - q) * beat * 0.94), (q % 1 ? 0.2 : 0.3) * touch()));
      for (const [q, n, len] of tune) put(t, at + q * beat + late(), vibes(n, len * beat + 0.9), 0.2 * touch(), 0.22);
    });
    room(t, 0.2, 0.84);
    return t;
  },

  /** Reactor Boogie: a twelve-bar shuffle in F, a walking bass, stabs of piano and a lick that climbs. */
  'tune-boogie'() {
    const beat = 22.86 / 48, bar = beat * 4, swing = beat * 0.66;
    const roots = [41, 41, 41, 41, 46, 46, 41, 41, 48, 46, 41, 48]; // F F F F | Bb Bb F F | C Bb F C
    const t = tape(bar * 12);
    const walk = [[0, 4, 7, 9], [10, 9, 7, 4]];
    // the tune over each bar, counted from the chord's own root: [beat, step, how many beats]
    const call = [[0, 0, 0.6], [0.66, 4, 0.34], [1, 7, 0.6], [1.66, 9, 0.34], [2, 10, 0.9], [3, 9, 0.6], [3.66, 7, 0.34]];
    const reply = [[0, 12, 0.6], [0.66, 10, 0.34], [1, 9, 0.6], [1.66, 7, 1.3], [3.66, 4, 0.34]];
    const rest = [[0, 7, 0.6], [0.66, 9, 0.34], [1, 12, 1.6], [3, 10, 0.6], [3.66, 9, 0.34]];
    const end = [[0, 7, 0.6], [0.66, 6, 0.34], [1, 5, 0.6], [1.66, 4, 0.34], [2, 0, 1.4]];
    const licks = [call, reply, call, rest, call, reply, call, rest, call, call, reply, end];
    roots.forEach((r, b) => {
      const at = b * bar;
      for (let q = 0; q < 4; q++) {
        const n = r + walk[b % 2][q];
        put(t, at + q * beat + late(), bass(n, beat * 0.72), 0.36 * touch());
        put(t, at + q * beat + swing + late(), bass(n, beat * 0.3), 0.2 * touch());
        if (q % 2 === 0) put(t, at + q * beat, kick(), 0.3);
      }
      // seventh chords, stabbed just behind beats two and four
      for (const q of [1, 3]) [0, 4, 7, 10].forEach((iv, i) => put(t, at + q * beat + swing + i * 0.005 + late(), keys((r > 44 ? r - 12 : r) + 24 + iv, beat * 0.5), 0.1 * touch(), -0.4 + i * 0.1));
      for (const [q, iv, len] of licks[b]) {
        const n = (r > 44 ? r - 12 : r) + 36 + iv;
        put(t, at + q * beat + late(), vibes(n, len * beat + 0.35), 0.17 * touch(), 0.25);
        put(t, at + q * beat + late(), keys(n - 12, len * beat + 0.1), 0.07 * touch(), 0.1);
      }
    });
    room(t, 0.13, 0.78);
    return t;
  },

  /** Half-Life Slow Dance: a ballad in G that counts to twelve, triplets of piano under a hummed tune. */
  'tune-slowdance'() {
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
      put(t, at + late(), bass(root, beat * 1.9), 0.34);
      put(t, at + beat * 2 + late(), bass(root + 7, beat * 1.2), 0.25);
      put(t, at + beat * 3 + trip * 2, bass(root + (b % 4 === 3 ? 5 : 7), trip * 0.95), 0.19);
      for (let q = 0; q < 4; q++) for (let k = 0; k < 3; k++) notes.forEach((n, i) => put(t, at + q * beat + k * trip + i * 0.006 + late(), keys(n, trip * 1.7), (k === 0 ? 0.072 : 0.046) * touch(), -0.3 + i * 0.15));
      for (const n of notes.slice(1)) put(t, at - 0.2, strings(n, bar + 0.8), 0.035, n % 2 ? 0.6 : -0.6);
      // bells that answer in the gaps
      if (b % 2 === 1) [0, 1, 2].forEach((i) => put(t, at + beat * (1 + i * (1 / 3)), vibes(notes[i] + 12, 1.6), 0.055, 0.5));
    }
    for (const [q, n, len] of line) put(t, q * beat + late(), croon(n, len * beat * 0.98), 0.13, 0.12);
    room(t, 0.22, 0.85);
    return t;
  },

  /** Isotope Twist: an instrumental in E minor, a picked guitar over a bass in a hurry. */
  'tune-twist'() {
    const beat = 60 / 144, bar = beat * 4, half = beat / 2;
    // [the bass's root, the third above it] for sixteen bars: eight of picking, eight with the tune on top. The last but one has two
    const E = [40, 3], G = [43, 4], A = [45, 3], B = [47, 4], D = [38, 4], C = [36, 4];
    const bars = [E, E, G, G, A, A, B, B, E, D, C, B, E, D, C, E].map((c, b) => (b === 14 ? [C, B] : [c, c]));
    const t = tape(bar * 16);
    const tune = [
      [0, 76, 2], [2, 79, 1], [3, 76, 1], [4, 74, 2], [6, 78, 1], [7, 74, 1], [8, 72, 2], [10, 76, 1], [11, 72, 1], [12, 71, 3.5],
      [16, 76, 1], [17, 79, 1], [18, 83, 2], [20, 81, 2], [22, 78, 2], [24, 79, 1], [25, 76, 1], [26, 78, 1], [27, 75, 1], [28, 76, 3.5],
    ];
    /** Picked near the bridge, and thrown back by the far wall. */
    const twang = (at, n, len, gain, pan) => {
      const s = guitar(n, len, 0.11, 1.3);
      put(t, at, s, gain, pan);
      put(t, at + 0.14, s, gain * 0.28, -pan);
    };
    bars.forEach((two, b) => {
      const at = b * bar;
      for (let e = 0; e < 8; e++) put(t, at + e * half, bass(two[e >> 2][0], half * 0.86), (e % 2 ? 0.2 : 0.3) * touch());
      for (const q of [0, 2, 2.5]) put(t, at + q * beat, kick(), q === 2.5 ? 0.16 : 0.3);
      // the picking: root, fifth, octave, third, round and round
      for (let e = 0; e < 8; e++) {
        const [root, third] = two[e >> 2];
        twang(at + e * half + late() * 0.6, root + [12, 19, 24, 19, 24 + third, 19, 24, 19][e], half * 1.9, (b < 8 ? 0.17 : 0.09) * touch(), -0.3);
      }
      // a chord cut short on two and four, where a drum would be
      for (const q of [1, 3]) { const [root, third] = two[q >> 1]; [12, 19, 24 + third].forEach((iv, i) => put(t, at + q * beat + i * 0.007, guitar(root + iv, 0.13, 0.3, 0.5), 0.12, 0.4)); }
    });
    for (const [q, n, len] of tune) twang(8 * bar + q * beat + late() * 0.6, n, len * beat + 0.1, 0.24, 0.2);
    room(t, 0.16, 0.8);
    return t;
  },
};

const asked = process.argv[1]?.endsWith('gen-tunes.mjs') ? process.argv.slice(2) : [];
for (const [name, play] of Object.entries(TUNES)) if (!asked.length || asked.includes(name)) { const t = play(); save(name, [t.l, t.r], { loud: 0.11 }); }
