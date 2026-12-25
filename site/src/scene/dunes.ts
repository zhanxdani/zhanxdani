import * as THREE from 'three';
import type { Work } from '../lib/calm';
import { WORLD_R, fbm, groundY } from './terrain';

/**
 * The desert floor: one ring of sand from under the lot's rim out past the painted sky.
 * Its heights come from `groundY`, so drifts lap over the lot and dunes build with distance.
 */
export const dunes = new THREE.BufferGeometry();

/** Heaps it up, ring by ring. */
export function* heap(): Work {
  const NR = 38, NA = 132, r0 = 13.2;
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  const n = new THREE.Vector3();
  for (let i = 0; i <= NR; i++) {
    yield;
    // rings packed tight at the lot's rim, where the sand's edge has to read
    const r = r0 + (WORLD_R - r0) * Math.pow(i / NR, 1.6);
    for (let j = 0; j <= NA; j++) {
      const a = (j / NA) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = groundY(x, z);
      pos.push(x, y, z);
      uv.push(x / 4.65, z / 4.65);
      const e = 0.35;
      n.set(groundY(x - e, z) - groundY(x + e, z), 2 * e, groundY(x, z - e) - groundY(x, z + e)).normalize();
      nor.push(n.x, n.y, n.z);
      // crests catch a little more light than the hollows, and the sand is patchy
      const shade = 0.8 + 0.16 * Math.min(1, Math.max(0, y / 1.6)) + 0.14 * fbm(x / 6 + 70, z / 6 + 70);
      col.push(shade, shade * 0.97, shade * 0.94);
    }
  }
  for (let i = 0; i < NR; i++) {
    for (let j = 0; j < NA; j++) {
      const a = i * (NA + 1) + j, b = a + NA + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  dunes.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  dunes.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  dunes.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  dunes.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  dunes.setIndex(idx);
}
