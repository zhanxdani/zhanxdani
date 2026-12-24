import { zones } from '../content';
import { useStore } from '../state/store';
import type { Sign } from '../ui/Icon';

/**
 * The loyalty card: a stamp for every part of the site a visitor has tried, and a second row
 * for the secrets. Ten stamps buy the coupon; five secrets repaint the car. This file is the
 * list, the saving and the watching; ui/LoyaltyUi.tsx draws the card.
 */
export type Stamp = { id: string; label: string; hint: string };
export type Secret = Stamp & { sign: Sign };

export const STAMPS: Stamp[] = [
  ...zones.map((z) => ({ id: `zone-${z.id}`, label: z.label, hint: `Open ${z.label}: ${z.hint.replace(/^[A-Z](?=[a-z ])/, (c) => c.toLowerCase())}` })),
  { id: 'walk', label: 'Leg stretcher', hint: 'Walk around the lot' },
  { id: 'drive', label: 'Sunday driver', hint: 'Take the car for a spin' },
  { id: 'deliver', label: 'First delivery', hint: 'Deliver a pizza' },
  { id: 'gold', label: 'Golden order', hint: 'Serve a golden customer' },
];

/** The secrets: the card shows only the hint until one is found. */
export const SECRETS: Secret[] = [
  { id: 'cat', label: 'Schrödinger', hint: 'Somebody by the diner would like a scratch behind the ear.', sign: 'cat' },
  { id: 'duck', label: 'The debug duck', hint: 'Something yellow is hiding far out back, behind the diner.', sign: 'duck' },
  { id: 'ufo', label: 'Takeaway for Zorp', hint: 'Lean on the horn three times. Somebody up there is hungry.', sign: 'ufo' },
  { id: '88', label: 'Eighty-eight', hint: 'The highway is long and straight. How fast does the old car go?', sign: 'flame' },
  { id: 'sign', label: 'Bug fixed', hint: 'One letter on the sign keeps flickering. Give it a few taps.', sign: 'bulb' },
  { id: 'konami', label: 'Meltdown', hint: 'The oldest cheat code in the book: up, up, down, down, left, right, left, right, B, A.', sign: 'atom' },
  { id: 'pineapple', label: 'Forbidden topping', hint: 'Type the name of the topping nobody dares to order.', sign: 'pineapple' },
];

/** How many secrets it takes for the gold paint. Five can be found on a phone, with no keyboard. */
export const SECRETS_FOR_GOLD = 5;

const KEY = 'zp-loyalty';
const known = new Set([...STAMPS, ...SECRETS].map((s) => s.id));

type Saved = { stamps: string[]; gold: boolean; cat: boolean };
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    return { stamps: Array.isArray(v.stamps) ? v.stamps.filter((id) => known.has(id)) : [], gold: v.gold === true, cat: v.cat === true };
  } catch { return { stamps: [], gold: false, cat: false }; }
}
function save() {
  const s = useStore.getState();
  try { localStorage.setItem(KEY, JSON.stringify({ stamps: s.stamps, gold: s.goldCar, cat: s.catFriend } satisfies Saved)); } catch { /* private mode: the card lasts as long as the tab */ }
}

export const count = (stamps: string[], of: Stamp[]) => of.filter((s) => stamps.includes(s.id)).length;
export const cardFull = (stamps: string[]) => count(stamps, STAMPS) === STAMPS.length;
export const goldEarned = (stamps: string[]) => count(stamps, SECRETS) >= SECRETS_FOR_GOLD;

/** The full card comes up by itself, but not over a running shift, nor over what that came to. */
function present() {
  const { game, set } = useStore.getState();
  if (game.status === 'idle') { set({ cardOpen: true }); return; }
  const off = useStore.subscribe((s) => { if (s.game.status === 'idle') { off(); set({ cardOpen: true }); } });
}

/** Puts a stamp on the card, once, and says so. */
export function stamp(id: string) {
  const s = useStore.getState();
  if (!known.has(id) || s.stamps.includes(id)) return;
  const stamps = [...s.stamps, id];
  const secret = SECRETS.find((x) => x.id === id);
  const earnedGold = !!secret && goldEarned(stamps) && !goldEarned(s.stamps);
  s.set({ stamps, ...(earnedGold ? { goldCar: true } : {}) });
  save();
  if (cardFull(stamps) && !secret) {
    s.toast$('Loyalty card full: your coupon is ready', 6000, 'star');
    window.setTimeout(present, 1400);
  } else if (earnedGold) s.toast$(`${secret!.label}. That makes ${SECRETS_FOR_GOLD} secrets: the car is gold now`, 6000, secret!.sign);
  else if (secret) s.toast$(`Secret ${count(stamps, SECRETS)} of ${SECRETS.length}: ${secret.label}`, 4200, secret.sign);
  else s.toast$(`Stamp ${count(stamps, STAMPS)} of ${STAMPS.length}: ${STAMPS.find((x) => x.id === id)!.label}`, 3200, 'card');
}

/** The gold paint can be worn or not, once earned. */
export function setGold(on: boolean) { useStore.getState().set({ goldCar: on }); save(); }
/** The cat remembers who has petted it. */
export function befriendCat() { useStore.getState().set({ catFriend: true }); save(); stamp('cat'); }

if (typeof window !== 'undefined') {
  const v = load();
  useStore.setState({ stamps: v.stamps, goldCar: v.gold && goldEarned(v.stamps), catFriend: v.cat });
  // what the store itself gives away: zones opened, walking, deliveries, and the three old secrets
  useStore.subscribe((s, was) => {
    if (s.zone && s.zone !== was.zone) stamp(`zone-${s.zone}`);
    if (s.game.deliveries > was.game.deliveries) stamp('deliver');
    if (s.overload && !was.overload) stamp('konami');
    if (s.pineapple && !was.pineapple) stamp('pineapple');
    if (s.signBroken && !was.signBroken) stamp('sign');
  });
}
