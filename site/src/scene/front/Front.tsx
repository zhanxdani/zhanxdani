import { use, useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { play } from '../../audio/sound';
import { sceneText, zones } from '../../content';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { useStore } from '../../state/store';
import { Hoverable } from '../common';
import { Touch } from '../hall/Touch';
import { day } from '../daylight';
import { walker } from '../walk/walk';
import { Car } from './Car';
import { Kiosk } from './Kiosk';
import { LAMPS, SLOT, setGlow, setLamps } from './light';
import { loadFront } from './load';

const WHITE = new THREE.Color('#ffffff'), LAMP = new THREE.Color(P.lamp), HOT = new THREE.Color('#ffcf94'), BULB = new THREE.Color(P.lampHot);
/** The neon arrows run down to the door, one after the other. */
const ARROWS = 5;

/**
 * The outside of the diner: the roof, the walls, the pylon with the atom, the sign, the pavement, the menu
 * stand, everything in the yard and the car. It was modelled and lit in Blender (scripts/hall/outside.py);
 * here its lamps come on one after the other, and whatever moves is moved.
 */
export function Front() {
  const gl = useThree((s) => s.gl);
  const front = use(loadFront(gl));
  const setZone = useStore((s) => s.setZone);
  const touched = useRef(new Float32Array(zones.length));
  const taps = useRef(0);
  // the sun looks through the scene for what casts a shadow only now and then: have it look again
  useEffect(() => { walker.remark = true; }, [front]);

  useFrame(({ clock }, dt) => {
    const s = useStore.getState(), t = clock.elapsedTime, still = s.reducedMotion, on = (at: number, flicker = 0.8) => powerAt(s.powerT, at, flicker, still);
    const { bulbs } = front;
    const atom = on(0.6, 1), post = on(1.2), sign = on(2.2, 1.1), street = on(2.6), stand = on(2.8, 0.7), car = on(2.4, 0.5);
    // the floodlights of the billboard have a cell that waits for dusk
    const bill = on(3.2) * THREE.MathUtils.smoothstep(day.night, 0.05, 0.4);
    const edge = [0, 1, 2].map((i) => on(1.8 + i * 0.25));

    // what they throw on everything round them is one picture: it comes up with the sum of them
    setLamps(atom * 0.05 + post * 0.05 + (edge[0] + edge[1] + edge[2]) * 0.15 + sign * 0.2 + street * 0.1 + stand * 0.1 + street * 0.05);
    front.floods.value = LAMPS * bill;

    const breathe = still ? 1 : 0.95 + 0.05 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
    setGlow(SLOT.edge, WHITE, 3 * edge[1], 1);
    setGlow(SLOT.porch, HOT, 5 * edge[2]);
    setGlow(SLOT.line, WHITE, 3 * sign, 1);
    setGlow(SLOT.reader, WHITE, 1.25 * on(2.45, 0.9), 1);
    setGlow(SLOT.lamp, HOT, 6 * sign);
    const step = Math.floor(t * 3.4) % (ARROWS + 2);
    for (let i = 0; i < ARROWS; i++) setGlow(SLOT.arrow + i, WHITE, sign * (still ? 2.6 : i === step ? 3.6 : i === step - 1 ? 1.9 : 0.75), 1);
    for (let i = 0; i < 2; i++) {
      setGlow(SLOT.slice + i, WHITE, 3 * sign * breathe, 1);
      setGlow(SLOT.star + i, WHITE, sign * (still ? 2.4 : 1.7 + 1.5 * Math.max(0, Math.sin(t * 2.6 + i * 2.2)) ** 3), 1);
    }
    for (let i = 0; i < 3; i++) setGlow(SLOT.steam + i, WHITE, sign * (still ? 2.2 : 0.7 + 2.1 * Math.max(0, Math.sin(t * 2.4 - i * 1.3))), 1);

    // the letters; the last one of the first row has a loose contact: it sputters for half a second every seven
    let loose = sign * breathe;
    if (s.signBroken) loose = 0.05;
    else if (!still && t % 7.3 > 6.5 && Math.floor((t % 7.3) * 3) % 2 === 0) loose *= 0.2;
    setGlow(SLOT.top, WHITE, 0.05 + 1.75 * sign * breathe, 1);
    setGlow(SLOT.flaky, WHITE, 0.05 + 1.75 * loose, 1);
    setGlow(SLOT.bottom, WHITE, 0.08 + 1.28 * sign * breathe, 1);

    // the atom: it spins faster when the reactor runs away
    const spin = t * (s.overload ? 3 : 1) * (still ? 0.4 : 1);
    setGlow(SLOT.nucleus, LAMP, atom * (2.2 + 0.4 * Math.sin(spin * 2)));
    for (let i = 0; i < 3; i++) {
      setGlow(SLOT.orbit + i, WHITE, 2.4 * atom, 1);
      bulbs.fly(i, spin * (1.1 + i * 0.25) + i * 2.1);
      bulbs.light('electrons', i, BULB, 0.4 + 3 * atom);
    }

    // round the sign every third bulb rests, and the gap walks on twice a second
    const gap = still ? 0 : Math.floor(t * 2);
    for (let i = 0; i < bulbs.rows.border[1]; i++) bulbs.light('border', i, BULB, 0.09 + sign * (!still && (i + gap) % 3 === 0 ? 0.45 : 2.4));
    const glowing = (name: 'edge0' | 'edge1' | 'edge2' | 'street' | 'bill', p: number, phase: number) => {
      const k = 0.09 + p * 2.4 * (still ? 1 : 0.94 + 0.06 * Math.sin(t * 1.7 + phase));
      for (let i = 0; i < bulbs.rows[name][1]; i++) bulbs.light(name, i, BULB, k);
    };
    edge.forEach((p, i) => glowing(`edge${i}` as 'edge0', p, i * 3.4));
    glowing('street', on(2.5), 5);
    glowing('bill', on(2.9), 8);
    bulbs.done();

    // the yard
    setGlow(SLOT.street, HOT, 9 * street);
    setGlow(SLOT.bill, HOT, 8 * bill);
    setGlow(SLOT.globe, HOT, 3 * post);
    setGlow(SLOT.pump, WHITE, 1.6 * on(1.5), 1);
    setGlow(SLOT.menu, WHITE, 1.2 * stand, 1);
    setGlow(SLOT.warm, HOT, 6 * on(3.05, 0.7));
    setGlow(SLOT.head, HOT, 2.4 * car);
    setGlow(SLOT.tail, WHITE, 3 * car, 1);
    zones.forEach((z, i) => {
      touched.current[i] += ((s.hovered === `sign-${z.id}` ? 1 : 0) - touched.current[i]) * Math.min(1, dt * 9);
      setGlow(SLOT.plate + i, LAMP, 0.6 * touched.current[i], 1);
    });
    // a breath of wind is enough for the ventilator on the roof
    if (!still) front.turner.rotateY(dt * (1.7 + 0.8 * Math.sin(t * 0.31)));
  });

  const tap = () => {
    const s = useStore.getState();
    if (s.signBroken) return;
    taps.current += 1;
    play('glitch', 1.4);
    if (taps.current < 5) return;
    taps.current = 0;
    s.set({ signBroken: true });
    window.setTimeout(() => {
      useStore.getState().set({ signBroken: false });
      play('switch');
      useStore.getState().toast$(sceneText.bugFixed);
    }, 2600);
  };

  return (
    <group>
      <primitive object={front.scene} />
      <group
        position={front.letters.tap.at}
        onClick={(e) => { e.stopPropagation(); tap(); }}
        onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { document.body.style.cursor = ''; }}
      >
        <Touch at={[0, 0, 0]} size={front.letters.tap.size} />
      </group>
      {zones.map((z, i) => (
        <Hoverable key={z.id} hid={`sign-${z.id}`} matrix={front.place(`plate${i}`).at} matrixAutoUpdate={false} onActivate={() => { play('switch', 1.2); setZone(z.id); }}>
          <Touch at={[0, 0, 0]} size={[1.45, 0.34, 0.1]} />
        </Hoverable>
      ))}
      <Kiosk front={front} />
      <Car front={front} />
    </group>
  );
}
