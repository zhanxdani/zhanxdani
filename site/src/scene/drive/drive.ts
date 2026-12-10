import * as THREE from 'three';
import { useStore } from '../../state/store';
import { engine, play } from '../../audio/sound';
import { stamp } from '../../loyalty/card';
import { Z } from '../layout';
import { APRON, LOT_R, ROAD, roadDist } from '../terrain';
import { floorY, input, parkCar, resolve, walker } from '../walk/walk';

/**
 * Driving: the delivery car's state and how it moves. Like walk mode's, the state is not
 * reactive: the car's model, the chase camera and the speedometer read it every frame.
 * Getting in and out is here too; scene/drive/Driver.tsx runs it and flies the camera.
 */

/** Where the car is parked. Its nose points along (cos heading, -sin heading). */
export const HOME = { x: Z.delivery.x, z: Z.delivery.z, heading: -0.9 };
/** Metres a second: flat out on the asphalt and the packed dirt, on sand, and backing up. */
export const TOP = { paved: 11.2, sand: 7.6, reverse: 4 };
/** The speedometer flatters: flat out on the highway reads a round eighty-eight. */
export const MPH = 88 / 11;
const WHEELBASE = 2.76, AXLE = 1.38, TRACK = 1.4, WHEEL_R = 0.33;
const BUMPER = 1.3, GIRTH = 0.86;

export const car = {
  x: HOME.x, z: HOME.z, y: 0,
  heading: HOME.heading,
  /** Along the nose, metres a second; negative in reverse. */
  speed: 0,
  /** Front wheels' angle, positive to the left. */
  steer: 0,
  /** Nose up, and lean, from the ground under the four wheels. */
  pitch: 0, roll: 0,
  /** How far the wheels have turned. */
  spin: 0,
  /** Metres driven since the page loaded. */
  driven: 0,
  /** The eighty-eight trick: seconds since it went off (negative: not burning), and where the trails were laid. */
  fire: -1, fireX: 0, fireZ: 0, fireHeading: 0,
  /** Seconds, on the page's clock, of the latest toots on the horn. */
  honks: [] as number[],
  /** Raised by something that is carrying the car off the ground (nothing, yet, but the saucer is curious). */
  lift: 0,
};

export const atHome = () => Math.hypot(car.x - HOME.x, car.z - HOME.z) < 0.05 && Math.abs(car.heading - HOME.heading) < 0.01;
const paved = (x: number, z: number) => Math.hypot(x, z) < LOT_R - 0.4 || roadDist(x, z) < ROAD.half || Math.hypot(x - APRON.x, z - APRON.z) < 3.4;
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const probe = new THREE.Vector3();

/** Gets the courier in behind the wheel. */
export function enterCar() {
  const s = useStore.getState();
  if (s.driving || !s.walk || s.zone || s.admin || s.phase !== 'scene' || s.game.status !== 'idle') return;
  car.speed = 0;
  input.keys.clear();
  s.set({ driving: true, nearCar: false, near: null });
  // the chase camera starts where the walking one was, and swings round behind the car
  walker.dragged = -10;
  play('switch', 0.8);
  engine(true, 0);
}

/** Stops the car where it is and stands the courier next to the driver's door. */
export function leaveCar() {
  const s = useStore.getState();
  if (!s.driving) return;
  car.speed = 0;
  car.steer = 0;
  input.keys.clear();
  engine(false);
  parkCar(car.x, car.z, car.heading, atHome());
  // out on the side the wheel is on; if something is in the way there, out on the other
  const fx = Math.cos(car.heading), fz = -Math.sin(car.heading);
  let best = Infinity;
  for (const side of [-1, 1]) {
    const x = car.x - fx * 0.2 + fz * side * 1.5, z = car.z - fz * 0.2 - fx * side * 1.5;
    probe.set(x, 0, z);
    resolve(probe);
    const off = Math.hypot(probe.x - x, probe.z - z);
    if (off < best - 0.2) { best = off; walker.pos.set(probe.x, floorY(probe.x, probe.z), probe.z); }
  }
  walker.heading = Math.atan2(walker.pos.x - car.x, walker.pos.z - car.z);
  walker.look.set(car.x, car.y + 1.4, car.z);
  walker.remark = true;
  s.set({ driving: false });
  play('switch', 1.1);
}

/** Puts the car back in its parking spot, which is where the Delivery zone and the home view expect it. */
export function valet(quiet = false) {
  if (useStore.getState().driving) leaveCar();
  if (atHome()) return;
  Object.assign(car, { x: HOME.x, z: HOME.z, y: 0, heading: HOME.heading, speed: 0, steer: 0, pitch: 0, roll: 0 });
  parkCar(HOME.x, HOME.z, HOME.heading, true);
  walker.remark = true;
  if (!quiet) useStore.getState().toast$('The valet has parked the car.', 2600);
}

/** A toot. Three in a row and somebody answers: see easter/Ufo.tsx. */
export function honk() {
  if (!useStore.getState().driving) return;
  play('horn', 0.97 + Math.random() * 0.06);
  const now = performance.now() / 1000;
  car.honks = [...car.honks.filter((t) => now - t < 3.2), now];
  if (car.honks.length >= 3) { car.honks = []; window.dispatchEvent(new Event('zp-ufo')); }
}

/** One frame at the wheel. */
export function drive(dt: number) {
  const k = input.keys;
  const gas = THREE.MathUtils.clamp(input.jy + (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0), -1, 1);
  const wheel = THREE.MathUtils.clamp(-input.jx + (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0) - (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0), -1, 1);
  const onRoad = paved(car.x, car.z);
  const top = onRoad ? TOP.paved : TOP.sand;

  let v = car.speed;
  if (gas > 0.05) v += v < -0.1 ? 14 * dt : 6.2 * gas * dt * Math.max(0, 1 - v / top) ** 0.6;
  else if (gas < -0.05) v += v > 0.3 ? -15 * dt : -3.2 * -gas * dt;
  else v -= Math.sign(v) * Math.min(Math.abs(v), (onRoad ? 2.4 : 4) * dt);
  if (k.has('Space')) v -= Math.sign(v) * Math.min(Math.abs(v), 18 * dt);
  // coming off the asphalt at speed, the sand takes it back
  if (v > top) v -= Math.min(v - top, 7 * dt);
  v = Math.max(-TOP.reverse, v);

  // the faster it goes, the less the wheels turn
  const lock = THREE.MathUtils.lerp(0.58, 0.16, Math.min(1, Math.abs(v) / TOP.paved));
  car.steer += (wheel * lock - car.steer) * (1 - Math.exp(-dt * 8));
  car.heading += (v / WHEELBASE) * Math.tan(car.steer) * dt;

  let fx = Math.cos(car.heading), fz = -Math.sin(car.heading);
  car.x += fx * v * dt;
  car.z += fz * v * dt;

  // two bumpers' worth of collision: each end is pushed out of whatever it is in, and a
  // glancing blow turns the car along the wall instead of stopping it dead
  let px = 0, pz = 0, twist = 0;
  for (const end of [BUMPER, -BUMPER]) {
    const x = car.x + fx * end, z = car.z + fz * end;
    probe.set(x, 0, z);
    resolve(probe, GIRTH, true);
    const dx = probe.x - x, dz = probe.z - z;
    px += dx; pz += dz;
    // sideways shove, to the car's left, at this end
    twist += ((dx * fz - dz * fx) * Math.sign(end)) / (2 * BUMPER);
  }
  const hit = Math.hypot(px, pz);
  if (hit > 1e-4) {
    car.x += px; car.z += pz;
    car.heading += twist * 0.9;
    // what is left of the speed is the part that runs along the wall
    const into = Math.abs(px * fx + pz * fz) / hit;
    v *= Math.max(0, 1 - into * Math.min(1, hit * 14));
    if (into > 0.6 && Math.abs(car.speed) > 3.5) play('pop', 0.5);
    fx = Math.cos(car.heading); fz = -Math.sin(car.heading);
  }
  car.heading = turn(0, car.heading);
  car.speed = v;

  // sit on the ground: height from the two axles, pitch and roll from the four corners
  const lx = fz, lz = -fx; // the car's left
  const yF = floorY(car.x + fx * AXLE, car.z + fz * AXLE), yR = floorY(car.x - fx * AXLE, car.z - fz * AXLE);
  const yL = floorY(car.x + lx * TRACK / 2, car.z + lz * TRACK / 2), yRt = floorY(car.x - lx * TRACK / 2, car.z - lz * TRACK / 2);
  const ease = 1 - Math.exp(-dt * 10);
  car.y += ((yF + yR) / 2 - car.y) * ease;
  car.pitch += (Math.atan2(yF - yR, WHEELBASE) - car.pitch) * ease;
  car.roll += (Math.atan2(yL - yRt, TRACK) + car.steer * Math.abs(v) * 0.012 - car.roll) * ease;
  car.spin += (v * dt) / WHEEL_R;

  car.driven += Math.abs(v) * dt;
  if (car.driven > 30) stamp('drive');
  engine(true, Math.min(1, Math.abs(v) / TOP.paved));

  // eighty-eight on the dial: the trails are laid where the car is now
  if (car.fire < 0 && v * MPH >= 87.2) {
    Object.assign(car, { fire: 0, fireX: car.x - fx * 1.2, fireZ: car.z - fz * 1.2, fireHeading: car.heading });
    stamp('88');
    useStore.getState().toast$('88 MPH. This pizza will arrive yesterday.', 4200);
    play('whoosh', 1.6);
    play('tvOn', 0.7);
  }
  if (car.fire >= 0) { car.fire += dt; if (car.fire > 14) car.fire = -1; }
  walker.dirty = true;
}

// leaving walk mode, or opening the Delivery zone, sends the car home: that is where both look for it
if (typeof window !== 'undefined') {
  useStore.subscribe((s, was) => {
    if (was.walk && !s.walk) valet(true);
    else if (s.zone === 'delivery' && was.zone !== 'delivery') valet();
    else if (s.driving && (s.zone || s.admin)) leaveCar();
  });
}

declare global { interface Window { __car: { car: typeof car; enterCar: typeof enterCar; leaveCar: typeof leaveCar; honk: typeof honk; drive: typeof drive } } }
if (typeof window !== 'undefined') window.__car = { car, enterCar, leaveCar, honk, drive };
