/**
 * Single scenarios, each with the trail of the old judge and of the new one. Run: node probe-misc.mjs
 */
import { makePace, oldPace, device, watch, ladder, desk, plain, phone, PHONE_CSS, FLIGHT, show, rates, seeded } from './lib.mjs';

const say = (title, rungs, calm, was, now, extra = '') => {
  console.log(`\n### ${title}\n  calm, up the rungs: ${rates(rungs, calm).join(' ')} frames a second${extra}`);
  if (was) console.log(`  old: ${show(rungs, was)}`);
  console.log(`  new: ${show(rungs, now)}${Number.isFinite(now.least) ? `; band found ${now.least.toFixed(1)}..${now.most.toFixed(1)}` : ''}`);
};
const both = (title, { rungs, start }, calm, dev, seconds = 240, known) => {
  const now = watch(makePace, rungs, start, dev, seconds, 0, known), was = watch(oldPace, rungs, start, dev, seconds, FLIGHT);
  say(title, rungs, calm, was, now); return { now, was };
};
/** For so long, every rung alike has `fps` frames a second: the machine or the page is busy, the picture is not what holds it back. */
const busy = (calm, fps, at, len) => (rung, n, t) => (t >= at && t < at + len ? Math.max(1 / fps, calm(rung, n)) : calm(rung, n));

// --- A. the band learned from a busy spell then excuses a rate that a lighter picture would mend ---
{ // a weak desktop with a plain screen (two rungs): 30 a second at dpr 1 for the dots' sake, 60 at dpr 0.75
  const calm = device({ fixed: 6, perMP: 12 }), dev = busy(calm, 30, 12, 6);
  both('A1. weak desktop, plain screen (2 rungs); busy (30 a second on any rung) from second 12 to 18', plain, calm, dev);
  both('A1b. the same device left alone', plain, calm, calm);
}
{ // the suite's middling laptop (holds rung 2), busy for its first 40 seconds
  const calm = device({ fixed: 5, perMP: 6 }), dev = busy(calm, 30, 0, 40);
  both('A2. the suite\'s middling laptop, dense screen; busy (30 a second on any rung) for its first 40 seconds', desk, calm, dev);
  both('A2b. the same with a spell of 20 a second for its first 24 seconds', desk, calm, busy(calm, 20, 0, 24));
}
{ // phone: holds rung 2 (60), 30 on the rungs above
  const calm = device({ fixed: 7, perMP: 16, css: PHONE_CSS });
  both('A3. the suite\'s middling phone; busy (30 a second on any rung) for its first 35 seconds', phone, calm, busy(calm, 30, 0, 35));
}

// --- B. the band is a hull: two findings far apart excuse every rate between them ---
{ // held to thirty all the visit; a jam of 10 a second for 25 s; later a place where the top rungs have 15 a second and rung 2 has 30
  const held = device({ fixed: 3, perMP: 2, hz: 30 }), heavy = device({ fixed: 5, perMP: 12, hz: 30 });
  const dev = (rung, n, t) => (t >= 60 && t < 85 ? 0.1 : t >= 120 ? heavy(rung, n) : held(rung, n));
  const { now } = both('B1. desktop held to thirty; a jam (10 a second on any rung) from 60 to 85 s; from 120 s a place that a lighter picture helps', desk, held, dev, 300);
  console.log(`  in that place, up the rungs: ${rates(desk.rungs, heavy).join(' ')}; the new judge stays on rung ${now.rung} at ${rates(desk.rungs, heavy)[now.rung]} a second`);
  const noJam = (rung, n, t) => (t >= 120 ? heavy(rung, n) : held(rung, n)), w = watch(makePace, desk.rungs, desk.start, noJam, 300);
  console.log(`  (without the jam, as the suite tries it: ends on rung ${w.rung} at ${rates(desk.rungs, heavy)[w.rung]} a second; ${JSON.stringify(w.trail)})`);
}

// --- C. a stumble in the first seconds, on a device that is content but not "fast" below ---
{ // 120 Hz screen, a machine with 60 a second on its three upper rungs and 120 below: left alone it keeps the top
  const spec = { fixed: 2, perMP: 2.6, hz: 120 }, calm = device(spec);
  both('C1. 120 Hz desktop; left alone', desk, calm, calm);
  both('C1b. 120 Hz desktop; three bad seconds (10 a second) from second 1.5', desk, calm, busy(calm, 10, 1.5, 3));
  both('C1c. 120 Hz desktop; five bad seconds (10 a second) in its second minute', desk, calm, busy(calm, 10, 70, 5));
}
{ // frames that do not wait for the screen: 45..54 a second on every rung (the processor), so never "fast"
  const calm = device({ fixed: 18, perMP: 0.9, hz: 1000 });
  both('C2. a machine with 45..54 a second on every rung; three bad seconds (10 a second) from second 1.5', desk, calm, busy(calm, 10, 1.5, 3));
  both('C2b. the same machine; five bad seconds in its second minute', desk, calm, busy(calm, 10, 70, 5));
}
{ // a 90 Hz phone with 45 a second on its upper rungs
  const calm = device({ fixed: 6, perMP: 14, css: PHONE_CSS, hz: 90 });
  both('C3. 90 Hz phone; three bad seconds (10 a second) from second 1.5', phone, calm, busy(calm, 10, 1.5, 3));
  both('C3b. 90 Hz phone; left alone', phone, calm, calm);
}

// --- D. held to thirty: what is left early, or after the regret, never comes back ---
{ const held = device({ fixed: 3, perMP: 2, hz: 30, css: PHONE_CSS });
  // two seconds in which every other frame misses its turn (20 a second), three seconds after the lever
  const rough = (rung, n, t) => (t >= 3 && t < 5.2 && n % 2 ? 2 / 30 : held(rung, n));
  both('D1. strong phone held to thirty; two rough seconds (every other frame late) from second 3', phone, held, rough);
  both('D1b. the same, opened anew with the knowledge the page before left (30..30)', phone, held, rough, 240, [30, 30]);
  // a five-second stumble long after the regret has given the picture back
  const late = (rung, n, t) => (t >= 90 && t < 95 ? 1 / 12 : held(rung, n));
  both('D2. strong phone held to thirty; five bad seconds (12 a second) at second 90', phone, held, late);
  both('D2b. the same told 30..30 at the start', phone, held, late, 240, [30, 30]);
}
{ // slow whatever is drawn, and under 25 a second: the first seconds take it down, and the regret cannot give that back
  const calm = device({ fixed: 45, perMP: 0.5, css: PHONE_CSS });
  both('D3. a phone with 20 a second on every rung (the processor)', phone, calm, calm);
  const calm2 = device({ fixed: 55, perMP: 0.5 });
  both('D4. a desktop with 15 a second on every rung (the processor)', desk, calm2, calm2);
  const held20 = device({ fixed: 3, perMP: 2, hz: 20 });
  both('D5. a strong desktop that a browser holds to twenty pictures a second', desk, held20, held20);
}
