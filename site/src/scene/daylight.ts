import * as THREE from 'three';
import { create } from 'zustand';
import { SUN } from './layout';

/**
 * The time of day. One number, `day.t`, runs round a cycle: golden hour, dusk, night, dawn, a short
 * bright morning, and golden hour again. Everything that depends on the hour (the sun and the moon,
 * the sky's tints, how much the lamps count) is worked out from it here, once a frame,
 * and read by the scene from the `day` object. It lives outside React for the same reason the
 * courier does: it changes every frame.
 */

export type DayPhase = 'golden' | 'dusk' | 'night' | 'dawn';

/** The four views the HUD offers, and where on the cycle each one sits. */
export const PHASES: { id: DayPhase; label: string; icon: string; at: number }[] = [
  { id: 'golden', label: 'Golden hour', icon: '🌇', at: 0.03 },
  { id: 'dusk', label: 'Dusk', icon: '🌆', at: 0.27 },
  { id: 'night', label: 'Night', icon: '🌙', at: 0.5 },
  { id: 'dawn', label: 'Dawn', icon: '🌅', at: 0.755 },
];
const at = (p: DayPhase) => PHASES.find((x) => x.id === p)!.at;

/** Which of the four views a point on the cycle belongs to. */
export const phaseAt = (t: number): DayPhase => (t < 0.14 || t >= 0.82 ? 'golden' : t < 0.36 ? 'dusk' : t < 0.66 ? 'night' : 'dawn');

/** The view that matches a clock hour: daytime is the golden hour the diner was painted for. */
export const phaseForHour = (h: number): DayPhase => (h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 18.5 ? 'golden' : h >= 18.5 && h < 21 ? 'dusk' : 'night');

/** Seconds for the clock to run once round when left alone. */
const CYCLE = 480;

const deg = Math.PI / 180;
/** Where the golden-hour sun stands, as a turn about y and a height above the horizon, in degrees. */
const AZ = Math.atan2(SUN[0], SUN[2]) / deg;
const EL = Math.asin(SUN[1] / Math.hypot(...SUN)) / deg;

type RGB = [number, number, number];
type Key = {
  t: number;
  /** The sun: where it is (degrees), its colour, its strength when clear of the horizon. */
  az: number; el: number; sun: string; power: number;
  /** 0..1: the moon is up. */
  moon: number;
  /** Sky light from above, bounce from below, and how strong. */
  sky: string; ground: string; hemi: number;
  /** Multiplied into the painted sky at the horizon and at the top. */
  low: RGB; high: RGB;
  /** Which side of the painting glows: 0 the west, 1 the east. */
  flip: number;
  stars: number;
  exposure: number;
  /** How much of the painted panorama the chrome reflects. */
  env: number;
  /** How much the lamps' pools and cones show: in daylight a lamp only warms the ground under it. */
  lamp: number;
  /** 0..1: how dark it is, for headlamps, fireflies and whatever else only comes out at night. */
  night: number;
};

const GOLDEN = { az: AZ, el: EL, sun: '#ffb070', power: 15, moon: 0, sky: '#cfd0ea', ground: '#c47a4c', hemi: 0.5, low: [1, 1, 1] as RGB, high: [1, 1, 1] as RGB, stars: 0, exposure: 0.78, env: 1, lamp: 1, night: 0 };
const NIGHT = { az: AZ - 4, el: -8, sun: '#ff6a3a', power: 0, moon: 1, sky: '#5a74d0', ground: '#34345c', hemi: 1.4, low: [0.085, 0.11, 0.27] as RGB, high: [0.03, 0.05, 0.15] as RGB, stars: 1, exposure: 1, env: 0.16, lamp: 0.95, night: 1 };

const KEYS: Key[] = [
  { t: 0, ...GOLDEN, flip: 0 },
  { t: 0.1, ...GOLDEN, flip: 0 },
  // the sun on the horizon: everything it still reaches turns red
  { t: 0.2, az: AZ - 3, el: 2.5, sun: '#ff7a3e', power: 13, moon: 0, sky: '#b9a3cf', ground: '#a8604a', hemi: 0.46, low: [1.04, 0.72, 0.6], high: [0.66, 0.6, 0.96], flip: 0, stars: 0, exposure: 0.84, env: 0.8, lamp: 1.15, night: 0.25 },
  // dusk: the afterglow along the horizon under a violet sky
  { t: 0.25, az: AZ - 4, el: -5, sun: '#ff6a3a', power: 0, moon: 0, sky: '#7f7fd2', ground: '#64404f', hemi: 1.1, low: [0.86, 0.42, 0.5], high: [0.3, 0.34, 0.95], flip: 0, stars: 0.2, exposure: 0.86, env: 0.5, lamp: 1.1, night: 0.5 },
  { t: 0.29, az: AZ - 4, el: -8, sun: '#ff6a3a', power: 0, moon: 0, sky: '#6c72cc', ground: '#4c364a', hemi: 1.25, low: [0.66, 0.32, 0.46], high: [0.2, 0.25, 0.8], flip: 0, stars: 0.35, exposure: 0.9, env: 0.42, lamp: 1.15, night: 0.6 },
  { t: 0.4, ...NIGHT, flip: 0 },
  { t: 0.5, ...NIGHT, flip: 0.5 },
  { t: 0.62, ...NIGHT, az: AZ + 180, flip: 1 },
  // first light
  { t: 0.7, az: AZ + 180, el: -7, sun: '#ffa890', power: 0, moon: 0, sky: '#7f84c8', ground: '#4f3f54', hemi: 1.25, low: [0.5, 0.38, 0.52], high: [0.2, 0.24, 0.5], flip: 1, stars: 0.3, exposure: 0.94, env: 0.45, lamp: 1.15, night: 0.6 },
  // dawn: the sun just over the opposite horizon, the far sky pink
  { t: 0.74, az: AZ + 180, el: 1.5, sun: '#ffb09a', power: 9, moon: 0, sky: '#c6b4dc', ground: '#b07c6a', hemi: 0.44, low: [1, 0.76, 0.74], high: [0.64, 0.66, 0.94], flip: 1, stars: 0.05, exposure: 0.86, env: 0.65, lamp: 1.15, night: 0.25 },
  { t: 0.77, az: AZ + 182, el: 5, sun: '#ffb8a0', power: 10, moon: 0, sky: '#cbbade', ground: '#b88470', hemi: 0.46, low: [1, 0.8, 0.76], high: [0.68, 0.7, 0.98], flip: 1, stars: 0, exposure: 0.84, env: 0.7, lamp: 1.1, night: 0.15 },
  // the short bright morning: the sun passes high behind the diner on its way west
  { t: 0.9, az: AZ + 285, el: 54, sun: '#fff0dc', power: 12, moon: 0, sky: '#dbe6fa', ground: '#c98f66', hemi: 0.72, low: [0.98, 1, 1.04], high: [0.72, 0.9, 1.24], flip: 0.35, stars: 0, exposure: 0.74, env: 1, lamp: 0.8, night: 0 },
  { t: 1, ...GOLDEN, az: AZ + 360, flip: 0 },
];

/** Where the moon stands: behind the diner and to the right, high enough to be seen over the sign. */
const MOON = new THREE.Vector3(10, 9.5, -17).normalize();
const MOON_LIGHT = new THREE.Color('#a9bcf5');
const MOON_POWER = 5;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const wrap = (t: number) => ((t % 1) + 1) % 1;

export const day = {
  /** Where on the cycle the scene is, 0..1. */
  t: at('golden'),
  /** A point the clock is being moved to, by the HUD or by the visitor's own hour. */
  goal: null as number | null,
  /** How briskly it gets there: the share of the way left that is covered each second. */
  rate: 1.3,
  /** True on the frames the clock moved. */
  moving: false,
  /** Unit vector toward whichever of the sun and the moon is lighting the scene, its colour and strength. */
  light: new THREE.Vector3(...SUN).normalize(),
  lightColor: new THREE.Color(GOLDEN.sun),
  lightPower: GOLDEN.power,
  /** Toward the sun itself, wherever it is, and how much of it is over the horizon (0..1). */
  sun: new THREE.Vector3(...SUN).normalize(),
  sunUp: 1,
  sunColor: new THREE.Color(GOLDEN.sun),
  moon: MOON,
  moonUp: 0,
  sky: new THREE.Color(GOLDEN.sky),
  ground: new THREE.Color(GOLDEN.ground),
  hemi: GOLDEN.hemi,
  low: new THREE.Color(1, 1, 1),
  high: new THREE.Color(1, 1, 1),
  flip: 0,
  stars: 0,
  exposure: GOLDEN.exposure,
  /** A trim on the exposure, for the #debug panel. */
  gain: 1,
  env: 1,
  lamp: 1,
  night: 0,
};

/** The red light of an alarm over the rebuilt diner, from 0 to 1: see PizzaRain in ambient/Ambient.tsx. (The first one has a lamp for it.) */
export const alarm = { value: 0 };

const ca = new THREE.Color(), cb = new THREE.Color();
const mixHex = (out: THREE.Color, a: string, b: string, k: number) => out.copy(ca.set(a)).lerp(cb.set(b), k);

/** Works every value in `day` out from `day.t`. */
export function compute() {
  const t = wrap(day.t);
  let i = 0;
  while (i < KEYS.length - 2 && t >= KEYS[i + 1].t) i++;
  const a = KEYS[i], b = KEYS[i + 1];
  const k = (t - a.t) / (b.t - a.t);
  const az = lerp(a.az, b.az, k) * deg, el = lerp(a.el, b.el, k) * deg;
  day.sun.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  mixHex(day.sunColor, a.sun, b.sun, k);
  // the sun fades as it meets the horizon, so its light is gone before it is
  day.sunUp = smooth(-1.5, 9, el / deg);
  day.moonUp = lerp(a.moon, b.moon, k);
  const sunPower = lerp(a.power, b.power, k) * day.sunUp;
  if (sunPower > 0 || day.moonUp === 0) {
    day.light.copy(day.sun);
    // never quite level: a light that grazes the ground makes shadows of everything
    if (day.light.y < 0.05) { day.light.y = 0.05; day.light.normalize(); }
    day.lightColor.copy(day.sunColor);
    day.lightPower = sunPower;
  } else {
    day.light.copy(MOON);
    day.lightColor.copy(MOON_LIGHT);
    day.lightPower = MOON_POWER * day.moonUp;
  }
  mixHex(day.sky, a.sky, b.sky, k);
  mixHex(day.ground, a.ground, b.ground, k);
  day.hemi = lerp(a.hemi, b.hemi, k);
  day.low.setRGB(lerp(a.low[0], b.low[0], k), lerp(a.low[1], b.low[1], k), lerp(a.low[2], b.low[2], k));
  day.high.setRGB(lerp(a.high[0], b.high[0], k), lerp(a.high[1], b.high[1], k), lerp(a.high[2], b.high[2], k));
  day.flip = lerp(a.flip, b.flip, k);
  day.stars = lerp(a.stars, b.stars, k);
  day.exposure = lerp(a.exposure, b.exposure, k);
  day.env = lerp(a.env, b.env, k);
  day.lamp = lerp(a.lamp, b.lamp, k);
  day.night = lerp(a.night, b.night, k);
}

type DayUi = {
  /** The view on show, for the HUD. */
  phase: DayPhase;
  /** The clock runs on its own. Off once the visitor has picked a view. */
  auto: boolean;
  pick: (p: DayPhase) => void;
  setAuto: (on: boolean) => void;
};

const asked = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('time');
/** `?time=night` (or dusk, dawn, golden) opens the scene at that hour and holds it there. */
const pinned = PHASES.find((p) => p.id === asked)?.id ?? null;
if (pinned) day.t = at(pinned);
compute();

export const useDay = create<DayUi>((set) => ({
  phase: phaseAt(day.t),
  auto: !pinned,
  pick: (p) => { day.goal = at(p); day.rate = 1.3; set({ auto: false }); },
  setAuto: (auto) => set({ auto }),
}));

let greeted = !!pinned;
/**
 * Once the visitor has landed in the scene, the clock leaves golden hour for the hour it is
 * where they are, unless they have already picked a view themselves.
 */
export function greet() {
  if (greeted) return;
  greeted = true;
  if (day.goal !== null || !useDay.getState().auto) return;
  const now = new Date();
  day.goal = at(phaseForHour(now.getHours() + now.getMinutes() / 60));
  // unhurried: this is the scene settling into the visitor's evening, not an answer to a click
  day.rate = 0.55;
}

/**
 * Moves the clock on by one frame: toward a goal if there is one (the short way round, in a few
 * seconds; at once when motion is reduced, so no shadow sweeps the lot), otherwise at its own slow pace.
 */
export function advance(dt: number, running: boolean, reduced: boolean) {
  const before = day.t;
  if (day.goal !== null) {
    let d = wrap(day.goal - day.t);
    if (d > 0.5) d -= 1;
    // a constant share of what is left, with a floor, so it eases in to the goal and still arrives
    const step = reduced ? d : Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * day.rate, 0.04) * dt);
    day.t = wrap(day.t + step);
    if (Math.abs(d - step) < 1e-4) { day.t = day.goal; day.goal = null; }
  } else if (running && !reduced && useDay.getState().auto) {
    day.t = wrap(day.t + dt / CYCLE);
  }
  day.moving = day.t !== before;
  if (day.moving) compute();
  const phase = phaseAt(day.goal ?? day.t);
  if (phase !== useDay.getState().phase) useDay.setState({ phase });
}

declare global { interface Window { __day: typeof day } }
if (typeof window !== 'undefined') window.__day = day;
