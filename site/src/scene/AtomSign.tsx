import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { powerAt } from '../lib/power';
import { chrome } from './common';

/** The rooftop atom: a glowing nucleus with three electrons on tilted orbits. */
export function AtomSign({ position = [0, 7.0, -1.2] as [number, number, number], scale = 1, speed = 1 }) {
  const electrons = useRef<THREE.Mesh[]>([]);
  const nucleus = useRef<THREE.MeshStandardMaterial>(null);
  const rings = useRef<THREE.MeshStandardMaterial[]>([]);
  const light = useRef<THREE.PointLight>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const tilts = [[0.3, 0, 0], [0.3, 0, Math.PI / 3], [0.3, 0, -Math.PI / 3]] as const;

  useFrame(({ clock }) => {
    const s = useStore.getState();
    const t = clock.elapsedTime * speed * (s.overload ? 3 : 1) * (reduced ? 0.4 : 1);
    const p = powerAt(s.powerT, 0.6, 1.0, reduced);
    electrons.current.forEach((m, i) => {
      if (!m) return;
      const a = t * (1.1 + i * 0.25) + i * 2.1;
      m.position.set(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0);
    });
    if (nucleus.current) nucleus.current.emissiveIntensity = p * (2.2 + 0.4 * Math.sin(t * 2));
    rings.current.forEach((r) => r && (r.emissiveIntensity = p * 0.9));
    if (light.current) light.current.intensity = p * 9;
  });

  return (
    <group position={position} scale={scale}>
      <mesh position={[0, -1.9, 0]}><cylinderGeometry args={[0.06, 0.09, 2.6, 10]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh>
        <sphereGeometry args={[0.32, 20, 20]} />
        <meshStandardMaterial ref={nucleus} color={P.lamp} emissive={P.lamp} emissiveIntensity={0} toneMapped={false} />
      </mesh>
      <pointLight ref={light} color={P.lamp} intensity={0} distance={9} decay={1.8} />
      {tilts.map((rot, i) => (
        <group key={i} rotation={rot as unknown as [number, number, number]}>
          <mesh>
            <torusGeometry args={[1.0, 0.025, 8, 48]} />
            <meshStandardMaterial ref={(m) => { if (m) rings.current[i] = m; }} color={P.brass} emissive={P.mustard} emissiveIntensity={0} metalness={0.8} roughness={0.35} toneMapped={false} />
          </mesh>
          <mesh ref={(m) => { if (m) electrons.current[i] = m; }}>
            <sphereGeometry args={[0.09, 10, 10]} />
            <meshStandardMaterial color={P.lampHot} emissive={P.lampHot} emissiveIntensity={3} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
