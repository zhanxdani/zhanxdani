import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../state/store';
import { moteTexture } from '../fx';

/**
 * Steam: a few soft puffs that rise from a point, spread and thin away. `power` is read every
 * frame (0 = none): puffs already in the air finish their climb, no new ones start.
 */
export function Wisps({ position, power, count = 14, rise = 1.1, spread = 0.22, size = 0.2, color = '#fff1dc' }: { position: [number, number, number]; power: () => number; count?: number; rise?: number; spread?: number; size?: number; color?: string }) {
  const pts = useRef<THREE.Points>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const tex = useMemo(() => moteTexture(), []);
  const tone = useMemo(() => new THREE.Color(color), [color]);
  const data = useMemo(() => ({
    pos: new Float32Array(count * 3).fill(-50),
    col: new Float32Array(count * 3),
    // life 0..1, or -1 when the puff is waiting to be let go; then its drift and its strength
    life: new Float32Array(count).fill(-1),
    seed: Float32Array.from({ length: count * 2 }, () => Math.random()),
    gap: 0,
  }), [count]);
  useFrame((_, delta) => {
    const p = pts.current;
    if (!p) return;
    const dt = Math.min(delta, 0.1) * (reduced ? 0.4 : 1);
    const now = Math.max(0, Math.min(1, power()));
    const { pos, col, life, seed } = data;
    data.gap -= dt;
    let any = false;
    for (let i = 0; i < count; i++) {
      if (life[i] < 0) {
        if (now > 0.05 && data.gap <= 0) { life[i] = 0; data.gap = 1.6 / count / now; seed[i * 2] = Math.random(); seed[i * 2 + 1] = 0.5 + 0.5 * now; }
        else { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
      }
      life[i] += dt * 0.55;
      if (life[i] >= 1) { life[i] = -1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
      any = true;
      const l = life[i], a = seed[i * 2] * 6.283;
      pos[i * 3] = Math.cos(a) * spread * l + Math.sin(l * 6 + a) * 0.04;
      pos[i * 3 + 1] = l * rise;
      pos[i * 3 + 2] = Math.sin(a) * spread * l;
      // in quickly, out slowly
      const f = Math.min(1, l * 6) * (1 - l) * 0.3 * seed[i * 2 + 1];
      col[i * 3] = tone.r * f; col[i * 3 + 1] = tone.g * f; col[i * 3 + 2] = tone.b * f;
    }
    p.visible = any;
    p.geometry.attributes.position.needsUpdate = true;
    p.geometry.attributes.color.needsUpdate = true;
  });
  return (
    <points ref={pts} position={position} frustumCulled={false} visible={false} renderOrder={4} userData={{ noCast: true }}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
        <bufferAttribute attach="attributes-color" args={[data.col, 3]} />
      </bufferGeometry>
      <pointsMaterial map={tex} vertexColors size={size} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}
