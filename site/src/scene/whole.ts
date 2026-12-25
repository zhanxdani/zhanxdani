import { use } from 'react';
import { useThree } from '@react-three/fiber';
import type * as THREE from 'three';
import { piecemeal } from '../lib/calm';
import { drawTracks } from '../lib/textures';
import { assembleVehicles } from './ambient/vehicles';
import { heap } from './dunes';
import { clouds } from './front/light';
import { sheetsCome } from './materials';

/** The building brings its own models and loaders. They are fetched at once, not when the scene gets to them. */
const building = import('./structure');
building.catch(() => { /* said again to whoever draws it */ });

/** What is worked out here and not fetched, one thing after the other. */
async function workedOut() { for (const work of [heap, clouds, drawTracks, assembleVehicles]) await piecemeal(work()); }

/** All of the scene, and `last`, what only has to be there when it is drawn. */
type All = { Building: Awaited<typeof building>['Building']; last: Promise<unknown> };
const wholes = new WeakMap<THREE.WebGLRenderer, Promise<All>>();
function load(gl: THREE.WebGLRenderer) {
  let whole = wholes.get(gl);
  if (!whole) {
    const diner = building.then(async (m) => { const [, hall] = await m.loadBuilding(gl); return { Building: m.Building, last: hall.mirrored }; });
    wholes.set(gl, whole = Promise.all([diner, sheetsCome, workedOut()]).then(([all]) => all));
  }
  return whole;
}

/**
 * Waits until everything the scene is made of has come and is ready. Whoever draws a part of it has to stand under this:
 * set up piece by piece, all of it would be begun anew with every file that comes.
 */
export const useWhole = () => use(load(useThree((s) => s.gl)));
