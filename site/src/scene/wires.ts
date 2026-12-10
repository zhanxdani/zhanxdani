import * as THREE from 'three';
import { ROAD, groundY, rng, roadPoint } from './terrain';

// The telephone line beside the highway: where its poles stand and how its wires hang.
// Kept apart from the meshes so the birds can find a wire to sit on.

export const POLE_H = 7.2;
const POLE_Z = [26, 12, -2, -16, -30, -44, -58];

type Pole = { x: number; z: number; y: number; lean: number; yaw: number };
/** Where each pole of the telephone line stands, and how it leans. */
export const POLES: Pole[] = (() => {
  const rand = rng(5);
  return POLE_Z.map((z) => {
    const [x, pz] = roadPoint(z, ROAD.half + 2.1);
    return { x, z: pz, y: groundY(x, pz) - 0.3, lean: (rand() - 0.5) * 0.07, yaw: Math.atan2(-ROAD.dx, -ROAD.dz) + (rand() - 0.5) * 0.12 };
  });
})();
/** A point given in a pole's own frame (across the road, up the pole), in the world. */
export const poleAt = (p: Pole, across: number, up: number) =>
  new THREE.Vector3(across, up - POLE_H / 2, 0).applyEuler(new THREE.Euler(0, p.yaw, p.lean)).add(new THREE.Vector3(p.x, p.y + POLE_H / 2, p.z));
/** The three wires, as distances across the cross-arm. */
export const WIRES = [-0.95, 0, 0.95];
/** One wire between pole `span` and the next: a sagging curve. Whatever sits on a wire is placed along this. */
export function wireCurve(span: number, across: number) {
  const a = poleAt(POLES[span], across, POLE_H - 0.48), b = poleAt(POLES[span + 1], across, POLE_H - 0.48);
  const mid = a.clone().lerp(b, 0.5); mid.y -= 1.1;
  return new THREE.QuadraticBezierCurve3(a, mid, b);
}
