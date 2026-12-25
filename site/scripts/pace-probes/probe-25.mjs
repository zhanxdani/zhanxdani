/**
 * A strong desktop (60 a second on every rung) with one spell at 25 frames a second (frames of 40 ms: not a rate a
 * 60 Hz screen shows evenly, but what an uneven run between 20 and 30 reads as). Trails. Run: node probe-25.mjs
 */
import { makePace, oldPace, device, watch, desk, FLIGHT, show } from './lib.mjs';
const calm = device({ fixed: 3, perMP: 2 });
const spell = (fps, at, len) => (rung, n, t) => (t >= at && t < at + len ? 1 / fps : calm(rung, n));
// an uneven run: frames of 33 and 50 ms by turns (30 and 20 a second on a 60 Hz screen), which reads as 24 a second
const uneven = (at, len) => (rung, n, t) => (t >= at && t < at + len ? (n % 2 ? 2 / 60 : 3 / 60) : calm(rung, n));
for (const [what, dev] of [
  ['25 a second from 2 s for 9 s', spell(25, 2, 9)],
  ['25 a second from 2 s for 14 s', spell(25, 2, 14)],
  ['25 a second from 30 s for 14 s', spell(25, 30, 14)],
  ['frames of 33 and 50 ms by turns from 2 s for 9 s', uneven(2, 9)],
  ['frames of 33 and 50 ms by turns from 2 s for 14 s', uneven(2, 14)],
  ['frames of 33 and 50 ms by turns from 30 s for 14 s', uneven(30, 14)],
]) {
  const now = watch(makePace, desk.rungs, desk.start, dev, 240), was = watch(oldPace, desk.rungs, desk.start, dev, 240, FLIGHT);
  console.log(`\n${what}:\n  old: ${show(desk.rungs, was)}\n  new: ${show(desk.rungs, now)}`);
}
