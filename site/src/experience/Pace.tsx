import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../state/store';
import { makePace, type Held } from './pace';
import { usePark } from './park';
import type { Rung } from './quality';

/** Where a page leaves what it found out about this device's frame rate for the page that is opened after it in the same tab, and for how many milliseconds that is believed. */
const KEPT = 'zp.pace', FRESH = 10 * 60_000;

/** The rates at which a lighter picture proved to be no help to this device, as the page before found out; null if it found none. */
function known(): Held | null {
  try {
    const { least, most, at } = JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as { least?: number; most?: number; at?: number };
    if (typeof least === 'number' && typeof most === 'number' && typeof at === 'number' && least >= 5 && most >= least && most <= 240 && Math.abs(Date.now() - at) < FRESH) return [least, most];
  } catch { /* nothing kept, or nothing can be */ }
  return null;
}
function keep(least: number, most: number) {
  try {
    if (least <= most) sessionStorage.setItem(KEPT, JSON.stringify({ least, most, at: Date.now() }));
    else sessionStorage.removeItem(KEPT);
  } catch { /* storage unavailable */ }
}

/**
 * Keeps the picture as good as the device can draw smoothly: how is said in ./pace. Here it is only told the
 * frames. Those count that somebody sees, from the moment the lever has thrown: a tab that is away, the diner
 * waiting behind the table and the breaker in front of it say nothing about the device.
 */
export function Pace({ rungs, start, onRung }: { rungs: readonly Rung[]; start: number; onRung: (i: number) => void }) {
  const pace = useRef<ReturnType<typeof makePace>>(null), told = useRef({ least: Infinity, most: 0 });

  useFrame((_, dt) => {
    const phase = useStore.getState().phase, seen = (phase === 'entering' || phase === 'scene') && !document.hidden && !usePark.getState().parked;
    let judge = pace.current;
    if (!judge) {
      const was = known();
      if (was) told.current = { least: was[0], most: was[1] };
      judge = pace.current = window.__pace = makePace(rungs, start, was);
    }
    const next = judge.frame(dt, seen), { least, most } = judge;
    // a page opened anew (another language, the graphics lost) need not find out a second time what holds this device back
    if (least !== told.current.least || most !== told.current.most) { told.current = { least, most }; keep(least, most); }
    if (next !== null) onRung(next);
  });

  return null;
}

declare global { interface Window { __pace?: ReturnType<typeof makePace> } }
