import type { ZoneId } from '../content';
import { ROW, Z, alongStand } from '../scene/layout';
import { bayX, flagship } from '../scene/seat/counter';
import type { View as Seen } from '../scene/view';

/**
 * The stops of the one-minute tour, in the order of a résumé: who, what came of it, the products, one of them from
 * the inside, what they are made with, how, the data side, where it was learned, and how to get in touch. The day goes
 * by on the way: it sets out in the golden hour and ends after dark.
 */
type Vec = [number, number, number];

/** Where a stop is seen from, and what the way there leads through. */
export type View = Seen & { via?: Vec[] };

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
    wide: alongStand({ eye: [Z.menu.x - 0.5, 2.15, 7], look: [Z.menu.x, 1.42, 3.5], need: [1.25, 0.8] }),
    // from the left: straight ahead the lamp on its pole would stand before the last of them
    tall: { eye: [Z.menu.x - 1.2, 2.7, 10.6], look: [Z.menu.x, 1.5, 3.5], need: [0.5, 0.5], row: ROW },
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
