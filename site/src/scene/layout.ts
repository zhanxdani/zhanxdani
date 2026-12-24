import type { ZoneId } from '../content';
import { NEW_CORNER } from './hall/flag';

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
  /**
   * How an upright phone looks at it: there the panel is a sheet over the lower part of the screen, so the
   * thing itself is aimed at and the whole picture then moved up by this share of its height.
   */
  phone?: { pos: [number, number, number]; target: [number, number, number]; lift: number };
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

/**
 * Golden hour: the sun stands low over the highway side of the lot, a little behind the diner,
 * so every post and cactus throws a long shadow across the dirt toward the camera's right.
 * A direction (not normalised), from the lot toward the sun.
 */
export const SUN: [number, number, number] = [-14, 7.6, -4.5];
/** Where on the horizon the sun is, as a turn about the y axis: the painted sky is rotated to match. */
export const SUN_AZIMUTH = Math.atan2(SUN[0], SUN[2]);

export const INTRO_POS: [number, number, number] = [-14, 14, 42];

/** World positions of the zones. The building is centred at the origin, front facing +z. */
export const Z = {
  menu: { x: 5.4, z: NEW_CORNER ? 3.5 : 3.2 },
  reactor: { x: -2.5, z: -1.8 },
  chef: { x: 0.4, z: -0.9 },
  datalab: { x: 3.35, z: -0.9 },
  about: { x: -3.2, z: 1.7 },
  delivery: { x: -7.0, z: 6.6 },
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
    // the car stands nose-out at an angle: the camera faces its hood, where the pizza box is
    pos: [-3.3, 2.3, 11.25],
    target: [-6.3, 0.95, 7.5],
    minDist: 2.5, maxDist: 8, minPolar: d2r(45), maxPolar: d2r(85), minAzimuth: -d2r(5), maxAzimuth: d2r(85),
    panel: [-4.5, 1.62, 6.4], panelRot: [0, 0.4, 0],
  },
};

/**
 * The rebuilt diner is looked at from other places: all five pizzas of its longer stand are to be in sight next to
 * the panel, the oven's window between the two guests at the counter, and the pylon out of the way of the TV. The
 * panels hang low enough for their heads to clear the buttons along the top of a window 720 pixels high.
 */
const REBUILT: Partial<Record<ZoneId, Partial<CamPreset>>> = {
  menu: {
    target: [6.6, 1.1, 3.2], panel: [7.95, 1.5, 4.8],
    phone: { pos: [5.4, 2.7, 10.6], target: [5.4, 1.62, 3.5], lift: 0.3 },
  },
  reactor: {
    pos: [-1.39, 2.4, 3.9], target: [-2.15, 1.5, -1.8], panel: [-0.4, 1.74, -0.6],
    // from between the two guests
    phone: { pos: [-1.85, 1.95, 2.4], target: [-2.35, 1.45, -1.4], lift: 0.3 },
  },
  chef: {
    panel: [2.25, 1.7, 0.1],
    // far enough off for what he says to fit in over his head
    phone: { pos: [1.5, 2.75, 6.5], target: [0.5, 2.0, -0.9], lift: 0.3 },
  },
  datalab: {
    panel: [2.1, 1.42, -2.1],
    phone: { pos: [0.4, 2.0, 1.5], target: [3.3, 1.2, -1.2], lift: 0.3 },
  },
  about: {
    pos: [-2.55, 1.85, 4.6], target: [-2.55, 1.15, 1.7], panel: [-1.35, 1.05, 0.6],
    phone: { pos: [-2.3, 1.7, 4.7], target: [-3.12, 1.1, 1.7], lift: 0.28 },
  },
  delivery: {
    panel: [-4.5, 1.46, 6.4],
    phone: { pos: [-3.3, 2.3, 11.25], target: [-6.45, 1.05, 7.3], lift: 0.29 },
  },
};
if (NEW_CORNER) for (const [zone, other] of Object.entries(REBUILT)) Object.assign(CAMS[zone as ZoneId], other);
