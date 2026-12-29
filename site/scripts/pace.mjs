/**
 * Tries the quality ladder's judgement (src/experience/pace.ts) and its ear for a browser that saves power
 * (src/experience/beat.ts) on made-up devices, beside the rule that was live before. `npm run pace`, some ten seconds.
 * No browser is needed: a real frame rate cannot be had without a graphics card, and the judgement is plain arithmetic.
 * `PACE_FILE=<absolute path>` tries another copy of the judgement, to see that a mistake made on purpose is caught.
 *
 * A device here: so many milliseconds a frame whatever is drawn, so many more for each million dots, a quarter more of
 * those for edge smoothing, and a screen that makes a frame wait for its next picture (at 1000 a second: one that does not).
 */
const SRC = new URL('../src/experience/', import.meta.url).href;
const { makePace } = await import(process.env.PACE_FILE ?? `${SRC}pace.ts`), { ladder } = await import(`${SRC}quality.ts`), { makeBeat } = await import(process.env.BEAT_FILE ?? `${SRC}beat.ts`);
let bad = 0, all = 0;
const ok = (name, yes, more = '') => { all++; if (!yes) bad++; if (!yes || process.argv.includes('-v')) console.log('pace', yes ? 'ok  ' : 'FAIL', name, more); };

/** The rule that was live until this one: a rung at a time, two seconds a reading, blind to the fly-in; a rung left is never tried again. */
function before(rungs, start) {
  const s = { rung: start, cap: rungs.length - 1, frames: 0, time: 0, refresh: 0, slow: 0, fast: 0, settle: 2 };
  return { frame(dt, seen) {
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
const FLIGHT = 3.4;

const PHONE = [390, 844];
const device = ({ fixed, perMP, hz = 60, css = [1280, 720], more = () => 0 }) => (rung, n, t) => {
  const ms = fixed + perMP * css[0] * css[1] * rung.dpr ** 2 / 1e6 * (rung.msaa ? 1.25 : 1) + more(t, n), tick = 1000 / hz;
  return Math.ceil(ms / tick - 1e-9) * tick / 1000;
};
/** The same device with the same low rate on every rung for a while: something else is busy, and a lighter picture buys nothing. */
const busy = (dev, fps, from, len) => (rung, n, t) => (t >= from && t < from + len ? Math.max(1 / fps, dev(rung, n, t)) : dev(rung, n, t));

/** Lets a judge watch a device; after a change the first two frames are longer, as buffers are built anew. */
function watch(make, { rungs, start }, dev, seconds, { flight = 0, held = 0 } = {}) {
  const judge = make(rungs, start, held); let t = 0, n = 0, rung = start, anew = 0, slow = 0, below = 0; const trail = [[0, start]];
  while (t < seconds) {
    const dt = dev(rungs[rung], n++, t) + (anew-- > 0 ? 0.08 : 0);
    t += dt; if (dt > 1 / 38 + 1e-6) slow += dt; if (rung < start) below += dt;
    const next = judge.frame(dt, t > flight);
    if (next !== null && next !== rung) { rung = next; anew = 2; trail.push([+t.toFixed(1), rung]); }
  }
  // where it rests: a rung it only began to try in the last seconds is not that
  const last = trail.at(-1), prev = trail.at(-2), rests = prev && last[1] === prev[1] + 1 && seconds - last[0] < 6 ? prev[1] : rung;
  return { rests, slow, below, trail, last: last[0], moves: trail.length - 1, judge, path: JSON.stringify(trail) };
}
const now = (set, dev, seconds = 120, more) => watch(makePace, set, dev, seconds, more), was = (set, dev, seconds = 120) => watch(before, set, dev, seconds, { flight: FLIGHT });
const rate = (rungs, dev, r) => 1 / dev(rungs[r], 1e9, 1e9);
/** The best rung a device holds, by its own sums. */
const holds = ({ rungs }, dev) => { for (let r = rungs.length - 1; r > 0; r--) if (rate(rungs, dev, r) >= 38) return r; return 0; };

const desk = ladder(false, 2), plain = ladder(false, 1), phone = ladder(true, 3);

// --- steady devices: settled where they were before or higher, and sooner ---
for (const [name, set, dev] of [
  ['a strong desktop', desk, device({ fixed: 3, perMP: 2 })], ['a middling laptop', desk, device({ fixed: 5, perMP: 6 })],
  ['a weak laptop', desk, device({ fixed: 6, perMP: 16 })], ['a weak laptop, no waiting for the screen', desk, device({ fixed: 6, perMP: 16, hz: 1000 })],
  ['an old office machine', plain, device({ fixed: 9, perMP: 20 })], ['a strong phone', phone, device({ fixed: 4, perMP: 5, css: PHONE })],
  ['a middling phone', phone, device({ fixed: 7, perMP: 16, css: PHONE })], ['a weak phone', phone, device({ fixed: 12, perMP: 45, css: PHONE })],
  ['a fast screen on a strong machine', desk, device({ fixed: 2, perMP: 1.2, hz: 120 })], ['a fast screen on a middling machine', desk, device({ fixed: 4, perMP: 5, hz: 120 })],
]) {
  const a = now(set, dev, 300), b = was(set, dev, 300), best = holds(set, dev), first = rate(set.rungs, dev, set.start);
  ok(`${name}: rests on the best rung it holds, or as high as before`, a.rests >= Math.min(best, b.rests), `${a.rests}, before ${b.rests}, holds ${best}; ${a.path}`);
  ok(`${name}: what it rests on is not slow`, rate(set.rungs, dev, a.rests) >= 38 || rate(set.rungs, dev, a.rests) >= 0.9 * rate(set.rungs, dev, 0) && rate(set.rungs, dev, 0) < 38, a.path);
  ok(`${name}: no more slow seconds than before, but for a look or two at the rung above`, a.slow <= b.slow + 4, `${a.slow.toFixed(1)} against ${b.slow.toFixed(1)}`);
  ok(`${name}: it settles: after the first minute one more look, or two where nothing helps`, a.trail.filter(([t]) => t > 60).length <= (rate(set.rungs, dev, 0) < 38 ? 4 : 2), a.path);
  if (first >= 38) ok(`${name}: it holds the rung it starts on, and is never taken below it`, a.below === 0, a.path);
  if (first < 25 && set.start > 0) ok(`${name}: plainly too weak where it starts, it is helped within four seconds of the lever`, a.trail[1][0] <= 4, a.path);
}
{ const dev = device({ fixed: 8, perMP: 40, css: PHONE }), a = now(phone, dev), b = was(phone, dev);
  ok('a weak phone that can be helped spends little more than half as long on slow frames in its first half minute', now(phone, dev, 30).slow < was(phone, dev, 30).slow * 0.6, `${now(phone, dev, 30).slow.toFixed(1)} against ${was(phone, dev, 30).slow.toFixed(1)}; ${a.path} before ${b.path}`); }
{ const a = now(desk, device({ fixed: 300, perMP: 500 }), 90); ok('a machine slower than a frame a second comes down too', a.trail.some(([, r]) => r === 0), a.path); }
{ const dev = device({ fixed: 2, perMP: 6.5, css: PHONE, hz: 90 }), a = now(phone, (r, i) => dev(r, i, 0) + ((i * 7919) % 13 - 6) * 5e-5);
  ok('a screen of 90 pictures a second is not taken for one of 120: a phone that has 45 of them on the rung above keeps that', a.rests === phone.rungs.length - 1, `${phone.rungs.map((_, r) => rate(phone.rungs, dev, r).toFixed(0))}; ${a.path}`); }

// --- a bad moment costs a strong device nothing for good ---
for (const [name, set, css] of [['desktop', desk], ['phone', phone, PHONE]]) {
  const calm = device({ fixed: 3, perMP: 2, css }), top = set.rungs.length - 1; let worst = 0, lower = 0, late = 0;
  for (const fps of [8, 12, 20, 30]) for (const from of [0, 2, 6, 30, 90]) for (let len = 2; len <= 34; len += 4) {
    const dev = busy(calm, fps, from, len), a = now(set, dev, 240);
    if (a.rests < top) lower++; worst = Math.max(worst, a.last - from - len); if (a.last - from - len > 60) late++;
  }
  ok(`a strong ${name}, one busy spell of any length: it has its best picture back`, lower === 0, `${lower} do not`);
  ok(`a strong ${name}: and within a minute of the end of the spell`, late === 0, `${late} later, the latest after ${worst.toFixed(0)}s`);
}
{ const calm = device({ fixed: 3, perMP: 2 });
  ok('one dreadful second soon after the lever moves nothing', now(desk, busy(calm, 9, 2.5, 1.2)).moves === 0, now(desk, busy(calm, 9, 2.5, 1.2)).path);
  ok('six rough seconds at the start move nothing', now(desk, busy(calm, 30, 0, 6)).moves === 0, now(desk, busy(calm, 30, 0, 6)).path);
  ok('stumbles of half a second now and then move nothing', now(desk, device({ fixed: 3, perMP: 2, more: (t, n) => (n % 37 === 5 ? 500 : 0) })).moves === 0);
  ok('two long stalls in a row are gaps, not the pace', now(desk, device({ fixed: 3, perMP: 2, more: (t, n) => (n === 300 || n === 301 ? 1500 : 0) })).moves === 0);
  ok('nor are they soon after the lever', now(desk, device({ fixed: 3, perMP: 2, more: (t, n) => (n === 150 || n === 151 ? 1500 : 0) })).moves === 0);
  const phoneCalm = device({ fixed: 3, perMP: 2, css: PHONE }), on = now(phone, busy(phoneCalm, 15, 8.2, 12), 100);
  ok('a spell that begins just as a rung is being tried is not held against that rung', on.rests === phone.rungs.length - 1, on.path);
  const four = now(desk, (r, n, t) => (t > 30 && t % 90 < 5 ? 1 / 12 : calm(r, n, t)), 345);
  ok('bad moments far apart do not add up', four.rests === desk.start, four.path);
  const long = now(desk, busy(busy(calm, 30, 10, 100), 10, 130, 5), 200);
  ok('nor does what was looked for in vain while the machine was busy', long.rests === desk.start, long.path);
  const slim = device({ fixed: 4.6, perMP: 3.6, hz: 1000 }), after = now(desk, busy(slim, 10, 60, 5), 200);
  ok('a high rate far down the ladder does not raise what is asked further up', after.rests === desk.start, `${rate(desk.rungs, slim, 5).toFixed(0)} a second there; ${after.path}`);
  const judge = makePace(desk.rungs, desk.start); let moved = false;
  for (let n = 0; n < 4000; n++) { const seen = n > 100 && n % 400 < 380; if (judge.frame(!seen ? 0.2 : n % 400 === 0 ? 60 : 1 / 60, seen) !== null) moved = true; }
  ok('frames that nobody sees, and a tab that was away, move nothing', !moved); }

{ // a device that falls off a cliff at its top rung, left alone and after a spell at the very same rate
  const cliff = (rung) => (rung.dpr > 1.9 ? 1 / 12 : 1 / 60), back = (a) => a.trail.every(([t, r], j) => { const [up, tried] = a.trail[j - 1] ?? [], from = a.trail[j - 2]?.[1]; return !(tried === desk.start && from === tried - 1 && t - up < 5) || r === from; });
  for (const [name, dev] of [['left alone', cliff], ['after a spell of the same rate', busy(cliff, 12, 0, 13)]]) { const a = now(desk, dev, 100); ok(`a rung tried in vain is left for the one below it, not for one far down: ${name}`, a.rests === desk.start - 1 && a.moves > 3 && back(a), a.path); } }

// --- slow whatever is drawn ---
{ const dev = device({ fixed: 30, perMP: 4, css: PHONE }), a = now(phone, dev, 300), b = was(phone, dev, 300);
  ok('a phone that its processor holds back keeps its picture: a lighter one would be no faster', a.rests > b.rests && rate(phone.rungs, dev, a.rests) >= 0.89 * rate(phone.rungs, dev, 0), `${a.rests}, before ${b.rests}; ${a.path}`);
  ok('and it is looked into more and more seldom', a.trail.filter(([, r]) => r === 0).length <= 4, a.path); }
{ const calm = device({ fixed: 5, perMP: 6 }), dev = busy(calm, 30, 60, 20), a = now(desk, dev, 240);
  ok('slowness put up with while the machine was busy is not put up with for long after', a.rests === holds(desk, calm), a.path); }
{ const dev = (rung, n, t) => device(t < 25 ? { fixed: 3, perMP: 2 } : t < 55 ? { fixed: 100, perMP: 2 } : { fixed: 5, perMP: 7 })(rung, n, t), a = now(desk, dev, 240);
  ok('after a jam, a place that a lighter picture does help is given one', rate(desk.rungs, dev, a.rests) >= 38, a.path); }

// --- a browser that saves power ---
const held = (dev) => (rung, n, t) => Math.ceil(dev(rung, n, t) * 30 - 1e-9) / 30;
for (const [name, set, css] of [['desktop', desk], ['desktop with a plain screen', plain], ['phone', phone, PHONE]]) {
  const dev = held(device({ fixed: 3, perMP: 2, css })), told = now(set, dev, 300, { held: 30 }), b = was(set, dev, 300), untold = now(set, dev, 250);
  ok(`a strong ${name} held to thirty, and that was heard: the picture is not touched at all`, told.moves === 0, `${told.path}; before it rested on ${b.rests}`);
  ok(`a strong ${name} held to thirty in mid-visit, unheard: it keeps its picture all the same`, untold.rests === set.start && b.rests === 0, `${untold.path}`);
}
{ const dev = held(device({ fixed: 12, perMP: 45, css: PHONE })), a = now(phone, dev, 200, { held: 30 });
  ok('a weak phone held to thirty still comes down to where it has its thirty', rate(phone.rungs, dev, a.rests) >= 29 && a.rests < phone.start, a.path); }
{ const free = device({ fixed: 3, perMP: 2, css: PHONE }), dev = (rung, n, t) => (t < 50 ? held(free) : free)(rung, n, t), a = now(phone, dev, 200, { held: 30 });
  ok('a hold that comes off is noticed, and the phone climbs as a free one does', a.rests === phone.rungs.length - 1 && a.judge.held === 0, a.path); }
{ const hear = (times) => { const beat = makeBeat(); let t = 1000; for (const [i, d] of times.entries()) { t += d; const h = beat(t); if (h !== null) return [Math.round(h), i + 1]; } return null; };
  const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)), wob = (i) => ((i * 7919) % 11 - 5) / 5;
  ok('beat: thirty even pictures a second are a hold', hear(many(80, (i) => 33.3 + wob(i)))?.[0] === 30);
  ok('beat: so they are with a frame missed now and then', hear(many(200, (i) => (i % 40 === 10 ? 66.7 : 33.3)))?.[0] === 30);
  for (const hz of [60, 90, 120]) ok(`beat: ${hz} a second is free, and heard at once`, JSON.stringify(hear(many(80, () => 1000 / hz))) === '[0,4]', JSON.stringify(hear(many(80, () => 1000 / hz))));
  ok('beat: a page that is busy, and quick in between, is not held', (hear(many(300, (i) => (i % 9 < 5 ? 33 + (i * 37) % 60 : 16.7)))?.[0] ?? 0) === 0);
  ok('beat: a page that is slow and uneven all the time says nothing', hear(many(300, (i) => 26 + (i * 37) % 60)) === null);
  ok('beat: a page that is slow and uneven, if never by much, says nothing', hear(many(300, (i) => 26 + (i * 37) % 15)) === null);
  ok('beat: nor does one that is quick every sixth time', hear(many(300, (i) => (i % 6 === 5 ? 16.7 : 33.3))) === null);
  ok('beat: ten or twenty a second is no hold a browser has', hear(many(300, () => 50)) === null && hear(many(300, () => 100)) === null); }

// --- now slow, now not: what an independent read of this judgement found ---
{ const every = (n, len, f, g) => (r, k, t) => 1 / (t % n < len ? f : g), spell = (dev, from, len, f) => (r, k, t) => (t >= from && t < from + len ? 1 / f : dev(r, k, t));
  const seldom = every(7, 1.1, 32, 42), a = now(desk, spell(seldom, 28, 5, 10), 600), b = was(desk, spell(seldom, 28, 5, 10), 600);
  ok('neither slow nor fast, with a slow second now and then: a bad spell does not leave it lower for good', a.rests >= b.rests, `${a.rests}, before ${b.rests}; ${a.path}`);
  const heavy = (rung, k, t) => (t % 4.5 < 1.1 ? 1 / 60 : rung.dpr > 1.05 ? 1 / 24 : 1 / 60), c = now(desk, heavy, 200);
  ok('slow most of the time, with a light view in between: it is helped', c.slow < 40, `${c.slow.toFixed(0)}s slow; ${c.path}`);
  const cured = (rung, k, t) => (t > 20 && t < 150 ? 1 / 30 : t < 170 ? 1 / 60 : rung.dpr > 1.3 ? 1 / 30 : 1 / 60), d = now(desk, cured, 300), first = d.trail.find(([t]) => t > 170)?.[0];
  ok('slowness put up with for minutes is not put up with once it was over and came back for another reason', first < 200, `helped after ${(first - 170).toFixed(0)}s; ${d.path}`);
  const judder = (rung, k) => (k % 12 === 0 && rung.dpr > 1.3 ? 0.2 : 1 / 60), e = now(desk, judder, 200);
  ok('every twelfth frame a long one is a judder, not a stumble', e.rests < desk.start, e.path);
  const judge = makePace(desk.rungs, desk.start); let moved = 0; const run = (secs, f, seen = true) => { for (let t = 0; t < secs; t += 1 / f) if (judge.frame(1 / f, seen) !== null) moved++; };
  run(20, 60); run(3.05, 30); run(5, 60, false); run(2.05, 30); run(20, 60);
  ok('slow seconds from before a while at the table are not added to those after it', moved === 0); }

// --- made-up devices by the thousand: never lower than before without more frames for it, and not slower ---
{ let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, T = 300;
  const sets = [[desk], [plain, [1920, 1080]], [ladder(false, 1.5)], [phone, PHONE], [ladder(true, 2), PHONE]], sum = {};
  for (let i = 0; i < 2400; i++) {
    const [set, css = [1280, 720]] = sets[i % 5], kind = ['steady', 'spells', 'heavier'][i % 3], hz = [60, 60, 90, 120, 1000][Math.floor(rnd() * 5)], fixed = 1 + rnd() ** 2 * 35, perMP = rnd() ** 2 * 60;
    const from = 20 + rnd() * 100, k = 1.3 + rnd() * 2, spells = kind === 'spells' ? Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => [rnd() * 180, 2 + rnd() * 25, rnd() < 0.5, 6 + rnd() * 28, 1.4 + rnd() * 5]) : [];
    const dev = (rung, n, t) => {
      const w = kind === 'heavier' && t > from ? k : 1, s = spells.find(([a, len]) => t >= a && t < a + len), by = s && !s[2] ? s[4] : 1, dt = device({ fixed: fixed * w * by, perMP: perMP * w * by, hz, css })(rung, n, t);
      return s?.[2] ? Math.max(1 / s[3], dt) : dt;
    };
    const a = now(set, dev, T), b = was(set, dev, T), fa = rate(set.rungs, dev, a.rests), fb = rate(set.rungs, dev, b.rests), c = sum[kind] ??= { n: 0, higher: 0, lower: 0, slower: 0, hopeless: 0, moves: 0, now: 0, was: 0 };
    c.n++; c.now += a.slow; c.was += b.slow; c.moves += a.moves; if (a.rests > b.rests) c.higher++;
    if (a.rests < b.rests && fa < fb * 1.05) { c.lower++; ok('made-up device: lower than before for nothing', false, `${JSON.stringify({ fixed, perMP, hz, css })} ${kind} ${a.path} before ${b.path}`); }
    // (under 25 a second on the lowest rung too: too slow whatever is drawn, and only counted)
    if (a.rests > b.rests && fa < fb * 0.88 && rate(set.rungs, dev, 0) < 25) c.hopeless++;
    else if (a.rests > b.rests && fa < 38 && fa < fb * 0.88) { c.slower++; ok('made-up device: higher than before, and slow for it', false, `${JSON.stringify({ fixed, perMP, hz, css })} ${kind} ${a.path} before ${b.path}`); }
  }
  for (const [kind, c] of Object.entries(sum)) {
    console.log(`pace ${c.n} made-up devices, ${kind}: ${c.higher} rest higher than before, ${c.lower} lower for nothing, ${c.slower} slower for it (${c.hopeless} more that are hopeless anyway); ${(c.moves / c.n).toFixed(1)} moves in five minutes`);
    ok(`made-up devices, ${kind}: hardly any hopeless one is made slower`, c.hopeless <= c.n / 200, `${c.hopeless}`);
    ok(`made-up devices, ${kind}: no more slow seconds than before`, c.now <= c.was * 1.01, `${(c.now / c.n).toFixed(1)} against ${(c.was / c.n).toFixed(1)}`);
  } }
// --- a rate that wanders about the line: the picture is not to be changed for ever ---
{ let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, moves = [], late = [];
  for (let i = 0; i < 300; i++) {
    const [set, css] = [[desk, [1280, 720]], [plain, [1920, 1080]], [phone, PHONE]][i % 3], hz = [60, 1000, 120, 30][Math.floor(rnd() * 4)], fixed = 1 + rnd() * 28, perMP = rnd() * 14, jitter = rnd() * 0.25, drift = rnd() * 0.3, period = 15 + rnd() * 60;
    const a = now(set, (r, n, t) => Math.ceil((fixed + perMP * css[0] * css[1] * r.dpr ** 2 / 1e6 * (r.msaa ? 1.25 : 1)) * (1 + drift * Math.sin(2 * Math.PI * t / period)) * (1 - jitter + 2 * jitter * rnd()) * hz / 1000 - 1e-9) / hz, 600);
    moves.push(a.moves); late.push(a.trail.filter(([t]) => t > 120).length);
  }
  const at = (list, share) => list.sort((x, y) => x - y)[Math.floor(share * (list.length - 1))];
  console.log(`pace 300 devices whose rate wanders, ten minutes: half make ${at(moves, 0.5)} moves or fewer, nine of ten ${at(moves, 0.9)}, the most ${at(moves, 1)}; after the second minute ${at(late, 0.5)}, ${at(late, 0.9)}, ${at(late, 1)}`);
  ok('a wandering rate: half of the devices are left alone after two minutes, but for a move or three', at(late, 0.5) <= 3);
  ok('and none is changed more often than every twelve seconds', at(moves, 1) <= 50, `${at(moves, 1)}`); }
{ const sway = (o, drift, period) => (r, n, t) => { const k = 1 + drift * Math.sin(2 * Math.PI * t / period); return device({ ...o, fixed: o.fixed * k, perMP: o.perMP * k })(r, n, t); };
  const a = now(desk, sway({ fixed: 26.4, perMP: 9.8, hz: 30 }, 0.2, 22), 600);
  ok('a processor at its limit, now thirty and now fifteen a second: that is one finding, not a new one each time', a.moves <= 25, `${a.moves} moves; ${a.path}`);
  const b = now(phone, sway({ fixed: 13.8, perMP: 6.6, css: PHONE }, 0.28, 59), 600);
  ok('a rate that crosses the line every minute: the way up and down is gone less and less often', b.moves <= 45, `${b.moves} moves; ${b.path}`); }
console.log(bad ? `pace ${bad} of ${all} FAILED` : `pace ${all} checks, ALL GOOD`);
process.exit(bad ? 1 : 0);
