import { useContext, type ReactNode } from 'react';
import type { Weave } from '../cast';
import { NEW_CORNER } from '../hall/flag';
import { useSheet } from '../materials';
import { Seated, type Arm, type Look } from './looks';

/** The pieces the delivery game's customers are built from: shared by Figures.tsx and Memes.tsx. */

/** The near-white sheets a colour can be laid over: woven cloth, short fur; and two that bring their own colour. */
type Sheet = 'cloth' | 'fur' | 'bone' | 'peel';
const WEAVE: Record<Sheet, { n: [number, number]; bump: number }> = {
  cloth: { n: [3, 2], bump: 1 },
  fur: { n: [2, 2], bump: 1.4 },
  bone: { n: [2, 2], bump: 0.6 },
  peel: { n: [1, 2], bump: 0.3 },
};
type WovenProps = { c: string; r: number; t: Sheet; emissive?: string };
function FromSheet({ c, r, t, emissive = '#000000' }: WovenProps) {
  const w = WEAVE[t];
  const map = useSheet(t, w.n[0], w.n[1]);
  return <meshStandardMaterial color={c} map={map} bumpMap={map} bumpScale={w.bump} roughness={r} emissive={emissive} />;
}
/** The same for a figure that is cast in one piece (../cast.tsx): the weave is drawn by its shader, and a peel is as yellow as its colour says. */
const Written = ({ c, r, t, emissive = '#000000' }: WovenProps) => (
  <meshStandardMaterial color={t === 'peel' ? '#f2c230' : c} roughness={r} emissive={emissive} userData={{ weave: t satisfies Weave }} />
);
const Woven = NEW_CORNER ? Written : FromSheet;
/** A plain colour, or with `t` a colour over one of the sheets. */
export const Mat = ({ c, r = 0.8, t }: { c: string; r?: number; t?: Sheet }) => (t ? <Woven c={c} r={r} t={t} /> : <meshStandardMaterial color={c} roughness={r} />);
/** The piece of clothing that takes the customer's colour, and turns to gold on a golden order. */
export const Coat = ({ look }: { look: Look }) => <Woven c={look.coat} r={0.85} t="cloth" emissive={look.glow ? '#6a4a00' : '#000000'} />;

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
    <group ref={arm} position={at} userData={{ joint: true }}>
      <mesh position={[0, len / 2 + r, 0]}><capsuleGeometry args={[r, len, 4, 8]} />{sleeve}</mesh>
      <mesh position={[0, len + r * 2 + 0.03, 0]}><sphereGeometry args={[r * 1.35, 10, 8]} /><Mat c={hand} r={0.7} /></mesh>
    </group>
  );
}
/** The other arm, hanging at the side. */
export const Rest = ({ at, sleeve, r = 0.055, len = 0.4, tilt = 0.08 }: { at: [number, number, number]; sleeve: ReactNode; r?: number; len?: number; tilt?: number }) => (
  <mesh position={at} rotation={[0, 0, -tilt]}><capsuleGeometry args={[r, len, 4, 8]} />{sleeve}</mesh>
);
/** Two legs: straight down when standing; on a stool, thighs forward from the hip and shins hanging from the knee. */
export function Legs({ c, gap = 0.11, w = 0.16, h = 0.7 }: { c: string; gap?: number; w?: number; h?: number }) {
  const seated = useContext(Seated);
  return (
    <>
      {/* hips: with its edges softened the coat no longer covers where the legs begin */}
      {NEW_CORNER && <mesh position={[0, h - 0.03, seated ? -0.01 : 0]}><boxGeometry args={[gap * 2 + w, seated ? w * 1.4 : w, seated ? 0.27 : w + 0.05]} /><Mat c={c} t="cloth" /></mesh>}
      {[gap, -gap].map((x) => (seated ? (
        <group key={x}>
          <mesh position={[x, h - w / 2, 0.15]}><boxGeometry args={[w, w, 0.3 + w]} /><Mat c={c} t="cloth" /></mesh>
          <mesh position={[x, h - w / 2 - 0.2, 0.3]}><boxGeometry args={[w * 0.92, 0.4, w]} /><Mat c={c} t="cloth" /></mesh>
        </group>
      ) : (
        <mesh key={x} position={[x, h / 2, 0]}><boxGeometry args={[w, h, w + 0.03]} /><Mat c={c} t="cloth" /></mesh>
      )))}
    </>
  );
}
