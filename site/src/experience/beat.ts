/** So many frames in a row, each within this share of their mean, are a beat. */
const RUN = 24, EVEN = 0.12;
/** Milliseconds between frames: a browser that shows sixty a second or more is below the first, one that is held at about thirty between the two. */
const FREE = 25, SLOWEST = 42;
/** So many short frames in a row, and the browser is free. */
const SHORT = 3;
/** Milliseconds until it is listened to anew: power saving is switched on and off while the page is open. */
const PAUSE = 4000;

/**
 * Listens to the browser's own beat while the scene draws nothing. A browser that saves power (Safari in Low Power Mode,
 * Chrome's Energy Saver) calls for thirty pictures a second whatever is in them, and it does not say so. With nothing to
 * draw there is nothing else that could hold it to so even a beat.
 *
 * It must not be asked while the page is at work: on a screen of sixty a second, work of seventeen to thirty-three
 * milliseconds a frame makes just as even a thirty, and a weak device would be taken for one that saves power.
 *
 * Told a frame's time in milliseconds, it answers with the rate at which the browser is held, with 0 if it is free, and
 * with null as long as it cannot tell. In a free browser that takes four frames.
 */
export function makeBeat() {
  let last = 0, short = 0, run: number[] = [];
  return (now: number): number | null => {
    const took = now - last, first = !last;
    last = now;
    if (first) return null;
    if (took < FREE) { run = []; return ++short >= SHORT ? 0 : null; }
    short = 0;
    if (took > SLOWEST) { run = []; return null; }
    run.push(took);
    const mean = run.reduce((a, b) => a + b, 0) / run.length;
    if (run.some((x) => Math.abs(x / mean - 1) > EVEN)) run = [took];
    return run.length >= RUN ? 1000 / mean : null;
  };
}

/** Listens until it can tell, says what it heard, and after a pause listens again. Answers with the way to stop. */
export function listen(tell: (held: number) => void): () => void {
  let id = 0, wait = 0;
  const begin = () => {
    const beat = makeBeat();
    id = requestAnimationFrame(function next(now) {
      const held = beat(now);
      if (held === null) { id = requestAnimationFrame(next); return; }
      tell(held);
      wait = window.setTimeout(begin, PAUSE);
    });
  };
  begin();
  return () => { cancelAnimationFrame(id); clearTimeout(wait); };
}
