/**
 * Tries the quality ladder's judgement (src/experience/pace.ts) on made-up devices: so many milliseconds a frame whatever
 * is drawn, so many more for each million dots, on a screen that makes a frame wait for its next picture or on one that
 * does not. For each it says where the picture ends up and how long the frames were slow on the way, beside what the
 * way before did (one rung at a time, two seconds a reading, blind to the fly-in and to anything slower than a frame a
 * second). It fails when a device ends lower than it did before, spends more time on slow frames, or loses its
 * picture to a stumble. `npm run pace`. No browser is needed: a real frame rate cannot be had without a graphics card,
 * and the judgement is plain arithmetic.
 */
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
let bad = 0;
try {
  const { makePace } = await server.ssrLoadModule('/src/experience/pace.ts'), { ladder } = await server.ssrLoadModule('/src/experience/quality.ts');
  const ok = (name, yes, more = '') => { if (!yes) bad++; console.log('pace', yes ? 'ok  ' : 'FAIL', name, more); };

  /** The old way, as it was in Pace.tsx: one rung at a time, two seconds a reading, and deaf to anything slower than a frame a second. */
  function oldPace(rungs, start) {
    const s = { rung: start, cap: rungs.length - 1, frames: 0, time: 0, refresh: 0, slow: 0, fast: 0, settle: 2 };
    return { get rung() { return s.rung; }, frame(dt, seen) {
      if (!seen || dt > 1) { s.frames = 0; s.time = 0; return null; }
      s.frames++; s.time += dt; if (s.time < 2) return null;
      const fps = s.frames / s.time; s.frames = 0; s.time = 0;
      if (s.settle > 0) { s.settle--; return null; }
      s.refresh = Math.max(s.refresh, fps);
      const [low, high] = s.refresh > 90 ? [50, 80] : [38, 55];
      s.slow = fps < low ? s.slow + 1 : 0; s.fast = fps > high ? s.fast + 1 : 0;
      let next = s.rung;
      if (s.slow >= 2 && s.rung > 0) { next = s.rung - 1; s.cap = next; } else if (s.fast >= 3 && s.rung < s.cap) next = s.rung + 1;
      if (next === s.rung) return null;
      s.rung = next; s.slow = s.fast = 0; s.settle = 1; return next;
    } };
  }

  /** A device: so many milliseconds a frame whatever is drawn, and so many for each million dots; edge smoothing costs a quarter more. The screen shows `hz` pictures a second, and a frame waits for the next of them. */
  const device = ({ fixed, perMP, hz = 60, css = [1280, 720], hiccup = () => 0 }) => (rung, n) => {
    const mp = css[0] * css[1] * rung.dpr * rung.dpr / 1e6, ms = fixed + perMP * mp * (rung.msaa ? 1.25 : 1) + hiccup(n), tick = 1000 / hz;
    return Math.ceil(ms / tick - 1e-9) * tick / 1000;
  };

  /** Seconds the camera flies in after the lever: the old way did not look at those frames at all. */
  const FLIGHT = 3.4;
  /** Lets a judge watch a device for so many seconds from the lever on; says where it ended, when it last moved, and how long the frames were slower than slow. */
  function watch(make, rungs, start, dev, seconds = 60, flight = 0) {
    const judge = make(rungs, start); let t = 0, n = 0, rung = start, last = 0, rebuilt = 0, slowTime = 0; const trail = [[0, start]];
    while (t < seconds) {
      let dt = dev(rungs[rung], n++);
      if (rebuilt > 0) { dt += 0.08; rebuilt--; }          // buffers are built anew after a change
      t += dt; if (dt > 1 / 38 + 1e-6) slowTime += dt;
      const next = judge.frame(dt, t > flight);
      if (next !== null && next !== undefined && next !== rung) { rung = next; last = t; rebuilt = 2; trail.push([+t.toFixed(1), rung]); }
    }
    return { rung, last: +last.toFixed(1), slowTime: +slowTime.toFixed(1), trail };
  }
  /** The best rung a device holds without being called slow, by its own sums. */
  const holds = (rungs, dev, low = 38) => { for (let r = rungs.length - 1; r >= 0; r--) if (1 / dev(rungs[r], 1e9) >= low) return r; return 0; };
  const show = (rungs, w) => `ends on ${rungs[w.rung].dpr}${rungs[w.rung].msaa ? '' : ' plain'} after ${w.last}s, ${w.slowTime}s of slow frames; ${JSON.stringify(w.trail)}`;

  const desk = ladder(false, 2), plain = ladder(false, 1), phone = ladder(true, 3);
  const cases = [
    ['a strong desktop with a dense screen', desk, device({ fixed: 3, perMP: 2 })],
    ['a middling laptop with a dense screen', desk, device({ fixed: 5, perMP: 6 })],
    ['a weak laptop with a dense screen', desk, device({ fixed: 6, perMP: 16 })],
    ['an old office machine with a dense screen', desk, device({ fixed: 9, perMP: 40 })],
    ['an old office machine with a plain screen', plain, device({ fixed: 9, perMP: 40 })],
    ['a strong phone', phone, device({ fixed: 4, perMP: 5, css: [390, 844] })],
    ['a middling phone', phone, device({ fixed: 7, perMP: 16, css: [390, 844] })],
    ['a weak phone', phone, device({ fixed: 12, perMP: 45, css: [390, 844] })],
    ['a very weak phone', phone, device({ fixed: 20, perMP: 110, css: [390, 844] })],
    ['a phone that is slow whatever is drawn', phone, device({ fixed: 30, perMP: 4, css: [390, 844] })],
    ['a fast screen on a strong machine', desk, device({ fixed: 2, perMP: 1.2, hz: 120 })],
    ['a fast screen on a middling machine', desk, device({ fixed: 4, perMP: 5, hz: 120 })],
    // the same without a screen that makes frames wait: whatever a frame costs is what it takes
    ['a weak laptop whose frames do not wait for the screen', desk, device({ fixed: 6, perMP: 16, hz: 1000 })],
    ['a weak phone whose frames do not wait for the screen', phone, device({ fixed: 12, perMP: 45, css: [390, 844], hz: 1000 })],
  ];
  for (const [name, { rungs, start }, dev] of cases) {
    const was = watch(oldPace, rungs, start, dev, 90, FLIGHT), now = watch(makePace, rungs, start, dev, 90), best = holds(rungs, dev), first = 1 / dev(rungs[start], 1e9);
    console.log(`\npace ${name}: ${first.toFixed(0)} frames a second on the rung it starts on (${start} of ${rungs.length - 1}); holds ${rungs[best].dpr}${rungs[best].msaa ? '' : ' plain'} by its sums (rung ${best})`);
    console.log('  before:', show(rungs, was)); console.log('  now:   ', show(rungs, now));
    ok(`${name}: ends no lower than before`, now.rung >= was.rung, `${now.rung} against ${was.rung}`);
    ok(`${name}: and spends no more time on slow frames`, now.slowTime <= was.slowTime + 0.5, `${now.slowTime}s against ${was.slowTime}s`);
    if (first < 38 * 2 / 3 && start > 0) ok(`${name}: plainly too slow where it starts, it is taken down within four seconds of the lever`, now.trail[1]?.[0] <= 4, JSON.stringify(now.trail));
    if (first < 38 * 2 / 3 && was.rung < start - 1) ok(`${name}: and spends a third less time on slow frames, or cannot be helped on any rung`, now.slowTime < was.slowTime * 2 / 3 || was.rung === 0 && 1 / dev(rungs[0], 1e9) < 38, `${now.slowTime}s against ${was.slowTime}s`);
    if (first >= 38) ok(`${name}: holding the rung it starts on, it is never taken below it`, now.trail.every(([, r]) => r >= start), JSON.stringify(now.trail));
  }

  // a strong machine that stumbles: now and then a frame takes half a second (something is being fetched), and the first frames after the lever are slow
  const stumbles = device({ fixed: 3, perMP: 2, hiccup: (n) => (n < 4 ? 120 : n % 37 === 5 ? 500 : 0) });
  const st = watch(makePace, desk.rungs, desk.start, stumbles);
  console.log('\npace a strong desktop that stumbles:', show(desk.rungs, st));
  ok('stumbling does not cost a strong machine its picture', st.trail.every(([, r]) => r === desk.start), JSON.stringify(st.trail));
  // a capable machine whose first six seconds are rough (half its frame rate, as while a page is still busy arriving): the way before did not look yet
  const rough = device({ fixed: 3, perMP: 2, hiccup: (n) => (n < 180 ? 15 : 0) });
  const rg = watch(makePace, desk.rungs, desk.start, rough), rgWas = watch(oldPace, desk.rungs, desk.start, rough, 60, FLIGHT);
  console.log('pace a strong desktop with six rough seconds: before', show(desk.rungs, rgWas), '\n                                              now   ', show(desk.rungs, rg));
  ok('six rough seconds at the start do not cost a strong machine its picture, not even for a while', rg.trail.every(([, r]) => r === desk.start), JSON.stringify(rg.trail));
  // the same with five dreadful seconds (a frame in a tenth of a second): it is taken down at once, as a weak device would be, and is given its picture back
  const dreadful = device({ fixed: 3, perMP: 2, hiccup: (n) => (n < 50 ? 85 : 0) });
  const dr = watch(makePace, desk.rungs, desk.start, dreadful);
  console.log('pace a strong desktop with five dreadful seconds:', show(desk.rungs, dr));
  ok('what a device is taken down from in its first seconds is not held against it: it ends at the top again', dr.rung === desk.start && dr.trail.length > 1, JSON.stringify(dr.trail));
  // a device far too weak for where it starts is not walked down a rung at a time
  const veryWeak = watch(makePace, phone.rungs, phone.start, device({ fixed: 20, perMP: 110, css: [390, 844] }));
  ok('a very weak phone is on its lowest rung within seven seconds of the lever, in two moves', veryWeak.rung === 0 && veryWeak.last <= 7 && veryWeak.trail.length === 3, JSON.stringify(veryWeak.trail));
  // a whole bad second right after the lever (the page is busy with something else), and fine from then on
  const badStart = device({ fixed: 3, perMP: 2, hiccup: (n) => (n < 14 ? 70 : 0) });
  const bs = watch(makePace, desk.rungs, desk.start, badStart);
  console.log('pace a strong desktop with a bad first second:', show(desk.rungs, bs));
  ok('a bad first second is made up for: it ends at the top again', bs.rung === desk.start, JSON.stringify(bs.trail));
  // slower than a frame a second: the old way never noticed at all
  const crawl = device({ fixed: 300, perMP: 500 });
  const cw = watch(makePace, desk.rungs, desk.start, crawl), cwWas = watch(oldPace, desk.rungs, desk.start, crawl);
  console.log('pace a machine that crawls: before', show(desk.rungs, cwWas), '\n                            now   ', show(desk.rungs, cw));
  ok('a machine slower than a frame a second comes down too', cw.rung === 0, `rung ${cw.rung}`);
  // away and back: the tab was hidden for a minute
  { const judge = makePace(desk.rungs, desk.start), dev = device({ fixed: 3, perMP: 2 }); let moved = false;
    for (let n = 0; n < 2000; n++) { const dt = n % 400 === 399 ? 60 : dev(desk.rungs[desk.start], n), seen = n % 400 < 380; if (judge.frame(dt, seen) != null) moved = true; }
    ok('a tab that was away for a minute is not taken for a slow one', !moved); }
} finally {
  await server.close();
}
console.log(bad ? `\npace ${bad} FAILED` : '\npace ALL GOOD');
process.exit(bad ? 1 : 0);
