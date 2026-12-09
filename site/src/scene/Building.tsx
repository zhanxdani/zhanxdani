import { useMemo } from 'react';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { wornPaint, rust } from '../lib/textures';
import { Lamp, chrome } from './common';

function checker() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    ctx.fillStyle = (x + y) % 2 ? '#d7ccb0' : '#5fb3a1';
    ctx.fillRect(x * 32, y * 32, 32, 32);
  }
  ctx.globalAlpha = 0.25;
  for (let i = 0; i < 600; i++) { ctx.fillStyle = '#000'; ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 3.2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Eight-pointed Googie starburst: a 50s wall ornament. */
export function Starburst({ position, scale = 1, color = P.mustard, rotation }: { position: [number, number, number]; scale?: number; color?: string; rotation?: [number, number, number] }) {
  return (
    <group position={position} scale={scale} rotation={rotation}>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={i} rotation={[0, 0, (i * Math.PI) / 4]} position={[0, 0, 0]}>
          <boxGeometry args={[i % 2 ? 0.5 : 0.7, 0.03, 0.03]} />
          <meshStandardMaterial color={i % 2 ? P.chrome : color} metalness={0.8} roughness={0.3} />
        </mesh>
      ))}
      <mesh><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color={color} metalness={0.6} roughness={0.3} /></mesh>
    </group>
  );
}

function Stool({ x }: { x: number }) {
  return (
    <group position={[x, 0, 1.7]}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.05, 0.07, 0.6, 10]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.22, 0.24, 0.04, 16]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0.66, 0]}><cylinderGeometry args={[0.24, 0.24, 0.12, 18]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
      <mesh position={[0, 0.59, 0]}><cylinderGeometry args={[0.25, 0.25, 0.03, 18]} /><meshStandardMaterial {...chrome} /></mesh>
    </group>
  );
}

export function Building() {
  const floor = useMemo(() => checker(), []);
  const wall = useMemo(() => wornPaint(P.mint, '#6b5a4a', 0.5, 'wall'), []);
  const wallBack = useMemo(() => wornPaint('#c9b891', '#7a5a3a', 0.6, 'wallback'), []);
  const roofT = useMemo(() => wornPaint(P.tomato, '#4a1a12', 0.6, 'roof'), []);
  const rustT = useMemo(() => rust(), []);

  return (
    <group>
      {/* floor */}
      <mesh receiveShadow position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.6, 5.6]} />
        <meshStandardMaterial map={floor} roughness={0.5} metalness={0.05} />
      </mesh>
      <mesh position={[0, -0.05, 0]}><boxGeometry args={[9.2, 0.12, 6.2]} /><meshStandardMaterial color="#3a3a3f" roughness={0.9} /></mesh>
      {/* back wall with a long window strip */}
      <mesh receiveShadow position={[0, 1.6, -2.7]}><boxGeometry args={[8.6, 3.2, 0.2]} /><meshStandardMaterial map={wallBack} roughness={0.85} /></mesh>
      <mesh position={[1.5, 2.35, -2.58]}><boxGeometry args={[3.4, 0.7, 0.04]} /><meshStandardMaterial color="#0b1a16" roughness={0.1} metalness={0.4} /></mesh>
      <mesh position={[1.5, 2.35, -2.56]}><boxGeometry args={[3.5, 0.8, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[1.5, 2.35, -2.55]}><boxGeometry args={[3.4, 0.7, 0.02]} /><meshStandardMaterial color="#0b1a16" roughness={0.1} metalness={0.4} /></mesh>
      {/* side walls */}
      <mesh receiveShadow position={[-4.2, 1.6, 0]}><boxGeometry args={[0.2, 3.2, 5.6]} /><meshStandardMaterial map={wall} roughness={0.85} /></mesh>
      <mesh receiveShadow position={[4.2, 1.6, 0]}><boxGeometry args={[0.2, 3.2, 5.6]} /><meshStandardMaterial map={wall} roughness={0.85} /></mesh>
      {/* portholes on the left wall */}
      {[-1.2, 0.6].map((z) => (
        <group key={z} position={[-4.2, 2.1, z]} rotation={[0, Math.PI / 2, 0]}>
          <mesh><torusGeometry args={[0.36, 0.06, 10, 28]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh><circleGeometry args={[0.34, 24]} /><meshStandardMaterial color="#08121a" metalness={0.3} roughness={0.2} /></mesh>
        </group>
      ))}
      {/* the boomerang roof: a slab swept up toward the street */}
      <group position={[0, 3.55, 0.4]} rotation={[-0.16, 0, 0]}>
        <mesh castShadow><boxGeometry args={[10.4, 0.22, 7.2]} /><meshStandardMaterial map={roofT} roughness={0.8} /></mesh>
        <mesh position={[0, 0, 3.62]}><boxGeometry args={[10.5, 0.3, 0.08]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[0, 0.1, 3.4]}><boxGeometry args={[10.4, 0.04, 0.5]} /><meshStandardMaterial color={P.cream} roughness={0.7} /></mesh>
        <mesh position={[-5.2, 0, 0]}><boxGeometry args={[0.08, 0.3, 7.2]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[5.2, 0, 0]}><boxGeometry args={[0.08, 0.3, 7.2]} /><meshStandardMaterial {...chrome} /></mesh>
      </group>
      {/* the upswept fin on the right, a Googie trademark */}
      <group position={[4.9, 3.9, -1.5]} rotation={[0, 0, 0.55]}>
        <mesh><boxGeometry args={[0.12, 2.6, 1.6]} /><meshStandardMaterial color={P.mustard} roughness={0.7} /></mesh>
        <mesh position={[0, 1.3, 0]}><boxGeometry args={[0.16, 0.1, 1.6]} /><meshStandardMaterial {...chrome} /></mesh>
      </group>
      {/* front columns */}
      {[-4.0, 4.0].map((x) => (
        <group key={x} position={[x, 0, 2.9]} rotation={[0.12, 0, 0]}>
          <mesh position={[0, 1.9, 0]}><cylinderGeometry args={[0.09, 0.11, 3.9, 12]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.25, 0.28, 0.08, 14]} /><meshStandardMaterial map={rustT} /></mesh>
        </group>
      ))}
      {/* counter with chrome trim */}
      <group position={[-1.0, 0, 0.8]}>
        <mesh castShadow position={[0, 0.5, 0]}><boxGeometry args={[4.4, 1.0, 0.7]} /><meshStandardMaterial color={P.cream} roughness={0.6} /></mesh>
        <mesh position={[0, 0.5, 0.36]}><boxGeometry args={[4.4, 0.35, 0.02]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
        <mesh position={[0, 1.03, 0]}><boxGeometry args={[4.6, 0.06, 0.9]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[0, 0.2, 0.36]}><boxGeometry args={[4.4, 0.05, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
      </group>
      <Stool x={-2.4} />
      <Stool x={-1.3} />
      <Stool x={-0.2} />
      {/* shelf with pizza boxes on the back wall */}
      <mesh position={[-0.2, 1.9, -2.45]}><boxGeometry args={[1.8, 0.05, 0.4]} /><meshStandardMaterial {...chrome} /></mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-0.5 + i * 0.4 * (i === 2 ? 1.6 : 1), 1.98 + (i === 1 ? 0.1 : 0), -2.45]} rotation={[0, i * 0.2, 0]}>
          <boxGeometry args={[0.42, 0.1, 0.42]} />
          <meshStandardMaterial color={i === 1 ? P.tomato : '#caa36d'} roughness={0.8} />
        </mesh>
      ))}
      {/* starbursts on the walls */}
      <Starburst position={[-2.8, 2.5, -2.58]} />
      <Starburst position={[-3.6, 1.9, -2.58]} scale={0.6} color={P.tomato} />
      <Starburst position={[-4.08, 1.2, 1.9]} rotation={[0, Math.PI / 2, 0]} scale={0.8} color={P.teal} />
      {/* interior lamps under the roof */}
      <Lamp position={[-2.6, 3.0, 0.2]} offset={1.4} intensity={1.6} distance={6} />
      <Lamp position={[0.4, 3.0, 0.2]} offset={1.9} intensity={1.6} distance={6} />
      <Lamp position={[3.0, 3.0, 0.2]} offset={2.3} intensity={1.4} distance={6} />
      {/* fluorescent-ish tube on the back wall for a mint wash */}
      <Lamp position={[-1.5, 2.9, -2.4]} offset={2.6} intensity={0.9} distance={5} color={P.mint} size={0.05} />
    </group>
  );
}
