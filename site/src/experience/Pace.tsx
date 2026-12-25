import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useStore } from '../state/store';

/** Seconds of frames that make one reading of the frame rate. */
const WINDOW = 2;

/**
 * Keeps the picture as good as the device can draw smoothly. It reads the frame rate two seconds
 * at a time: two slow readings in a row and it steps a rung down the quality ladder, three fast
 * ones and it tries the rung above. A rung that proved too much is never tried again, so the
 * picture settles instead of pumping, and it settles as high as it can.
 */
export function Pace({ top, start, onRung }: { top: number; start: number; onRung: (i: number) => void }) {
  const st = useRef({ rung: start, cap: top, frames: 0, time: 0, refresh: 0, slow: 0, fast: 0, settle: 2 });

  useFrame((_, dt) => {
    const s = st.current;
    // only the scene itself counts, and a gap (another tab, a stall while something loads) is not a slow frame
    if (useStore.getState().phase !== 'scene' || document.hidden || dt > 1) { s.frames = 0; s.time = 0; return; }
    s.frames++;
    s.time += dt;
    if (s.time < WINDOW) return;
    const fps = s.frames / s.time;
    s.frames = 0;
    s.time = 0;
    // the first readings after a change are of the change itself: buffers being rebuilt
    if (s.settle > 0) { s.settle--; return; }
    s.refresh = Math.max(s.refresh, fps);
    const [low, high] = s.refresh > 90 ? [50, 80] : [38, 55];
    s.slow = fps < low ? s.slow + 1 : 0;
    s.fast = fps > high ? s.fast + 1 : 0;
    let next = s.rung;
    if (s.slow >= 2 && s.rung > 0) { next = s.rung - 1; s.cap = next; }
    else if (s.fast >= 3 && s.rung < s.cap) next = s.rung + 1;
    if (next === s.rung) return;
    s.rung = next;
    s.slow = s.fast = 0;
    s.settle = 1;
    onRung(next);
  });

  return null;
}
