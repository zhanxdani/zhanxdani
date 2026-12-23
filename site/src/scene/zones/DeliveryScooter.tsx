import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { Cast } from '../cast';
import { chrome } from '../common';
import { NEW_CORNER } from '../hall/flag';
import { useSheet } from '../materials';

/** Rubber and vinyl: from their sheets, or for a scooter that is cast in one piece just their colours. */
const useSkins = NEW_CORNER
  ? () => ({ tread: { color: '#2b2726' }, vinyl: { color: '#2e2523' } })
  : () => {
    const tread = useSheet('tread', 4, 2), vinyl = useSheet('vinyl', 1, 0.5, false);
    return { tread: { color: '#8a8683', map: tread, bumpMap: tread, bumpScale: 2 }, vinyl: { color: '#4a3f3c', map: vinyl, bumpMap: vinyl, bumpScale: 2 } };
  };

/** The rocket scooter that flies past now and then (the parked delivery vehicle is the car in DeliveryCar.tsx). */
export function ScooterModel({ flame = 0.6, color = P.tomato }: { flame?: number; color?: string }) {
  const fl = useRef<THREE.Mesh>(null);
  const { tread, vinyl } = useSkins();
  useFrame(({ clock }) => {
    if (fl.current) {
      const t = clock.elapsedTime;
      fl.current.scale.set(1, 1 + Math.sin(t * 25) * 0.15, 1);
      (fl.current.material as THREE.MeshStandardMaterial).emissiveIntensity = flame * (2.5 + Math.sin(t * 30) * 0.5);
    }
  });
  return (
    <Cast lamps={false}>
      {/* body */}
      <mesh castShadow position={[0, 0.55, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.22, 0.9, 8, 20]} /><meshPhysicalMaterial color={color} roughness={0.35} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} /></mesh>
      <mesh position={[0, 0.52, 0]}><boxGeometry args={[1.0, 0.1, 0.5]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0.1, 0.78, 0]}><boxGeometry args={[0.5, 0.1, 0.3]} /><meshStandardMaterial {...vinyl} roughness={0.6} /></mesh>
      {/* front shield and handlebars */}
      <mesh position={[0.5, 0.75, 0]} rotation={[0, 0, 0.3]}><boxGeometry args={[0.08, 0.5, 0.4]} /><meshPhysicalMaterial color={color} roughness={0.35} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} /></mesh>
      <mesh position={[0.5, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.5, 8]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0.58, 0.9, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color={P.lampHot} emissive={P.lampHot} emissiveIntensity={1.8} toneMapped={false} /></mesh>
      {/* wheels with chrome hubs */}
      {[-0.5, 0.5].map((x) => (
        <group key={x} position={[x, 0.26, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.07, 10, 20]} /><meshStandardMaterial {...tread} roughness={0.9} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.14, 0.14, 0.1, 16]} /><meshStandardMaterial {...chrome} /></mesh>
        </group>
      ))}
      {/* rocket nozzle and flame */}
      <mesh position={[-0.6, 0.55, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.1, 0.16, 0.3, 14]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh ref={fl} position={[-0.95, 0.55, 0]} rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.11, 0.5, 10]} />
        <meshStandardMaterial color={P.lampHot} emissive={P.ember} emissiveIntensity={2.2} toneMapped={false} transparent opacity={0.85} />
      </mesh>
      {/* atom badge */}
      <mesh position={[0, 0.62, 0.23]}><torusGeometry args={[0.06, 0.012, 6, 16]} /><meshStandardMaterial color={P.mustard} emissive={P.mustard} emissiveIntensity={0.8} /></mesh>
    </Cast>
  );
}
