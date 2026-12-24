import * as THREE from 'three';
import type { Shift } from './shift';

type Vec = [number, number, number];

/**
 * Where something is seen from. `need` is how much of the picture has to be free of whatever lies over it for all that
 * matters to be seen from there, across and up, as shares of the picture's height: with less room than that the eyes step
 * back, and with more they come closer, though never nearer than `least` times as far (0.9, if it does not say). A `row`
 * reaches so many metres to either side and is to be seen from end to end; where that would take the eyes too far away it begins
 * at the left edge, as one reads.
 */
export type View = { eye: Vec; look: Vec; need: [across: number, up: number]; least?: number; row?: number };

/** The part of the picture that is left free: its edges, as shares of the width and the height. */
export type Room = { left: number; right: number; top: number; bottom: number };

/**
 * Puts the eyes where the view fits into the free part of a picture of this shape, which a lens of so many degrees takes,
 * says what they look at from there, and how far the picture has to be moved for that.
 */
export function fit(view: View, room: Room, aspect: number, lens: number, eye: THREE.Vector3, look: THREE.Vector3, shift: Shift) {
  look.set(...view.look);
  eye.set(...view.eye).sub(look);
  const { need, row = 0, least = 0.9 } = view, across = (room.right - room.left) * aspect;
  // how much is seen to either side of what is looked at. The nearer end of a row looks a little longer than the other
  const half = eye.length() * Math.tan(THREE.MathUtils.degToRad(lens / 2)) * across;
  const back = THREE.MathUtils.clamp(Math.max(need[0] / across, need[1] / (room.bottom - room.top), (row * 1.05) / half), least, 1.6);
  look.x -= Math.max(0, row - half * back);
  eye.multiplyScalar(back).add(look);
  shift.x = 0.5 - (room.left + room.right) / 2;
  shift.y = 0.5 - (room.top + room.bottom) / 2;
}
