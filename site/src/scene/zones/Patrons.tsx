import { createRef, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../state/store';
import { Figure } from '../game/Figures';
import { Seated } from '../game/looks';
import { kitchen } from './kitchen';

/**
 * The stools at the counter (Building.tsx) that get sat on, and how high a seat is. The third
 * stool is left free: whoever sat there would hide the cook at work from the lot.
 */
const STOOLS = [-1.3, -2.4];
const STOOL_Z = 1.7, SEAT = 0.7215;

/**
 * Who can sit at the counter, by their number in Figures.tsx, and how each one is put on a stool:
 * how far up, and how far toward the counter. Those with trousers sit (parts.tsx bends the knees);
 * a skirt or a poncho drapes over the stool; the small ones are stood on the seat.
 */
const SEATS: Record<number, [number, number]> = {
  0: [0.14, 0.06], 2: [0.34, 0.06], 3: [0.22, 0.04], 10: [0.09, 0.12],
  1: [0.3, 0], 4: [0.3, 0],
  6: [SEAT, 0], 7: [SEAT, 0], 8: [SEAT, 0], 9: [SEAT, 0], 13: [SEAT - 0.02, 0], 14: [SEAT, 0], 15: [SEAT, 0],
  11: [0.42, 0],
};
const KINDS = Object.keys(SEATS).map(Number);
/** The stool in front of the oven's window takes only the short ones, so the core still shows over their heads. */
const SHORT = [6, 7, 8, 9, 15];
const pick = <T,>(of: T[]) => of[Math.floor(Math.random() * of.length)];

type Patron = { kind: number; hue: number; ph: number; arm: RefObject<THREE.Group | null> };

/** Two at random, no two alike. */
function regulars(): Patron[] {
  const small = pick(SHORT);
  return [pick(KINDS.filter((k) => k !== small)), small].map((kind) => ({ kind, hue: Math.floor(Math.random() * 5), ph: Math.random() * 6.28, arm: createRef<THREE.Group>() }));
}

/**
 * The regulars at the counter, when the delivery game is not using them: the same figures the
 * game hands pizzas to, sat on the stools with their backs to the lot. They shift on their seats,
 * lift a hand now and then, and turn to the pizza when one lands beside them. During a shift they
 * are out on the lot ordering, so the stools are empty; a different lot comes in afterwards.
 */
export function Patrons() {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const playing = useStore((s) => s.game.status === 'playing');
  const lit = useStore((s) => s.powerT > 3);
  const [all, setAll] = useState<Patron[]>(regulars);
  const bodies = useRef<(THREE.Group | null)[]>([]);
  // when a shift ends, someone else has taken the stools
  useEffect(() => useStore.subscribe((s, prev) => { if (prev.game.status === 'playing' && s.game.status !== 'playing') setAll(regulars()); }), []);
  // on a phone, just the one
  const patrons = useMemo(() => (mobile ? all.slice(0, 1) : all), [all, mobile]);
  const seats = useMemo(() => patrons.map((p, i) => ({ x: STOOLS[i], lift: SEATS[p.kind][0], z: STOOL_Z - SEATS[p.kind][1] })), [patrons]);

  useFrame(({ clock }) => {
    const t = reduced ? 0 : clock.elapsedTime;
    patrons.forEach((p, i) => {
      const g = bodies.current[i];
      if (!g) return;
      // facing the counter, with a look toward the pizza when it is fresh
      const toPizza = Math.atan2(kitchen.spot[0] - seats[i].x, -(kitchen.spot[1] - seats[i].z)) * -1;
      const look = kitchen.served * Math.max(-0.7, Math.min(0.7, toPizza)) * 0.8;
      g.rotation.y = Math.PI + look + Math.sin(t * 0.4 + p.ph) * 0.07;
      g.rotation.z = Math.sin(t * 0.63 + p.ph * 2) * 0.012;
      const arm = p.arm.current;
      if (arm) {
        // the free arm rests toward the counter; every so often it comes up, as if to a cup
        const sip = reduced ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.45 + p.ph * 3)), 12);
        arm.rotation.set(1.72 - sip * 0.85 - kitchen.served * 0.25, 0, 0);
      }
    });
  });

  if (playing || !lit) return null;
  return (
    <Seated.Provider value>
      <group userData={{ noCast: true }}>
        {patrons.map((p, i) => (
          <group key={`${i}-${p.kind}-${p.hue}`} ref={(g) => { bodies.current[i] = g; }} position={[seats[i].x, seats[i].lift, seats[i].z]} rotation={[0, Math.PI, 0]}>
            <Figure kind={p.kind} hue={p.hue} gold={false} arm={p.arm} />
          </group>
        ))}
      </group>
    </Seated.Provider>
  );
}
