import { P } from '../../lib/palette';
import { Cast } from '../cast';
import { Mat } from '../game/parts';

/** The helmet's enamel: the palette's cream, a shade down, or the low sun burns it out. */
const ENAMEL = '#d2c19a';

/** The courier at the wheel, from the chest up: the rest is below the door line. */
export function AtTheWheel() {
  const suit = <Mat c={P.tomato} r={0.72} t="cloth" />;
  return (
    <group position={[-0.34, 0.99, 0.36]} rotation={[0, Math.PI / 2, 0]}><Cast>
      <mesh position={[0, 0.2, 0]}><capsuleGeometry args={[0.19, 0.22, 8, 14]} />{suit}</mesh>
      {[1, -1].map((x) => (
        <group key={x} position={[x * 0.25, 0.36, 0.06]} rotation={[-1.05, 0, x * 0.32]}>
          <mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.062, 0.36, 6, 10]} />{suit}</mesh>
          <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.075, 12, 10]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.1, 0.13, 0.1, 14]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.215, 26, 20]} /><meshPhysicalMaterial color={ENAMEL} roughness={0.3} clearcoat={1} clearcoatRoughness={0.15} /></mesh>
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.2185, 28, 12, Math.PI / 2 - 1.15, 2.3, 1.0, 0.66]} /><meshStandardMaterial color="#17110e" metalness={0.95} roughness={0.08} /></mesh>
      <mesh position={[0, 0.7, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.2165, 0.013, 6, 30, Math.PI]} /><meshStandardMaterial color={P.tomato} roughness={0.5} /></mesh>
    </Cast></group>
  );
}
