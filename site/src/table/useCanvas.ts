import { useCallback, useEffect, useRef } from 'react';

export type Rect = { x: number; y: number; w: number; h: number };
export type View = { x: number; y: number; k: number };
export type Size = { w: number; h: number };

const MIN_K = 0.1;
const MAX_K = 2.5;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The view on its way from `a` to `b`, `e` of it done. It makes straight for what `b` shows; over a long way it rises
 * a little, so that one sees where it goes.
 */
function between(a: View, b: View, e: number, { w, h }: Size): View {
  // zoom is eased in log space so the glide feels even at any scale
  const k = a.k * (b.k / a.k) ** e, u = Math.abs(b.k / a.k - 1) < 0.02 ? e : (k - a.k) / (b.k - a.k);
  const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u;
  const far = Math.hypot(((w / 2 - b.x) / b.k - (w / 2 - a.x) / a.k) / w, ((h / 2 - b.y) / b.k - (h / 2 - a.y) / a.k) / h) * Math.min(a.k, b.k);
  const rise = 1 - Math.min(0.55, Math.max(0, far - 0.6) * 0.3) * Math.sin(Math.PI * e);
  return { k: k * rise, x: w / 2 - (w / 2 - x) * rise, y: h / 2 - (h / 2 - y) * rise };
}

export type Flight = { /** Never closer than this. */ maxK?: number; instant?: boolean; ms?: number };

/**
 * A pannable, zoomable plane, the way a design tool has one: drag to move, wheel to pan,
 * ctrl/⌘ + wheel or a pinch to zoom. The view is written straight to the DOM, so moving
 * around never re-renders what lies on the plane. `onHand` hears of every move the visitor makes himself.
 */
export function useCanvas({ onView, onHand }: { onView: (v: View, size: Size) => void; onHand: () => void }) {
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const anim = useRef(0);
  const calm = useRef(0);
  const dragged = useRef(false);
  const report = useRef({ onView, onHand });
  useEffect(() => { report.current = { onView, onHand }; });

  const apply = useCallback((v: View) => {
    const el = world.current, vp = viewport.current, zoomed = v.k !== view.current.k;
    view.current = v;
    if (!el || !vp) return;
    // while the scale changes the browser stretches the picture it has; once it stands, it draws the text anew and sharp
    if (zoomed) {
      el.classList.add('zooming');
      window.clearTimeout(calm.current);
      calm.current = window.setTimeout(() => el.classList.remove('zooming'), 160);
    }
    el.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.k})`;
    report.current.onView(v, { w: vp.clientWidth, h: vp.clientHeight });
  }, []);

  const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
    cancelAnimationFrame(anim.current);
    const v = view.current;
    const k = clamp(v.k * factor, MIN_K, MAX_K);
    apply({ k, x: cx - (cx - v.x) * (k / v.k), y: cy - (cy - v.y) * (k / v.k) });
  }, [apply]);

  const zoomBy = useCallback((factor: number) => {
    const vp = viewport.current;
    if (vp) zoomAt(vp.clientWidth / 2, vp.clientHeight / 2, factor);
  }, [zoomAt]);

  const panBy = useCallback((dx: number, dy: number) => {
    cancelAnimationFrame(anim.current);
    const v = view.current;
    apply({ k: v.k, x: v.x + dx, y: v.y + dy });
  }, [apply]);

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
    cancelAnimationFrame(anim.current);
    if (instant || still()) { apply(to); return; }
    const from = view.current, t0 = performance.now();
    const step = (now: number) => {
      const t = clamp((now - t0) / ms, 0, 1);
      // a short glide sets off at once, because somebody pressed; a long one starts and ends softly
      const e = ms > 800 ? t * t * t * (t * (t * 6 - 15) + 10) : 1 - (1 - t) ** 3;
      apply(t < 1 ? between(from, to, e, size) : to);
      if (t < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
  }, [apply]);

  /** Back to a view one had before. */
  const jump = useCallback((v: View) => {
    cancelAnimationFrame(anim.current);
    apply(v);
  }, [apply]);

  /** Centre the view on a point of the plane, keeping the zoom. */
  const centerOn = useCallback((wx: number, wy: number) => {
    const vp = viewport.current;
    if (!vp) return;
    cancelAnimationFrame(anim.current);
    const k = view.current.k;
    apply({ k, x: vp.clientWidth / 2 - wx * k, y: vp.clientHeight / 2 - wy * k });
  }, [apply]);

  useEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    const pts = new Map<number, { x: number; y: number }>();
    let start = { x: 0, y: 0 };
    let pinch = 0;
    const local = (e: { clientX: number; clientY: number }) => {
      const b = vp.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && (e.button !== 0 || (e.target as Element).closest('[data-loose]'))) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) { start = local(e); dragged.current = false; }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        dragged.current = true;
        report.current.onHand();
      }
    };
    const move = (e: PointerEvent) => {
      const prev = pts.get(e.pointerId);
      if (!prev) return;
      const p = local(e);
      if (pts.size === 1) {
        if (!dragged.current && Math.hypot(p.x - start.x, p.y - start.y) < 6) return;
        if (!dragged.current) {
          dragged.current = true;
          vp.setPointerCapture(e.pointerId);
          vp.classList.add('grabbing');
          cancelAnimationFrame(anim.current);
          report.current.onHand();
        }
        const v = view.current;
        apply({ k: v.k, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y });
        pts.set(e.pointerId, p);
      } else if (pts.size === 2) {
        pts.set(e.pointerId, p);
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        const v = view.current;
        // the pinch pans with the moving finger and zooms about the midpoint
        apply({ k: v.k, x: v.x + (p.x - prev.x) / 2, y: v.y + (p.y - prev.y) / 2 });
        if (pinch > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch);
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      pts.delete(e.pointerId);
      if (pts.size === 0) vp.classList.remove('grabbing');
    };
    // a drag that ends over a button is not a press of that button (one that comes from a key is)
    const click = (e: MouseEvent) => {
      if (dragged.current && e.detail) { e.preventDefault(); e.stopPropagation(); dragged.current = false; }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      report.current.onHand();
      if (e.ctrlKey || e.metaKey) {
        const p = local(e);
        zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.deltaMode ? 0.1 : 0.0035)));
      } else {
        cancelAnimationFrame(anim.current);
        const v = view.current, u = e.deltaMode ? 30 : 1;
        apply({ k: v.k, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX) * u, y: v.y - (e.shiftKey ? 0 : e.deltaY) * u });
      }
    };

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
    return () => {
      cancelAnimationFrame(anim.current);
      window.clearTimeout(calm.current);
      vp.removeEventListener('scroll', scroll);
      vp.removeEventListener('pointerdown', down);
      vp.removeEventListener('pointermove', move);
      vp.removeEventListener('pointerup', up);
      vp.removeEventListener('pointercancel', up);
      vp.removeEventListener('click', click, true);
      vp.removeEventListener('wheel', wheel);
    };
  }, [apply, zoomAt]);

  return { viewport, world, view, zoomBy, panBy, flyTo, centerOn, jump };
}
