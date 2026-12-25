/**
 * Made-up devices with ONE bad spell each, by the thousand. Three kinds of spell:
 *   flat  - every rung has the same low rate for a while (the machine or the page is busy; a lighter picture buys nothing)
 *   times - every frame costs k times as much for a while (heat, a heavy place: a lighter picture does help there)
 *   plus  - every frame costs so many milliseconds more for a while
 * After the spell the device is as it was. Where does the new judge end, against the old one, and at what frame rate?
 * Run: node probe-fuzz-spell.mjs [seed] [kind]
 */
import { makePace, oldPace, device, watch, ladder, FLIGHT, rates, seeded } from './lib.mjs';

const rnd = seeded(+(process.argv[2] ?? 21)), only = process.argv[3];
const ladders = [['desk dpr2', ladder(false, 2), [1280, 720]], ['desk dpr1', ladder(false, 1), [1920, 1080]], ['desk dpr1.5', ladder(false, 1.5), [1280, 720]], ['phone', ladder(true, 3), [390, 844]]];
const HZ = [60, 60, 60, 120, 1000];
const N = 3000, SECONDS = 200;
const tally = {}; const note = (kind, key, text) => { const k = `${kind}: ${key}`; (tally[k] ??= []).push(text); };
const count = {};
for (let i = 0; i < N; i++) {
  const [lname, { rungs, start }, css] = ladders[Math.floor(rnd() * ladders.length)], hz = HZ[Math.floor(rnd() * HZ.length)];
  const fixed = +(1 + rnd() * 14).toFixed(1), perMP = +(rnd() * 12).toFixed(1), spec = { fixed, perMP, hz, css }, calm = device(spec), r = rates(rungs, calm);
  const kind = only ?? ['flat', 'times', 'plus'][Math.floor(rnd() * 3)], at = +(rnd() < 0.4 ? rnd() * 12 : 12 + rnd() * 60).toFixed(1), len = +(2 + rnd() * 30).toFixed(1);
  const how = kind === 'flat' ? +(6 + rnd() * 26).toFixed(1) : kind === 'times' ? +(1.5 + rnd() * 5).toFixed(1) : +(15 + rnd() * 100).toFixed(0);
  const tick = 1 / hz, wait = (s) => Math.ceil(s / tick - 1e-9) * tick;
  const dev = (rung, n, t) => {
    if (t < at || t >= at + len) return calm(rung, n);
    if (kind === 'flat') return 1 / how;
    const mp = css[0] * css[1] * rung.dpr * rung.dpr / 1e6, ms = fixed + perMP * mp * (rung.msaa ? 1.25 : 1);
    return wait((kind === 'times' ? ms * how : ms + how) / 1000);
  };
  const now = watch(makePace, rungs, start, dev, SECONDS), was = watch(oldPace, rungs, start, dev, SECONDS, FLIGHT);
  count[kind] = (count[kind] ?? 0) + 1;
  const id = `${lname} ${JSON.stringify(spec)} calm ${r.join('/')} | ${kind} ${how} from ${at}s for ${len}s | old ${JSON.stringify(was.trail)} | new ${JSON.stringify(now.trail)}`;
  const d = was.rung - now.rung;
  if (d > 0 && r[now.rung] <= r[was.rung] * 1.05) note(kind, d >= 2 ? 'new ends 2+ rungs LOWER than old, no gain in frames' : 'new ends 1 rung lower than old, no gain in frames', id);
  else if (d > 0) note(kind, 'new ends lower than old, with a gain in frames', `${id} (${r[was.rung]} -> ${r[now.rung]})`);
  else if (d < 0 && r[now.rung] < r[was.rung] * 0.95 && r[now.rung] < 38) note(kind, 'new ends higher than old but SLOW where old is not', `${id} (${r[was.rung]} -> ${r[now.rung]})`);
  else if (d < 0) note(kind, 'new ends higher than old', id);
  if (now.moves > rungs.length + 4) note(kind, 'new makes more moves than rungs + 4', id);
  if (now.moves >= was.moves + 4) note(kind, 'new makes 4+ more moves than old', id);
}
console.log(`spells tried: ${JSON.stringify(count)}`);
for (const k of Object.keys(tally).sort()) {
  console.log(`\n== ${k}: ${tally[k].length}`);
  for (const text of tally[k].slice(0, 4)) console.log('   ', text);
}
