import * as THREE from 'three';
import type { Shift } from './shift';

type Vec = [number, number, number];

/**
 * Where something is seen from. `need` is how much of the picture has to be free of whatever lies over it for all that
 * matters to be seen from there, across and up, as shares of the picture's height: with less room than that the eyes step
 * back, and with more they come closer, though never nearer than `least` times as far (0.9, if it does not say).
 */
export type View = { eye: Vec; look: Vec; need: [across: number, up: number]; least?: number };

/** The part of the picture that is left free: its edges, as shares of the width and the height. */
export type Room = { left: number; right: number; top: number; bottom: number };

const look = new THREE.Vector3();

/** Puts the eyes where the view fits into the free part of a picture of this shape, and says how far the picture has to be moved for that. */
export function fit(view: View, room: Room, aspect: number, eye: THREE.Vector3, shift: Shift) {
  const back = THREE.MathUtils.clamp(Math.max(view.need[0] / ((room.right - room.left) * aspect), view.need[1] / (room.bottom - room.top)), view.least ?? 0.9, 1.6);
  look.set(...view.look);
  eye.set(...view.eye).sub(look).multiplyScalar(back).add(look);
  shift.x = 0.5 - (room.left + room.right) / 2;
  shift.y = 0.5 - (room.top + room.bottom) / 2;
}
