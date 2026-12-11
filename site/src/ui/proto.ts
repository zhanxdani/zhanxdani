import { create } from 'zustand';

/**
 * Render presets on trial: how sharp the scene is drawn, switchable while the site is open so they
 * can be compared on a real phone. They only exist behind `?proto` in the address; without it the
 * canvas uses the device's usual settings. Once one is chosen, this file and its switch go.
 */
export type ProtoGfx = 'now' | 'sharp' | 'max';

const GFXS: ProtoGfx[] = ['now', 'sharp', 'max'];
const KEY = 'zp-proto';

const query = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
/** The switch is on the page at all. */
export const PROTO = query.has('proto') || query.has('gfx');

function initial(): ProtoGfx {
  if (!PROTO) return 'now';
  let gfx: ProtoGfx = 'now';
  try {
    const saved = (JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as { gfx?: string }).gfx;
    if (GFXS.includes(saved as ProtoGfx)) gfx = saved as ProtoGfx;
  } catch { /* a fresh start is fine */ }
  const asked = query.get('gfx');
  return GFXS.includes(asked as ProtoGfx) ? (asked as ProtoGfx) : gfx;
}

type Proto = { gfx: ProtoGfx; dpr: number; setGfx: (gfx: ProtoGfx) => void };

export const useProto = create<Proto>((set) => ({
  gfx: initial(),
  dpr: 1,
  setGfx: (gfx) => {
    set({ gfx });
    try { window.localStorage.setItem(KEY, JSON.stringify({ gfx })); } catch { /* private mode */ }
  },
}));

/** What each preset asks of the canvas. `null` leaves the device's usual settings alone. */
export const GFX: Record<ProtoGfx, null | { ceiling: number; floor: number; adapt: boolean; msaa: number; smaa: boolean }> = {
  now: null,
  // twice the pixels, never below 1.25x, and the edges smoothed in a cheap pass
  sharp: { ceiling: 2, floor: 1.25, adapt: true, msaa: 0, smaa: true },
  // as many pixels as the screen can show (to 2.5x), held there, with true multisampling
  max: { ceiling: 2.5, floor: 2.5, adapt: false, msaa: 4, smaa: false },
};
