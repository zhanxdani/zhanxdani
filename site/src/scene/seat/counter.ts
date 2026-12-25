import * as THREE from 'three';
import { play } from '../../audio/sound';
import { cvFile, person, products, real, type Product } from '../../content';
import { some, t } from '../../lang';
import { allPizzasViewed, useStore } from '../../state/store';
import { BAY, Z } from '../layout';
import { walker } from '../walk/walk';
import { attend, type Note, type Place, type Thing, type Vec } from './head';

const N = products.length, { x: X, z: MID } = Z.menu, { lerp, clamp } = THREE.MathUtils;

/** The stand as it was modelled (scripts/hall/kiosk.py): how high a pizza lies on its dish, how far it leans back against its prop, and how large it is from the middle to the rim. */
export const DISH = 1.054, LEAN = 0.38, RADIUS = 0.26;
/** How far a pizza's underside is below its middle, and how high that middle is when it lies there. */
export const LOW = 0.025, MIDDLE = DISH + 0.002 + RADIUS * Math.sin(LEAN) + LOW * Math.cos(LEAN);
/** Where the middle of a bay is along the counter. */
export const bayX = (i: number) => X + (i - (N - 1) / 2) * BAY;
/** Past the last bay: where the things on the two round ends stand, and the cartons on the right one. */
const END = (N * BAY) / 2;
export const CARTONS = X + END + 0.2;

/** Where a pizza is: how far it is lifted off its dish, how far it comes forward, and how far it leans toward whoever looks. */
export type Held = { up: number; out: number; lean: number };
/** On its dish; held up to be seen from the street; in the hands of somebody who stands in front of it; and held flat, for what comes up in its middle. */
export const LIES: Held = { up: 0, out: 0, lean: LEAN }, SHOWN: Held = { up: 0.35, out: 0, lean: LEAN + 0.26 }, HELD: Held = { up: 0.24, out: 0.2, lean: 0.82 }, OPEN: Held = { up: 0.22, out: 0.24, lean: 0.1 };

/** How many slices a pizza is cut into, and all of them as bits. */
export const SLICES = 8, ALL = (1 << SLICES) - 1;
/** The way a slice goes, in seconds: out of the pizza, up to the mouth, three bites, and the crust is put away. */
export const WAY = { out: 0.7, up: 1.2, bites: [1.32, 1.72, 2.12], gone: 2.7 };

/** What the visitor has been up to at the counter. Pressing things changes it, and front/Kiosk.tsx makes it so on every frame. */
export const counter = {
  /** How far round the pizza in hand has been turned, and how fast it goes on by itself: in radians, and a second. */
  round: 0,
  spin: 0,
  /** When a hand last turned it, in milliseconds. */
  turned: -1e9,
  /** Which pizzas are there as models, to be taken apart: a painted one is only turned. And which ones will stay paintings, since they could not be had. */
  sliced: products.map(() => false),
  flat: products.map(() => false),
  /** Which slices of each are gone, a bit for each; and how many have been eaten in all. */
  gone: products.map(() => 0),
  eaten: products.map(() => 0),
  /** The slice that is on its way to the mouth: of which pizza, which one, and since when. */
  bite: null as { of: number; slice: number; at: number } | null,
  /** The pizza whose inside is looked at, and which of the things it tells is on (front/worlds.ts). */
  world: null as { of: number; step: number } | null,
  /** Whether there is such a world in each: not fetched yet, on its way, or here. How much of it has come up, from 0 to 1. And what the button says that leads on in it. */
  worlds: products.map((): 'none' | 'far' | 'coming' | 'here' => 'none'),
  grown: products.map(() => 0),
  leads: products.map(() => ''),
  /** The pizza that is held out to somebody on the tour (tour/tour.ts), who has no hands of their own; or none, which is -1. */
  shown: -1,
  /** When the bell was last struck, and when somebody last put a hand through the pizza made of light. */
  bell: -1e9,
  holo: -1e9,
};

/** What a card says hangs on whether a pizza has come by now, and whether there is anything in it: once that is known the card is written anew. */
export function rewrite() {
  const { said, set } = useStore.getState();
  set({ said: said + 1 });
}

/** Puts a hand through the pizza made of light, over the cartons: its sparks fly apart and come together again. */
export function scatter() {
  counter.holo = performance.now();
  play('ding');
}

const REGULAR = products.filter((p) => !p.secret).map((p) => p.id);
/** The first one on the menu: the one that the tour opens. */
export const flagship = Math.max(0, products.findIndex((p) => !p.secret));
/** The one that is not on the menu stays under smoked glass until all the others have been tasted. */
const open = (p: Product) => !p.secret || allPizzasViewed(useStore.getState().viewedPizzas, REGULAR);

/** How somebody at the counter holds a pizza: flat, once they look into it. */
export const holds = (i: number) => (counter.world?.of === i ? OPEN : HELD);

const ACROSS = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0), face = new THREE.Vector3();
const plane = new THREE.Plane(), middle = new THREE.Vector3();
/** Where on the pizza in hand a ray goes: x is to the right of its middle and z toward the visitor, as if it had not been turned. */
function spot(ray: THREE.Ray, i: number, out: THREE.Vector3) {
  const { up, out: forward, lean } = holds(i);
  plane.setFromNormalAndCoplanarPoint(face.set(0, Math.cos(lean), Math.sin(lean)), middle.set(bayX(i), MIDDLE + up, MID + forward));
  return ray.intersectPlane(plane, out)?.sub(middle).applyAxisAngle(ACROSS, -lean);
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), TURN = Math.PI * 2;

/** Turns the pizza in hand. Let go of, it goes on for a while as fast as it was turned last. */
function turn(by: number) {
  const now = performance.now(), took = clamp(now - counter.turned, 8, 60) / 1000;
  counter.round += by;
  counter.spin = useStore.getState().reducedMotion ? 0 : lerp(counter.spin, clamp(by / took, -7, 7), 0.5);
  counter.turned = now;
}

/** The same with a pointer: what is under it stays under it. */
function draw(i: number, from: THREE.Ray, to: THREE.Ray) {
  if (!spot(from, i, a) || !spot(to, i, b)) return;
  const by = Math.atan2(b.x, b.z) - Math.atan2(a.x, a.z);
  // (close to the middle a finger's breadth would be half a turn)
  turn((by - Math.round(by / TURN) * TURN) * Math.min(1, Math.hypot(b.x, b.z) / 0.1));
}

/** Takes the slice that is pointed at, or the next one to it that is still there; without a pointer the one in front. */
function take(i: number, ray?: THREE.Ray) {
  if (!counter.sliced[i]) return turn(0.4);
  const at = (ray && spot(ray, i, a)) ?? a.set(0, 0, 1);
  at.applyAxisAngle(UP, -counter.round);
  const here = (Math.atan2(-at.z, at.x) / TURN) * SLICES - 0.5;
  let slice = -1, far = SLICES;
  for (let k = 0; k < SLICES; k++) {
    const off = Math.abs(here - k - Math.round((here - k) / SLICES) * SLICES);
    if (!(counter.gone[i] & (1 << k)) && off < far) { slice = k; far = off; }
  }
  if (slice < 0) return;
  counter.gone[i] |= 1 << slice;
  counter.eaten[i]++;
  counter.bite = { of: i, slice, at: performance.now() };
  play('pop', 0.85);
}

function classified() {
  play('switch', 0.7);
  useStore.getState().toast$(t('Classified. Taste every pizza on the menu, and it opens.', 'Секретно. Попробуйте все пиццы из меню, и эта откроется.'), 3600);
}

const PROUD = t('what I am proud of', 'чем горжусь');
/** What a world has to tell about its product: as much of this as there is, and no more than a visitor stays for. */
export const story = (p: Product) => {
  const what = t('what it is', 'что это');
  const all = [[what, p.blurb], [PROUD, p.proud], ...(p.highlights ?? []).map((text) => [t('what else', 'что ещё'), text]), [t('what I did', 'что сделал я'), p.role], [t('made with', 'на чём сделано'), p.stack.join(', ')]].filter(([, text]) => real(text));
  return all.length ? all.slice(0, 5) : [[what, p.name]];
};

/** Leads on to the next thing a world has to tell; after the last it begins again. */
function on(p: Product) {
  const w = counter.world;
  if (!w) return;
  w.step = (w.step + 1) % story(p).length;
  play('pop', 0.9 + 0.08 * w.step);
}

/** Opens a pizza, whole, for what is in it. */
function unfold(i: number) {
  counter.world = { of: i, step: 0 };
  counter.gone[i] = 0;
  counter.round = counter.spin = 0;
  play('chime');
}

/** Whether there is anything in it to be seen. */
export const holding = (id: string) => { const i = products.findIndex((p) => p.id === id); return i >= 0 && counter.worlds[i] !== 'none' && !counter.flat[i]; };

/** From the menu's panel straight up to the counter, and into a pizza. */
export function lookInto(id: string) {
  const i = products.findIndex((p) => p.id === id);
  if (i < 0) return;
  unfold(i);
  useStore.setState({ zone: 'menu', seat: true, focus: `pizza-${id}`, selectedPizza: id });
}

const STATUS = t({ live: 'live', demo: 'demo, by invitation', idea: 'still in the oven' }, { live: 'работает', demo: 'демо, по приглашениям', idea: 'ещё в печи' }), BY_HAND = t('Turn it by hand.', 'Её можно крутить рукой.');
function aside(i: number) {
  if (!counter.sliced[i]) return BY_HAND;
  let left = 0;
  for (let k = 0; k < SLICES; k++) if (!(counter.gone[i] & (1 << k))) left++;
  return left === SLICES ? t('Turn it by hand, or press it and take a slice.', 'Крутите рукой или нажмите и возьмите кусок.')
    : left > 1 ? t(`${left} slices left.`, `Осталось ${left} ${some(left, 'кусок', 'куска', 'кусков')}.`)
    : left ? t('One slice left.', 'Остался один кусок.') : t('A fresh one is on its way.', 'Свежая уже в пути.');
}

/** Where somebody stands who is in front of a bay. */
const before = (i: number): Vec => [bayX(i), 1.62, 4.62];

function pizza(p: Product, i: number): Thing {
  const x = bayX(i), up = MIDDLE + HELD.up, out = MID + HELD.out;
  const close = { at: [x, up + 0.02, out] as Vec, wide: 0.62, high: 0.5, from: [0, 0.64, 1] as Vec };
  // what comes up in it is looked at from lower down, like a landscape
  const inside = { at: [x, MIDDLE + OPEN.up + 0.055, MID + OPEN.out] as Vec, wide: 0.6, high: 0.4, from: [0, 0.6, 1] as Vec };
  const opened = () => counter.world?.of === i;
  const look = (yes: boolean) => {
    if (yes) unfold(i); else { counter.world = null; play('pop', 0.7); }
    attend(thing, thing);
  };
  const thing: Thing = {
    id: `pizza-${p.id}`,
    get label() { return open(p) ? p.name : t('Classified', 'Секретно'); },
    boxes: [[[x, 1.275, MID], [0.68, 0.49, 0.74]]],
    held: [[[x, up + 0.02, out + 0.02], [0.58, 0.46, 0.46]]],
    dot: [x, DISH + 0.43, MID],
    stand: before(i),
    get close() { return !open(p) ? undefined : opened() ? inside : close; },
    note: () => {
      const link = p.url ? { label: `${t('Open', 'Открыть')} ${p.url.replace(/^\w+:\/\/(www\.)?/, '').split('/')[0] || p.name}`, url: p.url } : undefined;
      if (opened()) {
        const told = story(p), { step } = counter.world!, [small, text] = told[step] ?? told[0];
        return { title: p.name, small, text, link, does: told.length > 1 ? { label: step < told.length - 1 ? counter.leads[i] : t('Once more', 'Ещё раз'), act: () => on(p) } : undefined, aside: BY_HAND };
      }
      return {
        title: p.name,
        small: `${p.kind}, ${STATUS[p.status]}`,
        text: [p.blurb, real(p.role) ? `${t('My role:', 'Моя роль:')} ${p.role}` : ''].filter(Boolean),
        tags: p.stack,
        aside: aside(i),
        link,
        // (a painting cannot be opened)
        does: counter.sliced[i] && counter.worlds[i] !== 'none' ? { label: t('Look inside', 'Заглянуть внутрь'), act: () => look(true) } : undefined,
      };
    },
    back: () => { const was = opened(); if (was) look(false); return was; },
    act: (near, ray) => {
      if (!open(p)) return classified();
      if (near && opened()) return on(p);
      if (near) return take(i, ray);
      const s = useStore.getState(), closed = !allPizzasViewed(s.viewedPizzas, REGULAR);
      counter.round = 0;
      counter.spin = 0;
      play('pop', 1 + i * 0.05);
      s.viewPizza(p.id);
      if (closed && products.some((q) => q.secret) && allPizzasViewed(useStore.getState().viewedPizzas, REGULAR)) s.toast$(t('That was the last one on the menu: the classified pizza is open now.', 'Это была последняя пицца из меню: секретная теперь открыта.'), 4600);
    },
    hand: { draw: (from, to) => draw(i, from, to), turn },
  };
  return thing;
}

function poster(p: Product, i: number): Thing {
  const x = bayX(i), close = { at: [x, 1.86, 3.075] as Vec, wide: 0.66, high: 0.5, from: [0, 0.03, 1] as Vec };
  return {
    id: `poster-${p.id}`,
    get label() { return open(p) ? t(`${p.name} poster`, `Плакат: ${p.name}`) : t('Covered poster', 'Закрытый плакат'); },
    boxes: [[[x, 1.86, 3.07], [0.69, 0.54, 0.08]]],
    dot: [x, 1.65, 3.1],
    stand: before(i),
    get close() { return open(p) ? close : undefined; },
    note: (): Note => ({ title: p.name, ...(real(p.proud) ? { small: PROUD, text: p.proud } : { text: p.blurb }) }),
    act: () => { if (!open(p)) classified(); },
  };
}

/** Everything on the counter that can be pressed, from the left to the right. */
const things: (Thing | false)[] = [
  real(person.email) && {
    id: 'napkins', label: t('Napkins', 'Салфетки'), boxes: [[[X - END - 0.2, 1.11, 3.56], [0.32, 0.22, 0.32]]], dot: [X - END - 0.2, 1.225, 3.62],
    stand: [X - END + 0.2, 1.62, 4.5],
    close: { at: [X - END - 0.2, 1.11, 3.58], wide: 0.4, high: 0.28, from: [0.25, 0.5, 1] },
    note: () => ({ title: t('Napkins', 'Салфетки'), text: t('Got an idea for a pizza? Write it on one of these and send it to me.', 'Есть идея для пиццы? Напишите её на салфетке и пришлите мне.'), link: { label: person.email, url: `mailto:${person.email}` } }),
  },
  ...products.flatMap((p, i) => [pizza(p, i), poster(p, i)]),
  {
    id: 'bell', label: t('Bell', 'Звонок'), boxes: [[[X + END + 0.18, 1.055, 3.77], [0.15, 0.12, 0.15]]], dot: [X + END + 0.18, 1.12, 3.77],
    stand: [X + END - 0.2, 1.62, 4.5],
    act: () => { counter.bell = performance.now(); play('ding'); },
  },
  {
    id: 'cartons', label: t('To go', 'С собой'), boxes: [[[CARTONS, 1.135, 3.4], [0.46, 0.24, 0.46]]], dot: [CARTONS, 1.26, 3.44],
    stand: [X + END - 0.2, 1.62, 4.5],
    close: { at: [CARTONS, 1.13, 3.42], wide: 0.62, high: 0.4, from: [-0.3, 0.6, 1] },
    note: () => ({ title: t('To go', 'С собой'), text: t('My CV, packed for the road.', 'Моё резюме, упакованное в дорогу.'), link: { label: t('Download the PDF', 'Скачать PDF'), url: person.links.cvPdf, file: cvFile } }),
  },
  {
    id: 'hologram', label: t('Pizza made of light', 'Пицца из света'), boxes: [[[CARTONS, 1.7, 3.4], [0.62, 0.56, 0.4]]], dot: [CARTONS, 1.72, 3.44],
    stand: [X + END - 0.2, 1.62, 4.5],
    act: scatter,
  },
];

export const COUNTER: Place = {
  zone: 'menu',
  invite: t('Step up to the counter', 'Подойти к стойке'),
  leave: t('Step back', 'Отойти'),
  start: () => {
    // whoever walks up to it stops in front of the nearest pizza
    const i = useStore.getState().walk ? clamp(Math.round((walker.pos.x - bayX(0)) / BAY), 0, N - 1) : Math.floor((N - 1) / 2), x = bayX(i);
    return { eye: before(i), look: [x, 1.38, 3.3], upright: [x, 1.42, 3.3] };
  },
  things: things.filter((it): it is Thing => !!it),
};

declare global { interface Window { __counter: typeof counter } }
if (typeof window !== 'undefined') window.__counter = counter;
