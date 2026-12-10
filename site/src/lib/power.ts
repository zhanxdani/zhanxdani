import { useStore } from '../state/store';

/**
 * Returns 0..1 "power" for a lamp that switches on `offset` seconds after the
 * lever is pulled, with a short flicker (never faster than ~3 flashes/second).
 * With reduced motion the lamp simply fades in.
 */
export function powerAt(t: number, offset: number, flicker = 0.9, reduced = false): number {
  if (t <= offset) return 0;
  const d = t - offset;
  if (reduced) return Math.min(1, d / 0.8);
  if (d > flicker) return 1;
  // 2.5 Hz square-ish flicker that settles on
  const k = Math.floor(d * 2.5);
  return k % 2 === 0 ? 0.15 : 0.9;
}

export function usePowerT() {
  return useStore((s) => s.powerT);
}
