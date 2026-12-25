/**
 * Whoever moves the table is not to be kept waiting by what is being built behind it. Every movement is told here, and
 * whatever has a longer piece of work to do asks first, and gets its turn when the table has lain still for a moment.
 */
const MOMENT = 220;
let last = -MOMENT;

/** Somebody is moving the table. */
export const stir = () => { last = performance.now(); };

/** Resolves when nobody is: at once, if nobody has been for a moment. */
export async function calm() {
  for (let more; (more = last + MOMENT - performance.now()) > 0;) await new Promise((ok) => { window.setTimeout(ok, more); });
}

/** Lets everything go first that the page has to do just now. (A timer would take four milliseconds for that every time, however little it is.) */
const { port1, port2 } = new MessageChannel(), queue: ((v?: unknown) => void)[] = [];
port1.onmessage = () => queue.shift()?.();
const turn = (ok: (v?: unknown) => void) => { queue.push(ok); port2.postMessage(0); };

/** Between two pieces of a long work: the page gets its turn, and whoever moves the table goes first. */
export async function breath(ms = 0) {
  await new Promise(ms ? (ok) => { window.setTimeout(ok, ms); } : turn);
  await calm();
}

/** Milliseconds of work at a stretch, before the page gets its turn. */
const STRETCH = 8;
/** A longer work that says by a `yield` where it may be interrupted. */
export type Work<T = void> = Generator<undefined, T>;
/** Does it bit by bit, with a breath in between. */
export async function piecemeal<T>(work: Work<T>): Promise<T> {
  for (let since = -STRETCH; ;) {
    if (performance.now() - since > STRETCH) { await breath(); since = performance.now(); }
    const bit = work.next();
    if (bit.done) return bit.value;
  }
}
/** Does it in one go. */
export function atOnce<T>(work: Work<T>): T {
  for (;;) { const bit = work.next(); if (bit.done) return bit.value; }
}

let line: Promise<unknown> = Promise.resolve();
/** Work that can be done a little later, bit by bit, and one after the other. */
export function inTurn(work: Work) { line = line.then(() => piecemeal(work)).catch(() => {}); }
/** Resolves when all of that is done, what was added meanwhile included. */
export async function through() { for (let seen; seen !== line;) { seen = line; await seen; } }
