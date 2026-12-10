import type { ZoneId } from '../content';

export type CamPreset = {
  pos: [number, number, number];
  target: [number, number, number];
  /** OrbitControls limits once the camera has landed. */
  minDist: number;
  maxDist: number;
  minPolar: number;
  maxPolar: number;
  minAzimuth: number;
  maxAzimuth: number;
  /** Where the CRT info panel sits in world space. */
  panel: [number, number, number];
  panelRot?: [number, number, number];
};

const d2r = (d: number) => (d * Math.PI) / 180;

export const HOME: CamPreset = {
  pos: [0, 6.2, 18.5],
  target: [0, 2.3, 0],
  minDist: 8,
  maxDist: 26,
  minPolar: d2r(35),
  maxPolar: d2r(88),
  minAzimuth: -d2r(80),
  maxAzimuth: d2r(80),
  panel: [0, 0, 0],
};

export const INTRO_POS: [number, number, number] = [-14, 14, 42];

/** World positions of the zones. The building is centred at the origin, front facing +z. */
export const Z = {
  menu: { x: 5.4, z: 3.2 },
  reactor: { x: -2.5, z: -1.8 },
  chef: { x: 0.4, z: -0.9 },
  datalab: { x: 3.35, z: -0.9 },
  about: { x: -3.2, z: 1.7 },
  delivery: { x: -5.6, z: 5.0 },
};

export const CAMS: Record<ZoneId, CamPreset> = {
  menu: {
    pos: [5.6, 2.6, 8.8],
    target: [6.2, 1.1, 3.2],
    minDist: 2.5, maxDist: 7, minPolar: d2r(45), maxPolar: d2r(85), minAzimuth: -d2r(45), maxAzimuth: d2r(45),
    panel: [7.4, 2.0, 4.8], panelRot: [0, -0.4, 0],
  },
  reactor: {
    pos: [-1.6, 2.4, 3.9],
    target: [-2.3, 1.5, -1.8],
    minDist: 2.5, maxDist: 7, minPolar: d2r(50), maxPolar: d2r(85), minAzimuth: -d2r(35), maxAzimuth: d2r(35),
    panel: [-0.55, 2.05, -0.6], panelRot: [0, -0.15, 0],
  },
  chef: {
    pos: [1.2, 2.3, 4.8],
    target: [0.6, 1.3, -0.9],
    minDist: 2.5, maxDist: 7, minPolar: d2r(50), maxPolar: d2r(85), minAzimuth: -d2r(35), maxAzimuth: d2r(35),
    panel: [2.25, 2.05, 0.1], panelRot: [0, -0.3, 0],
  },
  datalab: {
    pos: [-0.8, 2.3, 2.4],
    target: [3.3, 1.3, -1.0],
    minDist: 2, maxDist: 6, minPolar: d2r(50), maxPolar: d2r(88), minAzimuth: -d2r(60), maxAzimuth: d2r(20),
    panel: [2.1, 1.95, -2.1], panelRot: [0, -0.6, 0],
  },
  about: {
    pos: [-3.2, 1.9, 5.5],
    target: [-3.2, 1.05, 1.7],
    minDist: 2, maxDist: 6, minPolar: d2r(50), maxPolar: d2r(88), minAzimuth: -d2r(40), maxAzimuth: d2r(40),
    panel: [-1.85, 1.85, 1.4], panelRot: [0, -0.25, 0],
  },
  delivery: {
    pos: [-5.4, 2.2, 9.8],
    target: [-5.6, 0.9, 5.0],
    minDist: 2.5, maxDist: 8, minPolar: d2r(45), maxPolar: d2r(85), minAzimuth: -d2r(50), maxAzimuth: d2r(50),
    panel: [-3.7, 1.95, 5.6], panelRot: [0, -0.3, 0],
  },
};
