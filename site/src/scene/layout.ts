import { products, type ZoneId } from '../content';
import type { View } from './view';

export type CamPreset = {
  /** Where it is seen from in a wide window, where the panel stands beside it, and in an upright one, where the panel lies under it. */
  wide: View;
  tall: View;
  /** How near one may come and how far one may go from there. */
  minDist: number;
  maxDist: number;
  minPolar: number;
  maxPolar: number;
  minAzimuth: number;
  maxAzimuth: number;
};

const d2r = (d: number) => (d * Math.PI) / 180;

/** The whole diner, from the pylon to the end of the stand. */
export const HOME: CamPreset = {
  wide: { eye: [0, 6.2, 18.5], look: [0, 2.3, 0], need: [1.1, 0.64], least: 1 },
  tall: { eye: [0.9, 6.7, 20.9], look: [0.9, 2.3, 0], need: [0.66, 0.5] },
  minDist: 8,
  maxDist: 26,
  minPolar: d2r(35),
  maxPolar: d2r(88),
  minAzimuth: -d2r(80),
  maxAzimuth: d2r(80),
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
  menu: { x: 6.12, z: 3.5 },
  reactor: { x: -2.5, z: -1.8 },
  chef: { x: 0.4, z: -0.9 },
  datalab: { x: 3.35, z: -0.9 },
  about: { x: -3.2, z: 1.7 },
  delivery: { x: -7.0, z: 6.6 },
};

/** The menu stand as it was modelled (scripts/hall/kiosk.py): how far its bays are apart. There is one to every pizza, and half a metre more at either end. */
export const BAY = 0.72;
/** How far the row of pizzas reaches to either side of the middle of the stand. */
export const ROW = (products.length * BAY) / 2;
/** How much longer it is than with five of them, for which its views were made: from that much farther off it is seen as well. */
const LONGER = Math.max(1, products.length / 5);
/** Steps back from what is looked at until the whole length of the stand is in the picture again. */
export const alongStand = ({ eye, look, need, ...more }: View): View => ({
  ...more, look, need: [need[0], need[1] / LONGER], row: ROW,
  eye: [look[0] + (eye[0] - look[0]) * LONGER, look[1] + (eye[1] - look[1]) * LONGER, look[2] + (eye[2] - look[2]) * LONGER],
});

/**
 * Where each zone is looked at from: all the pizzas of the stand side by side, the oven's window between the two guests at
 * the counter, the cook with room over his head for what he says, the car from in front of its hood, where the pizza box is.
 */
export const CAMS: Record<ZoneId, CamPreset> = {
  menu: {
    wide: alongStand({ eye: [Z.menu.x - 0.2, 2.4, 8.2], look: [Z.menu.x, 1.42, 3.5], need: [1.12, 0.8] }),
    // a little from the left: that keeps the lamp on its pole out of the picture
    tall: { eye: [Z.menu.x - 0.8, 2.8, 11.2], look: [Z.menu.x, 1.45, 3.5], need: [0.5, 0.4], row: ROW },
    minDist: 2.5, maxDist: 7, minPolar: d2r(45), maxPolar: d2r(85), minAzimuth: -d2r(45), maxAzimuth: d2r(45),
  },
  reactor: {
    wide: { eye: [-1.39, 2.4, 3.9], look: [-2.35, 1.5, -1.8], need: [0.9, 0.8] },
    // from between the two guests
    tall: { eye: [-1.85, 1.95, 2.4], look: [-2.35, 1.45, -1.4], need: [0.5, 0.4] },
    minDist: 2.5, maxDist: 7, minPolar: d2r(50), maxPolar: d2r(85), minAzimuth: -d2r(35), maxAzimuth: d2r(35),
  },
  chef: {
    wide: { eye: [1.2, 2.3, 4.8], look: [0.4, 1.75, -0.9], need: [0.9, 0.8] },
    tall: { eye: [1.1, 2.3, 3.9], look: [0.42, 2.1, -0.9], need: [0.55, 0.36] },
    minDist: 2.5, maxDist: 7, minPolar: d2r(50), maxPolar: d2r(88), minAzimuth: -d2r(35), maxAzimuth: d2r(35),
  },
  datalab: {
    wide: { eye: [-0.8, 2.3, 2.4], look: [3.3, 1.2, -1.0], need: [0.9, 0.8] },
    tall: { eye: [0.4, 2.0, 1.5], look: [3.3, 1.2, -1.2], need: [0.5, 0.4] },
    minDist: 2, maxDist: 6, minPolar: d2r(50), maxPolar: d2r(88), minAzimuth: -d2r(60), maxAzimuth: d2r(20),
  },
  about: {
    wide: { eye: [-2.4, 1.75, 4.7], look: [-3.1, 1.15, 1.7], need: [0.9, 0.8] },
    tall: { eye: [-2.3, 1.7, 4.7], look: [-3.12, 1.1, 1.7], need: [0.5, 0.4] },
    minDist: 2, maxDist: 6, minPolar: d2r(50), maxPolar: d2r(88), minAzimuth: -d2r(40), maxAzimuth: d2r(40),
  },
  delivery: {
    // the car stands nose-out at an angle
    wide: { eye: [-3.3, 2.3, 11.25], look: [-6.7, 0.95, 7.3], need: [1, 0.8] },
    tall: { eye: [-3.3, 2.3, 11.25], look: [-6.45, 1.05, 7.3], need: [0.5, 0.4] },
    minDist: 2.5, maxDist: 8, minPolar: d2r(45), maxPolar: d2r(85), minAzimuth: -d2r(5), maxAzimuth: d2r(85),
  },
};
