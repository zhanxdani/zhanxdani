import { zones } from '../content';
import { t } from '../lang';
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
  ...zones.map((z) => ({ id: `zone-${z.id}`, label: z.label, hint: `${t(`Open ${z.label}`, `Откройте «${z.label}»`)}: ${z.hint.replace(/^[A-ZА-Я](?=[a-zа-я ])/, (c) => c.toLowerCase())}` })),
  { id: 'walk', label: t('Leg stretcher', 'Размять ноги'), hint: t('Walk around the lot', 'Пройдитесь по площадке') },
  { id: 'drive', label: t('Sunday driver', 'Воскресный водитель'), hint: t('Take the car for a spin', 'Прокатитесь на машине') },
  { id: 'deliver', label: t('First delivery', 'Первая доставка'), hint: t('Deliver a pizza', 'Доставьте пиццу') },
  { id: 'gold', label: t('Golden order', 'Золотой заказ'), hint: t('Serve a golden customer', 'Обслужите золотого клиента') },
];

/** The secrets: the card shows only the hint until one is found. */
export const SECRETS: Secret[] = [
  { id: 'cat', label: t('Schrödinger', 'Шрёдингер'), hint: t('Somebody by the diner would like a scratch behind the ear.', 'Кое-кто у пиццерии хочет, чтобы его почесали за ухом.'), sign: 'cat' },
  { id: 'duck', label: t('The debug duck', 'Утка-отладчица'), hint: t('Something yellow is hiding far out back, behind the diner.', 'Далеко за пиццерией прячется что-то жёлтое.'), sign: 'duck' },
  { id: 'ufo', label: t('Takeaway for Zorp', 'Навынос для Зорпа'), hint: t('Lean on the horn three times. Somebody up there is hungry.', 'Посигнальте три раза. Там, наверху, кто-то голоден.'), sign: 'ufo' },
  { id: '88', label: t('Eighty-eight', 'Восемьдесят восемь'), hint: t('The highway is long and straight. How fast does the old car go?', 'Шоссе длинное и прямое. Сколько выжмет старая машина?'), sign: 'flame' },
  { id: 'sign', label: t('Bug fixed', 'Баг починен'), hint: t('One letter on the sign keeps flickering. Give it a few taps.', 'Одна буква на вывеске мигает. Постучите по ней.'), sign: 'bulb' },
  { id: 'konami', label: t('Meltdown', 'Расплавление'), hint: t('The oldest cheat code in the book: up, up, down, down, left, right, left, right, B, A.', 'Самый старый чит-код на свете: вверх, вверх, вниз, вниз, влево, вправо, влево, вправо, B, A.'), sign: 'atom' },
  { id: 'pineapple', label: t('Forbidden topping', 'Запретная начинка'), hint: t('Type the name of the topping nobody dares to order.', 'Наберите название начинки, которую никто не решается заказать.'), sign: 'pineapple' },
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
    s.toast$(t('Loyalty card full: your coupon is ready', 'Карта гостя заполнена: ваш купон готов'), 6000, 'star');
    window.setTimeout(present, 1400);
  } else if (earnedGold) s.toast$(`${secret!.label}. ${t(`That makes ${SECRETS_FOR_GOLD} secrets: the car is gold now`, `Секретов уже ${SECRETS_FOR_GOLD}: машина теперь золотая`)}`, 6000, secret!.sign);
  else if (secret) s.toast$(`${t('Secret', 'Секрет')} ${count(stamps, SECRETS)} ${t('of', 'из')} ${SECRETS.length}: ${secret.label}`, 4200, secret.sign);
  else s.toast$(`${t('Stamp', 'Печать')} ${count(stamps, STAMPS)} ${t('of', 'из')} ${STAMPS.length}: ${STAMPS.find((x) => x.id === id)!.label}`, 3200, 'card');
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
