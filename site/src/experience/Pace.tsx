import { useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { listen } from './beat';
import { makePace } from './pace';
import type { Rung } from './quality';

/**
 * Keeps the picture as good as the device can draw smoothly: how is said in ./pace. Here it is only told the frames.
 * Those count that somebody sees, from the moment the lever has thrown. While nobody does, the scene draws nothing,
 * and that is the time to hear at what rate the browser calls for pictures by itself.
 */
export function Pace({ rungs, start, seen, onRung }: { rungs: readonly Rung[]; start: number; seen: boolean; onRung: (i: number) => void }) {
  const [pace] = useState(() => makePace(rungs, start));

  useEffect(() => { window.__pace = pace; }, [pace]);
  useEffect(() => (seen ? undefined : listen((held) => pace.hold(held))), [seen, pace]);

  useFrame((_, dt) => {
    const next = pace.frame(dt, seen && !document.hidden);
    if (next !== null) onRung(next);
  });

  return null;
}

declare global { interface Window { __pace?: ReturnType<typeof makePace> } }
