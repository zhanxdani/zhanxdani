/**
 * Devices that are content on a rung without being "fast" there (60 a second on a 120 Hz screen, 45 on a 90 Hz one,
 * 40..55 where frames do not wait for the screen): whatever takes such a device down too far leaves it there.
 * And steady devices whose top rung alone is plainly too slow. Run: node probe-inbetween.mjs
 */
import { makePace, oldPace, device, watch, ladder, desk, plain, phone, PHONE_CSS, FLIGHT, show, rates } from './lib.mjs';
const both = (title, { rungs, start }, calm, dev, seconds = 240) => {
  const now = watch(makePace, rungs, start, dev, seconds), was = watch(oldPace, rungs, start, dev, seconds, FLIGHT), r = rates(rungs, calm);
  console.log(`\n### ${title}\n  calm, up the rungs: ${r.join(' ')}\n  old: ${show(rungs, was)}  -> ${r[was.rung]} a second\n  new: ${show(rungs, now)}  -> ${r[now.rung]} a second`);
};
const busy = (calm, fps, at, len) => (rung, n, t) => (t >= at && t < at + len ? Math.max(1 / fps, calm(rung, n)) : calm(rung, n));

{ const calm = device({ fixed: 2, perMP: 5.5, css: PHONE_CSS, hz: 120 });
  both('1. 120 Hz phone (60 a second from rung 3 up, 120 below); left alone', phone, calm, calm);
  both('1b. the same; three bad seconds (10 a second) from second 1.5', phone, calm, busy(calm, 10, 1.5, 3));
  both('1c. the same; five bad seconds (10 a second) at second 70', phone, calm, busy(calm, 10, 70, 5)); }
{ const calm = device({ fixed: 2, perMP: 2.6, hz: 120 });
  both('2. 120 Hz desktop (60 a second on rungs 3..5, 120 below); three bad seconds from second 1.5', desk, calm, busy(calm, 10, 1.5, 3)); }
{ // a steady device (no stumble at all) whose cost falls faster than its dots: a cliff above pixel ratio 1.4, 90 Hz screen
  const tick = 1 / 90, dev = (rung) => { const mp = 390 * 844 * rung.dpr ** 2 / 1e6, ms = 10.3 + 24.6 * mp ** 1.66 * (rung.msaa ? 1.72 : 1) * (rung.dpr > 1.4 ? 3.1 : 1); return Math.ceil(ms / 1000 / tick - 1e-9) * tick; };
  both('3. steady 90 Hz phone, cost not in proportion to the dots (from the fuzz); nothing else happens', phone, dev, dev, 150); }
{ // steady, 60 Hz: only the top rung is plainly too slow (12 a second), every other rung has 60
  const four = ladder(false, 1.5), dev = (rung) => (rung.dpr > 1.4 ? 5 / 60 : 1 / 60);
  both('4. steady desktop, pixel ratio 1.5 (4 rungs): 12 a second on the top rung, 60 on the others', four, dev, dev, 150);
  const dev2 = (rung) => (rung.dpr > 1.9 ? 3 / 60 : 1 / 60);
  both('4b. steady desktop, dense screen (6 rungs): 20 a second on the top rung, 60 on the others', desk, dev2, dev2, 150);
  const dev3 = (rung) => (rung.dpr > 0.9 ? 3 / 60 : 1 / 60);
  both('4c. steady desktop, plain screen (2 rungs): 20 a second at pixel ratio 1, 60 at 0.75', plain, dev3, dev3, 150); }
