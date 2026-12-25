/**
 * Three small things. Run: node probe-last.mjs
 * 1. The plain-screen ladder (2 rungs): how exact must the timing of a busy moment be for a weak desktop
 *    (60 a second at pixel ratio 0.75, 30 at 1) to be put back on 30 for good?
 * 2. The rung a step leads to is guessed from the LAST reading of the four: one bad second as the fourth.
 * 3. A reading that is not a number, on a 120 Hz machine.
 */
import { makePace, oldPace, device, watch, desk, plain, FLIGHT, show, rates } from './lib.mjs';

{ // 1
  const calm = device({ fixed: 6, perMP: 12 });
  console.log(`1. weak desktop, plain screen: calm ${rates(plain.rungs, calm).join(' / ')} a second up the two rungs; left alone both judges end on rung 0 (60 a second).`);
  console.log('   busy = every rung alike has 30 a second. Rows: second the busy moment begins; columns: it lasts 3,4,..12 s. X = the NEW judge ends on rung 1 at 30 a second for good (old: rung 0 at 60), . = rung 0');
  let bad = 0, all = 0;
  for (let at = 6; at <= 24; at++) {
    let row = '';
    for (let len = 3; len <= 12; len++) {
      const dev = (rung, n, t) => (t >= at && t < at + len ? Math.max(1 / 30, calm(rung, n)) : calm(rung, n));
      const now = watch(makePace, plain.rungs, plain.start, dev, 240), was = watch(oldPace, plain.rungs, plain.start, dev, 240, FLIGHT);
      all++; const x = now.rung === 1 && was.rung === 0; if (x) bad++; row += x ? ' X' : now.rung === was.rung ? ' .' : ` ${now.rung}`;
    }
    console.log(`   from ${String(at).padStart(2)}s:${row}`);
  }
  console.log(`   ${bad} of ${all}`);
  // the same moment later in the visit, on the rung it has settled on
  for (const [at, len] of [[60, 6], [60, 8], [120, 6]]) {
    const dev = (rung, n, t) => (t >= at && t < at + len ? Math.max(1 / 30, calm(rung, n)) : calm(rung, n));
    const now = watch(makePace, plain.rungs, plain.start, dev, 240), was = watch(oldPace, plain.rungs, plain.start, dev, 240, FLIGHT);
    console.log(`   busy from ${at}s for ${len}s: old ${JSON.stringify(was.trail)}; new ${JSON.stringify(now.trail)} told ${now.least}..${now.most}, ${now.slowTime}s of 240 on slow frames (old ${was.slowTime}s)`);
  }
}

{ // 2
  const calm = device({ fixed: 5, perMP: 6 }); // the suite's middling laptop: 60 60 60 30 30 30
  console.log(`\n2. middling laptop, calm ${rates(desk.rungs, calm).join(' ')}; left alone:`);
  const alone = watch(makePace, desk.rungs, desk.start, calm, 120);
  console.log(`   new: ${show(desk.rungs, alone)}`);
  for (const [at, fps] of [[10.5, 8], [15.6, 8]]) {
    const dev = (rung, n, t) => (t >= at && t < at + 1 ? 1 / fps : calm(rung, n));
    const now = watch(makePace, desk.rungs, desk.start, dev, 120), was = watch(oldPace, desk.rungs, desk.start, dev, 120, FLIGHT);
    console.log(`   one second at ${fps} a second from ${at}s:\n     old: ${show(desk.rungs, was)}\n     new: ${show(desk.rungs, now)}`);
  }
}

{ // 3
  const judge = makePace(desk.rungs, desk.start); let t = 0; const moves = [];
  const feed = (dt, n) => { for (let i = 0; i < n; i++) { t += Number.isFinite(dt) ? dt : 0; const r = judge.frame(dt, true); if (r !== null) moves.push([+t.toFixed(1), r]); } };
  feed(1 / 120, 120 * 10);          // ten seconds at 120: the screen is known to be a fast one
  const before = moves.length;
  feed(1 / 45, 45 * 10);            // ten seconds at 45: slow for a fast screen (under 50)
  console.log(`\n3. 120 Hz machine, ten seconds at 120 and then ten at 45: moves ${JSON.stringify(moves)} (45 is taken for slow: ${moves.length > before})`);
  const j2 = makePace(desk.rungs, desk.start); let t2 = 0; const m2 = [];
  const feed2 = (dt, n) => { for (let i = 0; i < n; i++) { t2 += Number.isFinite(dt) ? dt : 0; const r = j2.frame(dt, true); if (r !== null) m2.push([+t2.toFixed(1), r]); } };
  feed2(1 / 120, 120 * 10); feed2(NaN, 2); feed2(1 / 120, 120 * 3); feed2(1 / 45, 45 * 20);
  console.log(`   the same with TWO frames in a row whose length is not a number in between (and twenty seconds at 45): moves ${JSON.stringify(m2)} (45 is taken for slow: ${m2.length > 0})`);
}
