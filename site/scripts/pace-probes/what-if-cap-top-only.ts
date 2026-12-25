import type { Rung } from './quality';

/** Seconds of frames that make one reading of the frame rate. */
const WINDOW = 1;
/** Slow readings in a row that take the picture a rung down, and fast ones that let it try the rung above. */
const DOWN = 4, UP = 6;
/**
 * The first seconds after the picture has come are not judged as the rest: the page is still busy with its own
 * arrival, and a stumble there says little. Only a device that plainly cannot keep up (this share of slow, so
 * many readings in a row) is helped at once, and what it is taken down from so early is not held against it.
 */
const EARLY = 7.5, PLAINLY = 2 / 3, AT_ONCE = 2;
/** On the way down a rung is passed over only if, by the reading, it would still be this many times slower than slow. */
const PASS = 1.3;
/** A frame longer than this many seconds is a gap (another tab, a stall while something is fetched), unless so many come in a row. */
const GAP = 1, ROW = 3;
/**
 * At the foot of the ladder, and slow still: a rung left on the way down that was this near to as fast as the lowest
 * one was given up for nothing. The rate found there is not held against the device again, nor is one this much
 * under the lowest rate found so, or this much over the highest.
 */
const AS_FAST = 0.9, UNDER = 0.8, OVER = 1.15;

/** The rates at which a lighter picture has proved to be no help to a device: the lowest and the highest, in frames a second. */
export type Held = readonly [number, number];

/**
 * Keeps the picture as good as the device can draw smoothly. It reads the frame rate a second at a time:
 * four slow readings in a row and it steps down the quality ladder, six fast ones and it tries the rung
 * above. A rung that proved too much is never tried again, so the picture settles instead of pumping, and
 * it settles as high as it can.
 *
 * Going down it does not feel its way a rung at a time where the reading is far off: dots are most of the
 * work, so a device at a third of the rate it needs is taken to a rung with a third of the dots at once.
 * That guess is the kindest there is (it takes the dots for all of the work), so a rung it passes over
 * would have been too much as well: if the reading was of the device, and not of a bad moment. For that
 * case the rungs passed over stay open, to be tried from below like any other.
 *
 * Not every slow device is one that a lighter picture helps. A browser that saves power shows thirty
 * pictures a second whatever is drawn (Safari in Low Power Mode, Chrome's Energy Saver), and in places
 * it is the processor that holds a device back. Such a one comes to the foot of the ladder no faster
 * than it was further up: then what was given up for nothing is given back, and a rate like that one is
 * not held against the device again. Every other slow rate still is, so each such finding costs the
 * picture one try and no more. What is found is told (`least`, `most`), so that the next page need not
 * find it out again; a page believes what it is told only for as long as the device runs at that rate.
 * The first seconds prove nothing here either: they are when a page is busy with itself, and busy looks
 * the same on every rung.
 *
 * Told every frame: how long the frame before took, in seconds, and whether anybody saw it. Answers with
 * the rung to go to, or with null.
 */
export function makePace(rungs: readonly Rung[], start: number, known: Held | null = null) {
  const s = {
    rung: start, cap: rungs.length - 1, took: [] as number[], time: 0, age: 0, refresh: 0, slow: 0, fast: 0, settle: 1, long: 0,
    /** The best of the slow readings in the row that is in hand. */
    best: 0,
    /** The rungs left on the way down that is in hand, from the top one on, each with the best rate it had; and the rung that was the limit before. */
    way: [] as { rung: number; fps: number }[], capWas: 0,
    /** The rates at which a lighter picture has proved to be no help, lowest and highest; and whether this page found them itself. */
    least: known ? known[0] : Infinity, most: known ? known[1] : 0, own: false,
  };
  const fresh = () => { s.took.length = 0; s.time = 0; };
  const forget = () => { s.least = Infinity; s.most = 0; };
  const dots = (r: number) => rungs[r].dpr ** 2;

  /**
   * The rung a slow reading leads to. Edge smoothing switched off is a saving nobody can foretell from the
   * dots, so the first rung without it is always tried, never passed over.
   */
  const below = (fps: number, low: number) => {
    let r = s.rung - 1;
    while (r > 0 && rungs[r].msaa === rungs[s.rung].msaa && fps * dots(s.rung) / dots(r) < low / PASS) r--;
    return r;
  };

  /** Frames a second by the frames of one window, the slowest tenth of them left out: a stumble is not the pace. */
  const reading = () => {
    const took = s.took.sort((a, b) => a - b), n = took.length - Math.floor(took.length / 10);
    let sum = 0;
    for (let i = 0; i < n; i++) sum += took[i];
    return n / sum;
  };

  const judge = (fps: number) => {
    // the first reading after a change is of the change itself: buffers being rebuilt
    if (s.settle > 0) { s.settle--; return null; }
    s.refresh = Math.max(s.refresh, fps);
    const [low, high] = s.refresh > 90 ? [50, 80] : [38, 55], early = s.age < EARLY;
    // what the page before left is so no longer (what this page found out itself, it keeps: a place that is slow whatever is drawn is left and come back to)
    if (fps >= low && !s.own) forget();
    const slow = fps < (early ? low * PLAINLY : low) && !(fps >= s.least * UNDER && fps <= s.most * OVER);
    s.best = slow ? Math.max(s.slow ? s.best : 0, fps) : 0;
    s.slow = slow ? s.slow + 1 : 0;
    s.fast = fps > high ? s.fast + 1 : 0;
    // on a rung it holds, the way down is over
    if (!slow) s.way.length = 0;
    let next = s.rung;
    if (s.slow >= (early ? AT_ONCE : DOWN)) {
      if (s.rung > 0) {
        // what the page before left spares a device the way down; it does not shape one that is needed all the same
        if (!s.own) forget();
        if (!early) {
          // the rung it is taken from has proved too much; those passed over were only guessed at
          if (!s.way.length) s.capWas = s.cap;
          s.way.push({ rung: s.rung, fps: s.best });
          s.cap = s.way[0].rung - 1; // WHAT-IF (review experiment, not a fix): was `s.cap = s.rung - 1`
        }
        next = below(fps, low);
      } else if (s.way.length) {
        // as low as it goes, and slow still: back to the best rung that was no slower
        const back = s.way.find((was) => was.fps >= s.best * AS_FAST);
        if (back) {
          next = back.rung;
          s.cap = back === s.way[0] ? s.capWas : back.rung;
          s.least = Math.min(s.least, s.best);
          s.most = Math.max(s.most, s.best);
          s.own = true;
        }
        s.way.length = 0;
      }
    } else if (s.fast >= UP && s.rung < s.cap) next = s.rung + 1;
    if (next === s.rung) return null;
    s.rung = next;
    s.slow = s.fast = 0;
    s.settle = 1;
    return next;
  };

  return {
    get rung() { return s.rung; },
    /** The lowest and the highest rate at which a lighter picture has proved to be no help; Infinity and 0 while there is none. */
    get least() { return s.least; },
    get most() { return s.most; },
    frame(dt: number, seen: boolean): number | null {
      if (!seen) { fresh(); s.long = 0; return null; }
      s.age += Math.min(dt, GAP);
      if (dt > GAP) {
        fresh();
        // one such frame is a gap; a row of them is how fast this device draws
        return ++s.long < ROW ? null : judge(1 / dt);
      }
      s.long = 0;
      s.took.push(dt);
      s.time += dt;
      if (s.time < WINDOW) return null;
      const fps = reading();
      fresh();
      return judge(fps);
    },
  };
}
