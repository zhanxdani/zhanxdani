/**
 * Helpers for the probes in this folder, which try the quality ladder's judge (src/experience/pace.ts) against the way
 * that was live before it: spells of slowness, stumbles, held rates, odd devices. Each probe: `node scripts/pace-probes/<name>.mjs`,
 * a few seconds. The judge is loaded straight from the site's TypeScript (Node strips the types); `PACE_FILE=<absolute path>`
 * loads another copy of it. `oldPace`, `device` and `watch` are those of scripts/pace.mjs (watch says a few figures more).
 */
const SITE = new URL('../..', import.meta.url).pathname.replace(/\/$/, '');
export const { makePace } = await import(process.env.PACE_FILE ?? `${SITE}/src/experience/pace.ts`);
export const { ladder, span } = await import(`${SITE}/src/experience/quality.ts`);

/** The old way, as in scripts/pace.mjs (verbatim). */
export function oldPace(rungs, start) {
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

/** A device, as in scripts/pace.mjs (verbatim): ms a frame whatever is drawn + ms per million dots, MSAA a quarter more, frames wait for the screen's next picture. */
export const device = ({ fixed, perMP, hz = 60, css = [1280, 720], hiccup = () => 0 }) => (rung, n) => {
  const mp = css[0] * css[1] * rung.dpr * rung.dpr / 1e6, ms = fixed + perMP * mp * (rung.msaa ? 1.25 : 1) + hiccup(n), tick = 1000 / hz;
  return Math.ceil(ms / tick - 1e-9) * tick / 1000;
};

export const FLIGHT = 3.4;

/**
 * As `watch` in scripts/pace.mjs, but the device may also be told the time (dev(rung, n, t)), and more is said at the end:
 * `moves` (how many rung changes), `rungTime` (seconds spent on each rung), `slowTime` as before.
 */
export function watch(make, rungs, start, dev, seconds = 60, flight = 0, known, settles = [2, 0.08]) {
  const judge = make(rungs, start, known); let t = 0, n = 0, rung = start, last = 0, rebuilt = 0, slowTime = 0; const trail = [[0, start]];
  const rungTime = rungs.map(() => 0);
  while (t < seconds) {
    let dt = dev(rungs[rung], n++, t);
    if (rebuilt > 0) { dt += settles[1]; rebuilt--; }
    t += dt; if (dt > 1 / 38 + 1e-6) slowTime += dt;
    rungTime[rung] += dt;
    const next = judge.frame(dt, t > flight);
    if (next !== null && next !== undefined && next !== rung) { rung = next; last = t; rebuilt = settles[0]; trail.push([+t.toFixed(1), rung]); }
  }
  return { rung, last: +last.toFixed(1), slowTime: +slowTime.toFixed(1), trail, moves: trail.length - 1, rungTime: rungTime.map((x) => +x.toFixed(1)), least: judge.least, most: judge.most };
}

export const desk = ladder(false, 2), plain = ladder(false, 1), phone = ladder(true, 3);
export const PHONE_CSS = [390, 844];
export const name = (rungs, r) => `${rungs[r].dpr}${rungs[r].msaa ? '' : ' plain'}`;
export const show = (rungs, w) => `ends on rung ${w.rung} (dpr ${name(rungs, w.rung)}), last move ${w.last}s, ${w.moves} moves, ${w.slowTime}s slow; ${JSON.stringify(w.trail)}`;
/** Frames a second a device has on a rung once it is calm (frame number far out, time far out). */
export const rate = (rungs, dev, r, n = 1e9, t = 1e9) => 1 / dev(rungs[r], n, t);
export const rates = (rungs, dev, n = 1e9, t = 1e9) => rungs.map((_, r) => +rate(rungs, dev, r, n, t).toFixed(1));
/** A small seeded random source, so that every run of a probe says the same. */
export const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
