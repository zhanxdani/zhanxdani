/**
 * The shape of the desert around the lot: one height function shared by the sand
 * mesh and by everything that stands on it (rocks, scrub, cacti, poles).
 */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Smoothstep that also accepts a descending edge pair. */
export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v);
}
export const fbm = (x: number, y: number) => vnoise(x, y) * 0.6 + vnoise(x * 2.1 + 17, y * 2.1 + 5) * 0.28 + vnoise(x * 4.3 + 31, y * 4.3 + 11) * 0.12;

/** Deterministic random numbers, so the desert is the same on every visit. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Radius of the packed-dirt lot. */
export const LOT_R = 15;
/** How far the sand runs: just past the painted sky. */
export const WORLD_R = 61;

const dl = Math.hypot(0.16, 1);
/**
 * The two-lane highway: a straight line that passes the lot on its left and runs
 * off toward the sunset, so it closes in on the middle of the picture as it recedes.
 */
export const ROAD = {
  /** Where the centre line crosses z = 0. */
  ax: -20.1,
  /** Unit direction of travel, toward the horizon. */
  dx: 0.16 / dl,
  dz: -1 / dl,
  half: 3.3,
  /** z of the near and far ends. */
  z0: 40,
  z1: -60,
};
/** A point on the highway: `z` picks the spot along it, `side` is metres to the left of the centre line. */
export function roadPoint(z: number, side = 0): [number, number] {
  const x = ROAD.ax + (ROAD.dx / -ROAD.dz) * -z;
  // the left-hand normal of the direction of travel
  return [x + ROAD.dz * side, z - ROAD.dx * side];
}
export const roadDist = (x: number, z: number) => Math.abs((x - ROAD.ax) * ROAD.dz - z * ROAD.dx);

/** The driveway that joins the lot to the highway, at the point where the two come closest. */
const foot = -ROAD.ax * ROAD.dx;
const fx = ROAD.ax + ROAD.dx * foot, fz = ROAD.dz * foot;
const fr = Math.hypot(fx, fz);
export const APRON = {
  x: (fx / fr) * (LOT_R + 1.2),
  z: (fz / fr) * (LOT_R + 1.2),
  /** Runs from just inside the lot's rim to the edge of the road. */
  length: fr - ROAD.half - LOT_R + 1.4,
  width: 6.4,
  rot: Math.atan2(-fz, fx),
};

const BED = -0.06;

/** Height of the sand at a point. Flat under the road and the driveway; dunes build with distance. */
export function groundY(x: number, z: number) {
  const r = Math.hypot(x, z);
  // the rim: the sand always covers the lot's edge, and creeps further in where the noise runs high
  const lap = (vnoise(x * 0.3 + 40, z * 0.3 + 40) - 0.5) * 0.13 + (r - 14.5) * 0.13;
  const rim = lerp(-0.14, lap, smooth(13.2, 14.1, r));
  // rolling dunes, lower toward the street so the foreground stays open
  const amp = (0.25 + 1.5 * smooth(17, 27, r) + 1.2 * smooth(34, 55, r)) * (0.45 + 0.55 * smooth(12, -8, z));
  const dune = Math.pow(fbm(x / 10 + 5, z / 15 + 9), 1.6) * amp - 0.05;
  const y = lerp(rim, dune, smooth(LOT_R, 17.5, r));
  const open = Math.min(smooth(4.2, 9.5, roadDist(x, z)), smooth(3.6, 6.5, Math.hypot(x - APRON.x, z - APRON.z)));
  return lerp(BED, y, open);
}

/** True where nothing should be planted: the lot, the road, the driveway. */
export const isPaved = (x: number, z: number, margin = 0) =>
  Math.hypot(x, z) < LOT_R + 0.6 + margin || roadDist(x, z) < ROAD.half + 1.2 + margin || Math.hypot(x - APRON.x, z - APRON.z) < 4.5 + margin;

/** [x, z, scale, turn]: the five on the lot, then a scatter out in the sand. */
export const CACTI: [number, number, number, number][] = [
  [-11.5, -4, 1.2, 0.4], [-9, -9, 0.9, 2.1], [12, 2, 1.05, 1.2], [6, -11, 1.3, 2.8], [-12.5, 6, 0.8, 0.9],
  [17.5, -6, 1.5, 0.3], [21, 7, 1.1, 1.9], [14, -17, 1.7, 2.4], [-3, -19, 1.4, 0.7], [-14.5, -17, 1.25, 1.5],
  [24, -15, 1.9, 2.2], [3, -27, 1.6, 0.2], [-17.5, 16, 1.0, 2.9],
];
