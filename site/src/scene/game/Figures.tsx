import type { ReactNode, RefObject } from 'react';
import * as THREE from 'three';
import { P } from '../../lib/palette';

/**
 * The delivery game's customers: six desert regulars built from primitives, each about a head
 * shorter or taller than the courier, all facing +z with the right arm free to wave. The order
 * here matches REGULARS in game/delivery.ts.
 */

type Arm = RefObject<THREE.Group | null>;
type Look = { coat: string; skin: string; glow: boolean; arm: Arm };

const COATS = ['#3f8f86', '#c9762c', '#6a4c93', '#2f6f9f', '#8a9a3a'];
const SKINS = ['#e2b48c', '#c98f62', '#f0c9a4', '#8d5a3b', '#d9a67c'];
/** The visitor from out of town dresses louder than the locals. */
const LOUD = ['#e0527a', '#e8a13a', '#3a8fd0', '#b05fd0', '#e06a3a'];
const GOLD = '#ffcf4a';

const Mat = ({ c, r = 0.8 }: { c: string; r?: number }) => <meshStandardMaterial color={c} roughness={r} />;
/** The piece of clothing that takes the customer's colour, and turns to gold on a golden order. */
const Coat = ({ look }: { look: Look }) => <meshStandardMaterial color={look.coat} roughness={0.85} emissive={look.glow ? '#6a4a00' : '#000000'} />;

/** Two dots for eyes on a head of radius r centred at height y. */
const Eyes = ({ y, r, z = 0 }: { y: number; r: number; z?: number }) => (
  <>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * r * 0.36, y + r * 0.12, z + r * 0.9]}><sphereGeometry args={[0.022, 8, 6]} /><Mat c="#1b1512" r={0.3} /></mesh>
    ))}
  </>
);

/** The waving arm: hangs from the shoulder, pointing up, and is swung by the scene every frame. */
function Wave({ arm, at, sleeve, hand, r = 0.055, len = 0.4 }: { arm: Arm; at: [number, number, number]; sleeve: ReactNode; hand: string; r?: number; len?: number }) {
  return (
    <group ref={arm} position={at}>
      <mesh position={[0, len / 2 + r, 0]}><capsuleGeometry args={[r, len, 4, 8]} />{sleeve}</mesh>
      <mesh position={[0, len + r * 2 + 0.03, 0]}><sphereGeometry args={[r * 1.35, 10, 8]} /><Mat c={hand} r={0.7} /></mesh>
    </group>
  );
}
/** The other arm, hanging at the side. */
const Rest = ({ at, sleeve, r = 0.055, len = 0.4, tilt = 0.08 }: { at: [number, number, number]; sleeve: ReactNode; r?: number; len?: number; tilt?: number }) => (
  <mesh position={at} rotation={[0, 0, -tilt]}><capsuleGeometry args={[r, len, 4, 8]} />{sleeve}</mesh>
);
const Legs = ({ c, gap = 0.11, w = 0.16, h = 0.7 }: { c: string; gap?: number; w?: number; h?: number }) => (
  <>
    <mesh position={[gap, h / 2, 0]}><boxGeometry args={[w, h, w + 0.03]} /><Mat c={c} /></mesh>
    <mesh position={[-gap, h / 2, 0]}><boxGeometry args={[w, h, w + 0.03]} /><Mat c={c} /></mesh>
  </>
);

/** Sheriff, deputy, ranger: a wide hat, a moustache and a star on the chest. */
function Lawman(l: Look) {
  return (
    <>
      <Legs c="#4a3a2c" />
      <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.48, 0.56, 0.27]} /><Coat look={l} /></mesh>
      <mesh position={[0, 0.72, 0]}><boxGeometry args={[0.5, 0.08, 0.29]} /><Mat c="#2a1a12" /></mesh>
      <mesh position={[0, 0.72, 0.15]}><boxGeometry args={[0.09, 0.07, 0.02]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0.12, 1.1, 0.139]}><circleGeometry args={[0.065, 5]} /><meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={0.5} metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0, 1.45, 0]}><sphereGeometry args={[0.19, 18, 14]} /><Mat c={l.skin} r={0.7} /></mesh>
      <Eyes y={1.45} r={0.19} />
      <mesh position={[0, 1.4, 0.17]}><boxGeometry args={[0.17, 0.045, 0.06]} /><Mat c="#3a2418" /></mesh>
      <mesh position={[0, 1.59, 0]}><cylinderGeometry args={[0.42, 0.42, 0.03, 24]} /><Mat c="#7a5230" /></mesh>
      <mesh position={[0, 1.69, 0]}><cylinderGeometry args={[0.17, 0.2, 0.19, 16]} /><Mat c="#7a5230" /></mesh>
      <Rest at={[-0.31, 0.98, 0]} sleeve={<Coat look={l} />} />
      <Wave arm={l.arm} at={[0.31, 1.18, 0]} sleeve={<Coat look={l} />} hand={l.skin} />
    </>
  );
}

/** Mrs., Miss, Madame, Aunt: a full skirt, a beehive and a handbag. */
function Lady(l: Look) {
  return (
    <>
      <mesh position={[0, 0.5, 0]}><coneGeometry args={[0.46, 1.0, 20]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.1, 0]}><capsuleGeometry args={[0.15, 0.24, 6, 12]} /><Coat look={l} /></mesh>
      <mesh position={[0, 0.98, 0]}><cylinderGeometry args={[0.17, 0.17, 0.05, 16]} /><Mat c={P.cream} /></mesh>
      <mesh position={[0, 1.48, 0]}><sphereGeometry args={[0.18, 18, 14]} /><Mat c={l.skin} r={0.7} /></mesh>
      <Eyes y={1.47} r={0.18} />
      <mesh position={[0, 1.4, 0.165]}><boxGeometry args={[0.07, 0.022, 0.03]} /><Mat c={P.tomato} r={0.4} /></mesh>
      <mesh position={[0, 1.72, -0.05]}><capsuleGeometry args={[0.165, 0.2, 6, 14]} /><Mat c="#5a3a22" r={0.6} /></mesh>
      <mesh position={[0, 1.5, -0.1]}><sphereGeometry args={[0.185, 14, 10]} /><Mat c="#5a3a22" r={0.6} /></mesh>
      <Rest at={[-0.25, 1.02, 0]} sleeve={<Mat c={l.skin} r={0.7} />} r={0.042} len={0.36} tilt={0.3} />
      <mesh position={[-0.36, 0.72, 0.03]}><boxGeometry args={[0.2, 0.16, 0.08]} /><Mat c={P.tomato} r={0.5} /></mesh>
      <Wave arm={l.arm} at={[0.22, 1.22, 0]} sleeve={<Mat c={l.skin} r={0.7} />} hand={l.skin} r={0.042} len={0.36} />
    </>
  );
}

/** Doctor, professor: a lab coat, wild white hair, round glasses and a clipboard. */
function Scientist(l: Look) {
  const white = '#efe9da';
  return (
    <>
      <Legs c="#2e2a2a" h={0.5} />
      <mesh position={[0, 0.93, 0]}><boxGeometry args={[0.5, 0.96, 0.29]} /><Mat c={white} /></mesh>
      <mesh position={[0, 1.2, 0.15]}><boxGeometry args={[0.08, 0.3, 0.02]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.33, 0.15]}><boxGeometry args={[0.2, 0.06, 0.02]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.6, 0]}><sphereGeometry args={[0.19, 18, 14]} /><Mat c={l.skin} r={0.7} /></mesh>
      {[[-0.18, 1.66, -0.02], [0.18, 1.66, -0.02], [0, 1.77, -0.07], [-0.11, 1.75, -0.04], [0.11, 1.75, -0.04]].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]}><sphereGeometry args={[0.1, 10, 8]} /><Mat c="#f4f1ea" r={1} /></mesh>
      ))}
      <Eyes y={1.59} r={0.19} />
      {[-0.075, 0.075].map((x) => (
        <mesh key={x} position={[x, 1.61, 0.175]}><torusGeometry args={[0.055, 0.012, 6, 16]} /><Mat c="#1b1512" r={0.4} /></mesh>
      ))}
      <Rest at={[-0.31, 1.05, 0.06]} sleeve={<Mat c={white} />} />
      <mesh position={[-0.33, 0.86, 0.16]} rotation={[-0.3, 0, 0]}><boxGeometry args={[0.2, 0.27, 0.02]} /><Mat c="#8a5a34" /></mesh>
      <Wave arm={l.arm} at={[0.31, 1.3, 0]} sleeve={<Mat c={white} />} hand={l.skin} />
    </>
  );
}

/** Trucker, cousin: broad, bearded, in a cap. */
function Trucker(l: Look) {
  return (
    <>
      <Legs c="#34506b" gap={0.15} w={0.2} h={0.64} />
      <mesh position={[0, 0.97, 0]}><boxGeometry args={[0.64, 0.62, 0.36]} /><Coat look={l} /></mesh>
      <mesh position={[0, 0.88, 0.13]} scale={[1, 0.85, 0.6]}><sphereGeometry args={[0.3, 16, 12]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.47, 0]}><sphereGeometry args={[0.2, 18, 14]} /><Mat c={l.skin} r={0.7} /></mesh>
      <Eyes y={1.46} r={0.2} />
      <mesh position={[0, 1.37, 0.07]} scale={[1, 0.9, 0.9]}><sphereGeometry args={[0.18, 14, 10]} /><Mat c="#5b3a20" r={1} /></mesh>
      <mesh position={[0, 1.52, 0]}><sphereGeometry args={[0.207, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /><Mat c={P.tomato} /></mesh>
      <mesh position={[0, 1.53, 0.24]}><boxGeometry args={[0.24, 0.025, 0.2]} /><Mat c={P.tomato} /></mesh>
      <Rest at={[-0.41, 0.98, 0]} sleeve={<Coat look={l} />} r={0.08} len={0.36} />
      <Wave arm={l.arm} at={[0.41, 1.2, 0]} sleeve={<Coat look={l} />} hand={l.skin} r={0.08} len={0.34} />
    </>
  );
}

/** The old prospector: stooped under a poncho, long beard, floppy hat, leaning on a stick. */
function Prospector(l: Look) {
  return (
    <>
      <mesh position={[0, 0.2, 0.02]}><boxGeometry args={[0.36, 0.4, 0.3]} /><Mat c="#4a3a2c" /></mesh>
      <group rotation={[0.24, 0, 0]}>
        <mesh position={[0, 0.72, 0]}><coneGeometry args={[0.42, 1.0, 18]} /><Coat look={l} /></mesh>
        <mesh position={[0, 1.27, 0.03]}><sphereGeometry args={[0.18, 18, 14]} /><Mat c={l.skin} r={0.7} /></mesh>
        <Eyes y={1.27} r={0.18} z={0.03} />
        <mesh position={[0, 1.02, 0.15]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.13, 0.42, 12]} /><Mat c="#f1ede4" r={1} /></mesh>
        <mesh position={[0, 1.4, 0.03]} rotation={[-0.12, 0, 0.1]}><cylinderGeometry args={[0.36, 0.38, 0.03, 20]} /><Mat c="#8c7a55" /></mesh>
        <mesh position={[0, 1.48, 0.03]} rotation={[-0.12, 0, 0.1]}><cylinderGeometry args={[0.13, 0.18, 0.16, 14]} /><Mat c="#8c7a55" /></mesh>
        <Wave arm={l.arm} at={[0.24, 1.0, 0.02]} sleeve={<Coat look={l} />} hand={l.skin} len={0.34} />
      </group>
      <mesh position={[-0.34, 0.52, 0.38]} rotation={[0.1, 0, 0]}><cylinderGeometry args={[0.02, 0.025, 1.05, 8]} /><Mat c="#3a2418" /></mesh>
      <mesh position={[-0.3, 0.92, 0.3]} rotation={[-0.9, 0, 0.3]}><capsuleGeometry args={[0.05, 0.3, 4, 8]} /><Coat look={l} /></mesh>
    </>
  );
}

/** The tourist from out of town: green, big-eyed, in a loud shirt with a camera round the neck. */
function Visitor(l: Look) {
  const green = '#7fc97f';
  return (
    <>
      <mesh position={[0.08, 0.3, 0]}><capsuleGeometry args={[0.05, 0.5, 4, 8]} /><Mat c={green} r={0.6} /></mesh>
      <mesh position={[-0.08, 0.3, 0]}><capsuleGeometry args={[0.05, 0.5, 4, 8]} /><Mat c={green} r={0.6} /></mesh>
      <mesh position={[0, 0.85, 0]}><capsuleGeometry args={[0.18, 0.3, 6, 14]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.13, 0]}><cylinderGeometry args={[0.05, 0.06, 0.14, 10]} /><Mat c={green} r={0.6} /></mesh>
      <mesh position={[0, 1.42, 0]} scale={[1, 1.12, 1]}><sphereGeometry args={[0.27, 22, 16]} /><Mat c={green} r={0.5} /></mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.115, 1.44, 0.215]} rotation={[0, s * 0.35, s * -0.45]} scale={[1, 1.5, 0.5]}>
          <sphereGeometry args={[0.075, 14, 10]} /><meshStandardMaterial color="#0d0a12" metalness={0.8} roughness={0.1} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.1, 1.68, 0]} rotation={[0, 0, s * -0.3]}>
          <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.008, 0.01, 0.24, 6]} /><Mat c={green} /></mesh>
          <mesh position={[0, 0.25, 0]}><sphereGeometry args={[0.03, 8, 6]} /><meshStandardMaterial color={P.lampHot} emissive={P.lamp} emissiveIntensity={2} toneMapped={false} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.95, 0.2]}><boxGeometry args={[0.15, 0.1, 0.07]} /><Mat c="#1b1512" r={0.4} /></mesh>
      <mesh position={[0, 0.95, 0.25]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.05, 12]} /><Mat c={P.chrome} r={0.3} /></mesh>
      <Rest at={[-0.25, 0.86, 0]} sleeve={<Mat c={green} r={0.6} />} r={0.04} len={0.34} tilt={0.2} />
      <Wave arm={l.arm} at={[0.24, 1.0, 0]} sleeve={<Mat c={green} r={0.6} />} hand={green} r={0.04} len={0.36} />
    </>
  );
}

const KINDS = [Lawman, Lady, Scientist, Trucker, Prospector, Visitor];

/** One customer: `kind` picks the figure, `hue` its clothes and skin, `gold` gilds it. */
export function Figure({ kind, hue, gold, arm }: { kind: number; hue: number; gold: boolean; arm: Arm }) {
  const Kind = KINDS[kind % KINDS.length];
  const coats = Kind === Visitor ? LOUD : COATS;
  return <Kind coat={gold ? GOLD : coats[hue % coats.length]} skin={SKINS[(hue + kind) % SKINS.length]} glow={gold} arm={arm} />;
}
