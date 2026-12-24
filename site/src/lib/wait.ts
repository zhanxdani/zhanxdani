import { create } from 'zustand';

/**
 * The wait for the 3D, in per cent. Nobody can say beforehand how long it will be: it hangs on the visitor's line and
 * machine. So the count makes for ninety at once and from there goes on by itself, each per cent a little later than the
 * last, and never stands still; as soon as everything is there it runs up to a hundred.
 *
 * It is a line of points [seconds, per cent] with an even pace from each to the next. Whoever shows it hands the whole line
 * to the browser as an animation, which goes on turning even while the scene is being built and nothing else on the page can move.
 */
export type Path = [seconds: number, percent: number][];
/** How far the 3D has got behind the table. 'none': not for this device. 'asleep': this visitor saves data, or has a slow line, so it is fetched only when asked for. */
export type DinerState = 'none' | 'asleep' | 'loading' | 'ready';
export type Plan = { /** performance.now() at the line's first point. */ at: number; path: Path };

/** The last drum shows tenths: that is as fine as the count gets. */
export const LEAST = 0.1;

/** From here on the count is slow. */
const SLOW = 90;
const quick: Path = [[0, 0], [0.5, 34], [1.1, 62], [1.7, 80], [2.3, SLOW]];
/** A per cent takes a second at first, and later up to three. */
const slow: Path = [];
for (let p = SLOW + 1, t = 2.3, d = 0.9; p <= 99; p++, d = Math.min(d * 1.16, 3)) slow.push([(t += d), p]);
// a hundred is not for the clock to give: the last per cent gets ever longer
const [last] = slow[slow.length - 1];
const WAIT: Path = [...quick, ...slow, [last + 10, 99.5], [last + 24, 99.9]];

/** The count now, or null as long as nobody is waiting for anything. */
export const useWait = create<{ plan: Plan | null }>(() => ({ plan: null }));

export function begin() {
  if (!useWait.getState().plan) useWait.setState({ plan: { at: performance.now(), path: WAIT } });
}

/** How far a plan has got. */
export function percent({ at, path }: Plan, now = performance.now()) {
  const t = (now - at) / 1000, i = path.findIndex(([s]) => s > t);
  if (i === 0) return path[0][1];
  if (i < 0) return path[path.length - 1][1];
  const [t0, p0] = path[i - 1], [t1, p1] = path[i];
  return p0 + ((t - t0) / (t1 - t0)) * (p1 - p0);
}

/** Everything is there: runs up to a hundred from wherever the count is, and says when it has. */
export function finish(): Promise<void> {
  begin();
  const from = percent(useWait.getState().plan!), seconds = 0.35 + (100 - from) * 0.012;
  useWait.setState({ plan: { at: performance.now(), path: [[0, from], [seconds, 100]] } });
  return new Promise((ok) => { window.setTimeout(ok, seconds * 1000); });
}

/** The plan as the steps of an animation: `look` says what a per cent looks like, and `more` where between two points something else happens. */
export function frames(path: Path, look: (p: number, just: boolean) => string, more: (from: number, to: number) => number[] = () => []): { keys: Keyframe[]; ms: number } {
  const all = path[path.length - 1][0], keys: Keyframe[] = [{ transform: look(path[0][1], false), offset: 0 }];
  for (let i = 1; i < path.length; i++) {
    const [t0, p0] = path[i - 1], [t1, p1] = path[i];
    for (const p of [...more(p0, p1), p1]) {
      const offset = Math.min(1, (t0 + (p1 === p0 ? 1 : (p - p0) / (p1 - p0)) * (t1 - t0)) / all);
      // a drum that comes round to nought starts again at its top: once just before, and once there
      const before = look(p, true), there = look(p, false);
      keys.push({ transform: before, offset });
      if (there !== before) keys.push({ transform: there, offset });
    }
  }
  return { keys, ms: all * 1000 };
}

const EPS = 1e-6;
/**
 * How far a drum has turned: its digit, and on to the next while the drum to its right goes from nine to nought. `just` is the
 * moment before `p`. A drum that is to be `still` shows one digit and then the next, with nothing in between.
 */
export function turn(p: number, unit: number, just: boolean, still = false) {
  const n = p / unit, whole = just ? Math.ceil(n - EPS) - 1 : Math.floor(n + EPS), rest = Math.max(0, n - whole);
  if (whole < 0) return 0;
  const carry = still ? 0 : unit === LEAST ? rest : Math.max(0, 1 - (1 - rest) / (LEAST / unit));
  return (whole % 10) + Math.min(1, carry);
}

/** Where between two per cents a drum starts or stops turning. */
export function stops(unit: number, still = false) {
  return (from: number, to: number) => {
    const out: number[] = [], step = unit === LEAST && !still ? 1 : unit;
    // tenths that jump are only to be seen where the count has become slow: before, they would flicker
    if (still && unit === LEAST && from < SLOW) return out;
    for (let k = Math.floor(from / step + EPS) + 1; k * step <= to + step; k++) {
      if (unit !== LEAST) { const lead = k * step - LEAST; if (lead > from + EPS && lead < to - EPS) out.push(lead); }
      if (k * step < to - EPS) out.push(k * step);
    }
    return out;
  };
}
