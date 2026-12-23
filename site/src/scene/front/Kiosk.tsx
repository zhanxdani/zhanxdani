import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { play } from '../../audio/sound';
import { products } from '../../content';
import { powerAt } from '../../lib/power';
import { allPizzasViewed, useStore } from '../../state/store';
import { Hoverable } from '../common';
import { Touch } from '../hall/Touch';
import notes from './baked.json';
import { bayX } from './kiosk';
import type { FrontParts } from './load';
import { CLASSIFIED, FOUND } from './writing';

const Z = notes.kiosk[2], REGULAR = products.filter((p) => !p.secret).map((p) => p.id);

/** The menu stand: every product is a pizza under glass, with its poster lit from behind. The one that is not on the menu shows itself once the others have been tasted. */
export function Kiosk({ front }: { front: FrontParts }) {
  const here = useStore((s) => s.zone === 'menu');
  const setZone = useStore((s) => s.setZone);
  const viewPizza = useStore((s) => s.viewPizza);
  const unlocked = useStore((s) => allPizzasViewed(s.viewedPizzas, REGULAR));
  const now = useRef(products.map(() => ({ up: 0, dome: 0, round: 0, light: 0, warm: 0, smoke: -1, still: false })));
  const thrown = useRef({ of: -1, out: 0 });
  const { kiosk, writing } = front;

  useEffect(() => {
    writing.show(CLASSIFIED, !unlocked);
    writing.show(FOUND, unlocked);
  }, [writing, unlocked]);
  // the pictures of the panel are large: have them come while the camera is still on its way
  useEffect(() => { if (here) for (const p of products) if (unlocked || !p.secret) new Image().src = p.art; }, [here, unlocked]);

  useFrame(({ clock, camera }, dt) => {
    const s = useStore.getState(), k = Math.min(1, dt * 4), still = s.reducedMotion;
    products.forEach((p, i) => {
      const n = now.current[i], picked = s.selectedPizza === p.id, locked = !!p.secret && !unlocked;
      const to = { up: picked ? 0.35 : 0, dome: picked ? 0.75 : 0 };
      if (picked || !n.still) {
        n.up += (to.up - n.up) * k;
        n.dome += (to.dome - n.dome) * k;
        // it is put back the way it lay
        n.round = picked && !still ? n.round + dt * 1.4 : n.round * (1 - k);
        n.still = !picked && n.dome < 1e-4 && Math.abs(n.round) < 1e-3;
        n.round %= Math.PI * 2;
        kiosk.serve(i, n.up, n.round, n.dome);
      }
      const light = locked ? 0.05 : powerAt(s.powerT, 3 + i * 0.18, 0.7, still) * (picked ? 1.25 : 0.82);
      const warm = locked ? 0.03 : s.hovered === `pizza-${p.id}` || s.hovered === 'menu' ? 1.7 : 1;
      n.light += (light - n.light) * k;
      n.warm += (warm - n.warm) * Math.min(1, dt * 9);
      const smoke = locked ? 1 : 0;
      if (n.smoke < 0) n.smoke = smoke;
      n.smoke += (smoke - n.smoke) * k;
      kiosk.show(i, n.light, n.warm, n.smoke);
    });
    const t = thrown.current, of = products.findIndex((p) => p.id === s.selectedPizza);
    if (of >= 0 && of !== t.of) { t.of = of; t.out = 0; }
    t.out = THREE.MathUtils.clamp(t.out + (of >= 0 ? dt * 0.9 : -dt * 3), 0, 1);
    kiosk.scatter(t.of, t.out, still ? 0 : clock.elapsedTime, camera);
  });

  return (
    <group>
      <primitive object={kiosk.group} />
      <Hoverable hid="menu" disabled={here} onActivate={() => { play('switch', 1.2); setZone('menu'); }}>
        <Touch at={[notes.kiosk[0], 1.55, Z]} size={[products.length * notes.bay + 1.2, 3.1, 1.3]} />
      </Hoverable>
      {products.map((p, i) => (
        <Hoverable key={p.id} hid={`pizza-${p.id}`} disabled={!here || (!!p.secret && !unlocked)} onActivate={() => { play('pop', 1 + i * 0.05); viewPizza(p.id); }}>
          <Touch at={[bayX(i), 1.36, Z]} size={[0.7, 0.68, 0.76]} />
        </Hoverable>
      ))}
    </group>
  );
}
