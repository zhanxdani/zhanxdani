import * as THREE from 'three';
import { products } from '../content';
import { saving } from '../lib/capability';
import { day, useDay } from '../scene/daylight';
import { counter, flagship, holding, story } from '../scene/seat/counter';
import { LENS } from '../scene/seat/head';
import { readShift, setShift, type Shift } from '../scene/shift';
import { useStore } from '../state/store';
import { STOPS } from './stops';

/**
 * The tour: the visitor scrolls, and the camera walks through the diner from stop to stop. There is one thing that says
 * where they are, and that is how far they have scrolled (Tour.tsx tells `to`); the camera comes after it as if it stood
 * on a trolley, and everything else, the cards, the hour, the car on the road, goes by where the camera has got to (`at`).
 * 2.5 is halfway between the third stop and the fourth. Like the courier and the head it lives outside React, since it
 * changes on every frame.
 */
const { clamp, degToRad: rad, lerp, smootherstep } = THREE.MathUtils, LAST = STOPS.length - 1;

/** Seconds from the first card to the last when it goes by itself. */
export const MINUTE = 60;
/**
 * The trolley. A way of so many metres takes `HASTE` times their root in seconds at full speed: so a longer one is gone
 * faster, though not as much faster as it is longer. Nobody is turned round faster than by `SPIN` radians a second,
 * which makes people dizzy. `RAMP` seconds go by until it is at full speed, and about `BRAKE` until it stands.
 */
const HASTE = 0.42, SPIN = 2, RAMP = 0.5, BRAKE = 0.45;

/** The part of the picture that a card and the road leave free: its edges, as shares of the width and the height. */
export type Room = { left: number; right: number; top: number; bottom: number };

export const tour = {
  stops: STOPS,
  takes: MINUTE,
  to: 0,
  at: 0,
  /** Where the camera was before it took a leap, and how much there was of the card there, for that to go away; and how far that leap has got, 0 to 1. */
  was: null as { at: number; much: number } | null,
  leapt: 1,
  /** What each card leaves free, measured by Tour.tsx; it says so with `fresh`. */
  room: STOPS.map((): Room => ({ left: 0, right: 1, top: 0, bottom: 1 })),
  fresh: true,
  /** How far the pointer is from the middle of the picture, -1 to 1 each way. */
  sway: { x: 0, y: 0 },
  /** Scrolls to a stop, and what is to be drawn anew after each step of the camera: both are Tour.tsx's. */
  go: (() => {}) as (i: number) => void,
  draw: () => {},
};

/** Whether a card lies across the foot of the picture, as on a phone that is held upright, and not beside what there is to see. */
export const upright = (width: number, height: number) => width < height;

type Pose = { eye: THREE.Vector3; yaw: number; pitch: number; far: number; shift: Shift };
const pose = (): Pose => ({ eye: new THREE.Vector3(), yaw: 0, pitch: 0, far: 1, shift: { x: 0, y: 0 } });
const shorter = (from: number, to: number) => to + Math.round((from - to) / (2 * Math.PI)) * 2 * Math.PI;
function mix(a: Pose, b: Pose, k: number, out: Pose) {
  out.eye.lerpVectors(a.eye, b.eye, k);
  out.yaw = lerp(a.yaw, shorter(a.yaw, b.yaw), k);
  out.pitch = lerp(a.pitch, b.pitch, k);
  out.far = lerp(a.far, b.far, k);
  out.shift.x = lerp(a.shift.x, b.shift.x, k);
  out.shift.y = lerp(a.shift.y, b.shift.y, k);
}

const here = pose(), goal = pose(), from = pose(), poses = STOPS.map(pose), dir = new THREE.Vector3(), side = new THREE.Vector3(), tilt = new THREE.Euler();
/** Seconds at full speed for a way of so many metres on which one is turned by so much. */
const effort = (metres: number, turn: number) => Math.max(HASTE * Math.sqrt(metres), Math.abs(turn) / SPIN, 0.35);
/** The ways between the stops, for a window of this shape, and the effort that each of them takes. */
let ways: THREE.Curve<THREE.Vector3>[] = [], legs = STOPS.slice(1).map(() => 1), shape = '';

/** Works out where each stop is seen from in this window. */
function lay(aspect: number, tall: boolean, fov: number) {
  // a window that was turned since the page was loaded keeps the lens it had: with one that sees wider than was reckoned with it has to come nearer
  const lens = Math.tan(rad(tall ? LENS.phone : LENS.desktop) / 2) / Math.tan(rad(fov) / 2);
  STOPS.forEach((s, i) => {
    const { eye, look, need } = tall ? s.tall : s.wide, { left, right, top, bottom } = tour.room[i], p = poses[i];
    const back = lens * clamp(Math.max(need[0] / ((right - left) * aspect), need[1] / (bottom - top)), 0.9, 1.6);
    dir.set(...look);
    p.eye.set(...eye).sub(dir).multiplyScalar(back);
    p.far = p.eye.length();
    p.yaw = Math.atan2(p.eye.x, p.eye.z);
    p.pitch = -Math.asin(p.eye.y / p.far);
    p.eye.add(dir);
    p.shift.x = 0.5 - (left + right) / 2;
    p.shift.y = 0.5 - (top + bottom) / 2;
  });
  ways = STOPS.slice(1).map((s, i) => new THREE.CatmullRomCurve3([poses[i].eye, ...((tall ? s.tall : s.wide).via ?? []).map((v) => new THREE.Vector3(...v)), poses[i + 1].eye], false, 'centripetal'));
  legs = ways.map((way, i) => effort(way.getLength(), poses[i].yaw - shorter(poses[i].yaw, poses[i + 1].yaw)));
}

const leg = (at: number) => clamp(Math.floor(at), 0, LAST - 1);
/** Where the eyes are between two stops. */
function along(at: number, out: Pose) {
  const i = leg(at);
  mix(poses[i], poses[i + 1], at - i, out);
  ways[i].getPointAt(clamp(at - i, 0, 1), out.eye);
}

/** Where the trolley is to be for somebody who has scrolled so far: it stays a while with each stop, and never quite stands still under a hand that scrolls. */
const meant = (to: number) => { const i = leg(to), f = to - i; return i + 0.94 * smootherstep(f, 0.18, 0.82) + 0.06 * f; };
/** How much effort it is to a place from the first stop, and where one is after so much of it. */
const spent = (at: number) => { const i = leg(at); return legs.slice(0, i).reduce((a, b) => a + b, 0) + legs[i] * (at - i); };
const place = (much: number) => { let i = 0; while (i < LAST - 1 && much > legs[i]) much -= legs[i++]; return i + clamp(much / legs[i], 0, 1); };

/** How fast the trolley goes just now, as a share of its full speed. */
let pace = 0;
/** Moves it on toward where it is to be: it gets going, keeps to its speed, and comes to rest. */
function roll(dt: number) {
  const end = meant(tour.to), at = spent(tour.at), far = spent(end) - at;
  if (Math.abs(far) < 1e-3 && Math.abs(pace) < 1e-2) { tour.at = end; pace = 0; return; }
  // whoever scrolls on past several stops is taken there faster
  const most = clamp(Math.abs(far) / 2, 1, 2.5), was = pace;
  // a spring that does not swing over, pulled no harder than it takes to keep up the speed
  const w = 2 / BRAKE, x = w * dt, off = clamp(-far, -most * BRAKE, most * BRAKE);
  pace = (pace - w * (pace + w * off) * dt) / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  if (Math.abs(pace) > Math.abs(was)) pace = clamp(pace, was - (most * dt) / RAMP, was + (most * dt) / RAMP);
  const by = ((was + pace) / 2) * dt;
  if (Math.abs(by) >= Math.abs(far) && by * far > 0) { tour.at = end; pace = 0; } else tour.at = place(at + by);
}
/** Seconds from one stop to the next, until the card there can be read. */
export const journey = (to: number) => legs[to - 1] + 0.9;

/** How long the leap that is on takes, how much of it is left, and whether the camera has to be taken over first. */
const leap = { takes: 1, left: 0 };
let taken = false;
function setOff(to: Pose) {
  Object.assign(from, { yaw: here.yaw, pitch: here.pitch, far: here.far, shift: { ...here.shift } });
  from.eye.copy(here.eye);
  leap.takes = leap.left = clamp(0.7 + effort(from.eye.distanceTo(to.eye), from.yaw - shorter(from.yaw, to.yaw)), 1.2, 3);
  tour.leapt = 0;
}

/** Straight to a stop that is not the next one, over everything in between. */
export function jump(i: number) {
  if (taken && Math.round(tour.at) !== i) {
    // (on a leap that is broken off for another there may be nothing yet of the card that it was to lead to, or still something of the last one)
    if (tour.was && going() > 0) tour.was.much *= going(); else tour.was = { at: tour.at, much: coming() };
    setOff(poses[i]);
  }
  tour.at = tour.to = i;
  pace = 0;
}

/** What a visitor had set before, to be given back: the hour, and whether the day goes by itself. */
let kept: { t: number; auto: boolean } | null = null;

/** Starts where it was left, or at the beginning. */
export function begin(at = useStore.getState().stop) {
  const s = useStore.getState();
  if (s.tour || s.phase !== 'scene') return;
  kept = { t: day.goal ?? day.t, auto: useDay.getState().auto };
  useDay.setState({ auto: false });
  taken = false;
  tour.at = tour.to = at;
  tour.was = null;
  pace = 0;
  s.set({ tour: true, stop: at, stage: STOPS[at].zone, zone: null, seat: false, focus: null, selectedPizza: null, walk: false, cardOpen: false, hovered: null });
}

/** Lets go of the visitor: back to the whole of the diner, or on to wherever `then` leads. */
export function leave(then?: () => void) {
  const s = useStore.getState();
  if (!s.tour) return;
  counter.shown = -1;
  counter.world = null;
  // an hour that was picked comes back; one that came by itself goes on from here
  if (kept) { if (!kept.auto) { day.goal = kept.t; day.rate = 1.3; } useDay.setState({ auto: kept.auto }); kept = null; }
  // whoever has seen all of it begins again at the beginning
  s.set({ tour: false, stage: null, stop: s.stop === LAST ? 0 : s.stop });
  then?.();
}

const WORLD = STOPS.findIndex((s) => s.id === 'world'), STAND = STOPS.findIndex((s) => s.id === 'stand');
/** Seconds that one thing is on in it, and how fast a pizza turns that stays shut. */
const SCENE = 3.4, IDLE = 0.22;
let watched = 0;

/** Holds the first pizza out to whoever comes near, and opens it. */
function serve(dt: number, calm: boolean) {
  const near = Math.abs(tour.at - WORLD) < 0.6, product = products[flagship];
  // (whole again, if somebody has been eating of it)
  if (near && counter.shown !== flagship) watched = counter.round = counter.spin = counter.gone[flagship] = 0;
  counter.shown = near ? flagship : -1;
  if (!near) return;
  if (saving() || !holding(product.id)) { if (!calm) counter.round += IDLE * dt; return; }
  counter.world ??= { of: flagship, step: 0 };
  if (counter.grown[flagship] < 1) return;
  watched += dt;
  counter.world.step = Math.floor(watched / SCENE) % story(product).length;
  // it sways a little, for its depth to be seen
  if (!calm) counter.round = 0.16 * Math.sin(watched * 0.45);
}

/** Moves the tour on by a frame, and the camera with it. */
export function tick(dt: number, camera: THREE.PerspectiveCamera, size: { width: number; height: number }) {
  const s = useStore.getState(), calm = s.reducedMotion, now = `${size.width} ${size.height}`;
  if (tour.fresh || now !== shape) { lay(size.width / size.height, upright(size.width, size.height), camera.fov); tour.fresh = false; shape = now; }
  if (!taken) {
    // it begins wherever the camera is
    camera.getWorldDirection(dir);
    here.eye.copy(camera.position);
    here.yaw = Math.atan2(-dir.x, -dir.z);
    here.pitch = Math.asin(clamp(dir.y, -1, 1));
    here.shift = readShift(camera);
    setOff(poses[tour.at]);
    taken = true;
  }

  if (calm) { tour.at = Math.round(tour.to); leap.left = 0; } else roll(dt);
  along(tour.at, goal);
  if (leap.left > 0) {
    leap.left = Math.max(0, leap.left - dt);
    mix(from, goal, smootherstep(1 - leap.left / leap.takes, 0, 1), here);
  } else mix(here, goal, calm ? 1 : 1 - Math.exp(-dt * 12), here); // (which rounds off the corners for whoever goes past a stop without a halt)
  tour.leapt = 1 - leap.left / leap.takes;
  if (!leap.left) tour.was = null;

  // a little to the side after the pointer: enough to see that things stand in front of one another
  const { sway } = tour, reach = calm ? 0 : here.far;
  still.x += (sway.x - still.x) * (1 - Math.exp(-dt * 3));
  still.y += (sway.y - still.y) * (1 - Math.exp(-dt * 3));
  camera.position.copy(here.eye).addScaledVector(side.set(Math.cos(here.yaw), 0, -Math.sin(here.yaw)), still.x * reach * 0.025);
  camera.position.y -= still.y * reach * 0.012;
  camera.quaternion.setFromEuler(tilt.set(here.pitch, here.yaw, 0, 'YXZ'));
  setShift(camera, size, here.shift);
  camera.updateMatrixWorld();

  const i = leg(tour.at), stop = Math.round(tour.at);
  day.goal = lerp(STOPS[i].hour, STOPS[i + 1].hour, tour.at - i);
  day.rate = 1.6;
  if (stop !== s.stop || STOPS[stop].zone !== s.stage) {
    s.set({ stop, stage: STOPS[stop].zone });
    // the domes over the pizzas hop once to say hello
    if (stop === STAND) counter.bell = performance.now();
  }
  serve(dt, calm);
  tour.draw();
}
const still = { x: 0, y: 0 };

/** On a leap the card that is left goes away first, and then the next one comes. */
const going = () => 1 - smootherstep(tour.leapt, 0, 0.3), coming = () => smootherstep(tour.leapt, 0.45, 0.9);
/** How much of a card is there to be read, 0 to 1. */
export function shown(i: number) {
  const on = (at: number) => clamp((0.16 - Math.abs(at - i)) / 0.13, 0, 1), { was } = tour;
  return Math.max(on(tour.at) * coming(), was ? on(was.at) * was.much * going() : 0);
}

declare global { interface Window { __tour: typeof tour } }
if (typeof window !== 'undefined') window.__tour = tour;
