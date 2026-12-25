import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { moved, useDesk } from './desk';
import { BOX, type Frame, type Layout, type Thing } from './layout';
import { still, type Size, type View } from './useCanvas';

export type Draw = { /** The view has changed. */ to: (v: View, size: Size) => void; /** Something on the table has. */ again: () => void };
/** What the author's cursor says, and where on the table; `left`: its words stand to the left of it. */
export type Say = { x: number; y: number; text: string; left?: boolean };

/** Where a sheet is at the scale `k`, from the corner of the table. It turns about its own middle, `up` is what an open box reaches above it. */
function place(f: Frame | Thing, size: Size, up: number, k: number) {
  const at = moved.get(f.id) ?? f, r = (f.turn * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
  const w = size.w * k, h = (size.h + up) * k, lift = (up / 2) * k;
  const cx = (at.x + size.w / 2) * k + s * lift, cy = (at.y + size.h / 2) * k - c * lift;
  return { w, h, x: cx - w / 2, y: cy - h / 2, turn: f.turn, left: cx - (c * w - s * h) / 2, top: cy - (s * w + c * h) / 2 };
}

/** The words come as if they were being typed. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(() => (still() ? text.length : 0));
  useEffect(() => {
    if (n >= text.length) return;
    const t = window.setTimeout(() => setN(n + 1), 24);
    return () => window.clearTimeout(t);
  }, [n, text]);
  return <>{text.slice(0, n)}</>;
}

/**
 * What a design tool draws over the sheets: their names, the outline of the one under the pointer, the marks round the one
 * that is picked, and the cursor of whoever else is there. All of it keeps its size however far one zooms, so it lies on a
 * sheet of its own over the table. That goes wherever the table does; only a change of scale moves what is on it.
 */
export function Overlay({ layout, world, draw, cursor, name }: { layout: Layout; world: RefObject<HTMLDivElement | null>; draw: RefObject<Draw | null>; cursor: Say | null; name: string }) {
  const { over, picked, open } = useDesk(), sheet = useRef<HTMLDivElement>(null), last = useRef<{ v: View; size: Size } | null>(null);
  const tags = useRef(new Map<string, HTMLDivElement>()), outline = useRef<HTMLDivElement>(null), marks = useRef<HTMLDivElement>(null), badge = useRef<HTMLSpanElement>(null);
  const sizes = useRef(new Map<string, Size>());
  const hand = useRef<HTMLDivElement>(null), at = useRef<{ x: number; y: number } | null>(null), left = useRef(false);

  /** The cursor turns its words to where there is room for them: near the right edge that is only on the left. */
  const lean = useCallback(() => {
    if (last.current && at.current) hand.current?.classList.toggle('left', left.current || last.current.v.x + at.current.x * last.current.v.k > last.current.size.w - 290);
  }, []);
  const put = useCallback(() => {
    const el = hand.current, p = at.current, k = last.current?.v.k;
    if (!el || !p || !k) return;
    el.style.transform = `translate(${(p.x * k).toFixed(1)}px, ${(p.y * k).toFixed(1)}px)`;
    lean();
  }, [lean]);

  const paint = useCallback((v: View, size: Size, anew = false) => {
    const same = last.current?.v.k === v.k;
    last.current = { v, size };
    if (sheet.current) sheet.current.style.transform = `translate3d(${v.x}px, ${v.y}px, 0)`;
    if (same && !anew) { lean(); return; }
    const all: (Frame | Thing)[] = [...layout.frames, ...layout.things];
    const where = (f: Frame | Thing) => place(f, sizes.current.get(f.id) ?? f, 'box' in f && f.box && open.includes(f.id) ? BOX : 0, v.k);
    for (const f of layout.frames) {
      const el = tags.current.get(f.id);
      if (!el) continue;
      const q = where(f);
      // a name is never longer than its sheet is wide
      el.style.maxWidth = `${q.w}px`;
      el.style.display = q.w < 40 ? 'none' : '';
      el.style.transform = `translate(${q.left.toFixed(1)}px, ${q.top.toFixed(1)}px) rotate(${q.turn}deg) translateY(calc(-100% - 5px))`;
    }
    const frame = (el: HTMLDivElement | null, id: string | null) => {
      const f = id && all.find((x) => x.id === id);
      if (!el || !f) return;
      const q = where(f);
      el.style.width = `${q.w}px`;
      el.style.height = `${q.h}px`;
      el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px) rotate(${q.turn}deg)`;
    };
    frame(outline.current, over);
    frame(marks.current, picked);
    const f = picked && layout.frames.find((x) => x.id === picked);
    if (f && badge.current) { const s = sizes.current.get(f.id) ?? f; badge.current.textContent = `${Math.round(s.w)} × ${Math.round(s.h + (f.box && open.includes(f.id) ? BOX : 0))}`; }
    put();
  }, [layout, over, picked, open, put, lean]);

  const again = useCallback(() => { if (last.current) paint(last.current.v, last.current.size, true); }, [paint]);
  useLayoutEffect(() => { draw.current = { to: paint, again }; again(); }, [draw, paint, again]);

  // a sheet is as long as its text makes it
  const redo = useRef(again);
  useEffect(() => { redo.current = again; });
  useEffect(() => {
    const el = world.current;
    if (!el) return;
    const seen = new ResizeObserver((list) => {
      for (const { target } of list) { const e = target as HTMLElement; if (e.offsetWidth) sizes.current.set(e.dataset.frame!, { w: e.offsetWidth, h: e.offsetHeight }); }
      redo.current();
    });
    for (const e of el.querySelectorAll<HTMLElement>('[data-frame]')) seen.observe(e);
    return () => { seen.disconnect(); sizes.current.clear(); };
  }, [layout, world]);

  // the other cursor glides to where it wants to point
  const x = cursor?.x, y = cursor?.y, side = !!cursor?.left;
  useEffect(() => {
    left.current = side;
    if (x === undefined || y === undefined) return;
    const from = at.current ?? { x: x + 220, y: y + 160 }, t0 = performance.now();
    let id = 0;
    const step = (now: number) => {
      const t = still() ? 1 : Math.min(1, Math.max(0, (now - t0) / 900)), e = t * t * (3 - 2 * t);
      // a hand does not draw straight lines
      const bow = Math.sin(Math.PI * e) * 0.08;
      at.current = { x: from.x + (x - from.x) * e - (y - from.y) * bow, y: from.y + (y - from.y) * e + (x - from.x) * bow };
      put();
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [x, y, side, put]);

  const kind = (id: string | null) => (layout.frames.find((f) => f.id === id)?.box ? ' box' : '');
  return (
    <div className="tb-overlay" aria-hidden>
      <div className="tb-marks" ref={sheet}>
        {layout.frames.map((f) => (
          <div key={f.id} className={`frame-tag${f.box ? ' box' : ''}${picked === f.id || over === f.id ? ' on' : ''}`} data-for={f.id} ref={(el) => { if (el) tags.current.set(f.id, el); else tags.current.delete(f.id); }}>
            {f.label}
          </div>
        ))}
        {over && over !== picked && <div className={`tb-outline${kind(over)}`} ref={outline} data-for={over} />}
        {picked && (
          <div className={`tb-select${kind(picked)}`} ref={marks} data-for={picked}>
            <i /><i /><i /><i />
            <span className="tb-size" ref={badge} />
          </div>
        )}
        {cursor && (
          <div className="tb-cursor" ref={hand}>
            <svg width="20" height="22" viewBox="0 0 20 22"><path d="M2 1.5 18 9.2 10.6 11.4 7.3 19Z" /></svg>
            <span><b>{name}</b>{cursor.text && <em key={cursor.text}><Typed text={cursor.text} /></em>}</span>
          </div>
        )}
      </div>
    </div>
  );
}
