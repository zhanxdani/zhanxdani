import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { aiWorkflow } from '../../content';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { looksAt, useStore } from '../../state/store';
import { Z } from '../layout';
import { useDisc } from '../materials';
import { Pizza } from '../common';
import { doughShape } from '../pizza';
import { Wisps } from '../zones/Wisps';
import { kitchen } from '../zones/kitchen';
import { BAKED, BOARD, IN, LAND, PIN, ROLL, ROUND, THROW, TOP, TOSS, dough, ease, hands, reach, toss, type Hand } from './cook';
import { CHEST, SLOT, VOICE, setGlow } from './light';
import { lightAll } from './live';
import type { HallParts } from './load';

const HOT = new THREE.Color('#ffd9a6'), WARM = new THREE.Color(P.lamp), WHITE = new THREE.Color('#ffffff');

/** The oven's mouth, the stone in it and the spot on the counter, from where he stands. */
const MOUTH = new THREE.Vector3(Z.reactor.x - Z.chef.x, 1.13, Z.reactor.z + 1.34 - Z.chef.z);
const INSIDE = new THREE.Vector3(MOUTH.x, 0.975, MOUTH.z - 0.62);
const SERVE = new THREE.Vector3(kitchen.spot[0] - Z.chef.x, 1.089, kitchen.spot[1] - Z.chef.z);
/** The board's top is a little below the middle of the dough. */
const LIES = BOARD.y + 0.022;

/**
 * What he says, in a bubble over his head, one letter after another. `onWord` hears whether he is still at it.
 * What is still to come is there unseen, so the bubble has its size from the start; it stands on its tail, and
 * leans to whichever side the controls leave free (.bubble in ui/hud.css). It is as big on the screen from near and from
 * far, to be read. On the tour he only moves his mouth: there a card says it.
 */
function Speech({ line, onWord, mute }: { line: string; onWord: (talking: boolean) => void; mute: boolean }) {
  const [said, setSaid] = useState(0);
  useEffect(() => {
    let n = 0;
    const id = window.setInterval(() => {
      n += 1;
      setSaid(n);
      onWord(n < line.length);
      if (n >= line.length) window.clearInterval(id);
    }, 1000 / 28);
    return () => { window.clearInterval(id); onWord(false); };
  }, [line, onWord]);
  if (mute) return null;
  return (
    <Html position={[0.24, 2.6, 0.3]} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div className="bubble">{line.slice(0, said)}<span className="cursor" aria-hidden>▌</span><span className="untyped">{line.slice(said)}</span></div>
    </Html>
  );
}

/** Atomo-9 at work. His body is part of the kitchen's mesh; this turns him, bends his arms, and carries the pizza round. */
export function Cook({ part }: { part: HallParts['part'] }) {
  const all = useRef<THREE.Group>(null), pie = useRef<THREE.Group>(null), raw = useRef<THREE.Group>(null), sauce = useRef<THREE.Mesh>(null), dressed = useRef<THREE.Group>(null), plate = useRef<THREE.Group>(null);
  const from = useRef(new THREE.Vector3());
  const now = useRef({ talking: false, plated: false, turned: -0.35, glow: 0, pin: { z: 1, y: BOARD.y + PIN.r }, hands: hands(0) as [Hand, Hand], shut: 1 });
  const active = useStore(looksAt('chef')), tour = useStore((s) => s.tour);
  const pineapple = useStore((s) => s.pineapple);
  const reduced = useStore((s) => s.reducedMotion);
  const doughTop = useDisc('dough', 0.95);
  const [lineIdx, setLineIdx] = useState(0);
  const line = pineapple ? aiWorkflow.pineappleLine : aiWorkflow.robotLines[lineIdx % aiWorkflow.robotLines.length];
  const speaks = active || pineapple;
  const onWord = useCallback((talking: boolean) => { now.current.talking = talking; }, []);

  useLayoutEffect(() => { lightAll(all.current); });

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setLineIdx((i) => i + 1), 6500);
    return () => window.clearInterval(id);
  }, [active]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, s = useStore.getState(), n = now.current;
    const speed = reduced ? 0.5 : 1;
    // the round runs once the lamps are on; with motion reduced he only ever rolls the dough
    if (s.powerT > 4) kitchen.at = (kitchen.at + Math.min(dt, 0.1) * speed) % (reduced ? ROLL : ROUND);
    const c = reduced ? 1.2 + Math.sin((kitchen.at / ROLL) * Math.PI * 2) * 0.6 : kitchen.at;
    const awake = powerAt(s.powerT, 2.4, 0.8, reduced);
    const flinging = c > TOP - 0.3 && c < IN + 0.4, watching = c > BAKED - 0.5 && c < LAND + 0.6;

    const chef = part('live_chef');
    n.turned += ((speaks ? 0.15 : flinging ? -1.3 : watching ? -0.95 : -0.35) - n.turned) * Math.min(1, dt * 3);
    chef.rotation.set(0, n.turned, 0);

    // the hands go where the work is, and the joints follow
    const goal = hands(c), quick = 1 - Math.exp(-dt * 20);
    n.hands.forEach((hand, i) => {
      for (let k = 0; k < 3; k++) hand[k] += (goal[i][k] - hand[k]) * quick;
      const [shoulder, elbow] = reach(hand[0], hand[1]), side = i ? 'r' : 'l';
      part(`live_upper_${side}`).rotation.set(shoulder, 0, i ? -hand[2] : hand[2]);
      part(`live_fore_${side}`).rotation.set(elbow, 0, 0);
    });

    // the pin is in his hands while he rolls, and then goes on by itself to the far edge of the board
    const held = c < ROLL - 0.3 || c > ROUND - 0.15;
    const pin = part('live_pin'), to = held ? n.hands[0][1] : PIN.away, high = held ? n.hands[0][0] : BOARD.y + PIN.r;
    n.pin.z = held ? to : n.pin.z + (to - n.pin.z) * Math.min(1, dt * 7);
    n.pin.y = held ? high : n.pin.y + (high - n.pin.y) * Math.min(1, dt * 14);
    pin.position.set(0, n.pin.y, n.pin.z);
    pin.rotation.set(n.pin.z / PIN.r, 0, 0);

    // the pizza itself, in the frame of the spot he stands on
    kitchen.bake = ease(IN - 0.1, IN + 0.6, c) * (1 - ease(BAKED - 0.2, BAKED + 0.5, c));
    const g = pie.current;
    if (g) {
      const x = Math.sin(n.turned) * BOARD.z, z = Math.cos(n.turned) * BOARD.z;
      g.visible = c < LAND;
      let { wide, flat } = c < ROLL ? dough(c) : { wide: 1, flat: 1 };
      if (c < ROLL) {
        // a ball of dough, flattened stroke by stroke
        wide *= ease(0, 0.3, c);
        flat *= ease(0, 0.3, c);
        g.position.set(x, LIES + 0.02 * (flat - 1), z);
        g.rotation.set(0, n.turned, 0);
      } else if (c < TOSS) {
        const { up } = toss(c);
        wide = 1 + up * 0.22;
        g.position.set(x, LIES + up * 0.95, z);
        g.rotation.set(0, t * 4 * speed, 0);
      } else if (c < THROW) {
        g.position.set(x, LIES + 0.05 * ease(TOP, THROW, c), z);
        g.rotation.set(0, n.turned, 0);
        from.current.copy(g.position);
      } else if (c < BAKED) {
        // thrown flat, like a plate, through the oven's mouth and onto the stone: there one can watch it bake
        const f = ease(THROW + 0.1, IN - 0.3, c), slide = ease(IN - 0.34, IN + 0.12, c);
        g.position.lerpVectors(from.current, MOUTH, f).lerp(INSIDE, slide);
        g.position.y += Math.sin(f * Math.PI) * 0.55;
        g.rotation.set(0, Math.min(c, IN + 0.12) * 11 + Math.max(0, c - IN) * 0.35, 0);
      } else {
        // and out again onto the counter
        const f = ease(BAKED + 0.25, LAND, c), slide = ease(BAKED, BAKED + 0.3, c);
        g.position.lerpVectors(INSIDE, MOUTH, slide).lerp(SERVE, f);
        g.position.y += Math.sin(f * Math.PI) * 0.7;
        g.rotation.set(0, t * 9 * (1 - f), 0);
      }
      g.scale.set(Math.max(0.01, wide), Math.max(0.01, flat), Math.max(0.01, wide));
      if (sauce.current) { sauce.current.visible = c > TOSS && c < TOSS + 2.3; sauce.current.scale.setScalar(Math.max(0.01, ease(TOSS + 0.2, TOSS + 1.2, c))); }
      // the works start as a heap in the middle, spread out over the dough and settle, and what is under them sinks away: then it is one pizza
      const spread = ease(TOSS + 1.5, TOSS + 2.3, c), left = 1 - 0.5 * spread;
      if (dressed.current) { dressed.current.visible = c > TOSS + 1.5; dressed.current.scale.setScalar(0.7 + 0.3 * spread); dressed.current.position.y = 0.026 - 0.0215 * spread; }
      if (raw.current) { raw.current.visible = spread < 0.99; raw.current.scale.y = left; raw.current.position.y = 0.021 * (left - 1); }
    }
    // the one on the counter stays until the next is nearly ready
    if (c >= LAND) n.plated = true;
    if (c > TOSS && c < LAND) n.plated = false;
    const there = n.plated ? (c >= LAND ? 1 : 1 - ease(TOSS - 0.6, TOSS, c)) : 0;
    kitchen.served = n.plated && c >= LAND ? 1 - ease(LAND + 5, ROUND, c) : 0;
    if (plate.current) { plate.current.visible = there > 0.01; plate.current.scale.setScalar(Math.max(0.01, there)); }

    // his face: the eyes light up for company, he blinks, and his mouth is a row of lamps that move while he talks
    n.glow += ((speaks ? 2.4 : 1) - n.glow) * Math.min(1, dt * 4);
    setGlow(SLOT.eyes, HOT, 1.5 * n.glow * awake, 1);
    const blink = reduced ? 0 : Math.max(0, 1 - Math.abs((t % 4.7) - 0.12) / 0.12, 1 - Math.abs((t % 11.3) - 0.42) / 0.12);
    const shut = awake < 0.5 ? 1 : Math.max(blink, 0.22 * (1 - ease(1, 2.2, n.glow)));
    n.shut += (shut - n.shut) * Math.min(1, dt * 26);
    part('live_lids').rotation.set((n.shut - 0.5) * 1.25, 0, 0);
    setGlow(SLOT.brain, WARM, awake * (1.5 + (reduced ? 0 : Math.sin(t * 3) * 0.4) + (speaks ? 1 : 0)), 3);
    for (let i = 0; i < VOICE; i++) {
      const high = Math.abs(Math.sin(t * 13 + i * 2.1) * Math.sin(t * 7.3 - i * 1.3)) * (1 - Math.abs(i - 4) * 0.12);
      setGlow(SLOT.voice + i, WHITE, awake * (n.talking ? 0.2 + (reduced ? 0.7 : 2.6 * high) : 0.22), 1);
    }
    // the lamps on his chest: at the board, in the oven, ready
    [c < TOP, c >= THROW && c < BAKED, c >= BAKED || pineapple].forEach((on, i) => i < CHEST && setGlow(SLOT.chest + i, WHITE, awake * (on ? 2.4 : 0.06), 1));
    // he adjusts the antenna every so often
    const beat = t % 9;
    part('live_antenna').rotation.set(0, 0, reduced ? 0 : beat > 8 ? Math.sin((beat - 8) * Math.PI * 4) * 0.25 : Math.sin(t * 1.3) * 0.04);
    setGlow(SLOT.tip, WHITE, awake * (beat > 8 ? 3 : 1.1), 1);
  });

  return (
    <group ref={all} position={[Z.chef.x, 0, Z.chef.z]}>
      {/* the pizza on its way round the kitchen: dough, then sauce, then the works */}
      <group ref={pie} position={[0, LIES, BOARD.z]} userData={{ noCast: true }}>
        <group ref={raw}>
          <mesh geometry={doughShape(0.22, 0.042)}><meshStandardMaterial map={doughTop} bumpMap={doughTop} bumpScale={2} roughness={0.85} /></mesh>
          <mesh ref={sauce} position={[0, 0.0225, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}><circleGeometry args={[0.178, 28]} /><meshStandardMaterial color="#a82a1a" roughness={0.4} /></mesh>
        </group>
        <group ref={dressed} position={[0, 0.0045, 0]} visible={false}><Pizza radius={0.224} /></group>
      </group>
      <group ref={plate} position={SERVE} visible={false} userData={{ noCast: true }}><Pizza radius={0.222} /></group>
      <Wisps position={[SERVE.x, SERVE.y + 0.04, SERVE.z]} power={() => kitchen.served} count={10} rise={0.75} spread={0.16} size={0.17} />
      {/* the oven breathes while it bakes: out of the stack, and round the rim of its mouth */}
      <Wisps position={[MOUTH.x, 3.02, MOUTH.z - 1.84]} power={() => kitchen.bake} count={16} rise={1.3} spread={0.3} size={0.26} />
      <Wisps position={[MOUTH.x, 1.72, MOUTH.z - 0.2]} power={() => kitchen.bake * 0.7} count={8} rise={0.7} spread={0.2} size={0.18} />
      {/* the pineapple pizza appears on the counter when summoned */}
      {pineapple && (
        <group position={[0.42 - Z.chef.x, 1.08, 0.86 - Z.chef.z]}>
          <Pizza />
          <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.07, 0.07, 0.03, 8]} /><meshStandardMaterial color="#ffd23f" /></mesh>
        </group>
      )}
      {speaks && <Speech key={line} line={line} onWord={onWord} mute={tour} />}
    </group>
  );
}
