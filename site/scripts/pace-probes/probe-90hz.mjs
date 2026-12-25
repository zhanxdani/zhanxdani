/**
 * A 90 Hz screen: is it "a screen of up to 90" (slow under 38, fast over 55) or "a faster one" (slow under 50, fast over 80)?
 * The judge decides by `s.refresh > 90`, where refresh is the highest reading so far. A frame's length is taken from
 * performance.now() at the callback (three's Clock.getDelta), so each callback starts a little early or late.
 * Here: callbacks at k/90 s, each off by up to +-`j` ms. What does the reading say?
 * Run: node probe-90hz.mjs
 */
import { makePace, oldPace, device, watch, phone, PHONE_CSS, FLIGHT, show, rates, seeded } from './lib.mjs';

/** The judge's own reading, copied from pace.ts (frames of one window, the slowest tenth left out). */
const reading = (took) => { took = [...took].sort((a, b) => a - b); const n = took.length - Math.floor(took.length / 10); let sum = 0; for (let i = 0; i < n; i++) sum += took[i]; return n / sum; };

for (const j of [0, 0.05, 0.2, 0.5, 1]) {
  const rnd = seeded(3); let over = 0, plainOver = 0, max = 0, plainMax = 0; const R = 400;
  for (let r = 0; r < R; r++) {
    // one window of the new judge: frames until a second is full
    let prev = 0, t = 0, took = [];
    for (let k = 1; t < 1; k++) { const at = k / 90 + (rnd() * 2 - 1) * j / 1000, dt = at - prev; prev = at; took.push(dt); t += dt; }
    const fps = reading(took), plain = took.length / t;
    if (fps > 90) over++; if (plain > 90) plainOver++; max = Math.max(max, fps); plainMax = Math.max(plainMax, plain);
  }
  console.log(`callbacks off by up to ${j} ms: the new reading is over 90 in ${over} of ${R} windows (highest ${max.toFixed(2)}); the plain mean of the same window in ${plainOver} (highest ${plainMax.toFixed(2)})`);
}

// what follows from it: a 90 Hz phone that has 90 a second on its two lowest rungs and 45 on the three above (30 on the top two)
const spec = { fixed: 6, perMP: 14, css: PHONE_CSS, hz: 90 }, calm = device(spec);
console.log(`\nthe phone, calm, up the rungs: ${rates(phone.rungs, calm).join(' ')}`);
// it looks at something light for a quarter of a minute (the sky, a wall: 90 a second on any rung), half a minute into the visit
const light = (rung, n, t) => (t >= 30 && t < 45 ? 1 / 90 : calm(rung, n));
for (const [what, dev] of [['left alone', calm], ['with fifteen light seconds (90 a second) from second 30', light]]) {
  const now = watch(makePace, phone.rungs, phone.start, dev, 200), was = watch(oldPace, phone.rungs, phone.start, dev, 200, FLIGHT);
  console.log(`${what}:\n  old: ${show(phone.rungs, was)}\n  new: ${show(phone.rungs, now)}`);
}
