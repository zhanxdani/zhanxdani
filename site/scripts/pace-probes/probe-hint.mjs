/**
 * What a page is told by the page before (the hint from sessionStorage), tried on steady devices that are NOT held by
 * anything now. Counts the devices that end with clearly fewer frames told than untold. Run: node probe-hint.mjs
 */
import { makePace, device, watch, ladder, rates, seeded, show } from './lib.mjs';
const ladders = [['desk dpr2', ladder(false, 2), [1280, 720]], ['desk dpr1', ladder(false, 1), [1920, 1080]], ['phone', ladder(true, 3), [390, 844]]];
for (const hint of [[30, 30], [20, 20], [20, 30], [10, 30], [45, 45]]) {
  const rnd = seeded(13); let harmed = 0, same = 0, N = 1500, shown = 0; const examples = [];
  for (let i = 0; i < N; i++) {
    const [lname, { rungs, start }, css] = ladders[Math.floor(rnd() * ladders.length)], hz = [60, 60, 120, 1000][Math.floor(rnd() * 4)];
    const spec = { fixed: +(1 + rnd() * 20).toFixed(1), perMP: +(rnd() * 40).toFixed(1), hz, css }, dev = device(spec), r = rates(rungs, dev);
    const untold = watch(makePace, rungs, start, dev, 120), told = watch(makePace, rungs, start, dev, 120, 0, hint);
    if (r[told.rung] < r[untold.rung] * 0.8) { harmed++; if (examples.length < 3) examples.push(`${lname} ${JSON.stringify(spec)} rates ${r.join('/')} | untold ${JSON.stringify(untold.trail)} (${r[untold.rung]} a second) | told ${JSON.stringify(told.trail)} (${r[told.rung]} a second)`); }
    else if (told.rung === untold.rung) same++;
  }
  console.log(`\ntold ${hint[0]}..${hint[1]} (excuses ${(hint[0] * 0.8).toFixed(1)}..${(hint[1] * 1.15).toFixed(1)} a second): ${harmed} of ${N} steady devices end with a fifth fewer frames (or worse) than untold; ${same} end on the same rung`);
  for (const e of examples) console.log('   ', e);
}
