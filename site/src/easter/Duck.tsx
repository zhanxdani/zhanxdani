import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { t } from '../lang';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { stamp } from '../loyalty/card';
import { Cast } from '../scene/cast';
import { car } from '../scene/drive/drive';
import { Duck } from '../scene/game/Memes';
import { floorY, walker } from '../scene/walk/walk';

/** Far out behind the diner, in the lee of a cactus: nobody sees it from the lot. */
const AT: [number, number] = [3.95, -27.5];

/** A secret: the rubber duck every bug gets explained to, hiding out in the desert. Walk or drive up to it; it answers when it is pressed. */
export function HiddenDuck() {
  const root = useRef<THREE.Group>(null), wing = useRef<THREE.Group>(null);
  const hop = useRef(9);
  const was = useRef(false);

  useFrame(({ clock }, delta) => {
    const g = root.current;
    if (!g) return;
    const s = useStore.getState();
    const out = s.walk && s.phase === 'scene' && !s.zone && !s.admin;
    const x = s.driving ? car.x : walker.pos.x, z = s.driving ? car.z : walker.pos.z;
    const close = out && Math.hypot(x - AT[0], z - AT[1]) < (s.driving ? 3.4 : 2.2);
    if (close && !was.current) {
      hop.current = 0;
      if (s.stamps.includes('duck')) s.toast$(t('Quack.', 'Кря.'), 1800);
      else { stamp('duck'); window.setTimeout(() => useStore.getState().toast$(t('The debug duck. It already knew what was wrong.', 'Утка-отладчица. Она давно знала, в чём ошибка.'), 3800), 700); }
    }
    was.current = close;
    hop.current += Math.min(delta, 0.05);
    const k = hop.current < 0.9 ? Math.abs(Math.sin(hop.current * 7)) * (1 - hop.current / 0.9) : 0;
    g.position.set(AT[0], floorY(AT[0], AT[1]) + k * 0.35, AT[1]);
    g.rotation.y = Math.atan2(x - AT[0], z - AT[1]) * (out ? 1 : 0) + Math.sin(clock.elapsedTime * 0.8) * 0.1;
    if (wing.current) wing.current.rotation.z = -k * 1.2;
  });

  return (
    <group ref={root} scale={0.5} userData={{ noCast: true }} onClick={(e) => { e.stopPropagation(); hop.current = 0; play('quack'); }}>
      <Cast lamps={false}><Duck coat={P.tomato} skin="#ffd23a" glow={false} arm={wing} /></Cast>
    </group>
  );
}
