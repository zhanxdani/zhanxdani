/**
 * A bad spell that eases off instead of ending at once: every rung alike has `from` frames a second at first and
 * `to` at the end, rising evenly (the machine is busy with something that is slowly getting done).
 * A strong desktop (60 on every rung). Run: node probe-easing.mjs
 */
import { makePace, oldPace, device, watch, desk, phone, PHONE_CSS, FLIGHT, show } from './lib.mjs';
const calm = device({ fixed: 3, perMP: 2 });
const easing = (from, to, at, len) => (rung, n, t) => (t >= at && t < at + len ? 1 / (from + (to - from) * (t - at) / len) : calm(rung, n));
let lower = 0, total = 0; const lines = [];
for (const [from, to] of [[8, 36], [10, 30], [12, 36], [15, 36], [20, 36]]) for (const at of [0, 5, 60]) {
  const cells = [];
  for (let len = 10; len <= 60; len += 5) {
    const dev = easing(from, to, at, len), now = watch(makePace, desk.rungs, desk.start, dev, 300), was = watch(oldPace, desk.rungs, desk.start, dev, 300, FLIGHT);
    total++; if (now.rung < was.rung) lower++; cells.push(now.rung === was.rung ? `${now.rung}` : `${now.rung}(${was.rung})`);
  }
  lines.push(`${from}->${to} fps from ${String(at).padStart(2)}s, lasting 10,15,..60 s: ${cells.join(' ')}`);
}
console.log('rung the NEW judge ends on (old one in brackets where it differs); a strong desktop ends on 5 if left alone\n' + lines.join('\n'));
console.log(`\n${lower} of ${total}: new ends lower than old`);
for (const [from, to, at, len] of [[10, 30, 60, 25], [15, 36, 60, 40]]) {
  const dev = easing(from, to, at, len), now = watch(makePace, desk.rungs, desk.start, dev, 300), was = watch(oldPace, desk.rungs, desk.start, dev, 300, FLIGHT);
  console.log(`\n${from}->${to} fps on every rung from ${at}s over ${len}s:\n  old: ${show(desk.rungs, was)}\n  new: ${show(desk.rungs, now)}`);
}
