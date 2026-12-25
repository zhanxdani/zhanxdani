/**
 * Two short stumbles close together. A strong desktop / phone (60 a second on every rung); twice, for five seconds,
 * every rung alike has 10 frames a second (the suite's "five dreadful seconds", two of them). Run: node probe-two-stumbles.mjs
 */
import { makePace, oldPace, device, watch, desk, phone, PHONE_CSS, FLIGHT, show } from './lib.mjs';
for (const [what, { rungs, start }, css] of [['desktop', desk], ['phone', phone, PHONE_CSS]]) {
  const calm = device({ fixed: 3, perMP: 2, css });
  console.log(`\n${what}: second stumble begins so many seconds after the first one began (first at 60 s); rung the NEW judge ends on (old in brackets where it differs)`);
  const cells = [];
  for (let gap = 6; gap <= 40; gap += 2) {
    const dev = (rung, n, t) => ((t >= 60 && t < 65) || (t >= 60 + gap && t < 65 + gap) ? 0.1 : calm(rung, n));
    const now = watch(makePace, rungs, start, dev, 300), was = watch(oldPace, rungs, start, dev, 300, FLIGHT);
    cells.push(`${gap}s:${now.rung === was.rung ? now.rung : `${now.rung}(${was.rung})`}`);
    if (gap === 12) console.log(`  gap 12 s:\n    old: ${show(rungs, was)}\n    new: ${show(rungs, now)}`);
  }
  console.log('  ' + cells.join('  '));
}
