/**
 * A short stumble that straddles the end of the early seconds. A strong phone (60 a second on every rung; starts on
 * rung 4 and climbs to 6 if left alone) and a strong desktop: for `len` seconds from second `at`, every frame takes 50 ms
 * (20 a second). Run: node probe-straddle.mjs
 */
import { makePace, oldPace, device, watch, desk, phone, PHONE_CSS, FLIGHT, show } from './lib.mjs';
for (const [what, { rungs, start }, css] of [['phone', phone, PHONE_CSS], ['desktop', desk]]) {
  const calm = device({ fixed: 3, perMP: 2, css });
  console.log(`\n${what}: rung the NEW judge ends on (old in brackets where it differs). Rows: length of the stumble; columns: it begins at second 0, 1, .. 14`);
  for (const len of [3, 4, 5, 6]) {
    const cells = [];
    for (let at = 0; at <= 14; at++) {
      const dev = (rung, n, t) => (t >= at && t < at + len ? 0.05 : calm(rung, n));
      const now = watch(makePace, rungs, start, dev, 240), was = watch(oldPace, rungs, start, dev, 240, FLIGHT);
      cells.push(now.rung === was.rung ? `${now.rung}` : `${now.rung}(${was.rung})`);
    }
    console.log(`  ${len} s: ${cells.join(' ')}`);
  }
  const dev = (rung, n, t) => (t >= 6 && t < 10 ? 0.05 : calm(rung, n));
  const now = watch(makePace, rungs, start, dev, 240), was = watch(oldPace, rungs, start, dev, 240, FLIGHT);
  console.log(`  four seconds at 20 a second from second 6:\n    old: ${show(rungs, was)}\n    new: ${show(rungs, now)}`);
}
