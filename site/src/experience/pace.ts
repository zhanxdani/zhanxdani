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
 * Keeps the picture as good as the device can draw smoothly. It reads the frame rate a second at a time:
 * four slow readings in a row and it steps down the quality ladder, six fast ones and it tries the rung
 * above. A rung that proved too much is never tried again, so the picture settles instead of pumping, and
 * it settles as high as it can.
 *
 * Going down it does not feel its way a rung at a time where the reading is far off: dots are most of the
 * work, so a device at a third of the rate it needs is taken to a rung with a third of the dots at once.
 * That guess is the kindest there is (it takes the dots for all of the work), so a rung it passes over
 * would have been too much as well.
 *
 * Told every frame: how long the frame before took, in seconds, and whether anybody saw it. Answers with
 * the rung to go to, or with null.
 */
export function makePace(rungs: readonly Rung[], start: number) {
  const s = { rung: start, cap: rungs.length - 1, took: [] as number[], time: 0, age: 0, refresh: 0, slow: 0, fast: 0, settle: 1, long: 0 };
  const fresh = () => { s.took.length = 0; s.time = 0; };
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
    s.slow = fps < (early ? low * PLAINLY : low) ? s.slow + 1 : 0;
    s.fast = fps > high ? s.fast + 1 : 0;
    let next = s.rung;
    if (s.slow >= (early ? AT_ONCE : DOWN) && s.rung > 0) { next = below(fps, low); if (!early) s.cap = next; }
    else if (s.fast >= UP && s.rung < s.cap) next = s.rung + 1;
    if (next === s.rung) return null;
    s.rung = next;
    s.slow = s.fast = 0;
    s.settle = 1;
    return next;
  };

  return {
    get rung() { return s.rung; },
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
