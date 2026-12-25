/**
 * Tries the quality ladder's judgement (src/experience/pace.ts) on made-up devices: so many milliseconds a frame whatever
 * is drawn, so many more for each million dots, on a screen that makes a frame wait for its next picture or on one that
 * does not. For each it says where the picture ends up and how long the frames were slow on the way, beside what the
 * way before did (one rung at a time, two seconds a reading, blind to the fly-in and to anything slower than a frame a
 * second). It fails when a device ends lower than it did before, spends more time on slow frames, or loses its
 * picture to a stumble. `npm run pace`. No browser is needed: a real frame rate cannot be had without a graphics card,
 * and the judgement is plain arithmetic. `PACE_FILE=<path>` tries another copy of the judgement, to see that a
 * mistake made on purpose is caught.
 */
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
let bad = 0;
try {
  const { makePace } = await server.ssrLoadModule(process.env.PACE_FILE ? `/@fs${process.env.PACE_FILE}` : '/src/experience/pace.ts'), { ladder } = await server.ssrLoadModule('/src/experience/quality.ts');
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
  function watch(make, rungs, start, dev, seconds = 60, flight = 0, known, settles = [2, 0.08]) {
    const judge = make(rungs, start, known); let t = 0, n = 0, rung = start, last = 0, rebuilt = 0, slowTime = 0; const trail = [[0, start]];
    while (t < seconds) {
      let dt = dev(rungs[rung], n++);
      if (rebuilt > 0) { dt += settles[1]; rebuilt--; }    // buffers are built anew after a change
      t += dt; if (dt > 1 / 38 + 1e-6) slowTime += dt;
      const next = judge.frame(dt, t > flight);
      if (next !== null && next !== undefined && next !== rung) { rung = next; last = t; rebuilt = settles[0]; trail.push([+t.toFixed(1), rung]); }
    }
    return { rung, last: +last.toFixed(1), slowTime: +slowTime.toFixed(1), trail, least: judge.least, most: judge.most };
  }
  /** The best rung a device holds without being called slow, by its own sums. */
  const holds = (rungs, dev, low = 38) => { for (let r = rungs.length - 1; r >= 0; r--) if (1 / dev(rungs[r], 1e9) >= low) return r; return 0; };
  const show = (rungs, w) => `ends on ${rungs[w.rung].dpr}${rungs[w.rung].msaa ? '' : ' plain'} after ${w.last}s, ${w.slowTime}s of slow frames; ${JSON.stringify(w.trail)}`;

  const desk = ladder(false, 2), plain = ladder(false, 1), phone = ladder(true, 3);
  /** What a page that found thirty frames a second on every rung leaves for the next one. */
  const STALE = [30, 30];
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
    const foot = 1 / dev(rungs[0], 1e9), ends = 1 / dev(rungs[now.rung], 1e9);
    if (foot < 38) ok(`${name}: no rung makes it smooth, and it ends within a tenth of the frames its lowest rung has`, ends >= foot * 0.89, `${ends.toFixed(1)} a second on rung ${now.rung}, ${foot.toFixed(1)} on the lowest`);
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
  // a browser that saves power shows thirty pictures a second whatever is drawn (Safari in Low Power Mode, Chrome's Energy Saver):
  // no lighter picture buys such a device a single frame, so whatever was tried on the way is undone
  const below = (w, start) => w.trail.filter(([, r]) => r < start).length ? +(w.last - w.trail.find(([, r]) => r < start)[0]).toFixed(1) : 0;
  for (const [name, { rungs, start }, css] of [['a strong desktop with a dense screen', desk], ['a strong desktop with a plain screen', plain], ['a strong phone', phone, [390, 844]]]) {
    const dev = device({ fixed: 3, perMP: 2, hz: 30, css }), was = watch(oldPace, rungs, start, dev, 120, FLIGHT), now = watch(makePace, rungs, start, dev, 120);
    console.log(`\npace ${name}, held to thirty pictures a second: before`, show(rungs, was), '\n   now   ', show(rungs, now));
    ok(`${name}, held to thirty pictures a second: it keeps the picture it started with`, now.rung === start, `rung ${now.rung} of ${rungs.length - 1}, started on ${start}; before it ended on ${was.rung}`);
    ok(`${name}: and what was tried on the way is over within ${rungs.length > 3 ? 45 : 25} seconds of the lever, for good`, now.last <= (rungs.length > 3 ? 45 : 25), `last move at ${now.last}s, ${below(now, start)}s below where it started`);
    ok(`${name}: and it is told what it found out, for the page that comes after this one`, now.least > 27 && now.most < 33 && now.least <= now.most, `${now.least} to ${now.most}`);
    // the page is opened anew (another language, the graphics lost): what was found out is not looked for a second time
    const again = watch(makePace, rungs, start, dev, 120, 0, [now.least, now.most]);
    ok(`${name}: opened anew with that knowledge, the picture is not touched at all`, again.trail.length === 1, JSON.stringify(again.trail));
    // and the same with a frame rate that wavers as a real one does
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const wavers = (rung, n) => dev(rung, n) * (0.97 + 0.06 * rnd()), wv = watch(makePace, rungs, start, wavers, 300);
    ok(`${name}: with a frame rate that wavers it ends the same, and does not go up and down`, wv.rung === start && wv.trail.length <= rungs.length + 2 && wv.last <= 60, JSON.stringify(wv.trail));
  }
  // held to thirty, and weak as well: what the lighter picture does buy is kept, and no more is given up than that
  { const dev = device({ fixed: 6, perMP: 16, hz: 30 }), was = watch(oldPace, desk.rungs, desk.start, dev, 120, FLIGHT), now = watch(makePace, desk.rungs, desk.start, dev, 120);
    const best = [...desk.rungs.keys()].reverse().find((r) => 1 / dev(desk.rungs[r], 1e9) >= 0.9 / dev(desk.rungs[0], 1e9));
    console.log('\npace a weak laptop held to thirty pictures a second: before', show(desk.rungs, was), '\n   now   ', show(desk.rungs, now), `\n   the best rung that is as fast as the lowest: ${best}`);
    ok('a weak laptop held to thirty: it ends on the best rung that is as fast as the lowest one, not below it', now.rung === best && now.rung >= was.rung, `rung ${now.rung}, before ${was.rung}`); }
  // slow whatever is drawn (the processor is what holds it back): the lowest rung is no faster, so it need not be the lowest
  { const dev = device({ fixed: 30, perMP: 4, css: [390, 844] }), now = watch(makePace, phone.rungs, phone.start, dev, 120), was = watch(oldPace, phone.rungs, phone.start, dev, 120, FLIGHT);
    ok('a phone that is slow whatever is drawn keeps edge smoothing and its dots: the lowest rung would be no faster', now.rung > was.rung && 1 / dev(phone.rungs[now.rung], 1e9) >= 0.9 / dev(phone.rungs[0], 1e9), `rung ${now.rung} at ${(1 / dev(phone.rungs[now.rung], 1e9)).toFixed(0)} a second, before rung ${was.rung} at ${(1 / dev(phone.rungs[was.rung], 1e9)).toFixed(0)}`); }
  // the hold comes off (the charger is plugged in): from then on it is judged as any other device
  { const dev = (rung, n) => device({ fixed: 3, perMP: 2, hz: n < 1500 ? 30 : 60, css: [390, 844] })(rung, n), now = watch(makePace, phone.rungs, phone.start, dev, 180);
    console.log('\npace a strong phone held to thirty for fifty seconds, then free:', show(phone.rungs, now));
    ok('a strong phone whose hold comes off climbs as a free one does', now.rung === phone.rungs.length - 1, `rung ${now.rung}`); }
  // what the page before found out is no longer so (the charger was plugged in, and then the page opened anew): one good reading, and it counts for nothing
  for (const [name, { rungs, start }, dev] of cases) {
    const plainly = watch(makePace, rungs, start, dev, 90), told = watch(makePace, rungs, start, dev, 90, 0, STALE), first = 1 / dev(rungs[start], 1e9);
    if (first >= 38 || first < 30 * 0.8) ok(`${name}: told of a hold that is there no more, it ends where it would have ended untold, and what it was told is forgotten`, told.rung === plainly.rung && told.least === plainly.least && told.most === plainly.most, `rung ${told.rung} against ${plainly.rung}, told ${told.least} to ${told.most}`);
    else ok(`${name}: told of a hold that is there no more, it keeps the rung it starts on (and ${first.toFixed(0)} frames a second)`, told.rung >= plainly.rung, `rung ${told.rung} against ${plainly.rung}`);
  }
  // one place in the diner is slow whatever is drawn, the rest is fine, and the visitor goes to and fro: the picture is tried lighter once, not at every visit
  { const dev = (rung, n) => device({ fixed: Math.floor(n / 1500) % 2 ? 36 : 3, perMP: 2 })(rung, n), now = watch(makePace, desk.rungs, desk.start, dev, 400), was = watch(oldPace, desk.rungs, desk.start, dev, 400, FLIGHT);
    console.log('\npace a strong desktop with one place that is slow whatever is drawn: before', show(desk.rungs, was), '\n   now   ', show(desk.rungs, now));
    ok('a place that is slow whatever is drawn costs the picture one try, and no more', now.rung === desk.start && now.trail.length <= desk.rungs.length + 1 && now.last < 120, `ends on rung ${now.rung} after ${now.last}s (before: rung ${was.rung}); ${JSON.stringify(now.trail)}`); }
  // five dreadful seconds in the second minute (something else is busy on the machine): before, that cost one rung for the rest of the visit
  for (const [name, { rungs, start }] of [['a strong desktop with a dense screen', desk], ['a strong phone', phone]]) {
    const css = name.includes('phone') ? [390, 844] : undefined, dev = device({ fixed: 3, perMP: 2, css, hiccup: (n) => (n > 4000 && n <= 4050 ? 85 : 0) });
    const was = watch(oldPace, rungs, start, dev, 240, FLIGHT), now = watch(makePace, rungs, start, dev, 240);
    console.log(`\npace ${name} with five dreadful seconds in its second minute: before`, show(rungs, was), '\n   now   ', show(rungs, now));
    ok(`${name}: five dreadful seconds in the second minute cost it no more than they did before`, now.rung >= was.rung, `rung ${now.rung} against ${was.rung}; ${JSON.stringify(now.trail)}`);
  }
  // --- how steady the judgement is ---
  // frames to spare for three seconds at a time, on a rung whose neighbour above would be too much
  { let t = 0; const dev = (rung) => { const dt = rung.dpr > 1.5 ? 1 / 30 : t % 4 >= 3 && Math.round(t * 60) % 2 ? 1 / 30 : 1 / 60; t += dt; return dt; };
    const now = watch(makePace, phone.rungs, phone.start, dev, 60);
    ok('frames to spare for three seconds at a time are not enough to try the rung above', now.trail.length === 1, JSON.stringify(now.trail)); }
  // the picture takes nearly two seconds to settle after a change (buffers, and on some phones shaders): that is not the device's pace
  { const dev = device({ fixed: 0, perMP: 21.7, hz: 1000 }), now = watch(makePace, desk.rungs, desk.start, dev, 60, 0, null, [13, 0.11]);
    console.log('\npace a machine whose picture takes nearly two seconds to settle after a change:', show(desk.rungs, now), `; ${(1 / dev(desk.rungs[1], 1e9)).toFixed(0)} frames a second on rung 1`);
    ok('the seconds a picture takes to settle after a change are not judged: one move, to the rung it holds', now.trail.length === 2 && now.rung === 1, JSON.stringify(now.trail)); }
  // two frames of a second and a half each, one after the other (something is being made ready), a few seconds after the lever
  { const now = watch(makePace, desk.rungs, desk.start, device({ fixed: 3, perMP: 2, hiccup: (n) => (n === 100 || n === 101 ? 1500 : 0) }), 60);
    ok('two long stalls in a row are gaps, not the pace of a strong machine', now.trail.length === 1, JSON.stringify(now.trail)); }
  // one dreadful second and a bit, soon after the lever
  { const now = watch(makePace, desk.rungs, desk.start, device({ fixed: 3, perMP: 2, hiccup: (n) => (n >= 150 && n < 166 ? 100 : 0) }), 60);
    ok('one dreadful second soon after the lever does not cost a strong machine its picture', now.trail.length === 1, JSON.stringify(now.trail)); }
  // what is drawn before the lever is thrown: ten slow seconds that nobody sees
  { const judge = makePace(desk.rungs, desk.start), dev = device({ fixed: 3, perMP: 2 }); let moved = false;
    for (let n = 0; n < 700; n++) if (judge.frame(n < 100 ? 0.1 : dev(desk.rungs[desk.start], n), n >= 100) != null) moved = true;
    ok('frames that nobody sees say nothing about the device', !moved); }
  // --- what must not be taken for a device that a lighter picture cannot help ---
  // slow on every rung, but less so the lower it goes: the lowest rung is where it has most frames, and there it stays
  { const dev = device({ fixed: 25, perMP: 30, css: [390, 844], hz: 1000 }), now = watch(makePace, phone.rungs, phone.start, dev, 120);
    console.log('\npace a phone that every rung leaves slow, but less so the lower it goes:', show(phone.rungs, now), `; ${[...phone.rungs.keys()].map((r) => (1 / dev(phone.rungs[r], 1e9)).toFixed(0)).join(' ')} frames a second up the rungs`);
    ok('a phone that every rung leaves slow, but less so the lower it goes, stays on its lowest rung', now.rung === 0, JSON.stringify(now.trail)); }
  // held to thirty, and then a place that halves it where a lighter picture would not
  { const dev = (rung, n) => device(n < 2400 ? { fixed: 3, perMP: 2, hz: 30 } : { fixed: 5, perMP: 12, hz: 30 })(rung, n), now = watch(makePace, desk.rungs, desk.start, dev, 240);
    const late = (r) => 1 / dev(desk.rungs[r], 1e9);
    console.log('\npace a desktop held to thirty, and then a place that a lighter picture helps:', show(desk.rungs, now), `; ${[...desk.rungs.keys()].map((r) => late(r).toFixed(0)).join(' ')} frames a second up the rungs there`);
    ok('held to thirty, a place that halves it is still given a lighter picture, and no lighter than it needs', late(now.rung) >= 29 && (now.rung === desk.rungs.length - 1 || late(now.rung + 1) < 29), `${late(now.rung).toFixed(0)} a second on rung ${now.rung}; ${JSON.stringify(now.trail)}`); }
  const rate = (rungs, dev, rung, n = 1e9) => 1 / dev(rungs[rung], n);
  // thirteen dreadful seconds right after the lever, the same on every rung (the page is busy), on a machine that needs a lighter picture afterwards
  { const calm = device({ fixed: 5, perMP: 6 }), dev = device({ fixed: 5, perMP: 6, hiccup: (n) => (n < 130 ? 85 : 0) });
    const now = watch(makePace, desk.rungs, desk.start, dev, 120), best = holds(desk.rungs, calm);
    console.log('\npace a middling laptop with thirteen dreadful seconds at the start:', show(desk.rungs, now), `; holds rung ${best}`);
    ok('a busy start is not taken for a device that nothing helps: a middling laptop ends on the rung it holds', now.rung === best, `rung ${now.rung}, holds ${best}, ${rate(desk.rungs, calm, now.rung).toFixed(0)} frames a second there`); }
  // two places that are slow whatever is drawn, the second slower than the first, and a fine hall between them
  { const phase = (n) => (n < 1500 ? 3 : n < 2200 ? 36 : n < 3700 ? 3 : n < 4100 ? 70 : n < 5600 ? 3 : n < 6300 ? 36 : n < 7800 ? 3 : n < 8200 ? 70 : 3), dev = (rung, n) => device({ fixed: phase(n), perMP: 2 })(rung, n);
    const now = watch(makePace, desk.rungs, desk.start, dev, 330);
    console.log('\npace a strong desktop with two places that are slow whatever is drawn, each gone to twice:', show(desk.rungs, now));
    ok('two places that are slow whatever is drawn cost one try each, and the picture is kept', now.rung === desk.start && now.trail.length <= 2 * (desk.rungs.length + 1), JSON.stringify(now.trail));
    ok('and going to them a second time costs nothing more', now.last < 115, `last move at ${now.last}s`); }
  // a jam in the middle of the visit (every rung equally dreadful for half a minute), and after it a place that a lighter picture does help
  { const jam = (n) => n >= 1200 && n < 1500, heavy = (n) => n >= 1500;
    const dev = (rung, n) => device(jam(n) ? { fixed: 100, perMP: 2 } : heavy(n) ? { fixed: 5, perMP: 7 } : { fixed: 3, perMP: 2 })(rung, n);
    const now = watch(makePace, desk.rungs, desk.start, dev, 240), was = watch(oldPace, desk.rungs, desk.start, dev, 240, FLIGHT);
    console.log('\npace a desktop with a jam in the middle of the visit and a heavy place after it: before', show(desk.rungs, was), '\n   now   ', show(desk.rungs, now));
    ok('after a jam, a place that a lighter picture does help is still given one', rate(desk.rungs, dev, now.rung) >= 38, `${rate(desk.rungs, dev, now.rung).toFixed(0)} frames a second on rung ${now.rung}; ${JSON.stringify(now.trail)}`); }
  // what the page before left is not so any more, and the device is a weak one: it must end with the frames it would have had untold
  for (const [name, { rungs, start }, dev] of cases) {
    const untold = watch(makePace, rungs, start, dev, 90), told = watch(makePace, rungs, start, dev, 90, 0, STALE), first = rate(rungs, dev, start);
    if (first < 30 * 0.8) ok(`${name}: told of a hold that is there no more, it has the frames it would have had untold`, rate(rungs, dev, told.rung) >= rate(rungs, dev, untold.rung) - 1, `${rate(rungs, dev, told.rung).toFixed(0)} a second on rung ${told.rung}, untold ${rate(rungs, dev, untold.rung).toFixed(0)} on rung ${untold.rung}`);
  }
  // a place where the two top rungs are much slower and the rest are all alike: what it is given back is the best of those, and the two stay out of reach
  { const place = (n) => n >= 1200 && n < 3700, ms = (dpr) => 48 + (dpr > 1.8 ? 35 : dpr > 1.6 ? 23 : dpr > 1.3 ? 2 : dpr > 1.1 ? 1 : dpr > 0.9 ? 0.5 : 0);
    const dev = (rung, n) => (place(n) ? ms(rung.dpr) : 1000 / 60) / 1000, now = watch(makePace, desk.rungs, desk.start, dev, 300);
    console.log('\npace a desktop in a place where only the two top rungs cost frames:', show(desk.rungs, now));
    const back = now.trail.findIndex(([, r], i) => i && r > now.trail[i - 1][1]);
    ok('what proved slower than the rung it is given back stays out of reach', now.rung === 2 && back > 0 && now.trail.slice(back).every(([, r]) => r <= 2), JSON.stringify(now.trail)); }
  // a rung left for good reason long before, and then a place that is slow whatever is drawn
  { const place = (n) => n >= 1500 && n < 3500, dev = (rung, n) => device(place(n) ? { fixed: 60, perMP: 1, hz: 1000 } : { fixed: 5, perMP: 5.8, hz: 1000 })(rung, n), now = watch(makePace, desk.rungs, desk.start, dev, 300);
    console.log('\npace a middling desktop, one rung down for good reason, and then a place that is slow whatever is drawn:', show(desk.rungs, now));
    ok('a rung that was left for good reason is not gone back to', now.rung === desk.start - 1 && now.trail.slice(2).every(([, r]) => r < desk.start), JSON.stringify(now.trail)); }
  // three slow seconds long before (not enough for a move), and then a place where every rung is slow but the lower ones a little less
  { const dev = (rung, n) => device(n >= 600 && n < 700 ? { fixed: 19.4, perMP: 2, hz: 1000 } : n >= 1500 ? { fixed: 45, perMP: 3, hz: 1000 } : { fixed: 3, perMP: 2, hz: 1000 })(rung, n), now = watch(makePace, desk.rungs, desk.start, dev, 200);
    const at = (r) => 1 / dev(desk.rungs[r], 1e9);
    console.log('\npace a desktop with three slow seconds long before a place that leaves every rung slow:', show(desk.rungs, now), `; ${[...desk.rungs.keys()].map((r) => at(r).toFixed(1)).join(' ')} frames a second up the rungs there`);
    ok('what a rung showed long before does not colour what is found later', at(now.rung) >= at(0) * 0.89 && now.trail.length <= 6, `${at(now.rung).toFixed(1)} a second on rung ${now.rung}, ${at(0).toFixed(1)} on the lowest; ${JSON.stringify(now.trail)}`); }
  // away and back: the tab was hidden for a minute
  { const judge = makePace(desk.rungs, desk.start), dev = device({ fixed: 3, perMP: 2 }); let moved = false;
    for (let n = 0; n < 2000; n++) { const dt = n % 400 === 399 ? 60 : dev(desk.rungs[desk.start], n), seen = n % 400 < 380; if (judge.frame(dt, seen) != null) moved = true; }
    ok('a tab that was away for a minute is not taken for a slow one', !moved); }
} finally {
  await server.close();
}
console.log(bad ? `\npace ${bad} FAILED` : '\npace ALL GOOD');
process.exit(bad ? 1 : 0);
