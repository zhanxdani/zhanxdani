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
 * where they are, and that is how far they have scrolled (Tour.tsx tells `to`); the camera comes after it, and everything
 * else, the cards, the hour, the car on the road, goes by where the camera has got to (`at`). 2.5 is halfway between the
 * third stop and the fourth. Like the courier and the head it lives outside React, since it changes on every frame.
 */
const { clamp, degToRad: rad, lerp, smootherstep } = THREE.MathUtils, LAST = STOPS.length - 1;

/** Seconds from the first card to the last when it goes by itself, and those of them that go into each journey. */
export const MINUTE = 60, JOURNEY = 1.6;
/** How many stops go by in a second at most, however fast somebody scrolls. */
const FAST = 2.4;

/** The part of the picture that a card and the road leave free: its edges, as shares of the width and the height. */
export type Room = { left: number; right: number; top: number; bottom: number };

export const tour = {
  stops: STOPS,
  takes: MINUTE,
  to: 0,
  at: 0,
  /** Where the camera was before it took a leap, for the card there to go away; and how far that leap has got, 0 to 1. */
  was: null as number | null,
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
export const upright = (width: number, height: number) => useStore.getState().mobile && width < height;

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

const here = pose(), from = pose(), poses = STOPS.map(pose), dir = new THREE.Vector3(), side = new THREE.Vector3(), tilt = new THREE.Euler();
/** The ways between the stops, for a window of this shape. */
let ways: THREE.Curve<THREE.Vector3>[] = [], shape = '';

/** Works out where each stop is seen from in this window. */
function lay(aspect: number, tall: boolean, fov: number) {
  // (a phone that is turned on its side keeps its wide lens, and has to come nearer with it)
  const lens = tall ? 1 : Math.tan(rad(LENS.desktop) / 2) / Math.tan(rad(fov) / 2);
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
}

/** Where the eyes are between two stops: they stay a while with each, and never quite stand still under a hand that scrolls. */
function along(at: number, out: Pose) {
  const i = clamp(Math.floor(at), 0, LAST - 1), f = at - i, k = 0.94 * smootherstep(f, 0.18, 0.82) + 0.06 * f;
  mix(poses[i], poses[i + 1], k, out);
  ways[i].getPointAt(k, out.eye);
}

/** How long the leap that is on takes, how much of it is left, and whether the camera has to be taken over first. */
const leap = { takes: 1, left: 0 };
let taken = false;
const setOff = (seconds: number) => {
  Object.assign(from, { yaw: here.yaw, pitch: here.pitch, far: here.far, shift: { ...here.shift } });
  from.eye.copy(here.eye);
  leap.takes = leap.left = seconds;
  tour.leapt = 0;
};

/** Straight to a stop that is not the next one, over everything in between. */
export function jump(i: number) {
  if (taken && Math.round(tour.at) !== i) { tour.was = tour.at; setOff(1.4); }
  tour.at = tour.to = i;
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
  if (near && counter.shown !== flagship) watched = counter.round = counter.spin = 0;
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
    setOff(1.6);
    taken = true;
  }

  const gap = tour.to - tour.at;
  if (calm) { tour.at = Math.round(tour.to); leap.left = 0; }
  else if (Math.abs(gap) < 5e-4) tour.at = tour.to;
  else tour.at += clamp(gap * (1 - Math.exp(-dt * 5)), -FAST * dt, FAST * dt);
  along(tour.at, here);
  if (leap.left > 0) {
    leap.left = Math.max(0, leap.left - dt);
    mix(from, here, smootherstep(1 - leap.left / leap.takes, 0, 1), here);
  }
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

  const i = clamp(Math.floor(tour.at), 0, LAST - 1), stop = Math.round(tour.at);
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

/** How much of a card is there to be read, 0 to 1. */
export function shown(i: number) {
  const on = (at: number) => clamp((0.36 - Math.abs(at - i)) / 0.18, 0, 1), { was, leapt } = tour;
  return Math.max(on(tour.at) * smootherstep(leapt, 0.45, 0.9), was === null ? 0 : on(was) * (1 - smootherstep(leapt, 0, 0.3)));
}

declare global { interface Window { __tour: typeof tour } }
if (typeof window !== 'undefined') window.__tour = tour;
