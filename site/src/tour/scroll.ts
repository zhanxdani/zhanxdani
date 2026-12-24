import { STOPS } from './stops';
import { jump, tour } from './tour';

/**
 * The scrolling of the tour. A browser scrolls by the pixel, a tour goes by stops: once the wheel or the finger has come
 * to rest, the scroll goes on to the stop that it was on its way to. Phones have a way of their own for that, which
 * tour.css asks for: there a flick of the finger leads one stop on, however strong it was.
 */
const LAST = STOPS.length - 1;
/** Milliseconds of rest after which a scroll counts as over, and how much of a step it has to have come to be meant. */
const REST = 150, MEANT = 0.06;

export const within = (i: number) => Math.min(LAST, Math.max(0, i));

export function makeScroll(box: HTMLElement, calm: boolean, onHand: (e: Event) => void) {
  const step = () => (box.scrollHeight - box.clientHeight) / LAST;
  let flight = 0, timer = 0, held = false, last = 0, way = 1, aim = Math.round(tour.to);

  const halt = () => { cancelAnimationFrame(flight); flight = 0; box.style.scrollSnapType = ''; };
  const put = (i: number) => { box.scrollTop = last = i * step(); };
  /** On to a stop, in so many milliseconds. */
  const glide = (i: number, ms: number) => {
    halt();
    window.clearTimeout(timer);
    aim = i;
    const from = box.scrollTop, by = i * step() - from, since = performance.now();
    if (calm || Math.abs(by) < 1) { put(i); return; }
    // else a browser that snaps would snap back on every frame
    box.style.scrollSnapType = 'none';
    const frame = () => {
      const k = Math.min(1, (performance.now() - since) / ms);
      box.scrollTop = from + by * (k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k));
      flight = requestAnimationFrame(frame);
      if (k === 1) halt();
    };
    flight = requestAnimationFrame(frame);
  };
  const settle = () => {
    if (flight || held) return;
    const at = box.scrollTop / step(), near = Math.round(at);
    const next = within(Math.abs(at - near) < MEANT ? near : way > 0 ? Math.ceil(at) : Math.floor(at));
    glide(next, 380 + 320 * Math.abs(next - at));
  };
  const soon = () => { window.clearTimeout(timer); timer = window.setTimeout(settle, REST); };

  const onScroll = (e: Event) => {
    const top = box.scrollTop;
    // (Safari scrolls on past the ends, and comes back)
    tour.to = within(top / step());
    if (flight) return;
    if (held) onHand(e);
    if (Math.abs(top - last) > 0.5) way = Math.sign(top - last);
    last = top;
    aim = Math.round(tour.to);
    soon();
  };
  // (a turn too small to scroll anything, the last breath of a trackpad's, stops a glide all the same: so it goes on after that)
  const onWheel = (e: WheelEvent) => { if (!e.ctrlKey) { halt(); last = box.scrollTop; onHand(e); soon(); } };
  const onTouch = (e: TouchEvent) => { held = true; halt(); last = box.scrollTop; onHand(e); };
  const onLift = (e: TouchEvent) => { held = e.touches.length > 0; soon(); };
  box.addEventListener('scroll', onScroll, { passive: true });
  box.addEventListener('wheel', onWheel, { passive: true });
  box.addEventListener('touchstart', onTouch, { passive: true });
  box.addEventListener('touchend', onLift);
  box.addEventListener('touchcancel', onLift);

  return {
    glide,
    /** The stop that it is at, or on its way to. */
    aim: () => aim,
    /** To the next stop along the road, or in one leap to one further off. */
    go(i: number) {
      if (!calm && Math.abs(i - aim) <= 1) { glide(i, 700); return; }
      halt();
      aim = i;
      jump(i);
      put(i);
    },
    /** By hand, somewhere between two stops. */
    drag(at: number) { halt(); held = true; box.style.scrollSnapType = 'none'; put(at); },
    drop() { held = false; settle(); },
    /** The window has another shape: the same stop is somewhere else in the scroll now. */
    keep() { if (!flight && !held) put(aim); },
    end() {
      halt();
      window.clearTimeout(timer);
      box.removeEventListener('scroll', onScroll);
      box.removeEventListener('wheel', onWheel);
      box.removeEventListener('touchstart', onTouch);
      box.removeEventListener('touchend', onLift);
      box.removeEventListener('touchcancel', onLift);
    },
  };
}
export type Scroll = ReturnType<typeof makeScroll>;
