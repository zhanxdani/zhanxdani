import { useEffect, useState } from 'react';
import { PROTO, useProto, type ProtoGfx } from './proto';
import './proto.css';

const NAMES: [ProtoGfx, string][] = [['now', '1'], ['sharp', '2'], ['max', '3']];

/** The switch between the render presets on trial, with the resolution and frame rate the scene is running at. */
export function ProtoSwitch() {
  const gfx = useProto((s) => s.gfx);
  const dpr = useProto((s) => s.dpr);
  const setGfx = useProto((s) => s.setGfx);
  const [fps, setFps] = useState(0);
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    if (!PROTO) return;
    let raf = 0, frames = 0, since = performance.now();
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      frames += 1;
      if (t - since >= 1000) { setFps(Math.round((frames * 1000) / (t - since))); frames = 0; since = t; }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!PROTO) return null;
  if (folded) return <button className="proto proto-folded" onClick={() => setFolded(false)} aria-label="Show the render presets">⚙</button>;
  return (
    <div className="proto">
      <button className="proto-fold" onClick={() => setFolded(true)} aria-label="Hide the render presets">⚙ ‹</button>
      <small>граф.</small>
      {NAMES.map(([id, name]) => <button key={id} className={gfx === id ? 'on' : ''} onClick={() => setGfx(id)}>{name}</button>)}
      <output>×{dpr.toFixed(1)}<br />{fps} fps</output>
    </div>
  );
}
