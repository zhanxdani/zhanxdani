import type { ZoneId } from '../content';
import { bayX, flagship } from '../scene/seat/counter';

/**
 * The stops of the one-minute tour, in the order of a résumé: who, what came of it, the products, one of them from
 * the inside, what they are made with, how, the data side, where it was learned, and how to get in touch. The day goes
 * by on the way: it sets out in the golden hour and ends after dark.
 */
type Vec = [number, number, number];

/**
 * Where a stop is seen from. `need` is how much of the picture has to be free of the card and of the road for all that
 * matters to be seen from there, across and up, as shares of the picture's height: with less room than that the eyes step back.
 */
export type View = { eye: Vec; look: Vec; need: [across: number, up: number]; /** What the way here leads through. */ via?: Vec[] };

export type StopId = 'sign' | 'front' | 'stand' | 'world' | 'oven' | 'cook' | 'lab' | 'tv' | 'contact';
export type Stop = {
  id: StopId;
  /** The hour there (scene/daylight.ts). */
  hour: number;
  /** The zone whose things are at work while the visitor looks. */
  zone: ZoneId | null;
  /** Which side of a wide picture its card lies on. */
  side: 'left' | 'right';
  wide: View;
  /** For an upright phone, where the card lies across the foot of the picture. */
  tall: View;
};

/** Where the pizza lies that opens: that depends on how many products there are. */
const PIE = bayX(flagship);

export const STOPS: Stop[] = [
  {
    id: 'sign', hour: 0.03, zone: null, side: 'left',
    wide: { eye: [1.5, 3.6, 11.5], look: [0.4, 4.6, 3.5], need: [1.14, 0.8] },
    tall: { eye: [0.9, 3.4, 13], look: [0.4, 4.3, 3.5], need: [0.63, 0.5] },
  },
  {
    id: 'front', hour: 0.05, zone: null, side: 'right',
    wide: { eye: [-2.6, 2.2, 10.4], look: [-0.4, 1.7, 0], need: [1, 0.7] },
    tall: { eye: [-1.6, 2.2, 10.2], look: [-0.3, 1.7, 0], need: [0.5, 0.5] },
  },
  {
    id: 'stand', hour: 0.1, zone: 'menu', side: 'left',
    wide: { eye: [4.9, 2.15, 7], look: [5.4, 1.42, 3.5], need: [1.25, 0.8] },
    tall: { eye: [5.4, 2.5, 9.4], look: [5.4, 1.5, 3.5], need: [0.5, 0.5] },
  },
  {
    id: 'world', hour: 0.16, zone: 'menu', side: 'right',
    wide: { eye: [PIE + 0.12, 1.93, 4.62], look: [PIE, 1.49, 3.74], need: [1.05, 0.8] },
    tall: { eye: [PIE + 0.09, 2.15, 4.95], look: [PIE, 1.45, 3.74], need: [0.5, 0.5] },
  },
  {
    id: 'oven', hour: 0.2, zone: 'reactor', side: 'left',
    // over the counter, straight before the mouth: only from there is the core to be seen. The way there goes over the stool that stays empty
    wide: { eye: [-2, 1.92, 0.6], look: [-2.5, 1.5, -1.8], need: [0.9, 0.85], via: [[1.8, 2.1, 5.2], [0, 2.05, 2.7], [-0.5, 2.05, 1]] },
    tall: { eye: [-2.1, 1.83, 0.05], look: [-2.5, 1.5, -1.8], need: [0.62, 0.5], via: [[1.8, 2.1, 5.2], [0, 2.05, 2.7], [-0.5, 2.05, 1]] },
  },
  {
    id: 'cook', hour: 0.24, zone: 'chef', side: 'right',
    wide: { eye: [0.95, 1.85, 2.1], look: [0.4, 1.5, -0.9], need: [1.1, 0.9], via: [[-0.6, 1.98, 0.8]] },
    tall: { eye: [0.8, 1.9, 2.4], look: [0.4, 1.5, -0.9], need: [0.5, 0.5], via: [[-0.6, 1.98, 0.8]] },
  },
  {
    id: 'lab', hour: 0.27, zone: 'datalab', side: 'left',
    wide: { eye: [0.8, 2, 1.6], look: [3.4, 1.15, -1.2], need: [1, 0.75] },
    tall: { eye: [0.4, 2, 1.5], look: [3.3, 1.2, -1.2], need: [0.5, 0.5] },
  },
  {
    id: 'tv', hour: 0.36, zone: 'about', side: 'right',
    wide: { eye: [-2.05, 1.55, 4.15], look: [-3.12, 1.14, 1.7], need: [1, 0.8], via: [[0.2, 1.9, 4.6]] },
    tall: { eye: [-2.6, 1.6, 4.4], look: [-3.15, 1.1, 1.7], need: [0.5, 0.5], via: [[0.2, 1.9, 4.6]] },
  },
  {
    id: 'contact', hour: 0.5, zone: 'delivery', side: 'left',
    wide: { eye: [-9.6, 1.7, 12.2], look: [-5.4, 1.7, 5], need: [1.1, 0.7], via: [[-4.4, 1.9, 8.6]] },
    tall: { eye: [-8.6, 2.3, 14.2], look: [-5.4, 1.9, 5.2], need: [0.62, 0.6], via: [[-4.4, 1.9, 8.6]] },
  },
];
