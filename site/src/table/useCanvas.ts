import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { stir } from '../lib/calm';

export type Rect = { x: number; y: number; w: number; h: number };
export type View = { x: number; y: number; k: number };
export type Size = { w: number; h: number };

const MIN_K = 0.1;
const MAX_K = 2.5;
/** In milliseconds: how a plane that was given a push slows down, how closely it follows a wheel, a key or a button, and how long after its last move it counts as at rest. */
const COAST = 325, FOLLOW = 55, REST = 160;
/** How fast the hand went is taken from its last so many milliseconds; slower than this many dots in one of them, it has only been put down. */
const PACE = 90, PUSH = 0.12;
/** The last so many dots of its way it creeps, and looks as if it stood: whoever presses then means what lies there. */
const CREEP = 24;
/** A mouse wheel goes in steps of about this many dots or more. A finger on a touchpad never begins with so much. */
const NOTCH = 50;
/** A thumb turns about its root, and two fingers on a touchpad do not go quite straight either. Up to the first of these slants the table keeps to a straight line; it leaves it at the second. */
const STRAIGHT = 0.4, ASLANT = 0.7;
/** Which way a finger goes is taken from its last so many dots. */
const BEND = 24;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The view with `e` of the way from `a` to `b` done. The zoom is eased in log space, so that the way feels even at any scale, and what `b` shows is made for in a straight line. */
function along(a: View, b: View, e: number): View {
  const k = a.k * (b.k / a.k) ** e, u = Math.abs(b.k / a.k - 1) < 1e-4 ? e : (k - a.k) / (b.k - a.k);
  return { k, x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

/** The same on a flight: over a long way it rises a little, so that one sees where it goes. */
function between(a: View, b: View, e: number, { w, h }: Size): View {
  const { k, x, y } = along(a, b, e);
  const far = Math.hypot(((w / 2 - b.x) / b.k - (w / 2 - a.x) / a.k) / w, ((h / 2 - b.y) / b.k - (h / 2 - a.y) / a.k) / h) * Math.min(a.k, b.k);
  const rise = 1 - Math.min(0.55, Math.max(0, far - 0.6) * 0.3) * Math.sin(Math.PI * e);
  return { k: k * rise, x: w / 2 - (w / 2 - x) * rise, y: h / 2 - (h / 2 - y) * rise };
}

/** The view at another scale, with the point (cx, cy) of the window staying where it is. */
const zoomed = (v: View, cx: number, cy: number, factor: number): View => {
  const k = clamp(v.k * factor, MIN_K, MAX_K);
  return { k, x: cx - (cx - v.x) * (k / v.k), y: cy - (cy - v.y) * (k / v.k) };
};

/** The view moved by (dx, dy), but no farther than to where an edge of the plane is in the middle of the window, or than it was already. */
const panned = (v: View, dx: number, dy: number, { w, h }: Size, plane: Size): View => {
  const to = (at: number, by: number, middle: number, length: number) => clamp(at + by, Math.min(at, middle - length * v.k), Math.max(at, middle));
  return { k: v.k, x: to(v.x, dx, w / 2, plane.w), y: to(v.y, dy, h / 2, plane.h) };
};

/** Leaves out of a finger's way what strays to the side as long as it goes up, down or across, as a page that is scrolled does. */
function straightener() {
  let ax = 0, ay = 0, line: 'x' | 'y' | null = null;
  return {
    begin() { ax = ay = 0; line = null; },
    straight(dx: number, dy: number): [dx: number, dy: number] {
      const fade = Math.exp(-Math.hypot(dx, dy) / BEND);
      ax = ax * fade + Math.abs(dx); ay = ay * fade + Math.abs(dy);
      if (ax < ay * STRAIGHT) line = 'y';
      else if (ay < ax * STRAIGHT) line = 'x';
      else if (line === 'y' ? ax > ay * ASLANT : ay > ax * ASLANT) line = null;
      return [line === 'y' ? 0 : dx, line === 'x' ? 0 : dy];
    },
  };
}

export type Flight = { /** Never closer than this. */ maxK?: number; instant?: boolean; ms?: number };

/**
 * A pannable, zoomable plane, the way a design tool has one: drag to move, wheel to pan,
 * ctrl/⌘ + wheel or a pinch to zoom. The view is written straight to the DOM, so moving
 * around never re-renders what lies on the plane, and once a frame, however much comes in.
 * `onView` hears of every view, and of the one it comes to rest at once more; `onHand` of every move the visitor makes himself.
 */
export function useCanvas({ plane, onView, onHand }: { plane: Size; onView: (v: View, size: Size, moving: boolean) => void; onHand: () => void }) {
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  /** Where a wheel, a key or a button has sent the plane, as long as it is on its way there. */
  const aim = useRef<View | null>(null);
  /** How many dots the plane still goes by itself after a push. */
  const coasting = useRef(0);
  /** A hand has hold of the plane. */
  const pulling = useRef(false);
  /** The scale has changed since the plane last stood still. */
  const zooming = useRef(false);
  const anim = useRef(0), due = useRef(0), rest = useRef(0), drawn = useRef(1);
  /** The window as it was when the plane was drawn last. */
  const within = useRef<Size>({ w: 0, h: 0 });
  const dragged = useRef(false);
  const report = useRef({ plane, onView, onHand });
  useLayoutEffect(() => { report.current = { plane, onView, onHand }; });

  const write = useCallback((moving: boolean) => {
    cancelAnimationFrame(due.current);
    due.current = 0;
    const el = world.current, vp = viewport.current, v = view.current;
    if (!el || !vp) return;
    // (asked before anything is written: asked afterwards, the browser would have to work out the page in between)
    const size = within.current = { w: vp.clientWidth, h: vp.clientHeight };
    // as long as it moves, the browser pushes and stretches the picture it has of the table; without being told so, it would
    // draw all of it anew whenever it takes the place for a new fraction of a dot. Once it stands, the text is drawn sharp
    el.classList.toggle('moving', moving);
    // (behind the diner there is nothing to be seen of it: it is drawn when it comes back)
    if (!size.w) return;
    zooming.current = moving && (zooming.current || v.k !== drawn.current);
    drawn.current = v.k;
    // and moved by whole dots of the screen, the picture stays sharp on the way too
    const dot = window.devicePixelRatio || 1, whole = (n: number) => Math.round(n * dot) / dot;
    const at = zooming.current ? v : { k: v.k, x: whole(v.x), y: whole(v.y) };
    el.style.transform = `translate3d(${at.x}px, ${at.y}px, 0) scale(${at.k})`;
    report.current.onView(at, size, moving);
  }, []);

  /** Shows a view now. */
  const apply = useCallback((v: View, moving = true) => {
    view.current = v;
    window.clearTimeout(rest.current);
    if (moving) { stir(); rest.current = window.setTimeout(() => write(false), REST); }
    write(moving);
  }, [write]);

  /** Shows it with the next frame: a hand may tell of itself more often than that. */
  const put = useCallback((v: View) => {
    view.current = v;
    stir();
    if (!due.current) due.current = requestAnimationFrame(() => apply(view.current));
  }, [apply]);

  /** Whatever moves by itself stops. */
  const halt = useCallback(() => {
    cancelAnimationFrame(anim.current);
    aim.current = null;
    coasting.current = 0;
  }, []);

  /** Goes to a view at once, yet not in one jump: the steps of a wheel, a key or a button run into one movement. */
  const follow = useCallback((to: View) => {
    const under = !!aim.current;
    if (!under) halt();
    // (a hand that has hold of it would be pulled at from two sides)
    if (still() || pulling.current) { apply(to); return; }
    aim.current = to;
    if (under) return;
    // (as if it had been told a frame ago, so that something happens with this one)
    let last = performance.now() - 16;
    const step = (now: number) => {
      const goal = aim.current!, v = view.current;
      const there = Math.abs(goal.x - v.x) < 0.5 && Math.abs(goal.y - v.y) < 0.5 && Math.abs(goal.k / v.k - 1) < 5e-4;
      apply(there ? goal : along(v, goal, 1 - Math.exp(-Math.max(0, now - last) / FOLLOW)));
      last = now;
      if (there) aim.current = null; else anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [apply, halt]);

  /** The view a wheel, a key or a button starts from: two presses in a row go twice as far. */
  const next = useCallback(() => aim.current ?? view.current, []);

  /**
   * The hand lets go of the plane, which went at (vx, vy) dots a millisecond: it goes on by itself and slows down. It comes
   * to rest where the middle of the window still has the table under it, so that nobody loses it.
   */
  const coast = useCallback((vx: number, vy: number) => {
    halt();
    const vp = viewport.current, from = view.current, { plane } = report.current;
    if (!vp) return;
    const calmly = still(), way = (x0: number, v: number, middle: number, length: number) => {
      const run = calmly ? 0 : v * COAST, x1 = clamp(x0 + run, middle - length * from.k, middle), d = x1 - x0;
      // stopped short by the edge, it brakes harder instead of setting off slower than the hand went
      return { x1, d, ms: d * run > 0 ? Math.max(60, COAST * Math.min(1, d / run)) : 110 };
    };
    const x = way(from.x, vx, vp.clientWidth / 2, plane.w), y = way(from.y, vy, vp.clientHeight / 2, plane.h);
    if (Math.hypot(x.d, y.d) < 1) return;
    if (calmly) { apply({ k: from.k, x: x.x1, y: y.x1 }); return; }
    coasting.current = Math.hypot(x.d, y.d);
    const t0 = performance.now();
    const step = (now: number) => {
      const t = Math.max(0, now - t0), dx = x.d * Math.exp(-t / x.ms), dy = y.d * Math.exp(-t / y.ms), more = Math.hypot(dx, dy), there = more < 0.5;
      apply({ k: from.k, x: x.x1 - (there ? 0 : dx), y: y.x1 - (there ? 0 : dy) });
      coasting.current = there ? 0 : more;
      if (!there) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [apply, halt]);

  const zoomBy = useCallback((factor: number) => {
    const vp = viewport.current;
    if (vp) follow(zoomed(next(), vp.clientWidth / 2, vp.clientHeight / 2, factor));
  }, [follow, next]);

  const panBy = useCallback((dx: number, dy: number) => {
    const vp = viewport.current;
    if (vp) follow(panned(next(), dx, dy, { w: vp.clientWidth, h: vp.clientHeight }, report.current.plane));
  }, [follow, next]);

  /** Glide until `r` fills the view. */
  const flyTo = useCallback((r: Rect, { maxK = 1, instant = false, ms = 520 }: Flight = {}) => {
    const vp = viewport.current;
    if (!vp?.clientWidth) return;
    const size = { w: vp.clientWidth, h: vp.clientHeight };
    // the layer list takes the left edge of a wide screen and the bottom edge of a phone; the bar goes across the top
    const phone = size.w <= 760, pad = phone ? 12 : 22, top = 50, left = phone ? 0 : 218, bottom = phone ? 56 : 0;
    const w = size.w - left - pad * 2, h = size.h - top - bottom - pad * 2;
    const k = clamp(Math.min(w / r.w, h / r.h, maxK), MIN_K, Math.max(MAX_K, maxK));
    const to = { k, x: left + pad + (w - r.w * k) / 2 - r.x * k, y: top + pad + (h - r.h * k) / 2 - r.y * k };
    halt();
    if (instant || still()) { apply(to, false); return; }
    const from = view.current, t0 = performance.now();
    const step = (now: number) => {
      const t = clamp((now - t0) / ms, 0, 1);
      // a short glide sets off at once, because somebody pressed; a long one starts and ends softly
      const e = ms > 800 ? t * t * t * (t * (t * 6 - 15) + 10) : 1 - (1 - t) ** 3;
      apply(t < 1 ? between(from, to, e, size) : to);
      if (t < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [apply, halt]);

  /** Back to a view one had before. */
  const jump = useCallback((v: View) => {
    halt();
    apply(v, false);
  }, [apply, halt]);

  /** Centre the view on a point of the plane, keeping the zoom. */
  const centerOn = useCallback((wx: number, wy: number) => {
    const vp = viewport.current, { k } = next();
    if (vp) follow({ k, x: vp.clientWidth / 2 - wx * k, y: vp.clientHeight / 2 - wy * k });
  }, [follow, next]);

  useEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    const pts = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0 }, box = { x: 0, y: 0, w: 0, h: 0 };
    let pinch = 0;
    /** How far the hand has pulled the table, and when. */
    let trail: [t: number, x: number, y: number][] = [], way = { x: 0, y: 0 };
    const finger = straightener();
    let turned = -Infinity, notched = false;
    const local = (e: { clientX: number; clientY: number }) => ({ x: e.clientX - box.x, y: e.clientY - box.y });
    const measure = () => { const b = vp.getBoundingClientRect(); box = { x: b.left, y: b.top, w: b.width, h: b.height }; };

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        if (e.button) return;
        // what lies loose is taken by itself, off a table that stands
        if ((e.target as Element).closest('[data-loose]')) { halt(); dragged.current = false; return; }
      }
      if (!pts.size) measure();
      pts.set(e.pointerId, local(e));
      stir();
      trail = [];
      if (pts.size === 1) {
        start = local(e);
        way = { x: 0, y: 0 };
        finger.begin();
        pulling.current = false;
        // a hand on a table that is still going catches it, and presses nothing
        dragged.current = coasting.current > CREEP;
        if (coasting.current) halt();
      }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        dragged.current = pulling.current = true;
        halt();
        report.current.onHand();
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      // (it was let go of where the table does not hear of it)
      if (e.pointerType === 'mouse' && !e.buttons) { up(e); return; }
      const p = local(e), v = view.current;
      if (pts.size === 1) {
        let dx = p.x - prev.x, dy = p.y - prev.y;
        if (!pulling.current) {
          const mouse = e.pointerType === 'mouse', slop = mouse ? 4 : 6, far = Math.hypot(p.x - start.x, p.y - start.y);
          if (far < slop) return;
          dragged.current = pulling.current = true;
          vp.setPointerCapture(e.pointerId);
          vp.classList.add('grabbing');
          halt();
          report.current.onHand();
          // a pointer keeps hold of the very spot it took; under a finger the way that told a pull from a press is left out, or the table would jump
          const all = mouse ? 1 : 1 - slop / far;
          dx *= all; dy *= all;
        }
        if (e.pointerType === 'touch') [dx, dy] = finger.straight(dx, dy);
        put({ k: v.k, x: v.x + dx, y: v.y + dy });
        pts.set(e.pointerId, p);
        way = { x: way.x + dx, y: way.y + dy };
        trail.push([e.timeStamp, way.x, way.y]);
      } else if (pts.size === 2) {
        pts.set(e.pointerId, p);
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        // the pinch pans with the moving finger and zooms about the midpoint
        const there = { k: v.k, x: v.x + (p.x - prev.x) / 2, y: v.y + (p.y - prev.y) / 2 };
        put(pinch > 0 ? zoomed(there, (a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch) : there);
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      if (!pts.delete(e.pointerId) || pts.size) { trail = []; finger.begin(); return; }
      vp.classList.remove('grabbing');
      if (!pulling.current) return;
      pulling.current = false;
      const late = trail.filter(([t]) => e.timeStamp - t < PACE), [t0, x0, y0] = late[0] ?? [0, 0, 0], [, x1, y1] = late[late.length - 1] ?? [0, 0, 0];
      const ms = Math.max(16, e.timeStamp - t0), vx = (x1 - x0) / ms, vy = (y1 - y0) / ms, pushed = e.type === 'pointerup' && Math.hypot(vx, vy) > PUSH;
      coast(pushed ? vx : 0, pushed ? vy : 0);
    };
    // a drag that ends over a button is not a press of that button (one that comes from a key is)
    const click = (e: MouseEvent) => {
      if (dragged.current && e.detail) { e.preventDefault(); e.stopPropagation(); dragged.current = false; }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      report.current.onHand();
      const unit = e.deltaMode ? 30 : 1, zooms = e.ctrlKey || e.metaKey;
      let dx = e.deltaX * unit, dy = e.deltaY * unit;
      // whether it is a wheel that goes in steps shows when it is first turned
      if (e.timeStamp - turned > 150) { notched = !!e.deltaMode || Math.max(Math.abs(dx), Math.abs(dy)) >= NOTCH; measure(); finger.begin(); }
      turned = e.timeStamp;
      // (with shift a wheel goes sideways: a Mac has seen to that already)
      if (e.shiftKey) { dx = dy || dx; dy = 0; }
      if (!notched && !zooms) [dx, dy] = finger.straight(dx, dy);
      const v = notched ? next() : view.current, p = local(e), to = zooms
        ? zoomed(v, p.x, p.y, Math.exp(-(e.deltaMode ? e.deltaY * 0.1 : e.deltaY * 0.0035)))
        : panned(v, -dx, -dy, box, report.current.plane);
      if (notched) follow(to); else { halt(); put(to); }
    };
    // Safari on a Mac has its own way to tell of a pinch on the touchpad, and would magnify the page (on a phone it tells of the fingers as well: see above)
    let grown = 1;
    const gesture = (e: Event) => {
      e.preventDefault();
      if (pts.size) return;
      const g = e as Event & { scale: number; clientX: number; clientY: number };
      if (g.type === 'gesturestart') { measure(); halt(); report.current.onHand(); grown = 1; }
      const p = local(g);
      put(zoomed(view.current, p.x, p.y, g.scale / grown));
      grown = g.scale;
    };
    // a pull may begin on a link or a picture, which the browser would then carry off instead
    const carry = (e: Event) => e.preventDefault();

    // focus moving to something off screen makes the browser scroll the clipped view: turn that into a pan
    const scroll = () => {
      const dx = vp.scrollLeft, dy = vp.scrollTop;
      if (!dx && !dy) return;
      vp.scrollLeft = 0; vp.scrollTop = 0;
      const v = view.current;
      apply({ k: v.k, x: v.x - dx, y: v.y - dy });
    };
    vp.addEventListener('scroll', scroll);
    vp.addEventListener('pointerdown', down);
    vp.addEventListener('pointermove', move);
    vp.addEventListener('pointerup', up);
    vp.addEventListener('pointercancel', up);
    vp.addEventListener('click', click, true);
    vp.addEventListener('wheel', wheel, { passive: false });
    vp.addEventListener('dragstart', carry);
    vp.addEventListener('gesturestart', gesture);
    vp.addEventListener('gesturechange', gesture);
    // in a window of another size, or back from behind the diner, it is drawn anew where it is
    const sized = new ResizeObserver(() => {
      const { w, h } = within.current;
      if (vp.clientWidth !== w || vp.clientHeight !== h) write(!!world.current?.classList.contains('moving'));
    });
    sized.observe(vp);
    return () => {
      sized.disconnect();
      halt();
      cancelAnimationFrame(due.current);
      due.current = 0;
      window.clearTimeout(rest.current);
      vp.removeEventListener('scroll', scroll);
      vp.removeEventListener('pointerdown', down);
      vp.removeEventListener('pointermove', move);
      vp.removeEventListener('pointerup', up);
      vp.removeEventListener('pointercancel', up);
      vp.removeEventListener('click', click, true);
      vp.removeEventListener('wheel', wheel);
      vp.removeEventListener('dragstart', carry);
      vp.removeEventListener('gesturestart', gesture);
      vp.removeEventListener('gesturechange', gesture);
    };
  }, [write, apply, put, halt, follow, next, coast]);

  return { viewport, world, view, zoomBy, panBy, flyTo, centerOn, jump };
}
