/**
 * The cook's round, in seconds: roll the dough out, toss it, dress it, fling it into the reactor
 * oven, wait while it bakes, and catch the eye of whoever is at the counter when it lands there.
 */
export const ROLL = 5, TOSS = 9.4, TOP = 12.4, THROW = 12.8, IN = 14, BAKED = 18.4, LAND = 19.6, ROUND = 26;

/** 0 before `a`, 1 after `b`, and gently from one to the other. */
export const ease = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** His arm, in his own frame (y up, z to the front): the shoulder, and from there to the elbow and on to the fingers. See scripts/hall/robot.py. */
const SHOULDER = { y: 1.35, z: 0.1 }, UPPER = 0.47, FORE = 0.53;
/** The board he works on: its top, and how far in front of him the dough lies. */
export const BOARD = { y: 1.022, z: 0.97 };
/** The rolling pin's radius, and where it lies while it is not needed. */
export const PIN = { r: 0.042, away: 1.185 };

/** How far the two joints of an arm turn to bring the hand to a height and a distance. */
export function reach(y: number, z: number): [number, number] {
  const dy = y - SHOULDER.y, dz = z - SHOULDER.z;
  const far = Math.min(UPPER + FORE - 0.006, Math.max(0.12, Math.hypot(dy, dz)));
  const bend = Math.acos((far * far - UPPER * UPPER - FORE * FORE) / (2 * UPPER * FORE));
  return [Math.atan2(-dz, -dy) + Math.atan2(FORE * Math.sin(bend), UPPER + FORE * Math.cos(bend)), -bend];
}

/** Where a hand is: how high, how far in front, and how far it leans in over the board. */
export type Hand = [y: number, z: number, lean: number];
const AT_EASE: Hand = [0.76, 0.47, 0];

/** The dough while it is being rolled out: how much of its width it has, and how many times its last height. */
export function dough(c: number) {
  const k = ease(0.2, ROLL, c);
  return { wide: 0.45 + 0.55 * k, flat: 2.6 - 1.6 * k };
}
/** How high the pin runs over it. */
const onDough = (c: number) => BOARD.y + 0.04 * dough(c).flat + PIN.r - 0.008;

/** Which of the three throws the dough is in, and how high up it is: 0 in his hands, 1 at the top. */
export function toss(c: number) {
  const k = ((c - ROLL) / (TOSS - ROLL)) * 3;
  return { k: k - Math.floor(k), up: Math.abs(Math.sin(k * Math.PI)) };
}

/** Both hands, `c` seconds into the round: the left one first. */
export function hands(c: number): [Hand, Hand] {
  if (c < ROLL - 0.3) {
    // the pin goes back and forth over the dough, and the hands with it
    const at: Hand = [onDough(c), BOARD.z - 0.015 + Math.sin(c * 3.4) * 0.075, 0];
    return [at, at];
  }
  if (c < TOSS) {
    // three throws: the hands go up under the dough, and are back in time to catch it
    const { k } = toss(Math.max(c, ROLL));
    const push = Math.sin(Math.PI * Math.min(1, k / 0.5));
    const at: Hand = [1.05 + push * 0.3, 0.86 - push * 0.06, 0.16];
    return [at, at];
  }
  if (c < TOP) {
    // sauce with one hand, the rest with the other
    const stir = (c - TOSS) * 5.2;
    return [
      [1.2 + Math.sin(stir * 1.7) * 0.03, BOARD.z - 0.07 + Math.cos(stir) * 0.07, 0.36 + Math.sin(stir) * 0.09],
      [1.24 + Math.abs(Math.sin(c * 9)) * 0.05, BOARD.z - 0.05 + Math.sin(c * 2.3) * 0.08, 0.34 + Math.cos(c * 2.9) * 0.08],
    ];
  }
  if (c < IN) {
    // he takes it by the rim, swings back, and lets go
    const back = ease(TOP, THROW, c), go = ease(THROW, THROW + 0.24, c), rest = ease(THROW + 0.55, IN, c);
    const y = 1.07 + 0.05 * back + 0.42 * go, z = BOARD.z - 0.05 - 0.2 * back + 0.27 * go;
    const at: Hand = [y + (AT_EASE[0] - y) * rest, z + (AT_EASE[1] - z) * rest, 0.18 * (1 - rest)];
    return [at, at];
  }
  if (c < BAKED) {
    // waiting on the oven: a hand drums on the board
    const down = ease(IN, IN + 0.5, c);
    const tap = 1.052 + Math.max(0, Math.sin(c * 9)) * 0.035;
    return [AT_EASE, [AT_EASE[0] + (tap - AT_EASE[0]) * down, AT_EASE[1] + (0.84 - AT_EASE[1]) * down, 0.1 * down]];
  }
  // both up as it comes out; then one goes on waving to the guest it is for
  const up = ease(BAKED, BAKED + 0.4, c) * (1 - ease(LAND, LAND + 0.8, c));
  const wave = ease(LAND + 0.5, LAND + 1.1, c) * (1 - ease(LAND + 3, LAND + 3.7, c));
  const next = ease(ROUND - 0.9, ROUND - 0.1, c);
  const mix = (up: number, wave: number): Hand => {
    let [y, z, lean] = AT_EASE;
    y += (1.78 - y) * up; z += (0.62 - z) * up;
    y += (1.8 - y) * wave; z += (0.42 - z) * wave; lean += Math.sin(c * 8.5) * 0.24 * wave;
    y += (onDough(0) - y) * next; z += (BOARD.z - 0.015 - z) * next;
    return [y, z, lean];
  };
  return [mix(up, 0), mix(up, wave)];
}
