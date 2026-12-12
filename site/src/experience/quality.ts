/** One rung of the picture-quality ladder: how many canvas pixels per CSS pixel, and how many samples smooth each edge. */
export type Rung = { dpr: number; msaa: number };

const STEPS = [0.75, 1, 1.25, 1.5, 1.75, 2];

/**
 * The rungs a device may stand on, worst to best, and the one it starts from. A desktop starts at
 * the top. A phone starts in the middle, at half again its CSS size with smoothed edges, and climbs
 * from there if it has frames to spare: its screen is three times as dense as its GPU would like.
 * Going down, a phone gives up resolution first and edge smoothing last, since a soft clean picture
 * reads better on a small dense screen than a sharp jagged one.
 */
export function ladder(mobile: boolean, native: number): { rungs: Rung[]; start: number } {
  const ceiling = Math.min(Math.max(native, 1), 2);
  const dprs = [...STEPS.filter((d) => d < ceiling - 0.05), ceiling];
  if (!mobile) return { rungs: dprs.map((dpr) => ({ dpr, msaa: 4 })), start: dprs.length - 1 };
  const rungs: Rung[] = [];
  for (const dpr of dprs) {
    if (dpr <= 1) rungs.push({ dpr, msaa: 0 });
    if (dpr >= 1) rungs.push({ dpr, msaa: 4 });
  }
  const start = rungs.findIndex((r) => r.msaa > 0 && r.dpr >= Math.min(1.5, ceiling));
  return { rungs, start: start < 0 ? rungs.length - 1 : start };
}

/** A plain run of rungs between two pixel ratios, all with the same edge smoothing, entered at the top: for a preset on trial. */
export function span(floor: number, ceiling: number, msaa: number): { rungs: Rung[]; start: number } {
  const dprs: number[] = [];
  for (let d = floor; d < ceiling - 0.05; d += 0.25) dprs.push(d);
  dprs.push(ceiling);
  return { rungs: dprs.map((dpr) => ({ dpr, msaa })), start: dprs.length - 1 };
}
