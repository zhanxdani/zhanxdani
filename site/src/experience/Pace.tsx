import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../state/store';
import { makePace } from './pace';
import { usePark } from './park';
import type { Rung } from './quality';

/**
 * Keeps the picture as good as the device can draw smoothly: how is said in ./pace. Here it is only told the
 * frames. Those count that somebody sees, from the moment the lever has thrown: a tab that is away, the diner
 * waiting behind the table and the breaker in front of it say nothing about the device.
 */
export function Pace({ rungs, start, onRung }: { rungs: readonly Rung[]; start: number; onRung: (i: number) => void }) {
  const pace = useRef<ReturnType<typeof makePace>>(null);

  useFrame((_, dt) => {
    const phase = useStore.getState().phase, seen = (phase === 'entering' || phase === 'scene') && !document.hidden && !usePark.getState().parked;
    const next = (pace.current ??= makePace(rungs, start)).frame(dt, seen);
    if (next !== null) onRung(next);
  });

  return null;
}
