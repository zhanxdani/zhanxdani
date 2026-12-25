/**
 * A strong machine (60 a second on every rung) with one bad spell: for `len` seconds from second `at` on, every rung alike
 * has `fps` frames a second (the page or the machine is busy with something else; a lighter picture buys nothing).
 * Where does the new judge end, against the old one? Run: node probe-jam.mjs [desk|phone]
 */
import { makePace, oldPace, device, watch, desk, phone, PHONE_CSS, FLIGHT, show } from './lib.mjs';

const which = process.argv[2] ?? 'desk', { rungs, start } = which === 'phone' ? phone : desk, css = which === 'phone' ? PHONE_CSS : undefined;
const top = which === 'phone' ? rungs.length - 1 : start;
const calm = device({ fixed: 3, perMP: 2, css });
const spell = (fps, at, len) => (rung, n, t) => (t >= at && t < at + len ? 1 / fps : calm(rung, n));

const SECONDS = 240;
let worse = 0, total = 0; const table = [];
for (const fps of [8, 10, 12, 15, 20, 25, 30]) for (const at of [0, 2, 4, 6, 9, 30, 90]) {
  const row = [];
  for (let len = 2; len <= 34; len += 1) {
    const dev = spell(fps, at, len), now = watch(makePace, rungs, start, dev, SECONDS), was = watch(oldPace, rungs, start, dev, SECONDS, FLIGHT);
    total++; if (now.rung < was.rung) worse++;
    row.push({ len, now: now.rung, was: was.rung, last: now.last, moves: now.moves, wasMoves: was.moves });
  }
  table.push({ fps, at, row });
}
console.log(`${which}: ladder of ${rungs.length} rungs, starts on ${start}; a strong machine (60 a second on every rung) ends on rung ${top} if left alone.`);
console.log(`Each line: the spell's rate and when it begins; then for a spell of 2,3,..34 seconds the rung the NEW judge ends on (and the old one in brackets where it differs).\n`);
for (const { fps, at, row } of table) console.log(`${String(fps).padStart(2)} fps from ${String(at).padStart(2)}s: ` + row.map((c) => (c.now === c.was ? `${c.now}` : `${c.now}(${c.was})`)).join(' '));
console.log(`\n${worse} of ${total} spells leave the new judge on a lower rung than the old one, for good (${SECONDS}s watched).`);

// the plainest cases, with their trails
const cases = [[10, 60, 11], [10, 60, 13], [10, 60, 16], [20, 4, 10], [15, 6, 8], [10, 60, 5]];
for (const [fps, at, len] of cases) {
  const dev = spell(fps, at, len), now = watch(makePace, rungs, start, dev, SECONDS), was = watch(oldPace, rungs, start, dev, SECONDS, FLIGHT);
  console.log(`\n${fps} fps on every rung from ${at}s for ${len}s:\n  old: ${show(rungs, was)}\n  new: ${show(rungs, now)}`);
}
