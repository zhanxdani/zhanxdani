import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { fuelRods } from '../../content';
import { play } from '../../audio/sound';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { useStore } from '../../state/store';
import { Hoverable } from '../common';
import { Z } from '../layout';
import { kitchen } from '../zones/kitchen';
import { Cook } from './Cook';
import { SLOT, setCore, setGlow } from './light';
import type { HallParts } from './load';
import { Touch } from './Touch';

const WHITE = new THREE.Color('#ffffff'), LAMP = new THREE.Color(P.lamp), HOT = new THREE.Color('#ffd9a6'), GREEN = new THREE.Color(P.reactor);

/** How far a fuel rod goes down into its slot. */
const SINK = 0.42;
/** Seconds the television takes to warm up: a white line that opens into the picture. */
const WARM_UP = 1.1;

/** Where a gauge's needle points for a reading from 0 to 1: the scale runs from the lower left to the lower right (see `dial` in scripts/hall/maps.py). */
const onDial = (reading: number) => (126 - 252 * Math.min(1.02, Math.max(-0.02, reading))) * (Math.PI / 180);

/** Behind the counter: the reactor oven with its fuel rods and gauges, the board with their names, and the cook; and by the door the television. */
export function Kitchen({ hall }: { hall: HallParts }) {
  const zone = useStore((s) => s.zone);
  const setZone = useStore((s) => s.setZone);
  const now = useRef({ oven: 0, tv: 0, click: 0, heat: 0.36, down: new Float32Array(fuelRods.length), moved: true, touched: { reactor: 0, chef: 0, about: 0 } });
  // the slot runs all the way round the deck: the first rod stands in front, the others follow to the right
  const stand = useMemo(() => fuelRods.map((_, i) => {
    const at = new THREE.Vector3(Z.reactor.x, 0, Z.reactor.z);
    return new THREE.Matrix4().makeTranslation(at)
      .multiply(new THREE.Matrix4().makeRotationY((i / fuelRods.length) * Math.PI * 2))
      .multiply(new THREE.Matrix4().makeTranslation(at.negate()))
      .multiply(hall.rods.stood);
  }), [hall]);

  useFrame(({ clock }, dt) => {
    const s = useStore.getState(), n = now.current, t = clock.elapsedTime, still = s.reducedMotion;
    const { part, turn, rods, notices, television } = hall;

    for (const id of ['reactor', 'chef', 'about'] as const) {
      n.touched[id] += ((s.hovered === id ? 1 : 0) - n.touched[id]) * Math.min(1, dt * 9);
      setGlow(id === 'reactor' ? SLOT.reactor : id === 'chef' ? SLOT.chef : SLOT.tv, LAMP, 0.5 * n.touched[id], 1);
    }
    for (let i = 0; i < 3; i++) setGlow(SLOT.pendants + i, HOT, 9 * powerAt(s.powerT, 1.4 + i * 0.25, 0.8, still));
    const lamps = powerAt(s.powerT, 1.9, 0.8, still);
    setGlow(SLOT.sconce, HOT, 6 * lamps);
    setGlow(SLOT.shelf, HOT, 4 * lamps);

    // the core: it breathes, flares when somebody comes to look, and burns hotter with a pizza in there
    const open = s.zone === 'reactor';
    n.oven = open ? n.oven + dt : 0;
    const power = powerAt(s.powerT, 0.3, 1.4, still);
    const pulse = still ? 0.8 : 0.65 + 0.35 * Math.sin(t * 2.2);
    const burn = power * pulse * (open ? 1.4 + Math.max(0, 1 - n.oven) : 1) * (s.overload ? 1.8 : 1) * (1 + kitchen.bake * 0.9);
    setCore(burn);
    setGlow(SLOT.core, GREEN, 2 * burn, 3);
    setGlow(SLOT.electrons, GREEN, 2.4 * burn);
    if (!still) {
      const fast = 1 + kitchen.bake * 2 + (s.overload ? 3 : 0);
      part('live_core').rotateY(dt * 0.35 * fast * power);
      part('live_orbit').rotateY(-dt * 1.1 * fast * power);
    }

    // the gauges: core, heat and crust
    n.heat += ((open ? 0.7 : 0.36) + (s.overload ? 0.4 : 0) - n.heat) * Math.min(1, dt * 2);
    [n.heat, n.heat * 0.7 + kitchen.bake * 0.3, 0.12 + kitchen.bake * 0.62 + (s.overload ? 0.3 : 0)].forEach((reading, i) => {
      const shake = still ? 0 : Math.sin(t * (3 + i)) * 0.012 + Math.sin(t * 11 + i * 2) * 0.006;
      turn(`live_needle${i}`, 'z', onDial(power * (reading + shake)));
    });
    setGlow(SLOT.warning, WHITE, power * (still || Math.floor(t * 1.2) % 2 === 0 ? 3.4 : 0.1), 1);
    [1.6, kitchen.bake > 0.1 ? 2.4 : 0.08, open || s.overload ? 2.4 : 0.08, 1.6].forEach((bright, i) => setGlow(SLOT.jewels + i, WHITE, power * bright, 1));

    // the fuel rods go down one by one while the zone is open, and come up together
    let lit = 0;
    fuelRods.forEach((_, i) => {
      const k = Math.min(1, Math.max(0, (n.oven - 0.3 - i * 0.28) * 1.6));
      const to = open ? 1 - (1 - k) ** 3 : Math.max(0, n.down[i] - dt * 1.5);
      if (to !== n.down[i]) { n.down[i] = to; n.moved = true; }
      if (to > 0.9) lit++;
    });
    if (n.moved) {
      n.moved = false;
      stand.forEach((m, i) => {
        const y = m.elements[13];
        m.elements[13] = y - SINK * n.down[i];
        rods.mesh.setMatrixAt(i, m);
        m.elements[13] = y;
      });
      rods.mesh.instanceMatrix.needsUpdate = true;
    }
    notices.draw(lit);

    // the television: a station card, until somebody switches it on
    const on = s.zone === 'about';
    n.tv = on ? n.tv + dt : 0;
    const { uTime, uPower, uLine } = television.mat.uniforms;
    const warm = n.tv / WARM_UP;
    uTime.value = t;
    uPower.value = on ? (warm < 1 ? 0 : 1) : 0.3 * powerAt(s.powerT, 3.4, 0.6, still);
    if (on && warm < 1) uLine.value.set(still ? warm : Math.min(1, warm * 2.2), still ? warm : Math.max(0.012, (warm - 0.45) / 0.55));
    else uLine.value.set(0, 0);
    television.draw(on ? (still ? 99 : 1 + (n.tv - WARM_UP) * 9) : 0);
    n.click += ((on ? 1 : 0) - n.click) * Math.min(1, dt * 14);
    turn('live_channel', 'z', -n.click * (Math.PI / 6));
  });

  return (
    <>
      <Hoverable hid="reactor" onActivate={() => { play('switch'); setZone('reactor'); }} disabled={zone === 'reactor'}>
        <Touch at={[Z.reactor.x, 1.35, Z.reactor.z + 0.15]} size={[2.1, 2.7, 2.3]} />
      </Hoverable>
      <Hoverable hid="chef" onActivate={() => { play('blip'); setZone('chef'); }} disabled={zone === 'chef'}>
        <Touch at={[Z.chef.x, 1, Z.chef.z]} size={[1, 2, 0.9]} />
      </Hoverable>
      <Hoverable hid="about" onActivate={() => { play('tvOn'); setZone('about'); }} disabled={zone === 'about'}>
        <Touch at={[Z.about.x, 0.9, Z.about.z]} size={[1.15, 1.8, 0.75]} turn={0.15} />
      </Hoverable>
      <Cook part={hall.part} />
    </>
  );
}
