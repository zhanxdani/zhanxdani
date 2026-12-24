import { create } from 'zustand';
import type { ZoneId } from '../content';
import type { Sign } from '../ui/Icon';

export type Phase = 'loading' | 'ready' | 'entering' | 'scene';

/** A line from the CV that a golden order in the delivery game hands over. */
export type Fact = { id: string; title: string; text: string };

/** What the HUD shows of the delivery game; the frame-by-frame part lives in game/delivery.ts. */
export type Game = {
  status: 'idle' | 'playing' | 'over';
  score: number;
  /** Hot deliveries in a row. */
  combo: number;
  bestCombo: number;
  deliveries: number;
  carrying: boolean;
  /** Who the current order is for, which figure and colours they are drawn with, and whether it is a golden one. */
  customer: string;
  kind: number;
  hue: number;
  gold: boolean;
  best: number;
  newBest: boolean;
  /** Facts handed over during this shift, the one on show now, and how many are known in all. */
  found: Fact[];
  fact: Fact | null;
  known: number;
  flash: { text: string; tone: 'good' | 'bad' | 'gold'; at: number } | null;
  /** Standing at the pickup spot with no shift running. */
  atPickup: boolean;
};

type State = {
  phase: Phase;
  /** Everything the scene is made of has been fetched, stands in its place and has been drawn once: only then can the lever be pulled. */
  built: boolean;
  /** Seconds since the main lever was pulled; drives the power-on sequence. */
  powerT: number;
  zone: ZoneId | null;
  /** First person: the visitor has sat down at the lab's computer, or stands at the counter of the stand. A way of being in that zone (scene/seat). */
  seat: boolean;
  /** In first person, the thing that is looked at from close by. */
  focus: string | null;
  /** How often something was pressed in first person: what there is to say about it may be something else by now. */
  said: number;
  hovered: string | null;
  /** On the tour (src/tour): the camera follows the scroll from one stop to the next. `stop` is the nearest one, or the one where the visitor last left it; `stage` is the zone that is on show there without being open. */
  tour: boolean;
  stop: number;
  stage: ZoneId | null;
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
  /** The courier is at the wheel of the delivery car (scene/drive). */
  driving: boolean;
  /** In walk mode, standing close enough to the car to get in. */
  nearCar: boolean;
  /** In walk mode, standing next to the cat. */
  nearCat: boolean;
  /** The cat has been petted, and from then on tags along. */
  catFriend: boolean;
  /** Loyalty card: the ids of the stamps collected (loyalty/card.ts), and whether the card is on show. */
  stamps: string[];
  cardOpen: boolean;
  /** The regulars' reward: the car in gold. */
  goldCar: boolean;
  game: Game;
  /** Pizza ids the visitor has opened in the Menu zone. */
  viewedPizzas: string[];
  selectedPizza: string | null;
  overload: boolean;
  pineapple: boolean;
  signBroken: boolean;
  toast: { text: string; sign?: Sign } | null;
  /** performance.now() of the last camera landing; the HUD shows a brief CRT glitch. */
  glitchAt: number;
  /** Post-processing knobs, exposed in the #debug panel. */
  fx: { bloom: number; bloomThreshold: number; grain: boolean; aberration: boolean };
  set: (p: Partial<State>) => void;
  setZone: (z: ZoneId | null) => void;
  /** Takes the visitor's place in a zone that has one. */
  sit: (z: ZoneId) => void;
  /** In first person: leans in to a thing, or back with nothing. */
  lean: (id: string | null) => void;
  viewPizza: (id: string | null) => void;
  toast$: (text: string, ms?: number, sign?: Sign) => void;
};

const reduced =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const mobile = typeof window !== 'undefined' && (window.innerWidth < 760 || window.innerHeight > window.innerWidth);

let toastTimer: number | undefined;

export const useStore = create<State>((set, get) => ({
  phase: 'loading',
  built: false,
  powerT: 0,
  zone: null,
  seat: false,
  focus: null,
  said: 0,
  hovered: null,
  tour: false,
  stop: 0,
  stage: null,
  soundOn: false,
  reducedMotion: reduced,
  mobile,
  debug: typeof window !== 'undefined' && window.location.hash === '#debug',
  admin: typeof window !== 'undefined' && window.location.hash === '#operator',
  walk: false,
  near: null,
  driving: false,
  nearCar: false,
  nearCat: false,
  catFriend: false,
  stamps: [],
  cardOpen: false,
  goldCar: false,
  game: { status: 'idle', score: 0, combo: 0, bestCombo: 0, deliveries: 0, carrying: false, customer: '', kind: 0, hue: 0, gold: false, best: 0, newBest: false, found: [], fact: null, known: 0, flash: null, atPickup: false },
  viewedPizzas: [],
  selectedPizza: null,
  overload: false,
  pineapple: false,
  signBroken: false,
  toast: null,
  glitchAt: 0,
  fx: { bloom: 0.8, bloomThreshold: 1.05, grain: true, aberration: true },
  set: (p) => set(p),
  setZone: (zone) => set({ zone, selectedPizza: null, seat: false, focus: null }),
  sit: (zone) => set({ zone, selectedPizza: null, seat: true, focus: null }),
  lean: (focus) => set({ focus, selectedPizza: null }),
  viewPizza: (id) => {
    const viewed = get().viewedPizzas;
    set({ selectedPizza: id, viewedPizzas: id && !viewed.includes(id) ? [...viewed, id] : viewed });
  },
  toast$: (text, ms = 3200, sign) => {
    window.clearTimeout(toastTimer);
    set({ toast: { text, sign } });
    toastTimer = window.setTimeout(() => set({ toast: null }), ms);
  },
}));

/** Whether somebody is looking at a zone: it is open, or the tour has stopped there. */
export const looksAt = (z: ZoneId) => (s: Pick<State, 'zone' | 'stage'>) => s.zone === z || s.stage === z;

export const allPizzasViewed = (viewed: string[], ids: string[]) => ids.every((id) => viewed.includes(id));

// Exposed for the #debug panel and the screenshot script; harmless in production.
declare global { interface Window { __store: typeof useStore } }
if (typeof window !== 'undefined') window.__store = useStore;
