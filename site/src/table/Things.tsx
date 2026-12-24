import { useRef, type PointerEvent as Press, type RefObject } from 'react';
import { moved, useDesk } from './desk';
import type { Layout, Thing } from './layout';
import type { View } from './useCanvas';

/**
 * What lies between the sheets. With a mouse any of it can be pushed aside, as in the tool the table is drawn after; a thing
 * that is only pressed tells `onTap`.
 */
export function Things({ layout, view, redraw, onTap }: { layout: Layout; view: RefObject<View>; redraw: () => void; onTap: (id: string) => void }) {
  const held = useRef<{ x: number; y: number; at: { x: number; y: number } } | null>(null), pushed = useRef(false);

  const down = (t: Thing) => (e: Press<HTMLImageElement>) => {
    pushed.current = false;
    if (e.pointerType !== 'mouse' || e.button) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    held.current = { x: e.clientX, y: e.clientY, at: moved.get(t.id) ?? t };
  };
  const move = (t: Thing) => (e: Press<HTMLImageElement>) => {
    const h = held.current;
    if (!h || (!pushed.current && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 4)) return;
    pushed.current = true;
    const k = view.current.k, p = { x: h.at.x + (e.clientX - h.x) / k, y: h.at.y + (e.clientY - h.y) / k };
    moved.set(t.id, p);
    e.currentTarget.style.left = `${p.x}px`;
    e.currentTarget.style.top = `${p.y}px`;
    if (useDesk.getState().over !== t.id) useDesk.setState({ over: t.id });
    redraw();
  };
  const drop = () => { held.current = null; };

  return layout.things.map((t) => (
    <img
      key={t.id} className={`thing ${t.id}`} data-loose={t.id} alt="" draggable={false} decoding="async" loading="lazy"
      src={t.id === 'postcard' ? '/art/postcard.webp' : `/art/table/${t.id}.webp`} width={t.w} height={t.h}
      style={{ left: (moved.get(t.id) ?? t).x, top: (moved.get(t.id) ?? t).y, rotate: `${t.turn}deg` }}
      onPointerDown={down(t)} onPointerMove={move(t)} onPointerUp={drop} onPointerCancel={drop} onClick={() => { if (!pushed.current) onTap(t.id); }}
    />
  ));
}
