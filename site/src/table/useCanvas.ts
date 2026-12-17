import { useCallback, useEffect, useRef } from 'react';

export type Rect = { x: number; y: number; w: number; h: number };
type View = { x: number; y: number; k: number };

const MIN_K = 0.12;
const MAX_K = 2.5;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A pannable, zoomable plane, the way a design tool has one: drag to move, wheel to pan,
 * ctrl/⌘ + wheel or a pinch to zoom. The view is written straight to the DOM, so moving
 * around never re-renders what lies on the plane.
 */
export function useCanvas(onView?: (v: View, size: { w: number; h: number }) => void) {
  const viewport = useRef<HTMLDivElement>(null);
  const world = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ x: 0, y: 0, k: 1 });
  const anim = useRef(0);
  const dragged = useRef(false);
  const report = useRef(onView);
  useEffect(() => { report.current = onView; });

  const apply = useCallback((v: View) => {
    view.current = v;
    const el = world.current, vp = viewport.current;
    if (!el || !vp) return;
    el.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
    report.current?.(v, { w: vp.clientWidth, h: vp.clientHeight });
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

  /** Glide until `r` fills the view, never closer than `maxK`. */
  const flyTo = useCallback((r: Rect, maxK = 1, instant = false) => {
    const vp = viewport.current;
    if (!vp) return;
    const pad = Math.min(vp.clientWidth, vp.clientHeight) * 0.06 + 8;
    const top = 56; // the bar across the top
    // the layer list takes the left edge of a wide screen and the bottom edge of a phone
    const wide = vp.clientWidth > 760, left = wide ? 216 : 0, bottom = wide ? 0 : 56;
    const w = vp.clientWidth - left - pad * 2, h = vp.clientHeight - top - bottom - pad * 2;
    const k = clamp(Math.min(w / r.w, h / r.h, maxK), MIN_K, MAX_K);
    const to = { k, x: left + pad + (w - r.w * k) / 2 - r.x * k, y: top + pad + (h - r.h * k) / 2 - r.y * k };
    cancelAnimationFrame(anim.current);
    if (instant || still()) { apply(to); return; }
    const from = view.current, t0 = performance.now();
    const step = (now: number) => {
      const t = clamp((now - t0) / 520, 0, 1);
      const e = 1 - Math.pow(1 - t, 3);
      // zoom is eased in log space so the glide feels even at any scale
      const kk = from.k * Math.pow(to.k / from.k, e);
      apply({ k: kk, x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e });
      if (t < 1) anim.current = requestAnimationFrame(step);
    };
    anim.current = requestAnimationFrame(step);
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
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pts.set(e.pointerId, local(e));
      if (pts.size === 1) { start = local(e); dragged.current = false; }
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
        dragged.current = true;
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
    // a drag that ends over a button is not a press of that button
    const click = (e: MouseEvent) => {
      if (dragged.current) { e.preventDefault(); e.stopPropagation(); dragged.current = false; }
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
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
      vp.removeEventListener('scroll', scroll);
      vp.removeEventListener('pointerdown', down);
      vp.removeEventListener('pointermove', move);
      vp.removeEventListener('pointerup', up);
      vp.removeEventListener('pointercancel', up);
      vp.removeEventListener('click', click, true);
      vp.removeEventListener('wheel', wheel);
    };
  }, [apply, zoomAt]);

  return { viewport, world, zoomBy, flyTo, centerOn };
}
