/**
 * Steady made-up devices by the thousand (no stumbles at all): where does the new judge end against the old one?
 * Counts, by kind, the devices on which a design goal is missed, and shows a few of each kind.
 * Run: node probe-fuzz-static.mjs [seed]
 */
import { makePace, oldPace, device, watch, ladder, FLIGHT, rates, seeded } from './lib.mjs';

const rnd = seeded(+(process.argv[2] ?? 11));
const ladders = [['desk dpr2', ladder(false, 2), [1280, 720]], ['desk dpr1', ladder(false, 1), [1920, 1080]], ['desk dpr1.5', ladder(false, 1.5), [1280, 720]], ['phone', ladder(true, 3), [390, 844]], ['phone dpr2 wide', ladder(true, 2), [412, 915]]];
const HZ = [30, 60, 60, 60, 75, 90, 120, 120, 144, 1000, 1000];
const kinds = {}; const note = (kind, text) => { (kinds[kind] ??= []).push(text); };
const N = 2500, SECONDS = 150;
for (let i = 0; i < N; i++) {
  const [lname, { rungs, start }, css] = ladders[Math.floor(rnd() * ladders.length)], hz = HZ[Math.floor(rnd() * HZ.length)];
  const fixed = +(rnd() < 0.5 ? 1 + rnd() * 20 : 1 + rnd() * 70).toFixed(1), perMP = +(rnd() < 0.3 ? rnd() * 3 : rnd() * 60).toFixed(1);
  const spec = { fixed, perMP, hz, css }, dev = device(spec), r = rates(rungs, dev);
  const now = watch(makePace, rungs, start, dev, SECONDS), was = watch(oldPace, rungs, start, dev, SECONDS, FLIGHT);
  // the judge takes the screen for a fast one only once it has read more than ninety on a rung it stood on
  const stood = new Set([...now.trail.map(([, k]) => k)]), low = Math.max(...[...stood].map((k) => r[k])) > 90 ? 50 : 38;
  const id = `${lname} ${JSON.stringify(spec)} rates ${r.join('/')} | old ${JSON.stringify(was.trail)} | new ${JSON.stringify(now.trail)}`;
  if (now.rung < was.rung && r[now.rung] <= r[was.rung] * 1.05) note('LOWER than old with no gain in frames', id);
  else if (now.rung < was.rung) note('lower than old, with a gain in frames', `${id} (${r[was.rung]} -> ${r[now.rung]} a second)`);
  if (now.slowTime > was.slowTime + 1) note('more time on slow frames than old (by more than a second)', `${id} (${was.slowTime}s -> ${now.slowTime}s)`);
  const better = r.findIndex((x, k) => k < now.rung && x >= r[now.rung] * 1.25);
  if (r[now.rung] < low && better >= 0) note('ends slow although a lower rung has a quarter more frames', `${id} (rung ${better} has ${r[better]})`);
  if (now.moves > rungs.length + 2) note('more moves than the ladder has rungs + 2', id);
  if (now.last > 75) note('still moving after 75 s', id);
  const up = r.findIndex((x, k) => k > now.rung && x >= r[now.rung] * 0.97);
  if (up >= 0 && r[now.rung] < low) note('ends slow on a rung although a higher one is as fast (within 3%)', `${id} (rung ${up} has ${r[up]})`);
}
for (const [kind, list] of Object.entries(kinds)) {
  console.log(`\n== ${kind}: ${list.length} of ${N}`);
  for (const text of list.slice(0, 6)) console.log('   ', text);
}
