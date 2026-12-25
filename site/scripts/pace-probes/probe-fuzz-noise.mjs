/**
 * Devices whose frame rate wavers as a real one does: every frame a little longer or shorter (jitter), and the whole
 * rate drifting slowly up and down (a sine of some tens of seconds). No spells. Ten minutes each.
 * Looks for pumping (many moves, late moves) and for ending worse than the old judge.
 * Run: node probe-fuzz-noise.mjs [seed]
 */
import { makePace, oldPace, device, watch, ladder, FLIGHT, rates, seeded } from './lib.mjs';

const pick = seeded(+(process.argv[2] ?? 5));
const ladders = [['desk dpr2', ladder(false, 2), [1280, 720]], ['desk dpr1', ladder(false, 1), [1920, 1080]], ['phone', ladder(true, 3), [390, 844]]];
const N = 500, SECONDS = 600; const kinds = {}; const note = (k, t) => { (kinds[k] ??= []).push(t); };
let movesNew = 0, movesOld = 0, lateNew = 0, lateOld = 0;
for (let i = 0; i < N; i++) {
  const [lname, { rungs, start }, css] = ladders[Math.floor(pick() * ladders.length)], hz = [60, 60, 1000, 1000, 120, 30][Math.floor(pick() * 6)];
  const fixed = +(1 + pick() * 28).toFixed(1), perMP = +(pick() * 14).toFixed(1), jitter = +(pick() * 0.25).toFixed(2), drift = +(pick() * 0.3).toFixed(2), period = +(15 + pick() * 60).toFixed(0);
  const spec = { fixed, perMP, hz, css }, calm = device(spec), r = rates(rungs, calm);
  const make = (seed) => { const rnd = seeded(seed); const tick = 1 / hz; return (rung, n, t) => {
    const mp = css[0] * css[1] * rung.dpr * rung.dpr / 1e6, ms = (fixed + perMP * mp * (rung.msaa ? 1.25 : 1)) * (1 + drift * Math.sin(2 * Math.PI * t / period)) * (1 - jitter + 2 * jitter * rnd());
    return Math.ceil(ms / 1000 / tick - 1e-9) * tick; }; };
  const now = watch(makePace, rungs, start, make(i + 1), SECONDS), was = watch(oldPace, rungs, start, make(i + 1), SECONDS, FLIGHT);
  movesNew += now.moves; movesOld += was.moves; if (now.last > 120) lateNew++; if (was.last > 120) lateOld++;
  const id = `${lname} ${JSON.stringify(spec)} jitter ${jitter} drift ${drift} period ${period}s calm ${r.join('/')} | old ${JSON.stringify(was.trail)} | new ${JSON.stringify(now.trail)}`;
  if (now.moves > rungs.length + 3 && now.moves > was.moves + 2) note('new makes more moves than rungs + 3 (and 3+ more than old)', id);
  if (now.rung < was.rung - 1) note('new ends 2+ rungs lower than old', id);
  if (now.rung > was.rung && r[now.rung] < 38 && r[now.rung] < r[was.rung] * 0.8) note('new ends higher than old on a rung that is slow by a fifth or more', `${id} (${r[was.rung]} -> ${r[now.rung]})`);
  if (now.slowTime > was.slowTime * 1.3 + 20) note('new spends 30% (and 20 s) more time on slow frames', `${id} (${was.slowTime}s -> ${now.slowTime}s)`);
  if (was.slowTime > now.slowTime * 1.3 + 20) note('OLD spends 30% (and 20 s) more time on slow frames (for fairness)', `${id} (${was.slowTime}s -> ${now.slowTime}s)`);
  if (now.moves >= 8) note('new makes 8 or more moves', id);
  if (was.moves >= 8) note('OLD makes 8 or more moves (for fairness)', id);
}
console.log(`${N} wavering devices, ${SECONDS}s each: moves new ${movesNew} / old ${movesOld}; still moving after two minutes: new ${lateNew} / old ${lateOld}`);
for (const [kind, list] of Object.entries(kinds)) { console.log(`\n== ${kind}: ${list.length} of ${N}`); for (const text of list.slice(0, 5)) console.log('   ', text); }
