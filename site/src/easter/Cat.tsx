import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { t } from '../lang';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { befriendCat } from '../loyalty/card';
import { Cast } from '../scene/cast';
import { Hoverable } from '../scene/common';
import { car } from '../scene/drive/drive';
import { Mat } from '../scene/game/parts';
import { floorY, resolve, walker } from '../scene/walk/walk';

/** Where the cat sits when it has nobody to follow: by the diner's front step, on the car's side. */
const SPOT: [number, number] = [-4.75, 4.15];
const cat = { x: SPOT[0], z: SPOT[1], heading: 0.5, pace: 0 };
const to = new THREE.Vector3();
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const PURRS = t(
  ['Purr.', 'Schrödinger is both pleased and not.', 'Purr. More, or possibly less.', 'The cat allows it.'],
  ['Мур.', 'Шрёдингер и доволен, и нет.', 'Мур. Ещё, а может, и хватит.', 'Кот не против.'],
);

/** A scratch behind the ear. The first one makes a friend, who follows the courier from then on. */
export function petCat() {
  const s = useStore.getState();
  play('meow', 0.95 + Math.random() * 0.15);
  if (!s.catFriend) {
    befriendCat();
    window.setTimeout(() => useStore.getState().toast$(t('Schrödinger purrs, and decides to come along.', 'Шрёдингер мурлычет и решает пойти с вами.'), 3600), 600);
  } else s.toast$(PURRS[Math.floor(Math.random() * PURRS.length)], 2200);
}

const FUR = '#2c2724', WHITE = '#efe9df';
/** Head, ears, eyes and whiskers: the same on the sitting cat and the walking one. */
function Head() {
  return (
    <>
      <mesh scale={[1, 0.9, 0.92]}><sphereGeometry args={[0.115, 18, 14]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
      <mesh position={[0, -0.035, 0.085]} scale={[1, 0.7, 0.8]}><sphereGeometry args={[0.055, 12, 10]} /><Mat c={WHITE} r={0.9} t="fur" /></mesh>
      <mesh position={[0, -0.018, 0.13]}><sphereGeometry args={[0.013, 8, 6]} /><meshStandardMaterial color="#d98a84" roughness={0.5} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.066, 0.1, -0.005]} rotation={[0, 0, -s * 0.28]}><coneGeometry args={[0.042, 0.085, 4]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
          <mesh position={[s * 0.045, 0.022, 0.093]}><sphereGeometry args={[0.021, 10, 8]} /><meshStandardMaterial color="#f2c14a" emissive="#f2c14a" emissiveIntensity={0.5} roughness={0.2} /></mesh>
          <mesh position={[s * 0.047, 0.022, 0.111]} scale={[0.35, 1, 0.4]}><sphereGeometry args={[0.014, 8, 6]} /><meshStandardMaterial color="#120d0a" roughness={0.3} /></mesh>
        </group>
      ))}
    </>
  );
}
/** The house collar, with a brass tag. */
const Collar = ({ r }: { r: number }) => (
  <>
    <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[r, 0.014, 6, 18]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
    <mesh position={[0, -0.02, r + 0.008]}><sphereGeometry args={[0.018, 8, 6]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
  </>
);

/**
 * Schrödinger, the diner's cat: a tuxedo in a red collar. Until somebody pets it, it sits by
 * the front step. After that it trots behind the courier in walk mode, and rides in the
 * passenger seat when the courier drives.
 */
export function Cat() {
  const root = useRef<THREE.Group>(null), sit = useRef<THREE.Group>(null), walk = useRef<THREE.Group>(null);
  const tailSit = useRef<THREE.Group>(null), tailWalk = useRef<THREE.Group>(null), headSit = useRef<THREE.Group>(null);
  const legs = useRef<(THREE.Group | null)[]>([]);
  const stride = useRef(0);
  const near = useRef(false);

  useFrame(({ clock }, delta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(delta, 0.05), t = clock.elapsedTime;
    const s = useStore.getState();
    const out = s.walk && s.phase === 'scene' && !s.zone && !s.admin;
    const p = walker.pos;
    let riding = false;

    if (!out || !s.catFriend) {
      // nobody to follow: back on its spot
      if (!out) { cat.x = SPOT[0]; cat.z = SPOT[1]; cat.heading = 0.5; }
      cat.pace = 0;
      if (out && !s.driving) cat.heading += turn(cat.heading, Math.atan2(p.x - cat.x, p.z - cat.z)) * (1 - Math.exp(-dt * 3));
    } else if (s.driving) {
      riding = true;
      cat.pace = 0;
    } else {
      // heel: a step behind the courier and a little to one side
      to.set(p.x - Math.sin(walker.heading) * 0.95 + Math.cos(walker.heading) * 0.55, 0, p.z - Math.cos(walker.heading) * 0.95 - Math.sin(walker.heading) * 0.55);
      const dx = to.x - cat.x, dz = to.z - cat.z, d = Math.hypot(dx, dz);
      if (d > 16) { cat.x = to.x; cat.z = to.z; }
      const want = d > 0.5 ? Math.min(7, d * 2.6) : 0;
      cat.pace += (want - cat.pace) * (1 - Math.exp(-dt * 8));
      if (cat.pace > 0.15 && d > 0.05) {
        cat.x += (dx / d) * cat.pace * dt; cat.z += (dz / d) * cat.pace * dt;
        to.set(cat.x, 0, cat.z); resolve(to, 0.14); cat.x = to.x; cat.z = to.z;
        cat.heading += turn(cat.heading, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 12));
      } else cat.heading += turn(cat.heading, Math.atan2(p.x - cat.x, p.z - cat.z)) * (1 - Math.exp(-dt * 4));
    }

    if (riding) {
      // the passenger's half of the bench: the left one, the wheel is on the right
      const fx = Math.cos(car.heading), fz = -Math.sin(car.heading);
      g.position.set(car.x - fx * 0.26 + fz * 0.38, car.y + car.lift + 1.0, car.z - fz * 0.26 - fx * 0.38);
      g.rotation.y = car.heading + Math.PI / 2;
    } else {
      g.position.set(cat.x, floorY(cat.x, cat.z), cat.z);
      g.rotation.y = cat.heading;
    }

    const moving = cat.pace > 0.3 && !riding;
    if (sit.current) sit.current.visible = !moving;
    if (walk.current) walk.current.visible = moving;
    if (moving) {
      stride.current += cat.pace * dt * 7;
      const sw = Math.sin(stride.current) * 0.6;
      legs.current.forEach((l, i) => { if (l) l.rotation.x = (i === 0 || i === 3 ? sw : -sw); });
      if (walk.current) walk.current.position.y = Math.abs(Math.cos(stride.current)) * 0.015;
      if (tailWalk.current) tailWalk.current.rotation.z = Math.sin(t * 5) * 0.25;
    } else {
      if (tailSit.current) tailSit.current.rotation.y = Math.sin(t * 1.7) * 0.35;
      if (headSit.current) headSit.current.rotation.z = Math.sin(t * 0.6) * 0.08;
    }

    // close enough for a scratch behind the ear?
    const can = out && !s.driving && s.game.status === 'idle' && Math.hypot(p.x - cat.x, p.z - cat.z) < 1.5 && cat.pace < 0.5;
    if (can !== near.current) { near.current = can; useStore.setState({ nearCat: can }); }
  });

  // what moves by itself, or comes and goes, is cast by itself (scene/cast.tsx)
  const joint = { joint: true };
  const leg = (i: number, x: number, z: number, white: boolean) => (
    <group key={i} ref={(l) => { legs.current[i] = l; }} position={[x, 0.2, z]} userData={joint}>
      <mesh position={[0, -0.09, 0]}><capsuleGeometry args={[0.027, 0.13, 4, 8]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
      <mesh position={[0, -0.175, 0.012]}><sphereGeometry args={[0.032, 8, 6]} /><Mat c={white ? WHITE : FUR} r={0.9} t="fur" /></mesh>
    </group>
  );

  return (
    <group ref={root} position={[SPOT[0], 0, SPOT[1]]} userData={{ noCast: true }}>
      <Hoverable hid="cat" glow={0.25} onActivate={petCat}><Cast>
        {/* sitting up, tail wrapped round */}
        <group ref={sit} userData={joint}>
          <mesh position={[0, 0.15, -0.04]} scale={[1, 1.05, 1.1]}><sphereGeometry args={[0.15, 18, 14]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
          <mesh position={[0, 0.27, 0.02]} scale={[0.82, 1.15, 0.85]}><sphereGeometry args={[0.12, 16, 12]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
          <mesh position={[0, 0.25, 0.1]} scale={[0.6, 1, 0.45]}><sphereGeometry args={[0.1, 14, 10]} /><Mat c={WHITE} r={0.9} t="fur" /></mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.055, 0.11, 0.115]}><capsuleGeometry args={[0.026, 0.15, 4, 8]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
              <mesh position={[s * 0.055, 0.025, 0.135]} scale={[1, 0.7, 1.3]}><sphereGeometry args={[0.033, 8, 6]} /><Mat c={WHITE} r={0.9} t="fur" /></mesh>
            </group>
          ))}
          <group position={[0, 0.385, 0.045]}><Collar r={0.078} /></group>
          <group ref={headSit} position={[0, 0.475, 0.06]} userData={joint}><Head /></group>
          <group ref={tailSit} position={[0, 0.04, -0.06]} userData={joint}>
            <mesh position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0.5]}><torusGeometry args={[0.17, 0.026, 6, 16, 2.6]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
          </group>
        </group>
        {/* on the move: level back, tail up */}
        <group ref={walk} visible={false} userData={joint}>
          <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.085, 0.26, 6, 12]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
          <mesh position={[0, 0.215, 0.14]} scale={[0.7, 0.7, 0.6]}><sphereGeometry args={[0.085, 12, 10]} /><Mat c={WHITE} r={0.9} t="fur" /></mesh>
          {leg(0, 0.055, 0.14, true)}{leg(1, -0.055, 0.14, true)}{leg(2, 0.055, -0.14, true)}{leg(3, -0.055, -0.14, true)}
          <group position={[0, 0.3, 0.2]} rotation={[0.5, 0, 0]}><Collar r={0.07} /></group>
          <group position={[0, 0.37, 0.27]}><Head /></group>
          <group ref={tailWalk} position={[0, 0.27, -0.2]} userData={joint}>
            <mesh position={[0, 0.15, -0.03]} rotation={[-0.25, 0, 0]}><capsuleGeometry args={[0.022, 0.28, 4, 8]} /><Mat c={FUR} r={0.9} t="fur" /></mesh>
            <mesh position={[0, 0.31, -0.07]}><sphereGeometry args={[0.027, 8, 6]} /><Mat c={WHITE} r={0.9} t="fur" /></mesh>
          </group>
        </group>
      </Cast></Hoverable>
    </group>
  );
}
