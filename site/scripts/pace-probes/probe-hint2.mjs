/**
 * A band that did no harm on the page that found it, and does harm on the page opened after it in the same tab.
 * The suite's middling laptop (30 a second on rungs 3..5 for the dots' sake, 60 on rungs 0..2). Run: node probe-hint2.mjs
 */
import { makePace, oldPace, device, watch, desk, FLIGHT, show, rates } from './lib.mjs';
const calm = device({ fixed: 5, perMP: 6 });
const busy = (fps, at, len) => (rung, n, t) => (t >= at && t < at + len ? Math.max(1 / fps, calm(rung, n)) : calm(rung, n));
console.log(`calm, up the rungs: ${rates(desk.rungs, calm).join(' ')}`);
// page 1: it finds its rung (2) as it should; a minute in, the machine is busy for 20 seconds (30 a second on any rung)
const one = watch(makePace, desk.rungs, desk.start, busy(30, 60, 20), 150);
console.log(`page 1 (busy from 60 to 80 s):\n  new: ${show(desk.rungs, one)}; leaves ${one.least.toFixed(1)}..${one.most.toFixed(1)} for the next page; ${rates(desk.rungs, calm)[one.rung]} a second where it ends`);
// page 2: the language is switched; nothing is busy any more
const two = watch(makePace, desk.rungs, desk.start, calm, 150, 0, [one.least, one.most]), untold = watch(makePace, desk.rungs, desk.start, calm, 150), old = watch(oldPace, desk.rungs, desk.start, calm, 150, FLIGHT);
console.log(`page 2 (calm), told what page 1 left:\n  new, told:   ${show(desk.rungs, two)}; ${rates(desk.rungs, calm)[two.rung]} a second\n  new, untold: ${show(desk.rungs, untold)}; ${rates(desk.rungs, calm)[untold.rung]} a second\n  old:         ${show(desk.rungs, old)}; ${rates(desk.rungs, calm)[old.rung]} a second`);
