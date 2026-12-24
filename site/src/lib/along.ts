import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { frames, percent, useWait } from './wait';
import type { Path } from './wait';

/** Moves a part of the page along the wait. The browser does it by itself: it goes on while the page is busy building the scene. */
export function useAlong<T extends HTMLElement>(look: (p: number, just: boolean) => string, more?: (from: number, to: number) => number[]) {
  const ref = useRef<T>(null), plan = useWait((s) => s.plan), how = useRef({ look, more });
  useLayoutEffect(() => {
    if (!plan || !ref.current) return;
    const { keys, ms } = frames(plan.path as Path, how.current.look, how.current.more);
    const run = ref.current.animate(keys, { duration: ms, fill: 'both' });
    run.currentTime = performance.now() - plan.at;
    return () => run.cancel();
  }, [plan]);
  return ref;
}

/** The wait as a number, for whoever reads it out or writes it down: a whole one, and in the last per cent, which is the longest, with its tenths. */
export function usePercent() {
  const plan = useWait((s) => s.plan), [now, setNow] = useState(0);
  useEffect(() => {
    if (!plan) return;
    const look = () => { const p = percent(plan) + 1e-6; setNow(p < 99 ? Math.floor(p) : Math.floor(p * 10) / 10); };
    look();
    const every = window.setInterval(look, 120);
    return () => window.clearInterval(every);
  }, [plan]);
  return now;
}
