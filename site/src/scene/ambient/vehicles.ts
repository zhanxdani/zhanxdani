import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Work } from '../../lib/calm';
import { beamGeometry } from '../fx';

/** What drives on the highway (Traffic.tsx): a few boxes and one extruded profile each. */

type Kind = 'sedan' | 'pickup' | 'truck';
type Model = {
  /** The painted bodywork, in whatever colour this one came in. */
  paint: THREE.BufferGeometry;
  /** Everything else, coloured per vertex: glass, tyres, chrome, the trailer. */
  trim: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  beam: THREE.BufferGeometry;
  /** Where the nose is, for the pool of light ahead of it. */
  nose: number;
  speed: [number, number];
};

const tint = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), hex);
/** A wheel on its side of the car: a dark tyre with a pale hub cap. */
const wheel = (x: number, z: number, r = 0.34, w = 0.22) => [
  tint(new THREE.CylinderGeometry(r, r, w, 14).rotateX(Math.PI / 2).translate(x, r, z).toNonIndexed(), '#17120f'),
  tint(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.03, 10).rotateX(Math.PI / 2).translate(x, r, z).toNonIndexed(), '#b9b4aa'),
];
const lamps = (x: number, y: number, half: number, r: number) =>
  mergeGeometries([1, -1].map((s) => new THREE.SphereGeometry(r, 10, 8).scale(0.5, 1, 1).translate(x, y, s * half)))!;
/** A side view, pulled across the vehicle's width with softened edges. */
const profile = (pts: [number, number][], width: number, curves: Record<number, [number, number]> = {}) => {
  const s = new THREE.Shape();
  s.moveTo(...pts[0]);
  pts.slice(1).forEach((p, i) => (curves[i + 1] ? s.quadraticCurveTo(...curves[i + 1], ...p) : s.lineTo(...p)));
  s.closePath();
  const bevel = 0.08;
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 3, curveSegments: 8 });
  return g.translate(0, 0, -(width - bevel * 2) / 2);
};
const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }))!;

function sedan(): Model {
  const W = 1.76;
  const paint = profile([[-2.3, 0.32], [-2.34, 0.78], [-1.3, 0.9], [-0.85, 1.38], [0.3, 1.4], [0.85, 0.93], [2.05, 0.86], [2.32, 0.62], [2.28, 0.32]], W, { 3: [-1.2, 1.3], 5: [0.7, 1.36], 7: [2.3, 0.86] });
  const trim = merge([
    // glass all round, a cream roof, bumpers and a strip of chrome down the side
    box(1.42, 0.36, W + 0.01, -0.22, 1.14, 0, '#1d2a33'),
    box(1.1, 0.04, W - 0.2, -0.26, 1.41, 0, '#efe3c6'),
    box(0.12, 0.14, W + 0.1, 2.3, 0.44, 0, '#c9ced3'), box(0.12, 0.14, W + 0.1, -2.33, 0.44, 0, '#c9ced3'),
    box(3.6, 0.03, W + 0.015, 0, 0.7, 0, '#c9ced3'),
    ...[1.4, -1.45].flatMap((x) => [1, -1].flatMap((s) => wheel(x, s * 0.8))),
  ]);
  return { paint, trim, head: lamps(2.3, 0.7, 0.62, 0.11), tail: lamps(-2.35, 0.72, 0.68, 0.08), beam: beamGeometry(2.3, 0.7, 0.62, 9, 1.15), nose: 2.3, speed: [13, 17] };
}

function pickup(): Model {
  const W = 1.8;
  const paint = profile([[-2.4, 0.42], [-2.42, 1.02], [-0.42, 1.02], [-0.36, 1.58], [0.62, 1.6], [1.05, 1.08], [2.2, 1.0], [2.42, 0.74], [2.38, 0.42]], W, { 5: [0.9, 1.56], 7: [2.4, 1.0] });
  const trim = merge([
    box(1.06, 0.38, W + 0.01, 0.16, 1.3, 0, '#1d2a33'),
    box(0.12, 0.16, W + 0.1, 2.4, 0.52, 0, '#c9ced3'), box(0.1, 0.14, W + 0.06, -2.42, 0.5, 0, '#3a3230'),
    // the load: a few crates and a tarpaulin roll under a rope
    box(0.8, 0.5, 0.8, -1.2, 1.27, -0.3, '#a98050'), box(0.7, 0.42, 0.7, -1.85, 1.23, 0.36, '#8f6a44'), box(0.6, 0.3, 0.6, -1.0, 1.17, 0.5, '#b58a5a'),
    tint(new THREE.CylinderGeometry(0.17, 0.17, 1.4, 10).rotateX(Math.PI / 2).translate(-2.0, 1.2, -0.05).toNonIndexed(), '#5f6b52'),
    ...[1.5, -1.5].flatMap((x) => [1, -1].flatMap((s) => wheel(x, s * 0.82, 0.38, 0.24))),
  ]);
  return { paint, trim, head: lamps(2.4, 0.86, 0.64, 0.12), tail: lamps(-2.44, 0.8, 0.74, 0.07), beam: beamGeometry(2.4, 0.86, 0.64, 9, 1.15), nose: 2.4, speed: [11, 15] };
}

function truck(): Model {
  const W = 2.1;
  // the tractor: a long hood ahead of a tall cab
  const paint = profile([[-1.1, 0.55], [-1.1, 2.3], [0.3, 2.36], [0.68, 1.74], [1.95, 1.6], [2.1, 1.3], [2.1, 0.55]], W, { 3: [0.55, 2.3], 5: [2.1, 1.58] });
  const trim = merge([
    box(0.9, 0.5, W + 0.01, -0.06, 1.96, 0, '#1d2a33'),
    box(0.14, 0.2, W + 0.14, 2.12, 0.6, 0, '#c9ced3'),
    box(0.06, 0.66, 1.1, 2.11, 1.14, 0, '#c9ced3'),
    // two exhaust stacks behind the cab
    ...[1, -1].map((s) => tint(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8).translate(-0.98, 2.4, s * 0.9).toNonIndexed(), '#c9ced3')),
    // the trailer: ribbed aluminium, with a band of the house red, on a dark frame
    box(8.0, 2.45, 2.3, -5.6, 2.3, 0, '#d9d2c2'),
    box(8.02, 0.34, 2.32, -5.6, 1.9, 0, '#b8372e'),
    box(8.04, 0.06, 2.34, -5.6, 3.5, 0, '#a9a294'), box(8.04, 0.06, 2.34, -5.6, 1.1, 0, '#a9a294'),
    box(8.0, 0.2, 1.0, -5.6, 0.92, 0, '#2a2422'),
    ...[1.35, -0.75, -7.5, -8.6].flatMap((x) => [1, -1].flatMap((s) => wheel(x, s * 0.95, 0.46, 0.34))),
  ]);
  return { paint, trim, head: lamps(2.12, 1.14, 0.8, 0.13), tail: lamps(-9.62, 1.3, 0.9, 0.09), beam: beamGeometry(2.12, 1.14, 0.8, 10, 1.3), nose: 2.12, speed: [10, 12.5] };
}

export const KINDS: Kind[] = ['sedan', 'pickup', 'truck'], models = {} as Record<Kind, Model>;
const MAKES = { sedan, pickup, truck };
/** Builds one of each. */
export function* assembleVehicles(): Work { for (const k of KINDS) { yield; models[k] = MAKES[k](); } }
