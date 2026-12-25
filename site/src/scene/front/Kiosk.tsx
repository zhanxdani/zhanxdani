import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { play } from '../../audio/sound';
import { products } from '../../content';
import { t as say } from '../../lang';
import { saving } from '../../lib/capability';
import { powerAt } from '../../lib/power';
import { allPizzasViewed, useStore } from '../../state/store';
import { Hoverable } from '../common';
import { day } from '../daylight';
import { Touch } from '../hall/Touch';
import { ALL, LIES, MIDDLE, SHOWN, bayX, counter, flagship, holds, scatter, type Held } from '../seat/counter';
import { walker } from '../walk/walk';
import { Wisps } from '../zones/Wisps';
import notes from './baked.json';
import type { FrontParts } from './load';
import { CLASSIFIED, FOUND } from './writing';

const Z = notes.kiosk[2], REGULAR = products.filter((p) => !p.secret).map((p) => p.id);
/** From the hearth in the yurt: many puffs, each of them faint, for it to be one wisp and not a string of beads. By night there is less light on it. */
const SMOKE = new THREE.Color();
/** How fast a pizza turns by itself: held up to the street, and in the visitor's own hands. */
const SHOW = 1.4, IDLE = 0.22;
/** How far a dome is lifted: seen from the street, and by somebody who stands under it. */
const LID = { street: 0.75, counter: 0.86 };
/** How many seconds it takes a world to come up out of its pizza, and to go back. */
const OPENS = 3, SHUTS = 0.8;
const { clamp, smoothstep, damp } = THREE.MathUtils, TURN = Math.PI * 2;

/** The poster that is looked at from close by. On the stand's own sheet of pictures each is a hand wide: this is the whole of it. */
function Sharp({ url, place, light }: { url: string; place: THREE.Matrix4; light: () => number }) {
  const [picture, setPicture] = useState<THREE.Texture | null>(null);
  const paper = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => {
    let left = false;
    const t = new THREE.TextureLoader().load(url, () => { if (!left) setPicture(t); });
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return () => { left = true; t.dispose(); };
  }, [url]);
  useFrame(() => { paper.current?.color.setScalar(light()); });
  if (!picture) return null;
  return (
    <mesh matrix={place} matrixAutoUpdate={false}>
      <planeGeometry />
      <meshBasicMaterial ref={paper} map={picture} />
    </mesh>
  );
}

/** The menu stand: every product is a pizza under glass, with its poster lit from behind. The one that is not on the menu shows itself once the others have been tasted. */
export function Kiosk({ front }: { front: FrontParts }) {
  const here = useStore((s) => s.zone === 'menu');
  const coming = useStore((s) => s.near === 'menu');
  const setZone = useStore((s) => s.setZone), sit = useStore((s) => s.sit);
  const viewPizza = useStore((s) => s.viewPizza);
  const unlocked = useStore((s) => allPizzasViewed(s.viewedPizzas, REGULAR));
  const read = useStore((s) => products.findIndex((p) => s.focus === `poster-${p.id}`));
  const now = useRef(products.map(() => ({ ...LIES, dome: 0, round: 0, size: 1, light: 0, warm: 0, smoke: -1, open: 0, still: false })));
  const thrown = useRef({ of: -1, out: 0 }), steam = useRef<THREE.Group>(null), hot = useRef(0), smoke = useRef<THREE.Group>(null), fire = useRef(0);
  const { kiosk, pies, worlds, writing } = front;

  useEffect(() => {
    writing.show(CLASSIFIED, !unlocked);
    writing.show(FOUND, unlocked);
  }, [writing, unlocked]);
  // the pictures of the panel are large: have them come while the camera is still on its way
  useEffect(() => { if (here) for (const p of products) if (unlocked || !p.secret) new Image().src = p.art; }, [here, unlocked]);
  // and so are the pizzas; for those who go easy on data they come when there is no telling them from the paintings any more
  const seated = useStore((s) => s.zone === 'menu' && s.seat);
  const wanted = seated || ((here || coming) && !saving());
  useEffect(() => {
    if (wanted) pies.load(coming ? clamp(Math.round((walker.pos.x - bayX(0)) / notes.bay), 0, products.length - 1) : (products.length - 1) / 2);
  }, [wanted, coming, pies]);

  // what is inside of a pizza is fetched once it has been taken in hand; those who go easy on data have to ask for it
  const held = useStore((s) => (s.zone === 'menu' && s.seat ? products.findIndex((p) => p.id === s.selectedPizza) : -1));
  useEffect(() => { if (held >= 0 && !saving()) worlds.load(held); }, [held, worlds]);
  // on the tour one pizza is held out and opened: it had better be here by then
  const tour = useStore((s) => s.tour);
  useEffect(() => { if (tour && !saving()) { pies.load(flagship, true); worlds.load(flagship); } }, [tour, pies, worlds]);

  useFrame(({ clock, camera }, delta) => {
    const s = useStore.getState(), dt = Math.min(delta, 0.1), k = Math.min(1, dt * 4), still = s.reducedMotion, seated = here && s.seat, time = performance.now();
    // a pizza in hand goes on turning the way it was turned last, ever slower
    if (seated && s.selectedPizza && time - counter.turned > 60) {
      counter.round += counter.spin * dt;
      counter.spin = still ? 0 : damp(counter.spin, counter.spin < 0 ? -IDLE : IDLE, 1.5, dt);
    }
    hot.current = fire.current = 0;
    worlds.dim();
    // whoever puts a pizza down has done with what is inside it
    if (counter.world && counter.world.of !== counter.shown && !(seated && s.selectedPizza === products[counter.world.of].id)) counter.world = null;
    if (counter.world && counter.worlds[counter.world.of] === 'far') worlds.load(counter.world.of);
    if (counter.world && (counter.worlds[counter.world.of] === 'none' || counter.flat[counter.world.of])) {
      counter.world = null;
      if (seated) {
        s.set({ said: s.said + 1 });
        s.toast$(say('This one would not open. Try it again in a while.', 'Эта пицца не открылась. Попробуйте чуть позже.'), 3200);
      }
    }
    products.forEach((p, i) => {
      const n = now.current[i], shown = counter.shown === i, picked = shown || s.selectedPizza === p.id, near = shown || seated, locked = !!p.secret && !unlocked;
      const to: Held = !picked ? LIES : near ? holds(i) : SHOWN, inside = counter.world?.of === i;
      // when the bell is struck the domes hop, one after the other
      const hop = still ? 0 : clamp(((time - counter.bell) / 1000 - (products.length - 1 - i) * 0.07) / 0.3, 0, 1);
      const lid = picked ? (near ? LID.counter : LID.street) : 0.05 * Math.sin(hop * Math.PI);
      const busy = picked || n.open > 0 || n.size < 1 || (hop > 0 && hop < 1) || counter.bite?.of === i;
      if (busy || !n.still) {
        for (const what of ['up', 'out', 'lean'] as const) n[what] += (to[what] - n[what]) * k;
        n.dome = hop > 0 && hop < 1 && !picked ? lid : n.dome + (lid - n.dome) * k;
        // it is put back the way it lay
        if (picked && near) n.round = counter.round;
        else if (picked && !still) n.round += dt * SHOW;
        else n.round = (n.round - Math.round(n.round / TURN) * TURN) * (1 - k);
        n.size = Math.min(1, n.size + dt * 2.6);
        n.still = !busy && n.dome < 1e-4 && Math.abs(n.round) < 1e-3;
      }
      if (picked && n.dome > 0.05) {
        hot.current = still ? 0 : n.size < 1 ? 1 : n.open > 0 ? 1 - smoothstep(n.open, 0.2, 0.5) : 0.45;
        steam.current?.position.set(bayX(i), MIDDLE + n.up, Z + n.out);
      }
      const light = locked ? 0.05 : powerAt(s.powerT, 3 + i * 0.18, 0.7, still) * (picked && !seated ? 1.25 : s.hovered === `thing-poster-${p.id}` ? 1.15 : 0.82);
      const warm = locked ? 0.03 : s.hovered === `pizza-${p.id}` || s.hovered === 'menu' ? 1.7 : s.hovered === `thing-pizza-${p.id}` && !picked ? 1.45 : 1;
      n.light += (light - n.light) * k;
      n.warm += (warm - n.warm) * Math.min(1, dt * 9);
      const glass = locked ? 1 : 0;
      if (n.smoke < 0) n.smoke = glass;
      n.smoke += (glass - n.smoke) * k;
      // light comes up between the slices as they part, then the middle goes down and a world comes up in it
      const up = inside && counter.worlds[i] === 'here' && counter.sliced[i];
      n.open = still ? (up ? 1 : 0) : clamp(n.open + (up ? dt / OPENS : -dt / SHUTS), 0, 1);
      counter.grown[i] = n.open;
      const part = up ? smoothstep(n.open, 0, 0.1) * (1 - smoothstep(n.open, 0.2, 0.36)) : 0, pose = kiosk.serve(i, n, n.round, n.dome, counter.sliced[i]);
      pies.place(i, pose, 0.6 + 0.4 * smoothstep(n.size, 0, 1), n.warm, 0.075 * part, smoothstep(n.open, 0.1, 0.32));
      const chimney = worlds.show(i, pose, clamp((n.open - 0.16) / 0.84, 0, 1), part, dt, still);
      if (chimney) { smoke.current?.position.copy(chimney); fire.current = still ? 0 : 1; SMOKE.setRGB(0.8, 0.83, 0.88).multiplyScalar(1 - 0.6 * day.night); }
      kiosk.show(i, n.light, n.warm, n.smoke);
      // the last slice is gone: there is always another pizza
      if (counter.gone[i] === ALL && !counter.bite) {
        counter.gone[i] = 0;
        n.size = still ? 1 : 0;
        play('ding');
        s.set({ said: s.said + 1 });
        s.toast$(say('A fresh one, on the house.', 'Свежая, за счёт заведения.'), 2600);
      }
    });
    pies.carry(camera, still);
    // seen from the street the toppings come out of it and say what they are
    const t = thrown.current, of = seated ? -1 : products.findIndex((p) => p.id === s.selectedPizza);
    if (of >= 0 && of !== t.of) { t.of = of; t.out = 0; }
    t.out = clamp(t.out + (of >= 0 ? dt * 0.9 : -dt * 3), 0, 1);
    kiosk.scatter(t.of, t.out, still ? 0 : clock.elapsedTime, camera);
  });

  return (
    <group>
      <primitive object={kiosk.group} />
      {read >= 0 && <Sharp key={read} url={products[read].art} place={kiosk.poster(read)} light={() => now.current[read].light} />}
      <group ref={steam}><Wisps position={[0, 0.05, 0]} power={() => hot.current} count={9} rise={0.42} spread={0.13} size={0.15} /></group>
      <group ref={smoke}><Wisps position={[0, 0, 0]} power={() => fire.current} count={28} rise={0.1} spread={0.012} size={0.046} sway={0.004} color={SMOKE} /></group>
      <Hoverable
        hid="menu"
        disabled={here}
        onActivate={(e) => {
          // the pizza made of light hovers in the middle of all this, and has a mind of its own
          if (e.intersections.some((i) => i.eventObject.name === 'hologram')) return scatter();
          play('switch', 1.2);
          setZone('menu');
        }}
      >
        {/* the counter with its round ends, what is between the posts, and the awning: past a post one sees the laboratory, and means that */}
        <Touch at={[notes.kiosk[0], 0.6, Z]} size={[products.length * notes.bay + 1.1, 1.2, 1.3]} />
        <Touch at={[notes.kiosk[0], 1.75, Z]} size={[products.length * notes.bay + 0.36, 1.1, 1]} />
        <Touch at={[notes.kiosk[0], 2.7, Z + 0.2]} size={[products.length * notes.bay + 0.72, 0.8, 1.4]} />
      </Hoverable>
      {/* with the menu open, the counter itself is the way up to it */}
      <Hoverable hid="seat-menu" disabled={!here} onActivate={() => { play('tap'); sit('menu'); }}>
        <Touch at={[notes.kiosk[0], 0.5, Z]} size={[products.length * notes.bay + 0.7, 1, 1.3]} />
      </Hoverable>
      {products.map((p, i) => (
        <Hoverable key={p.id} hid={`pizza-${p.id}`} disabled={!here || (!!p.secret && !unlocked)} onActivate={() => { play('pop', 1 + i * 0.05); viewPizza(p.id); }}>
          <Touch at={[bayX(i), 1.36, Z]} size={[0.7, 0.68, 0.76]} />
        </Hoverable>
      ))}
    </group>
  );
}
