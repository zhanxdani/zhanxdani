/**
 * Steady devices whose cost does not follow the suite's straight line: edge smoothing that costs up to three times,
 * dots that cost more than in proportion, a cliff above some pixel ratio (memory), frames that wait for the screen or not.
 * Run: node probe-fuzz-shapes.mjs [seed]
 */
import { makePace, oldPace, watch, ladder, FLIGHT, seeded } from './lib.mjs';
const rnd = seeded(+(process.argv[2] ?? 31));
const ladders = [['desk dpr2', ladder(false, 2), [1280, 720]], ['desk dpr1', ladder(false, 1), [1920, 1080]], ['desk dpr1.5', ladder(false, 1.5), [1280, 720]], ['phone', ladder(true, 3), [390, 844]]];
const kinds = {}; const note = (k, t) => { (kinds[k] ??= []).push(t); };
const N = 3000;
for (let i = 0; i < N; i++) {
  const [lname, { rungs, start }, css] = ladders[Math.floor(rnd() * ladders.length)], hz = [60, 60, 90, 120, 144, 1000, 1000][Math.floor(rnd() * 7)];
  const fixed = +(1 + rnd() * 30).toFixed(1), perMP = +(rnd() * 40).toFixed(1), msaa = +(1 + rnd() * 2).toFixed(2), power = +(1 + rnd() * 0.8).toFixed(2), cliffAt = [9, 9, 1.4, 1.6, 1.9][Math.floor(rnd() * 5)], cliff = +(1.5 + rnd() * 3).toFixed(1);
  const tick = 1 / hz, dev = (rung) => { const mp = css[0] * css[1] * rung.dpr * rung.dpr / 1e6, ms = fixed + perMP * mp ** power * (rung.msaa ? msaa : 1) * (rung.dpr > cliffAt ? cliff : 1); return Math.ceil(ms / 1000 / tick - 1e-9) * tick; };
  const r = rungs.map((x) => +(1 / dev(x)).toFixed(1));
  const now = watch(makePace, rungs, start, dev, 150), was = watch(oldPace, rungs, start, dev, 150, FLIGHT);
  const stood = [...new Set(now.trail.map(([, k]) => k))], low = Math.max(...stood.map((k) => r[k])) > 90 ? 50 : 38;
  const id = `${lname} fixed ${fixed} perMP ${perMP} msaa x${msaa} power ${power} cliff x${cliff} above ${cliffAt} hz ${hz}: rates ${r.join('/')} | old ${JSON.stringify(was.trail)} | new ${JSON.stringify(now.trail)}`;
  if (now.rung < was.rung && r[now.rung] <= r[was.rung] * 1.05) note('LOWER than old with no gain in frames', id);
  else if (now.rung < was.rung) note('lower than old, with a gain in frames', `${id} (${r[was.rung]} -> ${r[now.rung]})`);
  if (now.rung > was.rung && r[now.rung] < r[was.rung] * 0.8 && r[now.rung] < low) note('higher than old but slow, a fifth fewer frames', `${id} (${r[was.rung]} -> ${r[now.rung]})`);
  if (now.slowTime > was.slowTime + 2) note('more time on slow frames than old (by 2 s or more)', `${id} (${was.slowTime}s -> ${now.slowTime}s)`);
  const better = r.findIndex((x, k) => k < now.rung && x >= r[now.rung] * 1.25);
  if (r[now.rung] < low && better >= 0) note('ends slow although a lower rung has a quarter more frames', `${id} (rung ${better} has ${r[better]})`);
  if (now.moves > rungs.length + 2) note('more moves than rungs + 2', id);
  if (now.last > 75) note('still moving after 75 s', id);
}
for (const [kind, list] of Object.entries(kinds)) { console.log(`\n== ${kind}: ${list.length} of ${N}`); for (const text of list.slice(0, 5)) console.log('   ', text); }
if (!Object.keys(kinds).length) console.log(`nothing found on ${N} devices`);
