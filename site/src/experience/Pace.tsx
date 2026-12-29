import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { listen } from './beat';
import { makePace } from './pace';
import type { Rung } from './quality';

/**
 * Keeps the picture as good as the device can draw smoothly: how is said in ./pace. Here it is only told the frames.
 * Those count that somebody sees, from the moment the lever has thrown. While nobody does, the scene draws nothing,
 * and that is the time to hear at what rate the browser calls for pictures by itself.
 */
export function Pace({ rungs, start, seen, idle, onRung }: { rungs: readonly Rung[]; start: number; seen: boolean; idle: boolean; onRung: (i: number) => void }) {
  const [pace] = useState(() => makePace(rungs, start)), tell = useRef(onRung);

  // (the picture may stand on a rung of a judge before this one)
  useEffect(() => { window.__pace = pace; tell.current(pace.rung); }, [pace]);
  useEffect(() => (idle ? listen((held) => pace.hold(held)) : undefined), [idle, pace]);

  useFrame((_, dt) => {
    const next = pace.frame(dt, seen && !document.hidden);
    if (next !== null) onRung(next);
  });

  return null;
}

declare global { interface Window { __pace?: ReturnType<typeof makePace> } }
