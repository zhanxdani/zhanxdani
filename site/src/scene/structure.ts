import type * as THREE from 'three';
import { loadFront } from './front/load';
import { loadHall } from './hall/load';

/** All that stands and has been modelled, with the loaders it takes: a part of the program of its own (see whole.ts). */
export { Building } from './Building';
export const loadBuilding = (gl: THREE.WebGLRenderer) => Promise.all([loadFront(gl), loadHall(gl)]);
