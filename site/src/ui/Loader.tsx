import { useEffect, useRef, useState } from 'react';
import { useStore } from '../state/store';
import { sceneText, person } from '../content';
import { startAudio } from '../audio/sound';

/** Warm-up gauge, then the big hazard-striped lever. Pulling it also unlocks audio. */
export function Loader() {
  const phase = useStore((s) => s.phase);
  const warm = useStore((s) => s.warmup);
  const set = useStore((s) => s.set);
  const reduced = useStore((s) => s.reducedMotion);
  const [drag, setDrag] = useState(0);
  const startY = useRef<number | null>(null);
  const [gone, setGone] = useState(false);

  // fake warm-up (fonts are the only real asset); ready at 100%
  useEffect(() => {
    const t0 = performance.now();
    const dur = reduced ? 900 : 2600;
    let raf = 0;
    const tick = () => {
      const u = Math.min(1, (performance.now() - t0) / dur);
      set({ warmup: u });
      if (u < 1) raf = requestAnimationFrame(tick);
      else document.fonts.ready.then(() => set({ phase: 'ready' }));
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [set, reduced]);

  const pull = () => {
    if (phase !== 'ready') return;
    startAudio();
    set({ phase: 'entering' });
    window.setTimeout(() => setGone(true), 900);
  };

  const onDown = (e: React.PointerEvent) => { startY.current = e.clientY; (e.target as HTMLElement).setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => { if (startY.current !== null) setDrag(Math.max(0, Math.min(1, (e.clientY - startY.current) / 90))); };
  const onUp = () => { if (drag > 0.6) pull(); startY.current = null; setDrag(0); };

  if (gone) return null;
  const pct = Math.round(warm * 100);
  const angle = -90 + warm * 180; // needle from green zone to red
  return (
    <div className={`loader ${phase === 'entering' ? 'out' : ''}`}>
      <div className="loader-inner">
        <div className="gauge" aria-hidden>
          <svg viewBox="0 0 200 130">
            <defs><linearGradient id="arc" x1="0" x2="1"><stop offset="0" stopColor="#5cff7a" /><stop offset="0.6" stopColor="#e3b23c" /><stop offset="1" stopColor="#ff3b3b" /></linearGradient></defs>
            <path d="M20 110 A80 80 0 0 1 180 110" stroke="url(#arc)" strokeWidth="12" fill="none" strokeLinecap="round" />
            {Array.from({ length: 13 }).map((_, i) => {
              const a = (-180 + i * 15) * Math.PI / 180;
              return <line key={i} x1={100 + Math.cos(a) * 62} y1={110 + Math.sin(a) * 62} x2={100 + Math.cos(a) * 70} y2={110 + Math.sin(a) * 70} stroke="#f1e6c8" strokeWidth={i % 3 ? 1 : 2.5} />;
            })}
            <g transform={`rotate(${angle} 100 110)`}><line x1="100" y1="110" x2="100" y2="40" stroke="#f1e6c8" strokeWidth="3" strokeLinecap="round" /></g>
            <circle cx="100" cy="110" r="7" fill="#c9ced3" />
            <g className="atom" style={{ transformOrigin: '100px 110px', animationDuration: `${Math.max(0.3, 2.4 - warm * 2)}s` }}>
              <ellipse cx="100" cy="110" rx="22" ry="8" fill="none" stroke="#39e1d4" strokeWidth="1.5" />
              <ellipse cx="100" cy="110" rx="22" ry="8" fill="none" stroke="#39e1d4" strokeWidth="1.5" transform="rotate(60 100 110)" />
              <ellipse cx="100" cy="110" rx="22" ry="8" fill="none" stroke="#39e1d4" strokeWidth="1.5" transform="rotate(-60 100 110)" />
            </g>
          </svg>
        </div>
        <p className="loader-text">{sceneText.loading} <b>{pct}%</b></p>
        <div className={`lever ${phase === 'ready' ? 'ready' : ''}`} style={{ ['--pull' as string]: drag }}>
          <div className="lever-slot" />
          <button
            className="lever-handle"
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            onClick={pull}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && pull()}
            disabled={phase !== 'ready'}
            aria-label="Pull the lever to start"
          >
            <span className="lever-grip" />
          </button>
          <div className="lever-label">{phase === 'ready' ? sceneText.lever : 'STAND BY'}</div>
        </div>
        <p className="loader-sub">{person.name} · {person.title}<br /><a href="/cv">Skip to the plain CV →</a></p>
      </div>
    </div>
  );
}
