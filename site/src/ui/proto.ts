import { create } from 'zustand';

/**
 * Prototypes on trial: phone layouts and render presets that can be switched while the site is
 * open, to be compared on a real phone. They only exist behind `?proto` in the address; without
 * it the site looks and renders as it always has. Once one is chosen, the rest of this goes.
 */
export type ProtoUi = 'now' | 'a' | 'b' | 'c';
export type ProtoGfx = 'now' | 'sharp' | 'max';

const UIS: ProtoUi[] = ['now', 'a', 'b', 'c'];
const GFXS: ProtoGfx[] = ['now', 'sharp', 'max'];
const KEY = 'zp-proto';

const query = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
/** The switcher is on the page at all. */
export const PROTO = query.has('proto') || query.has('ui') || query.has('gfx');

function initial(): { ui: ProtoUi; gfx: ProtoGfx } {
  const out: { ui: ProtoUi; gfx: ProtoGfx } = { ui: 'a', gfx: 'now' };
  if (!PROTO) return { ui: 'now', gfx: 'now' };
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as { ui?: string; gfx?: string };
    if (UIS.includes(saved.ui as ProtoUi)) out.ui = saved.ui as ProtoUi;
    if (GFXS.includes(saved.gfx as ProtoGfx)) out.gfx = saved.gfx as ProtoGfx;
  } catch { /* a fresh start is fine */ }
  const ui = query.get('ui'), gfx = query.get('gfx');
  if (UIS.includes(ui as ProtoUi)) out.ui = ui as ProtoUi;
  if (GFXS.includes(gfx as ProtoGfx)) out.gfx = gfx as ProtoGfx;
  return out;
}

type Proto = { ui: ProtoUi; gfx: ProtoGfx; dpr: number; set: (p: Partial<Pick<Proto, 'ui' | 'gfx'>>) => void };

export const useProto = create<Proto>((set, get) => ({
  ...initial(),
  dpr: 1,
  set: (p) => {
    set(p);
    try { window.localStorage.setItem(KEY, JSON.stringify({ ui: get().ui, gfx: get().gfx })); } catch { /* private mode */ }
  },
}));

/** What each render preset asks of the canvas. `null` leaves the device's usual settings alone. */
export const GFX: Record<ProtoGfx, null | { ceiling: number; floor: number; adapt: boolean; msaa: number; smaa: boolean }> = {
  now: null,
  // twice the pixels, never below 1.25x, and the edges smoothed in a cheap pass
  sharp: { ceiling: 2, floor: 1.25, adapt: true, msaa: 0, smaa: true },
  // as many pixels as the screen can show (to 2.5x), held there, with true multisampling
  max: { ceiling: 2.5, floor: 2.5, adapt: false, msaa: 4, smaa: false },
};
