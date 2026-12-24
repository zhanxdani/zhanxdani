import { products } from '../content';
import type { Rect } from './useCanvas';

/** A sheet on the table. Like a frame in a design tool it has a name, a place and a size; `turn` is how askew it lies, in degrees. */
export type Frame = Rect & { id: string; label: string; turn: number; box?: boolean };
/** Something that lies between the sheets, a picture from scripts/table/things.py. */
export type Thing = Rect & { id: string; label: string; turn: number };

export const BOX = 400;
/** Nothing on a real table lies in a row as if by ruler: how far each box is off its line, and how askew. */
const OFF = [0, 22, -10, 26, 4, 18, -6], TURN = [-1.5, 1, -0.8, 1.6, -1.2, 0.9, -1.4];

export type Layout = {
  narrow: boolean;
  W: number; H: number;
  frames: Frame[];
  things: Thing[];
  /** The cloth the boxes stand on, and as many of the boxes as one looks at together. */
  runner: { y: number; h: number };
  row: Rect;
  /** The strip that says what is in the boxes, and where on the table there is room to point at it. */
  shout: { x: number; y: number };
  aside: { x: number; y: number };
};

const thing = (id: string, label: string, x: number, y: number, w: number, h: number, turn = 0): Thing => ({ id, label, x, y, w, h, turn });
const boxes = (x: number, y: number, step: number): Frame[] => products.map((p, i) => ({ id: p.id, label: p.name, x: x + i * step, y: y + OFF[i % 7], w: BOX, h: BOX, turn: TURN[i % 7], box: true }));

/**
 * The table on a wide screen. It has the shape of what a laptop leaves free beside the list, so that as a whole it fills it.
 * One reads it like a page, from the upper left; the way into the 3D lies where the reading ends.
 */
function wide(viewer: boolean): Layout {
  const n = products.length, step = n > 5 ? 440 : 520;
  const W = Math.max(3240, 236 + n * step + 404), H = 2220, over = W - 3240;
  // fewer than five boxes stand in the middle of their cloth
  const first = 236 + (Math.max(0, 5 - n) * step) / 2;
  return {
    narrow: false, W, H,
    frames: [
      { id: 'placemat', label: 'Who is cooking', x: 236, y: 118, w: 800, h: 570, turn: -0.7 },
      { id: 'tickets', label: 'Order tickets', x: 1190, y: 128, w: 900, h: 262, turn: 0 },
      { id: 'notes', label: 'Kitchen stories', x: 1190, y: 452, w: 900, h: 250, turn: 0 },
      ...boxes(first, 944, step),
      { id: 'menu', label: 'Stack', x: 150, y: 1484, w: 430, h: 604, turn: -1.2 },
      { id: 'check', label: 'How I work with AI', x: 642, y: 1506, w: 430, h: 600, turn: 1.1 },
      { id: 'receipt', label: 'Experience', x: 1132, y: 1462, w: 474, h: 680, turn: -0.8 },
      { id: 'datalab', label: 'Data Lab', x: 1668, y: 1494, w: 484, h: 610, turn: 0.9 },
      { id: 'napkin', label: 'Contact', x: 2208 + over, y: 158, w: 430, h: 430, turn: 2.6 },
      ...(viewer ? [{ id: 'viewer', label: 'The diner in 3D', x: 2220 + over / 2, y: 1480, w: 520, h: 600, turn: 0 }] : []),
    ],
    things: [
      thing('fork', 'Fork', 112, 190, 112, 426), thing('knife', 'Knife', 1046, 172, 112, 472),
      thing('phone', 'Phone', 2712 + over, 182, 432, 432, -4),
      thing('greens', 'Basil', 1700, 706, 180, 132, 12),
      thing('caddy', 'Sauces', 2792 + over, 836, 384, 252, -3), thing('cola', 'Cola', 2806 + over, 1118, 204, 204), thing('cutter', 'Pizza cutter', 3030 + over, 1056, 156, 360, 24),
      ...(viewer ? [] : [thing('postcard', 'Postcard', 2224, 1560, 520, 392, 4)]),
      thing('plate', 'Lunch', 2786 + over, 1448, 396, 396), thing('coffee', 'Coffee', 2890 + over, 1872, 246, 246),
    ],
    runner: { y: 806, h: 584 },
    row: { x: first - 40, y: 740, w: (n - 1) * step + BOX + 80, h: 660 },
    shout: { x: 236, y: 764 }, aside: { x: 1196, y: 712 },
  };
}

/** The table on a phone: no sheet is wider than the screen can show with its text at reading size. */
function narrow(viewer: boolean): Layout {
  const n = products.length, step = 450;
  const W = Math.max(2740, 70 + n * step + 60), H = 2420;
  return {
    narrow: true, W, H,
    frames: [
      { id: 'placemat', label: 'Who is cooking', x: 70, y: 110, w: 460, h: 690, turn: 0 },
      { id: 'tickets', label: 'Order tickets', x: 620, y: 126, w: 460, h: 560, turn: 0 },
      { id: 'notes', label: 'Kitchen stories', x: 1170, y: 126, w: 460, h: 540, turn: 0 },
      ...boxes(70, 1040, step),
      { id: 'menu', label: 'Stack', x: 70, y: 1600, w: 450, h: 604, turn: -0.6 },
      { id: 'check', label: 'How I work with AI', x: 600, y: 1610, w: 440, h: 600, turn: 0.8 },
      { id: 'receipt', label: 'Experience', x: 1120, y: 1590, w: 440, h: 704, turn: -0.6 },
      { id: 'datalab', label: 'Data Lab', x: 1640, y: 1600, w: 470, h: 610, turn: 0.6 },
      { id: 'napkin', label: 'Contact', x: 1730, y: 140, w: 420, h: 430, turn: 2 },
      ...(viewer ? [{ id: 'viewer', label: 'The diner in 3D', x: 2190, y: 1600, w: 480, h: 600, turn: 0 }] : []),
    ],
    things: [thing('phone', 'Phone', 2220, 150, 432, 432, -4), ...(viewer ? [] : [thing('postcard', 'Postcard', 2180, 1680, 500, 377, 4)])],
    runner: { y: 890, h: 600 },
    row: { x: 50, y: 890, w: (Math.min(n, 2) - 1) * step + BOX + 40, h: 600 },
    shout: { x: 70, y: 916 }, aside: { x: 150, y: 1424 },
  };
}

export const layOut = (phone: boolean, viewer: boolean) => (phone ? narrow(viewer) : wide(viewer));
