import { P } from '../../lib/palette';
import { NEW_CORNER } from '../hall/flag';
import { useSheet } from '../materials';
import type { Look } from './looks';
import { Coat, Legs, Mat, Rest, Wave } from './parts';

/**
 * Customers who walked in off the internet: animals, props and stock characters everyone has
 * seen a hundred times, drawn our own way from primitives. Like the regulars they face +z, keep
 * one limb free to wave, and wear one thing that takes the order's colour (and its gold).
 */

const dark = '#1b1512';
const Dot = ({ at, r = 0.03, c = dark }: { at: [number, number, number]; r?: number; c?: string }) => (
  <mesh position={at}><sphereGeometry args={[r, 8, 6]} /><Mat c={c} r={0.3} /></mesh>
);
/** A collar, scarf or bandana: a ring round the neck in the order's colour. */
const Collar = ({ look, at, r, t = 0.035, tilt = 0 }: { look: Look; at: [number, number, number]; r: number; t?: number; tilt?: number }) => (
  <mesh position={at} rotation={[Math.PI / 2 + tilt, 0, 0]}><torusGeometry args={[r, t, 8, 22]} /><Coat look={look} /></mesh>
);
const Glow = ({ at, r, c }: { at: [number, number, number]; r: number; c: string }) => (
  <mesh position={at}><sphereGeometry args={[r, 10, 8]} /><meshStandardMaterial color={c} emissive={c} emissiveIntensity={2} toneMapped={false} /></mesh>
);

/** The dog with the sideways look. Such pizza. Much wow. */
export function Shiba(l: Look) {
  const tan = '#d99a4e', cream = '#f6e6c8';
  return (
    <>
      <mesh position={[0, 0.5, -0.06]} rotation={[-0.3, 0, 0]}><capsuleGeometry args={[0.26, 0.34, 6, 14]} /><Mat c={tan} t="fur" /></mesh>
      <mesh position={[0, 0.5, 0.12]} scale={[0.85, 1.1, 0.7]}><sphereGeometry args={[0.22, 14, 12]} /><Mat c={cream} t="fur" /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.21, 0.17, -0.1]}><sphereGeometry args={[0.17, 12, 10]} /><Mat c={tan} t="fur" /></mesh>)}
      <mesh position={[-0.12, 0.2, 0.2]}><capsuleGeometry args={[0.06, 0.28, 4, 8]} /><Mat c={cream} t="fur" /></mesh>
      <mesh position={[0, 0.56, -0.34]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.1, 0.05, 8, 16]} /><Mat c={cream} t="fur" /></mesh>
      <Collar look={l} at={[0, 0.8, 0.02]} r={0.19} tilt={-0.25} />
      <group position={[0, 1.02, 0.07]} rotation={[0, -0.25, 0.16]}>
        <mesh><sphereGeometry args={[0.24, 18, 14]} /><Mat c={tan} t="fur" /></mesh>
        <mesh position={[0, -0.06, 0.18]} scale={[1, 0.78, 1]}><sphereGeometry args={[0.135, 14, 10]} /><Mat c={cream} t="fur" /></mesh>
        <Dot at={[0, -0.02, 0.31]} r={0.035} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.15, 0.22, -0.01]} rotation={[0, 0, s * -0.25]}><coneGeometry args={[0.08, 0.17, 4]} /><Mat c={tan} t="fur" /></mesh>
            {/* eyes cut to the side, and the pale brows that make the face */}
            <Dot at={[s * 0.09 + 0.025, 0.06, 0.215]} r={0.026} />
            <Dot at={[s * 0.09, 0.135, 0.2]} r={0.024} c={cream} />
          </group>
        ))}
      </group>
      <Wave arm={l.arm} at={[0.14, 0.42, 0.2]} sleeve={<Mat c={tan} t="fur" />} hand={cream} r={0.06} len={0.22} />
    </>
  );
}

/** The capybara that nothing bothers, with an orange balanced on its head. */
export function Capybara(l: Look) {
  const fur = '#9a6a3c', deep = '#6f4a28';
  return (
    <group rotation={[0, 0.65, 0]}>
      <mesh position={[0, 0.52, -0.05]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.31, 0.5, 6, 14]} /><Mat c={fur} r={1} t="fur" /></mesh>
      {[[-1, -1], [1, -1], [-1, 1]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x * 0.18, 0.15, z * 0.27 - 0.05]}><cylinderGeometry args={[0.075, 0.065, 0.3, 10]} /><Mat c={deep} r={1} t="fur" /></mesh>
      ))}
      <mesh position={[0, 0.76, 0.5]} scale={[0.9, 0.82, 1.1]}><sphereGeometry args={[0.25, 16, 12]} /><Mat c={fur} r={1} t="fur" /></mesh>
      <mesh position={[0, 0.7, 0.72]} scale={[1, 0.85, 0.8]}><sphereGeometry args={[0.16, 14, 10]} /><Mat c={fur} r={1} t="fur" /></mesh>
      <Dot at={[-0.05, 0.74, 0.845]} r={0.018} /><Dot at={[0.05, 0.74, 0.845]} r={0.018} />
      {/* half-closed eyes: nothing here is worth opening them for */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.17, 0.85, 0.6]} scale={[1, 0.45, 1]}><sphereGeometry args={[0.03, 8, 6]} /><Mat c={dark} r={0.3} /></mesh>
          <mesh position={[s * 0.15, 0.97, 0.4]}><sphereGeometry args={[0.05, 8, 6]} /><Mat c={deep} r={1} t="fur" /></mesh>
        </group>
      ))}
      <mesh position={[0, 1.04, 0.47]}><sphereGeometry args={[0.1, 14, 10]} /><Mat c="#f08a1c" r={0.5} /></mesh>
      <mesh position={[0.02, 1.15, 0.47]} rotation={[0, 0, 0.6]} scale={[1, 0.3, 0.6]}><sphereGeometry args={[0.05, 8, 6]} /><Mat c="#4f8a3a" /></mesh>
      <Collar look={l} at={[0, 0.62, 0.3]} r={0.27} t={0.04} tilt={0.35} />
      <Wave arm={l.arm} at={[0.2, 0.4, 0.26]} sleeve={<Mat c={deep} r={1} t="fur" />} hand={deep} r={0.065} len={0.16} />
    </group>
  );
}

/** The rubber duck every programmer explains their bug to. */
export function Duck(l: Look) {
  const yellow = '#ffd23a', bill = '#f07a1c';
  return (
    <>
      <mesh position={[0, 0.4, -0.02]} scale={[1, 0.82, 1.15]}><sphereGeometry args={[0.42, 22, 16]} /><Mat c={yellow} r={0.35} /></mesh>
      <mesh position={[0, 0.58, -0.47]} rotation={[-0.9, 0, 0]}><coneGeometry args={[0.14, 0.26, 12]} /><Mat c={yellow} r={0.35} /></mesh>
      <mesh position={[0, 0.98, 0.14]}><sphereGeometry args={[0.28, 20, 16]} /><Mat c={yellow} r={0.35} /></mesh>
      <mesh position={[0, 0.95, 0.43]} scale={[1, 0.3, 0.9]}><sphereGeometry args={[0.14, 14, 10]} /><Mat c={bill} r={0.4} /></mesh>
      <mesh position={[0, 0.9, 0.4]} scale={[0.85, 0.25, 0.75]}><sphereGeometry args={[0.13, 14, 10]} /><Mat c={bill} r={0.4} /></mesh>
      <Dot at={[-0.12, 1.07, 0.37]} r={0.042} /><Dot at={[0.12, 1.07, 0.37]} r={0.042} />
      <Dot at={[-0.108, 1.085, 0.405]} r={0.014} c="#ffffff" /><Dot at={[0.132, 1.085, 0.405]} r={0.014} c="#ffffff" />
      <mesh position={[-0.37, 0.45, -0.02]} scale={[0.3, 0.62, 0.95]}><sphereGeometry args={[0.26, 14, 10]} /><Mat c={yellow} r={0.35} /></mesh>
      {/* a bow tie, because it is working */}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.09, 0.7, 0.37]} rotation={[0, 0, s * Math.PI / 2]}><coneGeometry args={[0.075, 0.16, 4]} /><Coat look={l} /></mesh>)}
      <mesh position={[0, 0.7, 0.38]}><sphereGeometry args={[0.04, 8, 6]} /><Coat look={l} /></mesh>
      <group ref={l.arm} position={[0.36, 0.42, 0]} userData={{ joint: true }}>
        <mesh position={[0, 0.2, 0]} scale={[0.3, 0.7, 0.95]}><sphereGeometry args={[0.26, 14, 10]} /><Mat c={yellow} r={0.35} /></mesh>
      </group>
    </>
  );
}

/** A cat that has become a loaf, and is not impressed. */
export function Loaf(l: Look) {
  const fur = '#8f8f96', pale = '#eceae4';
  return (
    <group rotation={[0, 0.7, 0]}>
      <mesh position={[0, 0.3, -0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[1.18, 1, 1]}><capsuleGeometry args={[0.27, 0.42, 6, 14]} /><Mat c={fur} r={1} t="fur" /></mesh>
      <mesh position={[0, 0.12, 0.2]} scale={[1.5, 0.5, 0.7]}><sphereGeometry args={[0.16, 12, 8]} /><Mat c={pale} r={1} t="fur" /></mesh>
      <mesh position={[0, 0.6, 0.36]}><sphereGeometry args={[0.23, 18, 14]} /><Mat c={fur} r={1} t="fur" /></mesh>
      <mesh position={[0, 0.53, 0.54]} scale={[1.2, 0.8, 0.7]}><sphereGeometry args={[0.08, 10, 8]} /><Mat c={pale} r={1} t="fur" /></mesh>
      <Dot at={[0, 0.57, 0.6]} r={0.02} c="#e08a8a" />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.14, 0.81, 0.34]} rotation={[0, 0, s * -0.2]}><coneGeometry args={[0.085, 0.16, 4]} /><Mat c={fur} r={1} t="fur" /></mesh>
          {/* flat lids over yellow eyes */}
          <mesh position={[s * 0.095, 0.64, 0.555]} scale={[1, 0.5, 0.5]}><sphereGeometry args={[0.045, 10, 8]} /><Mat c="#e6c544" r={0.3} /></mesh>
          <mesh position={[s * 0.095, 0.64, 0.575]} scale={[0.3, 0.5, 0.4]}><sphereGeometry args={[0.04, 8, 6]} /><Mat c={dark} r={0.3} /></mesh>
          <mesh position={[s * 0.095, 0.675, 0.56]} rotation={[0, 0, s * -0.25]}><boxGeometry args={[0.11, 0.025, 0.05]} /><Mat c={fur} r={1} t="fur" /></mesh>
        </group>
      ))}
      <Collar look={l} at={[0, 0.46, 0.3]} r={0.2} t={0.03} tilt={0.5} />
      <mesh position={[0, 0.37, 0.47]}><sphereGeometry args={[0.035, 8, 6]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
      <Wave arm={l.arm} at={[0, 0.34, -0.48]} sleeve={<Mat c={fur} r={1} t="fur" />} hand={fur} r={0.05} len={0.36} />
    </group>
  );
}

/** The hacker from every stock photo: a hood, no face, a laptop that glows green. */
export function Hacker(l: Look) {
  const green = '#5cff7a';
  return (
    <>
      <Legs c="#22252b" />
      <mesh position={[0, 0.98, 0]}><boxGeometry args={[0.5, 0.6, 0.3]} /><Coat look={l} /></mesh>
      <mesh position={[0, 0.8, 0.16]}><boxGeometry args={[0.3, 0.14, 0.03]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.5, -0.03]}><sphereGeometry args={[0.255, 18, 14]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.33, -0.14]} rotation={[0.5, 0, 0]}><coneGeometry args={[0.2, 0.26, 12]} /><Coat look={l} /></mesh>
      <mesh position={[0, 1.48, 0.07]}><sphereGeometry args={[0.195, 16, 12]} /><Mat c="#08080b" r={1} /></mesh>
      <Glow at={[-0.07, 1.5, 0.245]} r={0.022} c={green} /><Glow at={[0.07, 1.5, 0.245]} r={0.022} c={green} />
      {/* the laptop, lid toward us with a lit badge */}
      <mesh position={[-0.12, 0.98, 0.32]}><boxGeometry args={[0.36, 0.02, 0.24]} /><Mat c="#2b2e35" r={0.4} /></mesh>
      <mesh position={[-0.12, 1.1, 0.44]} rotation={[0.25, 0, 0]}><boxGeometry args={[0.36, 0.24, 0.015]} /><Mat c="#2b2e35" r={0.4} /></mesh>
      <mesh position={[-0.12, 1.1, 0.452]} rotation={[0.25, 0, 0]}><boxGeometry args={[0.08, 0.08, 0.004]} /><meshStandardMaterial color={green} emissive={green} emissiveIntensity={1.6} toneMapped={false} /></mesh>
      <mesh position={[-0.3, 1.02, 0.14]} rotation={[-1.0, 0, 0.1]}><capsuleGeometry args={[0.055, 0.32, 4, 8]} /><Coat look={l} /></mesh>
      <Wave arm={l.arm} at={[0.31, 1.18, 0]} sleeve={<Coat look={l} />} hand="#08080b" />
    </>
  );
}

/** Page not found: a bedsheet ghost in a party hat, hovering a hand above the sand. */
export function Ghost(l: Look) {
  const sheet = '#f4f1ea';
  return (
    <group position={[0, 0.22, 0]}>
      <mesh position={[0, 0.98, 0]}><capsuleGeometry args={[0.33, 0.5, 8, 18]} /><Mat c={sheet} r={0.9} t="cloth" /></mesh>
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.33, 0.41, 0.46, 18, 1, true]} /><Mat c={sheet} r={0.9} t="cloth" /></mesh>
      {Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2;
        return <mesh key={i} position={[Math.sin(a) * 0.36, 0.28, Math.cos(a) * 0.36]}><sphereGeometry args={[0.11, 10, 8]} /><Mat c={sheet} r={0.9} t="cloth" /></mesh>;
      })}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.12, 1.2, 0.295]} scale={[1, 1.5, 0.4]}><sphereGeometry args={[0.06, 10, 8]} /><Mat c={dark} r={0.4} /></mesh>)}
      <mesh position={[0, 1.02, 0.32]} scale={[1, 1.2, 0.4]}><sphereGeometry args={[0.05, 10, 8]} /><Mat c={dark} r={0.4} /></mesh>
      <mesh position={[0.06, 1.66, 0]} rotation={[0, 0, -0.22]}><coneGeometry args={[0.13, 0.32, 14]} /><Coat look={l} /></mesh>
      <mesh position={[0.1, 1.83, 0]}><sphereGeometry args={[0.04, 8, 6]} /><Mat c={P.cream} /></mesh>
      <mesh position={[-0.37, 0.88, 0.05]} rotation={[0, 0, 0.9]}><capsuleGeometry args={[0.075, 0.14, 4, 8]} /><Mat c={sheet} r={0.9} t="cloth" /></mesh>
      <Wave arm={l.arm} at={[0.32, 0.95, 0.05]} sleeve={<Mat c={sheet} r={0.9} t="cloth" />} hand={sheet} r={0.075} len={0.14} />
    </group>
  );
}

/** Ordered in 1955 and still waiting: a skeleton in a cowboy hat. */
export function Skeleton(l: Look) {
  const bone = '#ece6d6';
  const B = <Mat c="#fff6e6" r={0.7} t="bone" />;
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.1, 0.38, 0]}><cylinderGeometry args={[0.032, 0.032, 0.7, 8]} />{B}</mesh>
          <mesh position={[s * 0.1, 0.03, 0.06]}><boxGeometry args={[0.09, 0.06, 0.22]} />{B}</mesh>
          <mesh position={[s * 0.1, 0.4, 0]}><sphereGeometry args={[0.048, 8, 6]} />{B}</mesh>
        </group>
      ))}
      <mesh position={[0, 0.76, 0]}><boxGeometry args={[0.28, 0.1, 0.14]} />{B}</mesh>
      <mesh position={[0, 1.02, -0.02]}><cylinderGeometry args={[0.03, 0.03, 0.5, 8]} />{B}</mesh>
      {[0.93, 1.03, 1.13, 1.22].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.7, 1]}><torusGeometry args={[0.15 + i * 0.012, 0.02, 6, 18]} />{B}</mesh>
      ))}
      <mesh position={[0, 1.29, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.03, 0.42, 4, 8]} />{B}</mesh>
      <mesh position={[0, 1.52, 0]}><sphereGeometry args={[0.18, 18, 14]} />{B}</mesh>
      <mesh position={[0, 1.37, 0.04]}><boxGeometry args={[0.19, 0.1, 0.17]} />{B}</mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.07, 1.54, 0.145]} scale={[1, 1.15, 0.6]}><sphereGeometry args={[0.052, 10, 8]} /><Mat c={dark} r={1} /></mesh>)}
      <mesh position={[0, 1.46, 0.17]} scale={[0.7, 1, 0.5]}><sphereGeometry args={[0.025, 8, 6]} /><Mat c={dark} r={1} /></mesh>
      {[-0.06, -0.02, 0.02, 0.06].map((x) => <mesh key={x} position={[x, 1.38, 0.127]}><boxGeometry args={[0.008, 0.06, 0.005]} /><Mat c={dark} r={1} /></mesh>)}
      <mesh position={[0, 1.66, 0]}><cylinderGeometry args={[0.4, 0.4, 0.03, 24]} /><Mat c="#5a3a22" t="cloth" /></mesh>
      <mesh position={[0, 1.76, 0]}><cylinderGeometry args={[0.17, 0.2, 0.19, 16]} /><Mat c="#5a3a22" t="cloth" /></mesh>
      <mesh position={[0, 1.685, 0]}><cylinderGeometry args={[0.205, 0.205, 0.04, 16]} /><Coat look={l} /></mesh>
      <Collar look={l} at={[0, 1.31, 0.02]} r={0.1} t={0.04} tilt={0.3} />
      <Rest at={[-0.25, 1.05, 0]} sleeve={B} r={0.028} len={0.42} tilt={0.05} />
      <Wave arm={l.arm} at={[0.25, 1.27, 0]} sleeve={B} hand={bone} r={0.028} len={0.42} />
    </>
  );
}

/** Banana for scale: about one banana tall, in sunglasses. */
export function Banana(l: Look) {
  const stem = '#5a4a1c';
  const peel = <Mat c="#ffffff" r={0.5} t="peel" />;
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.09, 0.22, 0]}><capsuleGeometry args={[0.03, 0.34, 4, 8]} /><Mat c={dark} /></mesh>
          <mesh position={[s * 0.09, 0.045, 0.05]}><boxGeometry args={[0.13, 0.09, 0.24]} /><Coat look={l} /></mesh>
          <mesh position={[s * 0.09, 0.012, 0.05]}><boxGeometry args={[0.14, 0.025, 0.25]} /><Mat c={P.cream} /></mesh>
        </group>
      ))}
      <mesh position={[0.07, 0.58, 0]} rotation={[0, 0, 0.22]}><capsuleGeometry args={[0.165, 0.3, 6, 14]} />{peel}</mesh>
      <mesh position={[0, 0.98, 0]}><capsuleGeometry args={[0.19, 0.32, 6, 14]} />{peel}</mesh>
      <mesh position={[0.08, 1.38, 0]} rotation={[0, 0, -0.26]}><capsuleGeometry args={[0.145, 0.26, 6, 14]} />{peel}</mesh>
      <mesh position={[0.19, 1.68, 0]} rotation={[0, 0, -0.5]}><cylinderGeometry args={[0.03, 0.045, 0.14, 8]} /><Mat c={stem} /></mesh>
      {/* sunglasses and a grin */}
      <mesh position={[0, 1.1, 0.175]}><boxGeometry args={[0.34, 0.03, 0.03]} /><Mat c={dark} r={0.2} /></mesh>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.085, 1.075, 0.18]}><boxGeometry args={[0.13, 0.085, 0.03]} /><meshStandardMaterial color="#0d0a12" metalness={0.8} roughness={0.15} /></mesh>)}
      <mesh position={[0, 0.95, 0.165]} rotation={[0, 0, Math.PI]}><torusGeometry args={[0.07, 0.014, 6, 14, Math.PI]} /><Mat c={dark} /></mesh>
      <Rest at={[-0.25, 0.86, 0]} sleeve={<Mat c={dark} />} r={0.028} len={0.34} tilt={0.35} />
      <Wave arm={l.arm} at={[0.2, 1.0, 0]} sleeve={<Mat c={dark} />} hand="#ffffff" r={0.028} len={0.36} />
    </>
  );
}

/** Hammered tin: from its sheet, or for a figure that is cast in one piece as a word to its shader. */
const useHammered = NEW_CORNER
  ? () => ({ userData: { weave: 'hammer' } })
  : () => { const map = useSheet('hammer', 2, 2); return { map, bumpMap: map, bumpScale: 0.8 }; };

/** A wind-up tin robot off a Saturday-morning cartoon. */
export function TinRobot(l: Look) {
  const hammered = useHammered();
  const T = <meshStandardMaterial color="#c9d0d6" {...hammered} metalness={0.7} roughness={0.35} />;
  return (
    <>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.14, 0.26, 0]}><boxGeometry args={[0.14, 0.4, 0.16]} />{T}</mesh>
          <mesh position={[s * 0.14, 0.04, 0.04]}><boxGeometry args={[0.2, 0.08, 0.3]} />{T}</mesh>
          <mesh position={[s * 0.24, 1.28, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.08, 10]} />{T}</mesh>
        </group>
      ))}
      <mesh position={[0, 0.76, 0]}><boxGeometry args={[0.56, 0.6, 0.4]} /><meshStandardMaterial color={l.coat} {...hammered} metalness={0.4} roughness={0.45} emissive={l.glow ? '#6a4a00' : '#000000'} /></mesh>
      <mesh position={[0, 0.8, 0.203]}><boxGeometry args={[0.34, 0.26, 0.02]} /><Mat c={P.cream} r={0.5} /></mesh>
      <Glow at={[-0.1, 0.86, 0.215]} r={0.03} c="#ff5a3a" /><Glow at={[0, 0.86, 0.215]} r={0.03} c={P.lamp} /><Glow at={[0.1, 0.86, 0.215]} r={0.03} c="#5cff7a" />
      <mesh position={[0, 0.74, 0.215]}><boxGeometry args={[0.24, 0.05, 0.01]} /><Mat c={dark} /></mesh>
      <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.07, 0.07, 0.1, 10]} />{T}</mesh>
      <mesh position={[0, 1.3, 0]}><boxGeometry args={[0.42, 0.32, 0.34]} />{T}</mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.1, 1.34, 0.172]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.055, 0.055, 0.02, 16]} /><meshStandardMaterial color={P.lampHot} emissive={P.lamp} emissiveIntensity={1.6} toneMapped={false} /></mesh>
      ))}
      <mesh position={[0, 1.21, 0.172]}><boxGeometry args={[0.2, 0.04, 0.01]} /><Mat c={dark} /></mesh>
      <mesh position={[0, 1.54, 0]}><cylinderGeometry args={[0.01, 0.01, 0.16, 6]} />{T}</mesh>
      <Glow at={[0, 1.64, 0]} r={0.04} c="#ff5a3a" />
      {/* the key in its back */}
      <mesh position={[0, 0.8, -0.26]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.14, 8]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 0.8, -0.34]} rotation={[0, 0, 0]}><torusGeometry args={[0.07, 0.02, 6, 14]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
      <Rest at={[-0.36, 0.86, 0]} sleeve={T} r={0.055} len={0.36} tilt={0.05} />
      <Wave arm={l.arm} at={[0.36, 0.98, 0]} sleeve={T} hand="#d9453a" r={0.055} len={0.34} />
    </>
  );
}

/** The trash panda, out past its bedtime. */
export function Raccoon(l: Look) {
  const fur = '#9a9ca3', mask = '#26262c', pale = '#ece8de';
  return (
    <>
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.13, 0.1, 0.03]} scale={[1, 0.7, 1.3]}><sphereGeometry args={[0.11, 10, 8]} /><Mat c={mask} r={1} t="fur" /></mesh>)}
      <mesh position={[0, 0.52, 0]}><capsuleGeometry args={[0.24, 0.34, 6, 14]} /><Mat c={fur} r={1} t="fur" /></mesh>
      <mesh position={[0, 0.5, 0.13]} scale={[0.9, 1.2, 0.75]}><sphereGeometry args={[0.2, 14, 12]} /><Mat c={pale} r={1} t="fur" /></mesh>
      {/* the ringed tail, swept out to one side where it can be seen */}
      {Array.from({ length: 6 }, (_, i) => (
        <mesh key={i} position={[-0.22 - i * 0.065, 0.2 + i * 0.125 + (i > 3 ? 0.02 : 0), -0.14]}><sphereGeometry args={[0.125 - i * 0.007, 12, 10]} /><Mat c={i % 2 ? fur : mask} r={1} /></mesh>
      ))}
      <mesh position={[0, 1.02, 0.03]} scale={[1.18, 0.92, 1]}><sphereGeometry args={[0.23, 18, 14]} /><Mat c={fur} r={1} t="fur" /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          {/* the bandit mask: a dark patch round each eye, swept back to the cheek */}
          <mesh position={[s * 0.115, 1.05, 0.2]} rotation={[0, 0, s * 0.3]} scale={[1.45, 0.9, 0.6]}><sphereGeometry args={[0.08, 12, 10]} /><Mat c={mask} r={1} t="fur" /></mesh>
          <Dot at={[s * 0.095, 1.06, 0.248]} r={0.027} c="#ffffff" />
          <Dot at={[s * 0.095, 1.06, 0.27]} r={0.013} />
          <mesh position={[s * 0.1, 1.14, 0.2]} rotation={[0, 0, s * 0.3]} scale={[1.3, 0.35, 0.5]}><sphereGeometry args={[0.07, 10, 8]} /><Mat c={pale} r={1} t="fur" /></mesh>
          <mesh position={[s * 0.18, 1.23, 0]} rotation={[0, 0, s * -0.35]}><coneGeometry args={[0.08, 0.16, 8]} /><Mat c={mask} r={1} t="fur" /></mesh>
          <mesh position={[s * 0.175, 1.215, 0.035]} rotation={[0, 0, s * -0.35]}><coneGeometry args={[0.045, 0.1, 8]} /><Mat c={pale} r={1} t="fur" /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.96, 0.2]} scale={[1, 0.8, 1.1]}><sphereGeometry args={[0.095, 12, 10]} /><Mat c={pale} r={1} t="fur" /></mesh>
      <Dot at={[0, 0.985, 0.305]} r={0.03} />
      <Collar look={l} at={[0, 0.82, 0.02]} r={0.19} t={0.04} tilt={-0.2} />
      <mesh position={[0, 0.74, 0.22]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.1, 0.16, 3]} /><Coat look={l} /></mesh>
      <Rest at={[-0.27, 0.56, 0.06]} sleeve={<Mat c={fur} r={1} t="fur" />} r={0.05} len={0.2} tilt={0.3} />
      <Wave arm={l.arm} at={[0.26, 0.66, 0.04]} sleeve={<Mat c={fur} r={1} t="fur" />} hand={mask} r={0.05} len={0.2} />
    </>
  );
}
