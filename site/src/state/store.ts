import { create } from 'zustand';
import type { ZoneId } from '../content';

export type Phase = 'loading' | 'ready' | 'entering' | 'scene';

type State = {
  phase: Phase;
  /** 0..1 progress of the fake reactor warm-up on the loading screen. */
  warmup: number;
  /** Seconds since the main lever was pulled; drives the power-on sequence. */
  powerT: number;
  zone: ZoneId | null;
  hovered: string | null;
  soundOn: boolean;
  reducedMotion: boolean;
  mobile: boolean;
  debug: boolean;
  /** The operator console is open. */
  admin: boolean;
  /** Walk mode: the visitor steers the courier around the lot instead of orbiting the diorama. */
  walk: boolean;
  /** In walk mode, the zone the courier is standing at. */
  near: ZoneId | null;
  /** Pizza ids the visitor has opened in the Menu zone. */
  viewedPizzas: string[];
  selectedPizza: string | null;
  overload: boolean;
  pineapple: boolean;
  signBroken: boolean;
  toast: string | null;
  /** Geiger activity 0..1, computed by the scene from the cursor. */
  geiger: number;
  /** performance.now() of the last camera landing; the HUD shows a brief CRT glitch. */
  glitchAt: number;
  /** Post-processing knobs, exposed in the #debug panel. */
  fx: { bloom: number; bloomThreshold: number; grain: boolean; aberration: boolean };
  set: (p: Partial<State>) => void;
  setZone: (z: ZoneId | null) => void;
  viewPizza: (id: string | null) => void;
  toast$: (msg: string, ms?: number) => void;
};

const reduced =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = typeof window !== 'undefined' && (window.innerWidth < 760 || window.innerHeight > window.innerWidth);

let toastTimer: number | undefined;

export const useStore = create<State>((set, get) => ({
  phase: 'loading',
  warmup: 0,
  powerT: 0,
  zone: null,
  hovered: null,
  soundOn: false,
  reducedMotion: reduced,
  mobile,
  debug: typeof window !== 'undefined' && window.location.hash === '#debug',
  admin: typeof window !== 'undefined' && window.location.hash === '#operator',
  walk: false,
  near: null,
  viewedPizzas: [],
  selectedPizza: null,
  overload: false,
  pineapple: false,
  signBroken: false,
  toast: null,
  geiger: 0,
  glitchAt: 0,
  fx: { bloom: 0.8, bloomThreshold: 1.05, grain: true, aberration: true },
  set: (p) => set(p),
  setZone: (zone) => set({ zone, selectedPizza: null }),
  viewPizza: (id) => {
    const viewed = get().viewedPizzas;
    set({ selectedPizza: id, viewedPizzas: id && !viewed.includes(id) ? [...viewed, id] : viewed });
  },
  toast$: (msg, ms = 3200) => {
    window.clearTimeout(toastTimer);
    set({ toast: msg });
    toastTimer = window.setTimeout(() => set({ toast: null }), ms);
  },
}));

export const allPizzasViewed = (viewed: string[], ids: string[]) => ids.every((id) => viewed.includes(id));

// Exposed for the #debug panel and the screenshot script; harmless in production.
declare global { interface Window { __store: typeof useStore } }
if (typeof window !== 'undefined') window.__store = useStore;
