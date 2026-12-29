import type { Rung } from './quality';

/** Seconds of frames that make one reading of the frame rate. */
const WINDOW = 1;
/** Slow readings in a row that take the picture down from a rung it stood on. */
const DOWN = 4;
/** Where something is being tried (the rung above, or the next one on a way down), so many are enough: plainly slow ones, and others. */
const AT_ONCE = 2, SOON = 3;
/** This share of slow is plainly slow. */
const PLAINLY = 2 / 3;
/** The first seconds after the lever: the page is busy with its own arrival, and only a device that plainly cannot keep up is helped. */
const EARLY = 4.5;
/** Readings with frames to spare that let the picture try a rung it never held, and one it may have been taken from for nothing; and calm ones that do for the latter. */
const HIGHER = 6, AGAIN = 3, CALM = 8;
/** A slow reading takes so many calm ones back, and the other way round: a second of the other kind now and then does not hide what the rest say. */
const UNDO = 2;
/** A rung tried is on trial for so many readings. */
const TRIAL = 5;
/** Seconds a rung stays shut after it was left: the first time, the second and so on; then for good. Held for `KEPT` seconds, it has a clean sheet again. */
const SHUT = [15, 45, 135, 405], KEPT = 60;
/** Slow on trial, with the rung below calm: that counts for so many times. */
const PROVED = 3;
/** On the way down a rung is passed over only if, by the reading, it would still be this many times slower than slow. */
const PASS = 1.3;
/** A rung that had this share of the lowest rung's frames was left for nothing. */
const AS_FAST = 0.9;
/** Seconds for which slowness that a lighter picture did not cure is put up with, before that is tried again; so many times longer after each try; and how near to the rates found the frames must be. */
const EXCUSE = 20, LONGER = 3, NEAR = 0.15;
/**
 * A device whose rate wanders about the line would be sent up and down for ever. So ways down that follow each other within
 * `CLOSE` seconds are counted, and from the fourth on it is not made finer again for a while: so many seconds, twice as long each time, up to the most.
 */
const CLOSE = 90, OFTEN = 3, REST = 20, LONGEST = 320;
/** A device that has shown more pictures a second than this has a screen of 120, and more is asked of it. (One of 90 reads as 91 now and then.) */
const FAST_SCREEN = 100;
/** A frame longer than this many seconds is a gap (another tab, a stall while something is fetched), unless so many come in a row. */
const GAP = 1, ROW = 3;

/**
 * Keeps the picture as good as the device can draw smoothly. It reads the frame rate a second at a time; on slow
 * readings it steps down the quality ladder, on fast ones it tries the rung above.
 *
 * A reading never says why it is slow. The rung may be too much, or the machine may have been busy for a moment, or the
 * processor may be what holds the device back. So nothing is taken for proved by one spell of slowness:
 *
 * - A rung that is left is shut for a while, not for good. After a calm stretch it is looked at once more. If it is slow
 *   again while the rung below was not, that is as good as proof, and it is minutes before the last look, if that comes at all. So a weak device settles,
 *   and a strong one that had a bad moment gets its picture back.
 * - Slow on the lowest rung too, and no better there: then the lighter picture was for nothing, and the best rung that was
 *   no slower is given back. That finding is good for a while only, and then it is tried again with one quick look at the
 *   lowest rung.
 *
 * Going down it does not feel its way a rung at a time where the reading is far off: dots are most of the work, so a
 * device at a third of the rate it needs goes to a rung with a third of the dots at once. The rungs passed over were
 * only guessed at, and stay open.
 *
 * `held` is the rate at which the browser itself holds the page (see ./beat), or 0: then slow and fast are measured by that.
 *
 * Told every frame: how long the frame before took, in seconds, and whether anybody saw it. Answers with the rung to go
 * to, or with null.
 */
export function makePace(rungs: readonly Rung[], start: number, held = 0) {
  const top = rungs.length - 1;
  /** One rung left on the way down in hand: the best rate it had, whether it was on trial, and its sheet as it was before. */
  type Left = { rung: number; fps: number; trial: boolean; times: number; shut: number };
  const s = {
    rung: start, home: start, hold: held, age: 0, refresh: 0, settle: 1,
    took: [] as number[], time: 0, long: 0, short: 0, away: false,
    slow: 0, best: 0, fast: 0, calm: 0, readings: 0, kept: 0, trial: false,
    way: [] as Left[],
    times: rungs.map(() => 0), shut: rungs.map(() => 0),
    /** Slowness that a lighter picture did not cure: the rates it was found at, until when it is put up with, and for how long that was. */
    excuse: { least: 0, most: 0, until: 0, span: 0 },
    /** Ways down that followed each other closely: when the last began, how many, and the rest that is due after it. */
    ways: { at: -Infinity, count: 0, rest: 0 },
  };
  const fresh = () => { s.took.length = 0; s.time = 0; };
  const dots = (r: number) => rungs[r].dpr ** 2;
  const near = (fps: number) => fps >= s.excuse.least * (1 - NEAR) && fps <= s.excuse.most * (1 + NEAR);

  /** Frames a second by the frames of one window, the longest of them left out: a stumble is not the pace, a judder is. */
  const reading = () => {
    const took = s.took.sort((a, b) => a - b), n = took.length - Math.min(1, Math.floor(took.length / 10));
    let sum = 0;
    for (let i = 0; i < n; i++) sum += took[i];
    return n / sum;
  };

  /** What is slow and what is fast. A browser that shows thirty pictures a second is content with little less than those. */
  const marks = (): [number, number] => (s.hold ? [Math.min(38, s.hold * 0.8), s.hold * 0.92] : s.refresh > FAST_SCREEN ? [50, 80] : [38, 55]);

  const shut = (r: number, more: number) => {
    s.times[r] += more;
    s.shut[r] = s.age + (SHUT[s.times[r] - 1] ?? Infinity);
  };

  /**
   * The rung a slow reading leads to. Edge smoothing switched off is a saving nobody can foretell from the dots, so the
   * first rung without it is always tried, never passed over. From a trial it is back to where it was calm.
   */
  const below = (fps: number, low: number) => {
    let r = s.rung - 1;
    while (!s.trial && r > 0 && rungs[r].msaa === rungs[s.rung].msaa && fps * dots(s.rung) / dots(r) < low / PASS) r--;
    return r;
  };

  const go = (to: number, trial = false) => {
    s.rung = to;
    s.trial = trial;
    s.slow = s.fast = s.calm = s.readings = s.kept = 0;
    s.settle = 1;
    return to;
  };

  /** A way down begins. */
  const begin = () => {
    const w = s.ways, count = s.age - w.at > CLOSE + 2 * w.rest ? 1 : w.count + 1;
    s.ways = { at: s.age, count, rest: count > OFTEN ? Math.min(LONGEST, REST * 2 ** (count - OFTEN - 1)) : 0 };
  };

  /** The rung has too few frames. */
  const down = (fps: number, low: number) => {
    const last = s.way.at(-1);
    if (s.rung > 0) {
      // slow where it had been calm before the trial: then it was not the rung on trial that was slow, but the moment
      if (!last) begin();
      if (last?.trial) { s.times[last.rung] = last.times; shut(last.rung, 1); last.trial = false; }
      const known = !s.trial && s.excuse.span > 0 && near(s.best), to = known ? 0 : below(fps, low);
      s.way.push({ rung: s.rung, fps: s.best, trial: s.trial, times: s.times[s.rung], shut: s.shut[s.rung] });
      shut(s.rung, s.trial ? PROVED : 1);
      return go(to);
    }
    // as low as it goes, and slow still: back to the best rung that was no slower
    const at = s.way.findIndex((was) => was.fps >= s.best * AS_FAST), back = s.way[at];
    const way = s.way.splice(0);
    if (!back) return null;
    // it and those below it were left for nothing
    for (const was of way.slice(at)) { s.times[was.rung] = was.times; s.shut[was.rung] = was.shut; }
    // found again, or at another rate soon after: the rate wanders, and it is the same finding
    const was = s.excuse, again = was.span > 0 && (near(s.best) || s.age < was.until + was.span), span = again ? was.span * LONGER : EXCUSE;
    s.excuse = { least: again ? Math.min(was.least, s.best) : s.best, most: again ? Math.max(was.most, s.best) : s.best, until: s.age + span, span };
    return go(back.rung);
  };

  const judge = (fps: number) => {
    // the first reading after a change is of the change itself: buffers being rebuilt
    if (s.settle > 0) { s.settle--; return null; }
    // (a high rate on a rung far down says nothing about what is asked of the picture)
    if (s.rung >= start) s.refresh = Math.max(s.refresh, fps);
    const [low, high] = marks(), plainly = fps < low * PLAINLY, trying = s.way.length > 0 || (s.trial && s.readings < TRIAL);
    s.readings++;

    if (fps < low) {
      s.fast = s.kept = 0;
      s.calm = Math.max(0, s.calm - UNDO);
      if (s.age < s.excuse.until && near(fps)) { s.slow = 0; s.way.length = 0; return null; }
      if (s.age < EARLY && !plainly && !trying) { s.slow = 0; return null; }
      s.best = s.slow ? Math.max(s.best, fps) : fps;
      s.slow++;
      const enough = trying || s.age < EARLY ? (plainly ? AT_ONCE : SOON) : DOWN;
      return s.slow >= enough ? down(fps, low) : null;
    }

    // on a rung it holds, the way down is over; and if that is the lowest one, a lighter picture did help
    s.slow = Math.max(0, s.slow - UNDO);
    if (s.rung === 0 && s.way.length) s.excuse.span = 0;
    s.way.length = 0;
    s.calm++;
    s.fast = fps > high ? s.fast + 1 : 0;
    if (s.readings > TRIAL) s.trial = false;
    s.kept += WINDOW;
    if (s.kept >= KEPT) s.times[s.rung] = 0;
    if (s.calm >= CALM) {
      s.home = Math.max(s.home, s.rung);
      // calm again: slowness from now on is likely another one, and is not put up with for as long
      s.excuse.until = Math.min(s.excuse.until, s.age + Math.max(EXCUSE, s.ways.rest));
    }
    const next = s.rung + 1;
    if (next > top || s.age < s.shut[next] || s.age < s.ways.at + s.ways.rest) return null;
    // a rung it has held, or began on, is due to it as soon as it is calm; a new one has to be earned, and not while power is saved
    return next <= s.home ? (s.fast >= AGAIN || s.calm >= CALM ? go(next, true) : null) : s.fast >= HIGHER && !s.hold ? go(next, true) : null;
  };

  return {
    get rung() { return s.rung; },
    /** The rate at which the browser holds the page, as far as is known; 0 for none. */
    get held() { return s.hold; },
    /** What the browser's own beat was found to be, whenever that is listened to. */
    hold(rate: number) { if (!rate !== !s.hold) s.fast = 0; s.hold = rate; },
    frame(dt: number, seen: boolean): number | null {
      if (!seen) { fresh(); s.long = 0; s.away = true; return null; }
      // seen anew: what was counted before it went is over, and the first reading is of the arrival
      if (s.away) { s.away = false; s.slow = s.fast = s.calm = 0; s.settle = 1; }
      s.age += Math.min(dt, GAP);
      if (dt > GAP) {
        fresh();
        // one such frame is a gap; a row of them is how fast this device draws
        return ++s.long < ROW ? null : judge(1 / dt);
      }
      s.long = 0;
      // frames that come much faster than the browser was thought to allow: it does not hold the page any more
      s.short = s.hold && dt < 0.75 / s.hold ? s.short + 1 : 0;
      if (s.short >= 3) { s.hold = 0; s.fast = 0; }
      s.took.push(dt);
      s.time += dt;
      if (s.time < WINDOW) return null;
      const fps = reading();
      fresh();
      return judge(fps);
    },
  };
}
