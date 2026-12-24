import { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { aiWorkflow } from '../../content';
import { useStore } from '../../state/store';
import { Hoverable, Pizza, chrome } from '../common';
import { useDisc, useMat, usePicture, useSheet } from '../materials';
import { Z } from '../layout';
import { play } from '../../audio/sound';
import { kitchen } from './kitchen';
import { Wisps } from './Wisps';

/**
 * The cook's round, in seconds: roll the dough out, toss it, dress it, fling it into the reactor
 * oven, wait while it bakes, and catch the eye of whoever is at the counter when it lands there.
 */
const ROLL = 5, TOSS = 9.4, TOP = 12.4, THROW = 12.8, IN = 14, BAKED = 18.4, LAND = 19.6, ROUND = 26;
/** Where the dough lies on the robot's board, in the robot's own frame: height, and how far in front. */
const BOARD_Y = 1.045, BOARD_Z = 1.0;
/** The oven's window and the spot on the counter, relative to where the robot stands. */
const MOUTH = new THREE.Vector3(Z.reactor.x - Z.chef.x, 1.25, Z.reactor.z + 1.32 - Z.chef.z);
const INSIDE = new THREE.Vector3(MOUTH.x, 1.25, MOUTH.z - 0.42);
const SERVE = new THREE.Vector3(kitchen.spot[0] - Z.chef.x, 1.085, kitchen.spot[1] - Z.chef.z);
const ease = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

function useTyped(text: string, on: boolean, cps = 28) {
  const [out, setOut] = useState('');
  useEffect(() => {
    if (!on) { setOut(''); return; }
    let i = 0;
    setOut('');
    const id = window.setInterval(() => {
      i += 1;
      setOut(text.slice(0, i));
      if (i % 3 === 0) play('blip', 1.6 + Math.random() * 0.4);
      if (i >= text.length) window.clearInterval(id);
    }, 1000 / cps);
    return () => window.clearInterval(id);
  }, [text, on, cps]);
  return out;
}

/** Atomo-9: a chrome 50s robot with a glass-jar head, antennae and claws. */
export function RobotChef() {
  const root = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const dough = useRef<THREE.Group>(null);
  const pie = useRef<THREE.Group>(null);
  const sauce = useRef<THREE.Mesh>(null);
  const dressed = useRef<THREE.Group>(null);
  const plate = useRef<THREE.Group>(null);
  const pin = useRef<THREE.Group>(null);
  const pinRest = useRef<THREE.Mesh>(null);
  // whether a pizza from the round before is still on the counter
  const round = useRef({ plated: false });
  const from = useRef(new THREE.Vector3());
  const antenna = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.MeshStandardMaterial[]>([]);
  const brain = useRef<THREE.MeshStandardMaterial>(null);
  const active = useStore((s) => s.zone === 'chef');
  const pineapple = useStore((s) => s.pineapple);
  const reduced = useStore((s) => s.reducedMotion);
  const setZone = useStore((s) => s.setZone);
  const chest = usePicture('chest');
  const doughTop = useDisc('dough', 0.95);
  const tread = useMat('hammer', 1, 1);
  const track = useSheet('tread', 1, 2), linen = useSheet('cloth', 3, 2);
  const wood = useSheet('card', 1, 1);
  const [lineIdx, setLineIdx] = useState(0);
  const line = pineapple ? aiWorkflow.pineappleLine : aiWorkflow.robotLines[lineIdx % aiWorkflow.robotLines.length];
  const typed = useTyped(line, active || pineapple);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setLineIdx((i) => i + 1), 6500);
    return () => window.clearInterval(id);
  }, [active]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const sp = reduced ? 0.5 : 1;
    // the round runs once the lamps are on; with motion reduced the cook only ever rolls the dough
    const r = round.current;
    if (useStore.getState().powerT > 4) kitchen.at = (kitchen.at + Math.min(dt, 0.1) * sp) % (reduced ? ROLL : ROUND);
    const c = reduced ? 1.2 + Math.sin(kitchen.at / ROLL * Math.PI * 2) * 0.6 : kitchen.at;
    const flinging = c > TOP - 0.3 && c < IN + 0.4, watching = c > BAKED - 0.5 && c < LAND + 0.6;
    if (root.current) {
      const targetY = active || pineapple ? 0.15 : flinging ? -1.3 : watching ? -0.95 : -0.35;
      root.current.rotation.y += (targetY - root.current.rotation.y) * Math.min(1, dt * 3);
    }
    const ry = root.current?.rotation.y ?? -0.35;
    let left = -0.5, right = -0.5;
    const rolling = c < ROLL;
    if (rolling) {
      // the pin goes back and forth over the dough, and the arms with it
      const stroke = Math.sin(c * 3.4);
      left = right = -1.27 - stroke * 0.085;
      if (pin.current) { pin.current.position.z = BOARD_Z + 0.04 + stroke * 0.085; pin.current.rotation.x = c * 3.4 * 1.4; }
    } else if (c < TOSS) {
      // three throws: the arms pump, the dough flies up and spins
      left = right = -1.1 - Math.abs(Math.sin(((c - ROLL) / (TOSS - ROLL)) * Math.PI * 3)) * 0.6;
    } else if (c < TOP) {
      // sauce with one claw, the rest with the other
      left = -1.24 + Math.sin(c * 9) * 0.1;
      right = -1.24 - Math.sin(c * 9) * 0.1;
    } else if (c < THROW) {
      left = right = -1.24 + ease(TOP, THROW, c) * 0.5;
    } else if (c < IN) {
      left = right = -0.74 - ease(THROW, THROW + 0.22, c) * 1.2 + ease(THROW + 0.5, IN, c) * 1.4;
    } else if (c < BAKED) {
      // waiting on the oven: a claw drums on the board
      left = -0.5;
      right = -0.5 - Math.max(0, Math.sin(c * 7)) * 0.07;
    } else if (c < LAND + 0.8) {
      // both arms up as it comes out
      left = right = -0.5 - ease(BAKED, BAKED + 0.4, c) * 1.5 + ease(LAND, LAND + 0.8, c) * 1.5;
    }
    if (armL.current) armL.current.rotation.x = left;
    if (armR.current) armR.current.rotation.x = right;
    if (pin.current) pin.current.visible = rolling;
    if (pinRest.current) pinRest.current.visible = !rolling;

    // the pizza itself, in the frame of the spot the robot stands on
    kitchen.bake = ease(IN - 0.1, IN + 0.6, c) * (1 - ease(BAKED - 0.2, BAKED + 0.5, c));
    const g = pie.current;
    if (g) {
      const bx = Math.sin(ry) * BOARD_Z, bz = Math.cos(ry) * BOARD_Z;
      g.visible = c < IN || (c >= BAKED && c < LAND);
      let flat = 1, wide = 1;
      if (c < ROLL) {
        // a ball of dough, flattened stroke by stroke
        const k = ease(0.2, ROLL, c);
        wide = 0.45 + 0.55 * k; flat = 2.6 - 1.6 * k;
        g.position.set(bx, BOARD_Y + 0.02 * (flat - 1), bz);
        g.rotation.set(0, ry, 0);
      } else if (c < TOSS) {
        const h = Math.abs(Math.sin(((c - ROLL) / (TOSS - ROLL)) * Math.PI * 3));
        wide = 1 + h * 0.22;
        g.position.set(bx, BOARD_Y + h * 0.95, bz);
        g.rotation.set(0, t * 4 * sp, 0);
      } else if (c < THROW) {
        g.position.set(bx, BOARD_Y, bz);
        g.rotation.set(0, ry, 0);
        from.current.copy(g.position);
      } else if (c < IN) {
        // thrown flat, like a plate, into the oven's window
        const f = ease(THROW + 0.1, IN - 0.35, c), slide = ease(IN - 0.35, IN, c);
        g.position.lerpVectors(from.current, MOUTH, f).lerp(INSIDE, slide);
        g.position.y += Math.sin(f * Math.PI) * 0.55;
        g.rotation.set(0, t * 11, 0);
        wide = 1 - slide * 0.6;
      } else if (c >= BAKED) {
        // and out again, baked, onto the counter
        const f = ease(BAKED + 0.25, LAND, c), slide = ease(BAKED, BAKED + 0.3, c);
        g.position.lerpVectors(INSIDE, MOUTH, slide).lerp(SERVE, f);
        g.position.y += Math.sin(f * Math.PI) * 0.7;
        g.rotation.set(0, t * 9 * (1 - f), 0);
        wide = 0.4 + slide * 0.6;
      }
      g.scale.set(wide, flat, wide);
      const sauced = ease(TOSS + 0.2, TOSS + 1.2, c);
      if (sauce.current) { sauce.current.visible = c > TOSS && c < TOSS + 1.9; sauce.current.scale.setScalar(Math.max(0.01, sauced)); }
      if (dressed.current) { dressed.current.visible = c > TOSS + 1.5; dressed.current.scale.setScalar(0.7 + 0.3 * ease(TOSS + 1.5, TOSS + 2.2, c)); }
    }
    // the one on the counter stays until the next is nearly ready
    if (c >= LAND) r.plated = true;
    if (c > TOSS && c < LAND) r.plated = false;
    const there = r.plated ? (c >= LAND ? 1 : 1 - ease(TOSS - 0.6, TOSS, c)) : 0;
    kitchen.served = r.plated && c >= LAND ? 1 - ease(LAND + 5, ROUND, c) : 0;
    if (plate.current) { plate.current.visible = there > 0.01; plate.current.scale.setScalar(Math.max(0.01, there)); }
    // adjusts the antenna every so often
    if (antenna.current) {
      const cyc = t % 9;
      antenna.current.rotation.z = cyc > 8 ? Math.sin((cyc - 8) * Math.PI * 4) * 0.25 : Math.sin(t * 1.3) * 0.04;
    }
    const glow = active || pineapple ? 2.8 : 0.9;
    eyes.current.forEach((m) => m && (m.emissiveIntensity += (glow - m.emissiveIntensity) * Math.min(1, dt * 4)));
    if (brain.current) brain.current.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.5 + (active ? 1 : 0);
  });

  const eyeMat = (i: number) => <meshStandardMaterial ref={(m) => { if (m) eyes.current[i] = m; }} color={P.lampHot} emissive={P.lamp} emissiveIntensity={0.9} toneMapped={false} />;

  return (
    <group position={[Z.chef.x, 0, Z.chef.z]}>
      <Hoverable hid="chef" onActivate={() => { play('blip'); setZone('chef'); }} disabled={active}>
        <group ref={root} rotation={[0, -0.35, 0]}>
          {/* tracked base */}
          <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.8, 0.3, 0.6]} /><meshStandardMaterial map={tread} bumpMap={tread} bumpScale={0.8} color="#8f959c" metalness={0.6} roughness={0.45} /></mesh>
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} position={[x, 0.17, 0]}><boxGeometry args={[0.1, 0.34, 0.66]} /><meshStandardMaterial color="#8a8683" map={track} bumpMap={track} bumpScale={2} roughness={0.9} /></mesh>
          ))}
          {/* torso: a chrome barrel with a tomato bib */}
          <mesh castShadow position={[0, 0.95, 0]}><cylinderGeometry args={[0.34, 0.42, 1.2, 20]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.1, 0.36]}><boxGeometry args={[0.38, 0.5, 0.04]} /><meshStandardMaterial {...chrome} /></mesh>
          {/* the chest plate: an enamelled control panel with a gauge, lamps and a speaker */}
          <mesh position={[0, 1.1, 0.3815]}><planeGeometry args={[0.36, 0.48]} /><meshStandardMaterial map={chest} roughness={0.45} metalness={0.15} emissive="#ffffff" emissiveMap={chest} emissiveIntensity={0.14} /></mesh>
          {/* chest dials */}
          <mesh position={[-0.2, 0.75, 0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 12]} /><meshStandardMaterial color={P.mustard} /></mesh>
          <mesh position={[0.2, 0.75, 0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 12]} /><meshStandardMaterial color={P.cream} /></mesh>
          {/* neck and glass-jar head */}
          <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.12, 0.14, 0.12, 12]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.66, 0]}><cylinderGeometry args={[0.3, 0.3, 0.04, 20]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.95, 0]}>
            <sphereGeometry args={[0.3, 24, 18]} />
            <meshPhysicalMaterial color="#ffe9c8" transparent opacity={0.3} roughness={0.05} metalness={0.1} clearcoat={1} />
          </mesh>
          <mesh position={[0, 1.95, 0]}>
            <icosahedronGeometry args={[0.13, 1]} />
            <meshStandardMaterial ref={brain} color={P.lamp} emissive={P.ember} emissiveIntensity={1} toneMapped={false} flatShading />
          </mesh>
          {/* eyes */}
          <mesh position={[-0.1, 1.98, 0.26]}><sphereGeometry args={[0.045, 10, 10]} />{eyeMat(0)}</mesh>
          <mesh position={[0.1, 1.98, 0.26]}><sphereGeometry args={[0.045, 10, 10]} />{eyeMat(1)}</mesh>
          {/* a tiny chef's hat on the jar */}
          <mesh position={[0, 2.28, 0]}><cylinderGeometry args={[0.16, 0.14, 0.1, 16]} /><meshStandardMaterial color={P.cream} map={linen} bumpMap={linen} bumpScale={1} roughness={0.9} /></mesh>
          <mesh position={[0, 2.4, 0]}><sphereGeometry args={[0.17, 12, 10]} /><meshStandardMaterial color={P.cream} map={linen} bumpMap={linen} bumpScale={1} roughness={0.9} /></mesh>
          {/* antennae */}
          <group ref={antenna} position={[0.18, 2.2, 0]} rotation={[0, 0, 0]}>
            <mesh position={[0, 0.15, 0]} rotation={[0, 0, -0.3]}><cylinderGeometry args={[0.01, 0.01, 0.35, 6]} /><meshStandardMaterial {...chrome} /></mesh>
            <mesh position={[0.05, 0.33, 0]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color={P.red} emissive={P.red} emissiveIntensity={1.5} toneMapped={false} /></mesh>
          </group>
          <group position={[-0.18, 2.2, 0]}>
            <mesh position={[0, 0.12, 0]} rotation={[0, 0, 0.3]}><cylinderGeometry args={[0.01, 0.01, 0.28, 6]} /><meshStandardMaterial {...chrome} /></mesh>
            <mesh position={[-0.04, 0.27, 0]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color={P.mustard} /></mesh>
          </group>
          {/* arms with claws */}
          {[-1, 1].map((s) => (
            <group key={s} ref={s < 0 ? armL : armR} position={[s * 0.42, 1.35, 0.1]}>
              <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.045, 0.04, 0.5, 10]} /><meshStandardMaterial {...chrome} /></mesh>
              <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color={P.mustard} metalness={0.6} roughness={0.4} /></mesh>
              <mesh position={[0, -0.72, 0]}><cylinderGeometry args={[0.035, 0.04, 0.4, 10]} /><meshStandardMaterial {...chrome} /></mesh>
              <mesh position={[-0.05, -0.98, 0]} rotation={[0, 0, 0.4]}><boxGeometry args={[0.04, 0.16, 0.05]} /><meshStandardMaterial {...chrome} /></mesh>
              <mesh position={[0.05, -0.98, 0]} rotation={[0, 0, -0.4]}><boxGeometry args={[0.04, 0.16, 0.05]} /><meshStandardMaterial {...chrome} /></mesh>
            </group>
          ))}
          {/* the board the dough is worked on, on a bracket from the belly, and the rolling pin */}
          <mesh position={[0, 0.94, 0.62]} rotation={[0.5, 0, 0]}><boxGeometry args={[0.07, 0.05, 0.5]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.0, BOARD_Z]}><boxGeometry args={[0.66, 0.04, 0.5]} /><meshStandardMaterial color="#b98a55" map={wood} roughness={0.8} /></mesh>
          <group ref={pin} position={[0, BOARD_Y + 0.075, BOARD_Z]}>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.042, 0.042, 0.52, 14]} /><meshStandardMaterial color="#c9a06a" map={wood} roughness={0.7} /></mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.016, 0.016, 0.9, 8]} /><meshStandardMaterial color="#8a5f38" roughness={0.7} /></mesh>
          </group>
          <mesh ref={pinRest} position={[0, 1.062, BOARD_Z + 0.2]} rotation={[0, 0, Math.PI / 2]} visible={false}><cylinderGeometry args={[0.042, 0.042, 0.52, 14]} /><meshStandardMaterial color="#c9a06a" map={wood} roughness={0.7} /></mesh>
        </group>
      </Hoverable>
      {/* the pizza on its way round the kitchen: dough, then sauce, then the works */}
      <group ref={pie} position={[0, BOARD_Y, BOARD_Z]} userData={{ noCast: true }}>
        <group ref={dough}>
          <mesh><cylinderGeometry args={[0.22, 0.22, 0.04, 28]} /><meshStandardMaterial color="#ead2a2" roughness={0.9} /></mesh>
          {[1, -1].map((s) => (
            <mesh key={s} position={[0, s * 0.0205, 0]} rotation={[-s * Math.PI / 2, 0, 0]}><circleGeometry args={[0.219, 32]} /><meshStandardMaterial map={doughTop} roughness={0.9} /></mesh>
          ))}
        </group>
        <mesh ref={sauce} position={[0, 0.023, 0]} rotation={[-Math.PI / 2, 0, 0]} visible={false}><circleGeometry args={[0.185, 28]} /><meshStandardMaterial color="#b5301f" roughness={0.55} /></mesh>
        <group ref={dressed} position={[0, 0.004, 0]} visible={false}><Pizza radius={0.222} /></group>
      </group>
      <group ref={plate} position={SERVE} visible={false} userData={{ noCast: true }}><Pizza radius={0.222} /></group>
      <Wisps position={[SERVE.x, SERVE.y + 0.04, SERVE.z]} power={() => kitchen.served} count={10} rise={0.75} spread={0.16} size={0.17} />
      {/* the oven breathes while it bakes: out of the stack, and round the window's rim */}
      <Wisps position={[MOUTH.x, 3.02, MOUTH.z - 1.82]} power={() => kitchen.bake} count={16} rise={1.3} spread={0.3} size={0.26} />
      <Wisps position={[MOUTH.x, 1.72, MOUTH.z - 0.2]} power={() => kitchen.bake * 0.7} count={8} rise={0.7} spread={0.2} size={0.18} />
      {/* pineapple pizza appears on the counter when summoned */}
      {pineapple && (
        <group position={[1.1, 1.08, 1.7]}>
          <Pizza />
          <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.07, 0.07, 0.03, 8]} /><meshStandardMaterial color="#ffd23f" /></mesh>
        </group>
      )}
      {(active || pineapple) && (
        <Html position={[0.24, 2.6, 0.3]} distanceFactor={5} zIndexRange={[5, 0]} style={{ pointerEvents: 'none', transform: 'translate(calc(-100% + 88px), calc(-100% - 12px))' }}>
          <div className="bubble">{typed}<span className="cursor">▌</span><span className="unsaid">{line.slice(typed.length)}</span></div>
        </Html>
      )}
    </group>
  );
}
