import * as THREE from 'three';
import { play } from '../../audio/sound';
import type { ZoneId } from '../../content';
import { useStore } from '../../state/store';
import { readShift, setShift } from '../shift';

/**
 * First person. In some places the visitor can see the diner with the eyes of somebody who is there: from the chair in
 * front of the lab's computer, or at the counter of the stand with the pizzas. This file is the head: where the eyes
 * are, which way they look, and how they get to a thing that is looked at from close by. Like the courier's
 * (walk/walk.ts) it lives outside React, since it changes on every frame. Seat.tsx turns it by hand and gives the
 * camera its place.
 */
export type Vec = [number, number, number];

/** What is worth seeing of a thing from close by: its middle, how wide and high it is, and the side it is seen from. */
export type Close = { at: Vec; wide: number; high: number; from: Vec };

/** What the card at the foot of the picture says about a thing. A link with a `file` is one to be saved under that name; `does` is a button for something that can be done with the thing. */
export type Note = { title: string; small?: string; text?: string | string[]; aside?: string; tags?: string[]; link?: { label: string; url: string; file?: string }; does?: { label: string; act: () => void } };

/** A box that takes the pointer for a thing: its middle and its size. */
export type Box = [at: Vec, size: Vec];

/** Something within reach. */
export type Thing = {
  id: string;
  /** What it is called, for the pointer, the keyboard and a screen reader. */
  label: string;
  /** Boxes that take the pointer for it, and where they are instead while it is looked at, if it is taken in hand for that. */
  boxes: Box[];
  held?: Box[];
  /** Where its dot hangs: on the side that is seen from the seat. */
  dot: Vec;
  /** Where the eyes go to be in front of it. Without this they stay where they are. */
  stand?: Vec;
  /** Things that have more to show are leaned in to; the others only do something. */
  close?: Close;
  note?: () => Note;
  /** What pressing it does. It is told whether it was looked at from close by already, and where the pointer's ray went, if there was one. */
  act?: (near: boolean, ray?: THREE.Ray) => void;
  /** What a pointer does that moves over it while it is looked at from close by. */
  over?: (ray: THREE.Ray) => void;
  /** Something that is turned in the hand while it is looked at, and not the head: by drawing on it, or by so much with the keys. */
  hand?: { draw: (from: THREE.Ray, to: THREE.Ray) => void; turn: (by: number) => void };
  /** A step back that it takes by itself, before anybody leans back from it: whether there was one. */
  back?: () => boolean;
};

/** Somewhere to be in first person. */
export type Place = {
  zone: ZoneId;
  /** On the button that leads here, and on the one that leads away. */
  invite: string;
  leave: string;
  /** Where the eyes are on arriving, and what they look at; the last is for an upright screen, which shows less of what is on either side. */
  start: () => { eye: Vec; look: Vec; upright: Vec };
  things: Thing[];
};

const { clamp, degToRad: rad, radToDeg: deg, lerp, smootherstep } = THREE.MathUtils;

/** What everything that is not first person is seen through: in a wide window, and in an upright one. */
export const LENS = { wide: 45, tall: 58, near: 0.3 };
/** First person comes much closer to things. */
const NEAR = 0.08;
/** How far up and down the head goes. All the way round it turns freely. */
const NOD = 1.15;
/** From close by the eyes see less of the room: by how much. */
const NARROW = 0.7;

/** Where the eyes are, and which way they look: `yaw` turns to the left from -z, `pitch` is up. */
const pose = () => ({
  eye: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  /** Degrees from the bottom of the picture to its top. */
  fov: LENS.wide,
  /** How far the picture is moved up and to the left, out of the way of the card: shares of its height and its width. */
  lift: 0,
  slide: 0,
});

export const head = {
  ...pose(),
  /** Where it is on its way to. */
  to: pose(),
  /** Where the eyes are when nothing is looked at from close by. */
  stand: [0, 0, 0] as Vec,
  /** How far the eyes are screwed up to see something small: 0 to 1. */
  zoom: 0,
  /** How far the pointer is from the middle of the picture, -1 to 1 each way: the head leans after it a little. */
  sway: { x: 0, y: 0 },
  /** Keys held down that turn it, -1 to 1 each way. */
  keys: { x: 0, y: 0 },
  /** What the card covers of the picture, from its right edge and from its foot, as shares of its width and height: ui/SeatUi.tsx measures it. */
  covered: { x: 0, y: 0 },
  /** The name that hangs on the thing under the pointer. */
  tag: null as HTMLElement | null,
};
type Pose = Pick<typeof head, 'eye' | 'yaw' | 'pitch' | 'fov' | 'lift' | 'slide'>;

const from: Pose = pose();
/** The flight it is on: how many seconds are left of it, and whether it is not a flight at all but a jump. */
const trip = { left: 0, takes: 1, jump: false };
const copy = (a: Pose, b: Pose) => { a.eye.copy(b.eye); a.yaw = b.yaw; a.pitch = b.pitch; a.fov = b.fov; a.lift = b.lift; a.slide = b.slide; };
const blend = (a: Pose, b: Pose, k: number) => {
  head.eye.lerpVectors(a.eye, b.eye, k);
  for (const what of ['yaw', 'pitch', 'fov', 'lift', 'slide'] as const) head[what] = lerp(a[what], b[what], k);
};

/** The eyes see 60 degrees up and down; an upright phone needs more or it would look through a slit, and a very wide window less or its edges would be drawn out. */
function sight(aspect: number) {
  const across = (d: number) => Math.tan(rad(d) / 2) / aspect;
  return Math.min(85, deg(2 * Math.atan(clamp(Math.tan(rad(60) / 2), across(46), across(96)))));
}

const aside = new THREE.Vector3(), dir = new THREE.Vector3(), tilt = new THREE.Euler();
const facing = (yaw: number, pitch: number) => dir.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

/** Turns the head to look that way, by the shorter way round. */
function look(x: number, y: number, z: number) {
  const yaw = Math.atan2(-x, -z);
  head.to.yaw = yaw + Math.round((head.yaw - yaw) / (2 * Math.PI)) * 2 * Math.PI;
  head.to.pitch = clamp(Math.atan2(y, Math.hypot(x, z)), -NOD, NOD);
}
const lookAt = ([x, y, z]: Vec, [ex, ey, ez]: Vec) => look(x - ex, y - ey, z - ez);

/** Off from wherever the head is now to where it wants to be. */
function setOff(seconds: number) {
  copy(from, head);
  trip.left = trip.takes = seconds;
  // for those who asked for less motion there is none
  trip.jump = useStore.getState().reducedMotion;
}

/** The visitor has just taken the place: the head begins where the camera is. */
export function arrive(place: Place, camera: THREE.PerspectiveCamera) {
  camera.getWorldDirection(dir);
  head.eye.copy(camera.position);
  head.yaw = Math.atan2(-dir.x, -dir.z);
  head.pitch = Math.asin(clamp(dir.y, -1, 1));
  head.fov = camera.fov;
  ({ x: head.slide, y: head.lift } = readShift(camera));
  head.zoom = head.keys.x = head.keys.y = 0;
  camera.near = NEAR;
  const { eye, look, upright } = place.start();
  head.stand = eye;
  lookAt(camera.aspect < 1 ? upright : look, eye);
  setOff(1.5);
}

/** What is looked at from close by. */
let near: Thing | undefined;

/** Leans in to a thing, or back from the one that was looked at; or goes along with one that is held in another way now. */
export function attend(thing?: Thing, last?: Thing) {
  near = thing;
  head.zoom = 0;
  head.stand = thing?.stand ?? head.stand;
  if (thing?.close) look(-thing.close.from[0], -thing.close.from[1], -thing.close.from[2]);
  else if (last?.close) lookAt(last.close.at, head.stand);
  setOff(0.85);
}

/** Turns to a thing without leaning in to it: for those who go from one to the next with the keyboard. */
export function face(thing: Thing) {
  if (useStore.getState().focus) return;
  head.stand = thing.stand ?? head.stand;
  lookAt(thing.dot, head.stand);
  setOff(0.6);
}

/** Turns the head by hand. */
export function turn(yaw: number, pitch: number) {
  head.to.yaw += yaw;
  head.to.pitch = clamp(head.to.pitch + pitch, -NOD, NOD);
}

/** Moves the head on by a frame, and the camera with it. */
export function move(dt: number, camera: THREE.PerspectiveCamera, size: { width: number; height: number }, thing?: Thing) {
  const { to } = head, aspect = size.width / size.height, close = thing?.close;
  if (!thing?.hand) turn(-head.keys.x * dt * 1.7, head.keys.y * dt * 1.2);
  else if (head.keys.x) thing.hand.turn(head.keys.x * dt * 1.7);
  to.fov = sight(aspect);
  to.lift = to.slide = 0;
  if (close) {
    // near enough for the thing to fill the part of the picture that the card leaves free
    to.fov *= NARROW;
    const { x, y } = head.covered, up = Math.tan(rad(to.fov) / 2), far = 1.12 * Math.max(close.wide / 2 / (up * aspect * (1 - x)), close.high / 2 / (up * (1 - y)));
    to.slide = x / 2; to.lift = y / 2;
    to.eye.set(...close.at).addScaledVector(aside.set(...close.from).normalize(), far);
  } else to.eye.set(...head.stand);
  to.fov *= 1 - 0.45 * head.zoom;
  // a finger's breadth to the side after the pointer: enough to see that things stand in front of one another
  if (!useStore.getState().reducedMotion) {
    to.eye.addScaledVector(aside.set(Math.cos(head.yaw), 0, -Math.sin(head.yaw)), head.sway.x * 0.022);
    to.eye.y -= head.sway.y * 0.014;
  }

  if (trip.jump) {
    trip.jump = false;
    trip.left = 0;
    copy(head, to);
  } else if (trip.left > 0) {
    trip.left = Math.max(0, trip.left - dt);
    blend(from, to, smootherstep(1 - trip.left / trip.takes, 0, 1));
  } else {
    copy(from, head);
    blend(from, to, 1 - Math.exp(-dt * 16));
  }

  camera.position.copy(head.eye);
  camera.quaternion.setFromEuler(tilt.set(head.pitch, head.yaw, 0, 'YXZ'));
  camera.fov = head.fov;
  setShift(camera, size, { x: head.slide, y: head.lift });
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}

/** A point in front of the eyes: whoever flies the camera next starts from there. */
export const ahead = (out: THREE.Vector3) => out.copy(head.eye).addScaledVector(facing(head.yaw, head.pitch), 1.5);

/** After first person: the lens goes back to what the rest of the diner is seen through. */
export function letGo(dt: number, camera: THREE.PerspectiveCamera, fov: number) {
  if (camera.fov === fov && camera.near === LENS.near) return;
  camera.near = LENS.near;
  const left = (fov - camera.fov) * Math.exp(-dt * 4);
  camera.fov = Math.abs(left) < 0.02 ? fov : fov - left;
  camera.updateProjectionMatrix();
}

/** Presses a thing: the visitor leans in to it if it has more to show, and it does what it does. */
export function press(thing: Thing, ray?: THREE.Ray) {
  const s = useStore.getState(), near = s.focus === thing.id, leans = !near && !!thing.close;
  if (leans) s.lean(thing.id);
  thing.act?.(near, ray);
  if (leans) play('tap');
  s.set({ said: s.said + 1 });
}

/** One step back: from a thing to the room, or out of the place, to the walk that led here or the zone as it is seen from outside. */
export function stepBack() {
  const s = useStore.getState();
  if (s.focus && near?.back?.()) s.set({ said: s.said + 1 });
  else if (s.focus) s.lean(null);
  else if (s.walk) s.setZone(null);
  else s.set({ seat: false });
}

declare global { interface Window { __seat: typeof head } }
if (typeof window !== 'undefined') window.__seat = head;
