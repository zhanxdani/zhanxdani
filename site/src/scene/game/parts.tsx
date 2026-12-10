import type { ReactNode } from 'react';
import type { Arm, Look } from './looks';

/** The pieces the delivery game's customers are built from: shared by Figures.tsx and Memes.tsx. */

export const Mat = ({ c, r = 0.8 }: { c: string; r?: number }) => <meshStandardMaterial color={c} roughness={r} />;
/** The piece of clothing that takes the customer's colour, and turns to gold on a golden order. */
export const Coat = ({ look }: { look: Look }) => <meshStandardMaterial color={look.coat} roughness={0.85} emissive={look.glow ? '#6a4a00' : '#000000'} />;

/** Two dots for eyes on a head of radius r centred at height y. */
export const Eyes = ({ y, r, z = 0 }: { y: number; r: number; z?: number }) => (
  <>
    {[-1, 1].map((s) => (
      <mesh key={s} position={[s * r * 0.36, y + r * 0.12, z + r * 0.9]}><sphereGeometry args={[0.022, 8, 6]} /><Mat c="#1b1512" r={0.3} /></mesh>
    ))}
  </>
);

/** The waving arm: hangs from the shoulder, pointing up, and is swung by the scene every frame. */
export function Wave({ arm, at, sleeve, hand, r = 0.055, len = 0.4 }: { arm: Arm; at: [number, number, number]; sleeve: ReactNode; hand: string; r?: number; len?: number }) {
  return (
    <group ref={arm} position={at}>
      <mesh position={[0, len / 2 + r, 0]}><capsuleGeometry args={[r, len, 4, 8]} />{sleeve}</mesh>
      <mesh position={[0, len + r * 2 + 0.03, 0]}><sphereGeometry args={[r * 1.35, 10, 8]} /><Mat c={hand} r={0.7} /></mesh>
    </group>
  );
}
/** The other arm, hanging at the side. */
export const Rest = ({ at, sleeve, r = 0.055, len = 0.4, tilt = 0.08 }: { at: [number, number, number]; sleeve: ReactNode; r?: number; len?: number; tilt?: number }) => (
  <mesh position={at} rotation={[0, 0, -tilt]}><capsuleGeometry args={[r, len, 4, 8]} />{sleeve}</mesh>
);
export const Legs = ({ c, gap = 0.11, w = 0.16, h = 0.7 }: { c: string; gap?: number; w?: number; h?: number }) => (
  <>
    <mesh position={[gap, h / 2, 0]}><boxGeometry args={[w, h, w + 0.03]} /><Mat c={c} /></mesh>
    <mesh position={[-gap, h / 2, 0]}><boxGeometry args={[w, h, w + 0.03]} /><Mat c={c} /></mesh>
  </>
);

