import * as THREE from 'three';
import { products, type ZoneId } from '../../content';
import { NEW_CORNER } from '../hall/flag';
import { Z } from '../layout';
import { CACTI, LOT_R, ROAD, groundY, roadPoint } from '../terrain';

/**
 * Walk mode: the shared, non-reactive state of the courier (where it stands, where the
 * follow camera sits) and what the visitor is pressing. The scene and the HUD both read it
 * every frame, so it lives outside React.
 */
export const START: [number, number, number] = [0, 0, 8];
export const walker = {
  pos: new THREE.Vector3(...START),
  /** Turn about y; the model faces +z at 0. */
  heading: Math.PI,
  /** The point the follow camera looks at, eased. Camera flights to and from a zone start and end on it. */
  look: new THREE.Vector3(START[0], 1.3, START[2]),
  /** Follow camera: turn about the courier, elevation, distance. */
  yaw: 0,
  pitch: 0.3,
  dist: 6,
  /** Set when the courier has moved, so the sun's shadow map is drawn again. */
  dirty: false,
  /** Set when the courier appears, so its meshes are enrolled as shadow casters. */
  remark: false,
  /** Height above the ground while hopping. */
  air: 0,
  /** Seconds of stumbling left: the delivery game trips the courier on tumbleweeds. */
  stun: 0,
  /** In the delivery game the touch stick runs at full tilt, since a phone has no Shift. */
  sprint: false,
  /** Seconds, on the page's clock, of the visitor's last drag on the camera: it is left alone for a moment after. */
  dragged: -10,
};

/** Metres a second. */
export const SPEED = { walk: 3.3, run: 5.8 };

export const input = {
  keys: new Set<string>(),
  /** Touch stick, each axis -1..1 (x right, y forward). */
  jx: 0,
  jy: 0,
  jump: false,
};

export const WALK_R = 33;
const BODY = 0.3;

type Circle = [x: number, z: number, r: number];
type Capsule = [ax: number, az: number, bx: number, bz: number, r: number];

/** The menu kiosk: half the length of its middle line, and how far it reaches from that. */
const KIOSK = NEW_CORNER ? { half: products.length * 0.36, r: 0.6 } : { half: (products.length * 0.72 + 0.5) / 2 - 0.45, r: 0.52 };
// the car is parked at Z.delivery, turned -0.9 rad: nose toward (0.62, 0.78)
const carDir: [number, number] = [Math.cos(0.9), Math.sin(0.9)];
/** Half the car's length, less its rounded ends. */
const CAR_HALF = NEW_CORNER ? 1.56 : 1.45;
/** The car, bumper to bumper. It can be driven off (scene/drive), so this one moves: see `parkCar`. */
const CAR: Capsule = [Z.delivery.x - carDir[0] * CAR_HALF, Z.delivery.z - carDir[1] * CAR_HALF, Z.delivery.x + carDir[0] * CAR_HALF, Z.delivery.z + carDir[1] * CAR_HALF, 0.88];
/** True while the car stands in its own parking spot, which is where the Delivery zone expects it. */
let carHome = true;
/** Tells walk mode where the car now stands: `heading` is its turn about y, nose along (cos, -sin). */
export function parkCar(x: number, z: number, heading: number, home: boolean) {
  const fx = Math.cos(heading), fz = -Math.sin(heading);
  CAR[0] = x - fx * CAR_HALF; CAR[1] = z - fz * CAR_HALF; CAR[2] = x + fx * CAR_HALF; CAR[3] = z + fz * CAR_HALF;
  carHome = home;
}
/** How far a point is from the car's body, for the "drive" prompt. */
export function carGap(x: number, z: number) {
  const ex = CAR[2] - CAR[0], ez = CAR[3] - CAR[1];
  const t = Math.min(1, Math.max(0, ((x - CAR[0]) * ex + (z - CAR[1]) * ez) / (ex * ex + ez * ez)));
  return Math.hypot(x - CAR[0] - ex * t, z - CAR[1] - ez * t) - CAR[4];
}

/** The two buttes within walking distance: the courier, the follow camera and the game's customers all keep off them. */
export const BUTTES: Circle[] = [[-32, -23, 8.2], [27, -27, 6.6]];

const CIRCLES: Circle[] = [
  [Z.reactor.x, Z.reactor.z, 1.05],
  [Z.chef.x, Z.chef.z, 0.5],
  [Z.about.x, Z.about.z, 0.55],
  // stools
  [-2.4, 1.7, 0.25], [-1.3, 1.7, 0.25], [-0.2, 1.7, 0.25],
  // what holds the roof up: the pylon of the sign, or two columns
  ...(NEW_CORNER ? [[-4.57, 3.36, 0.5]] satisfies Circle[] : [[-4.0, 2.9, 0.16], [4.0, 2.9, 0.16]] satisfies Circle[]),
  // the jukebox against the back wall
  [1.85, -2.2, 0.5],
  // the rebuilt hall has more in it: the tape cabinet, the chair, the waste basket; the cook's board, and the mouth of the oven
  ...(NEW_CORNER ? [[2.75, -2.35, 0.3], [3.1, -2.35, 0.3], [2.66, -1.36, 0.26], [3.42, 0.52, 0.18], [0.06, 0.04, 0.36], [Z.reactor.x, Z.reactor.z + 0.85, 0.5]] satisfies Circle[] : []),
  // signpost, street lamp pole, road sign, highway shield, sandwich board
  [-6.3, 3.6, 0.4], [8.5, 6.5, 0.2], [9.5, -6, 0.14], [-11.2, 9.6, 0.12], [2.5, 5.9, 0.45],
  // drums, tyres, crates
  [-5.75, 0.3, 0.32], [-6.45, -0.1, 0.32], [-5.95, -0.75, 0.32], [-7.9, 1.3, 0.42], [-7.3, 1.4, 0.3], [8.3, 1.9, 0.62],
  // the billboard's posts, the second crate; in the rebuilt yard also a table in the shade with its stools
  ...(NEW_CORNER
    ? [[10.55, 0.28, 0.16], [8.1, -1.78, 0.16], [11.17, -0.45, 0.16], [8.72, -2.51, 0.16], [9.09, 2.44, 0.42], [9.9, 4.3, 0.48], [10.5, 3.68, 0.19], [9.07, 4.09, 0.19], [10.14, 5.13, 0.19]] satisfies Circle[]
    : [[10.49, 0.36, 0.16], [8.04, -1.71, 0.16], [9.15, 1.55, 0.45]] satisfies Circle[]),
  ...BUTTES,
  ...CACTI.map(([x, z, s]): Circle => [x, z, 0.42 * s]),
];

const CAPSULES: Capsule[] = [
  // diner walls: back, left, right
  [-4.3, -2.7, 4.3, -2.7, 0.14], [-4.2, -2.8, -4.2, 2.8, 0.14], [4.2, -2.8, 4.2, 2.8, 0.14],
  // counter (the stools stand off its front edge)
  [-2.9, 0.8, 0.9, 0.8, 0.46],
  // the cook's worktop against the back wall
  ...(NEW_CORNER ? [[-0.98, -2.37, -0.28, -2.37, 0.24]] satisfies Capsule[] : []),
  // lab bench along the right wall
  [3.6, -1.9, 3.6, 0.3, 0.5],
  // menu kiosk
  [Z.menu.x - KIOSK.half, Z.menu.z, Z.menu.x + KIOSK.half, Z.menu.z, KIOSK.r],
  // the island of the old petrol pump; behind the back wall the bins and the gas
  ...(NEW_CORNER ? [[-8.97, 3.17, -8.43, 2.83, 0.44], [-4.0, -3.16, -3.54, -3.16, 0.28], [-2.72, -3.08, -2.3, -3.08, 0.2]] satisfies Capsule[] : []),
  CAR,
  // ranch fence
  [-13.6, 3.2, -9.4, -10.6, 0.12],
];

/** What only the car has to keep out of: the diner's open front, and the telephone poles along the highway. */
const CAR_WALLS: Capsule[] = [[-4.3, 3.0, 4.3, 3.0, 0.2]];
const CAR_CIRCLES: Circle[] = [...CIRCLES, ...[26, 12, -2, -16, -30].map((z): Circle => [...roadPoint(z, ROAD.half + 2.1), 0.2])];
const CAR_CAPSULES: Capsule[] = [...CAPSULES.filter((c) => c !== CAR), ...CAR_WALLS];

/**
 * Pushes a point out of everything solid, and keeps it inside the walkable desert.
 * `body` is the radius of whatever stands there; `driving` is for the car, which does not
 * bump into itself and may not come in under the diner's roof.
 */
export function resolve(p: THREE.Vector3, body = BODY, driving = false) {
  const circles = driving ? CAR_CIRCLES : CIRCLES;
  const capsules = driving ? CAR_CAPSULES : CAPSULES;
  for (let pass = 0; pass < 2; pass++) {
    for (const [x, z, r] of circles) {
      const dx = p.x - x, dz = p.z - z, min = r + body;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1e-4;
      p.x = x + (dx / d) * min;
      p.z = z + (dz / d) * min;
    }
    for (const [ax, az, bx, bz, r] of capsules) {
      const ex = bx - ax, ez = bz - az;
      const t = Math.min(1, Math.max(0, ((p.x - ax) * ex + (p.z - az) * ez) / (ex * ex + ez * ez)));
      const cx = ax + ex * t, cz = az + ez * t;
      const dx = p.x - cx, dz = p.z - cz, min = r + body;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1e-4;
      p.x = cx + (dx / d) * min;
      p.z = cz + (dz / d) * min;
    }
  }
  const r = Math.hypot(p.x, p.z);
  if (r > WALK_R) { p.x *= WALK_R / r; p.z *= WALK_R / r; }
}

/** Height of whatever is underfoot: the lot and the diner floor are level, the sand is not. */
export function floorY(x: number, z: number) {
  const g = groundY(x, z);
  return Math.hypot(x, z) < LOT_R ? Math.max(0, g) : g;
}

/** True under the diner's roof, where the camera has to come in close. */
export const indoors = (x: number, z: number) => Math.abs(x) < 4.2 && z > -2.7 && z < 3.4;

/** Where a visitor stands to use each zone, and from how far the prompt shows. */
const REACH: [ZoneId, number, number, number][] = [
  ['menu', Z.menu.x, Z.menu.z + 1.2, 2.7],
  ['reactor', -2.4, 1.2, 2.1],
  ['chef', 0.4, 1.0, 1.9],
  ['datalab', 2.9, -0.6, 2.0],
  ['about', Z.about.x, Z.about.z + 0.4, 1.4],
  ['delivery', Z.delivery.x + carDir[0] * 1.6, Z.delivery.z + carDir[1] * 1.6, 3.0],
];

/** The zone the courier is standing at, if any: the one it is deepest inside the reach of. */
export function nearZone(x: number, z: number): ZoneId | null {
  let best: ZoneId | null = null, score = 1;
  for (const [id, zx, zz, r] of REACH) {
    // the Delivery zone is the car: no prompt at an empty parking spot
    if (id === 'delivery' && !carHome) continue;
    const k = Math.hypot(x - zx, z - zz) / r;
    if (k < score) { score = k; best = id; }
  }
  return best;
}

// what the follow camera must not pass through: the roof slab (a tilted plane), the three walls, and what stands out in front of them
const ROOF_N = new THREE.Vector3(0, Math.cos(0.16), -Math.sin(0.16));
const ROOF_C = new THREE.Vector3(0, 3.42, 0.4);
const WALLS: [min: [number, number, number], max: [number, number, number]][] = [
  [[-4.34, 0, -2.84], [4.34, 3.25, -2.56]],
  [[-4.34, 0, -2.84], [-4.06, 3.25, 2.84]],
  [[4.06, 0, -2.84], [4.34, 3.25, 2.84]],
  ...(NEW_CORNER ? [
    [[-5.05, 0, 2.86], [-4.1, 7.3, 3.86]],
    [[Z.menu.x - KIOSK.half, 0, 3.0], [Z.menu.x + KIOSK.half, 1.1, 4.0]],
    [[Z.menu.x - KIOSK.half, 1.5, 2.9], [Z.menu.x + KIOSK.half, 3.1, 4.5]],
  ] satisfies [min: [number, number, number], max: [number, number, number]][] : []),
];
const seg = new THREE.Vector3();

/**
 * How far along the line from the courier to where the camera wants to be it can go
 * before something solid is in the way, as a fraction of that line.
 */
export function clearance(from: THREE.Vector3, to: THREE.Vector3) {
  let t = 1;
  seg.subVectors(to, from);
  const s0 = ROOF_N.dot(from) - ROOF_N.dot(ROOF_C), s1 = ROOF_N.dot(to) - ROOF_N.dot(ROOF_C);
  if (s0 < 0 && s1 > -0.25) {
    // stop a hand's width under the slab, if that point is under the slab at all
    const k = (-0.25 - s0) / (s1 - s0);
    const x = from.x + seg.x * k, z = from.z + seg.z * k;
    if (Math.abs(x) < 5.3 && z > -3.3 && z < 4.1) t = Math.min(t, Math.max(0, k));
  }
  for (const [min, max] of WALLS) {
    let t0 = 0, t1 = 1, hit = true;
    for (let i = 0; i < 3; i++) {
      const o = from.getComponent(i), d = seg.getComponent(i);
      if (Math.abs(d) < 1e-6) { if (o < min[i] || o > max[i]) { hit = false; break; } continue; }
      let a = (min[i] - o) / d, b = (max[i] - o) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a); t1 = Math.min(t1, b);
      if (t0 > t1) { hit = false; break; }
    }
    if (hit && t0 > 0) t = Math.min(t, t0 - 0.04);
  }
  // the buttes, as upright cylinders: where the line first crosses one
  const a = seg.x * seg.x + seg.z * seg.z;
  if (a > 1e-6) for (const [x, z, r] of BUTTES) {
    const ox = from.x - x, oz = from.z - z, rr = r + 0.4;
    const b = ox * seg.x + oz * seg.z, c = ox * ox + oz * oz - rr * rr;
    // hard up against the rock: the camera may back away from it, never into it
    if (c < 0) { if (b < 0) t = 0; continue; }
    const disc = b * b - a * c;
    if (disc <= 0) continue;
    const k = (-b - Math.sqrt(disc)) / a;
    if (k > 0 && k < t) t = k - 0.03;
  }
  return Math.max(0.14, t);
}

declare global { interface Window { __walker: typeof walker } }
if (typeof window !== 'undefined') window.__walker = walker;
