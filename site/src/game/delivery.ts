import * as THREE from 'three';
import { about, figure, person, products, real, stats } from '../content';
import { useStore, type Fact, type Game } from '../state/store';
import { t, within } from '../lang';
import { play } from '../audio/sound';
import { BUTTES, SPEED, indoors, resolve, walker } from '../scene/walk/walk';
import { leaveCar } from '../scene/drive/drive';
import { stamp } from '../loyalty/card';

/**
 * Half-Life Delivery: the game played in walk mode. Pick a pizza up at the diner, run it to the
 * customer under the beam before it goes cold, come back for the next. Every delivery buys time
 * on the shift clock, a little less each round, and every third customer is a golden one who
 * hands over a line from the CV. This file is the rules; scene/game draws it, ui/GameUi shows it.
 */

/** Where pizzas are handed out: just outside the diner's front step. */
export const PICKUP: [number, number] = [0, 4.5];
const START_CLOCK = 35, MAX_CLOCK = 60;
const REACH_PICKUP = 1.3, REACH_CUSTOMER = 1.5, WEED_R = 0.9;
const KEY = 'zp-delivery';

export type Order = { x: number; z: number; name: string; kind: number; gold: boolean; par: number; hot: number; hue: number };
export type Weed = { x: number; z: number; vx: number; vz: number; life: number; cool: number; turn: number };

/** The frame-by-frame state. Not reactive: the scene and the HUD read it every frame. */
export const run = {
  status: 'idle' as Game['status'],
  clock: 0,
  /** Seconds of warmth left in the pizza being carried, out of order.hot. */
  heat: 0,
  carrying: false,
  order: null as Order | null,
  n: 0,
  angle: 0,
  kind: -1,
  weeds: [] as Weed[],
  weedIn: 0,
  atPickup: false,
};

/** The regulars, by the figure they are drawn as (scene/game/Figures.tsx keeps the same order). */
export const REGULARS: string[][] = [
  t(['Sheriff Gamma', 'Deputy Proton', 'Ranger Photon'], ['Шериф Гамма', 'Помощник Протон', 'Рейнджер Фотон']),
  t(['Mrs. Fission', 'Miss Geiger', 'Madame Curium', 'Aunt Tritium'], ['Миссис Распад', 'Мисс Гейгер', 'Мадам Кюрий', 'Тётушка Тритий']),
  t(['Dr. Isotope', 'Professor Half-Life'], ['Доктор Изотоп', 'Профессор Полураспад']),
  t(['Trucker Neutron', 'Cousin Muon'], ['Водила Нейтрон', 'Кузен Мюон']),
  t(['Old Man Quark', 'Grandpa Boson'], ['Старик Кварк', 'Дедушка Бозон']),
  t(['Tourist Zorp', 'Visitor Blip'], ['Турист Зорп', 'Гость Блип']),
  // the ones who walked in off the internet (scene/game/Memes.tsx)
  t(['Such Wow', 'Much Hungry'], ['Очень Вау', 'Такой Голодный']),
  t(['Chill Capy', 'Mr. Unbothered'], ['Капибара на Чилле', 'Мистер Спокойствие']),
  t(['Debug Duck', 'Quack Overflow'], ['Утка-отладчица', 'Кряк Оверфлоу']),
  t(['Sir Loaf', 'Chonk'], ['Сэр Батон', 'Толстяк']),
  t(['Stock Photo Hacker', 'h4x0r Dave'], ['Хакер с фотостока', 'х4кер Дэйв']),
  t(['404 Ghost', 'Boo Lean'], ['Призрак 404', 'Бу Леан']),
  t(['Still Waiting', 'Sir Bones'], ['Всё Ещё Жду', 'Сэр Костяк']),
  t(['Banana For Scale', 'Sir Peel'], ['Банан для масштаба', 'Сэр Кожура']),
  t(['Beep Boop', 'Robo Bob'], ['Бип-Буп', 'Робо-Боб']),
  t(['Trash Panda', 'Dumpster Dan'], ['Мусорная Панда', 'Дэн из бака']),
];

/** Everything a golden order can hand over, drawn from the same content the zones show. */
export const FACTS: Fact[] = [
  ...stats.map((s) => ({ id: `stat-${s.id}`, title: figure(s.value, s.suffix), text: s.label })),
  ...about.stories.map((s, i) => ({ id: `story-${i}`, title: s.title, text: s.text })),
  { id: 'pitch', title: person.title, text: person.pitch },
  { id: 'path', title: t('The road here', 'Дорога сюда'), text: person.path.map((p, i) => (i ? within(p) : p)).join(t(', then ', ', потом ')) },
  ...products.filter((p) => !p.secret).map((p) => ({ id: `product-${p.id}`, title: p.name, text: p.blurb })),
].filter((f) => real(f.title) && real(f.text));

type Saved = { best: number; facts: string[] };
function load(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>;
    return { best: Number(v.best) || 0, facts: Array.isArray(v.facts) ? v.facts.filter((id) => FACTS.some((f) => f.id === id)) : [] };
  } catch { return { best: 0, facts: [] }; }
}
function save(v: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: the record lasts as long as the tab */ }
}
const saved = typeof window !== 'undefined' ? load() : { best: 0, facts: [] };

const patch = (p: Partial<Game>) => useStore.setState((s) => ({ game: { ...s.game, ...p } }));
const flash = (text: string, tone: 'good' | 'bad' | 'gold') => patch({ flash: { text, tone, at: performance.now() } });
if (typeof window !== 'undefined') patch({ best: saved.best, known: saved.facts.length });

const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const v = new THREE.Vector3();

/** The nth customer of the shift: further out each round, never twice in the same direction. */
function makeOrder(n: number): Order {
  const near = Math.min(22, 8 + n * 1.2);
  let x = PICKUP[0], z = PICKUP[1] + near, a = 0;
  for (let i = 0; i < 40; i++) {
    a = Math.random() * Math.PI * 2;
    if (i < 30 && Math.abs(turn(a, run.angle)) < 1.1) continue;
    const r = near + Math.random() * 6;
    v.set(PICKUP[0] + Math.sin(a) * r, 0, PICKUP[1] + Math.cos(a) * r);
    resolve(v);
    if (indoors(v.x, v.z) || Math.hypot(v.x - PICKUP[0], v.z - PICKUP[1]) < near - 1.5) continue;
    // not in the lee of a butte, where the camera has no room
    if (BUTTES.some(([bx, bz, br]) => Math.hypot(v.x - bx, v.z - bz) < br + 5)) continue;
    x = v.x; z = v.z;
    break;
  }
  run.angle = a;
  const par = Math.hypot(x - PICKUP[0], z - PICKUP[1]) / SPEED.run;
  // never the same kind of customer twice running
  let kind = Math.floor(Math.random() * REGULARS.length);
  if (kind === run.kind) kind = (kind + 1 + Math.floor(Math.random() * (REGULARS.length - 1))) % REGULARS.length;
  run.kind = kind;
  return {
    x, z, par, kind,
    name: REGULARS[kind][Math.floor(Math.random() * REGULARS[kind].length)],
    gold: n % 3 === 2,
    // how long the pizza stays warm: generous at first, then barely more than a clean run
    hot: par * Math.max(1.12, 1.9 - 0.07 * n) + 2,
    hue: Math.floor(Math.random() * 5),
  };
}

/** Starts a shift, switching to walk mode if the visitor was orbiting. */
export function start() {
  const s = useStore.getState();
  if (s.phase !== 'scene') return;
  // deliveries are made on foot: the car stays where it is
  leaveCar();
  Object.assign(run, { status: 'playing', clock: START_CLOCK, heat: 0, carrying: false, n: 0, weedIn: 4, atPickup: false });
  run.weeds.length = 0;
  run.order = makeOrder(0);
  walker.sprint = true;
  walker.stun = 0;
  s.set({ walk: true, zone: null, selectedPizza: null });
  patch({ status: 'playing', score: 0, combo: 0, bestCombo: 0, deliveries: 0, carrying: false, customer: run.order.name, kind: run.order.kind, hue: run.order.hue, gold: run.order.gold, newBest: false, found: [], fact: null, flash: null, atPickup: false });
  play('switch');
}

/** Drops the shift, or closes the summary after one. */
export function quit() {
  if (run.status === 'idle') return;
  run.status = 'idle';
  run.carrying = false;
  run.order = null;
  run.weeds.length = 0;
  walker.sprint = false;
  walker.stun = 0;
  patch({ status: 'idle', carrying: false, fact: null, flash: null });
}

function finish() {
  const g = useStore.getState().game;
  run.status = 'over';
  run.carrying = false;
  run.weeds.length = 0;
  walker.sprint = false;
  walker.stun = 0;
  const newBest = g.score > saved.best;
  if (newBest) { saved.best = g.score; save(saved); }
  patch({ status: 'over', carrying: false, best: saved.best, newBest, fact: null });
}

let factTimer: number | undefined;
function deliver() {
  const o = run.order!, g = useStore.getState().game;
  const warmth = Math.max(0, run.heat / o.hot), hot = warmth > 0;
  const combo = hot ? Math.min(9, g.combo + 1) : 0;
  const points = hot ? Math.round((100 * (0.5 + 0.5 * warmth) * combo * (o.gold ? 3 : 1)) / 5) * 5 : 20;
  // each round the clock pays back a smaller share of the trip
  const bonus = (2 * o.par * Math.max(0.5, 1.1 - 0.05 * run.n) + 1) * (hot ? 1 : 0.5);
  run.clock = Math.min(MAX_CLOCK, run.clock + bonus);
  run.carrying = false;
  run.n++;

  let fact: Fact | null = null, found = g.found;
  if (o.gold) stamp('gold');
  if (o.gold && FACTS.length) {
    const fresh = FACTS.filter((f) => !saved.facts.includes(f.id));
    const pool = fresh.length ? fresh : FACTS.filter((f) => !g.found.some((x) => x.id === f.id));
    fact = (pool.length ? pool : FACTS)[Math.floor(Math.random() * (pool.length || FACTS.length))];
    if (!saved.facts.includes(fact.id)) { saved.facts.push(fact.id); save(saved); }
    if (!found.some((x) => x.id === fact!.id)) found = [...found, fact];
    window.clearTimeout(factTimer);
    factTimer = window.setTimeout(() => patch({ fact: null }), 9000);
  }

  run.order = makeOrder(run.n);
  patch({
    score: g.score + points, combo, bestCombo: Math.max(g.bestCombo, combo), deliveries: run.n, carrying: false,
    customer: run.order.name, kind: run.order.kind, hue: run.order.hue, gold: run.order.gold, found, known: saved.facts.length, ...(fact ? { fact } : {}),
  });
  flash(`${hot ? '' : t('Cold pizza ', 'Остыла: ')}+${points}${hot && combo > 1 ? ` ×${combo}` : ''}, ${t(`${Math.round(bonus)} s more`, `ещё ${Math.round(bonus)} с`)}`, o.gold && hot ? 'gold' : hot ? 'good' : 'bad');
}

/** A tumbleweed sent rolling across the line the courier has to run. */
function spawnWeed(tx: number, tz: number) {
  const p = walker.pos, k = 0.3 + Math.random() * 0.6;
  const cx = p.x + (tx - p.x) * k, cz = p.z + (tz - p.z) * k;
  const len = Math.hypot(tx - p.x, tz - p.z) || 1;
  const side = Math.random() < 0.5 ? -1 : 1, off = 11 + Math.random() * 4;
  const x = cx + (-(tz - p.z) / len) * side * off, z = cz + ((tx - p.x) / len) * side * off;
  const speed = 3.4 + Math.random() * 2.2 + Math.min(1.5, run.n * 0.1), d = Math.hypot(cx - x, cz - z);
  run.weeds.push({ x, z, vx: ((cx - x) / d) * speed, vz: ((cz - z) / d) * speed, life: (off * 2 + 4) / speed, cool: 0, turn: Math.random() * 6 });
}

/** One frame of the shift. Only called while the courier is out walking, so an open zone pauses it. */
export function tick(dt: number) {
  const p = walker.pos;
  const toPickup = Math.hypot(p.x - PICKUP[0], p.z - PICKUP[1]);
  if (run.status !== 'playing') {
    const at = run.status === 'idle' && toPickup < 1.6;
    if (at !== run.atPickup) { run.atPickup = at; patch({ atPickup: at }); }
    return;
  }
  const o = run.order!;
  run.clock -= dt;
  if (run.clock <= 0) { run.clock = 0; finish(); return; }

  if (run.carrying) {
    run.heat = Math.max(0, run.heat - dt);
    if (Math.hypot(p.x - o.x, p.z - o.z) < REACH_CUSTOMER) deliver();
  } else if (toPickup < REACH_PICKUP) {
    run.carrying = true;
    run.heat = o.hot;
    patch({ carrying: true });
  }

  // tumbleweeds: more of them as the shift goes on; hop over, or lose warmth and footing
  const target = run.carrying ? o : { x: PICKUP[0], z: PICKUP[1] };
  run.weedIn -= dt;
  if (run.weedIn <= 0 && run.weeds.length < Math.min(7, 1 + Math.floor(run.n / 2))) {
    spawnWeed(target.x, target.z);
    run.weedIn = Math.max(0.9, 2.4 - run.n * 0.1) * (0.7 + Math.random() * 0.6);
  }
  for (let i = run.weeds.length - 1; i >= 0; i--) {
    const w = run.weeds[i];
    w.x += w.vx * dt; w.z += w.vz * dt; w.turn += dt * 7; w.life -= dt; w.cool -= dt;
    if (w.life <= 0) { run.weeds.splice(i, 1); continue; }
    if (w.cool <= 0 && walker.air < 0.35 && Math.hypot(w.x - p.x, w.z - p.z) < WEED_R) {
      w.cool = 1.6;
      walker.stun = 0.8;
      if (run.carrying) run.heat = Math.max(0, run.heat - o.hot * 0.25);
      flash(run.carrying ? t('Tumbleweed! Pizza cooling', 'Перекати-поле! Пицца остывает') : t('Tumbleweed!', 'Перекати-поле!'), 'bad');
    }
  }
}

/** Where the courier should be heading right now, for the beam and the HUD arrow. */
export function target(): { x: number; z: number } | null {
  if (run.status !== 'playing' || !run.order) return null;
  return run.carrying ? run.order : { x: PICKUP[0], z: PICKUP[1] };
}

/** The rank printed on the shift summary. */
export const rank = (score: number) =>
  score >= 8500 ? t('Critical mass', 'Критическая масса') : score >= 5000 ? t('Chain reaction', 'Цепная реакция') : score >= 2500 ? t('Half-life hero', 'Герой полураспада') : score >= 800 ? t('Night-shift courier', 'Курьер ночной смены') : t('Trainee', 'Стажёр');


declare global { interface Window { __game: { run: typeof run; start: typeof start; quit: typeof quit; tick: typeof tick; FACTS: Fact[] } } }
if (typeof window !== 'undefined') window.__game = { run, start, quit, tick, FACTS };
