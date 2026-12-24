import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../state/store';
import { moteTexture } from '../fx';

/**
 * Steam: a few soft puffs that rise from a point, spread and thin away. `power` is read every
 * frame (0 = none): puffs already in the air finish their climb, no new ones start. `sway` is how far they swing.
 * A colour that is an object is read every frame as well.
 */
export function Wisps({ position, power, count = 14, rise = 1.1, spread = 0.22, size = 0.2, sway = 0.04, color = '#fff1dc' }: { position: [number, number, number]; power: () => number; count?: number; rise?: number; spread?: number; size?: number; sway?: number; color?: THREE.ColorRepresentation }) {
  const pts = useRef<THREE.Points>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const tex = useMemo(() => moteTexture(), []);
  const tone = useMemo(() => (color instanceof THREE.Color ? color : new THREE.Color(color)), [color]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3).fill(-50), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    return g;
  }, [count]);
  // each puff's life (0..1, or -1 while it waits to be let go), its drift and strength, and the wait before the next
  const puffs = useRef({ life: new Float32Array(0), seed: new Float32Array(0), gap: 0 });
  useFrame((_, delta) => {
    const p = pts.current;
    if (!p) return;
    const dt = Math.min(delta, 0.1) * (reduced ? 0.4 : 1);
    const now = Math.max(0, Math.min(1, power()));
    let st = puffs.current;
    if (st.life.length !== count) st = puffs.current = { life: new Float32Array(count).fill(-1), seed: new Float32Array(count * 2), gap: 0 };
    const { life, seed } = st;
    const at = p.geometry.attributes.position as THREE.BufferAttribute, pos = at.array as Float32Array;
    const tint = p.geometry.attributes.color as THREE.BufferAttribute, col = tint.array as Float32Array;
    st.gap -= dt;
    let any = false;
    for (let i = 0; i < count; i++) {
      if (life[i] < 0) {
        if (now > 0.05 && st.gap <= 0) { life[i] = 0; st.gap = 1.6 / count / now; seed[i * 2] = Math.random(); seed[i * 2 + 1] = 0.5 + 0.5 * now; }
        else { col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
      }
      life[i] += dt * 0.55;
      if (life[i] >= 1) { life[i] = -1; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
      any = true;
      const l = life[i], a = seed[i * 2] * 6.283;
      pos[i * 3] = Math.cos(a) * spread * l + Math.sin(l * 6 + a) * sway;
      pos[i * 3 + 1] = l * rise;
      pos[i * 3 + 2] = Math.sin(a) * spread * l;
      // in quickly, out slowly
      const f = Math.min(1, l * 6) * (1 - l) * 0.3 * seed[i * 2 + 1];
      col[i * 3] = tone.r * f; col[i * 3 + 1] = tone.g * f; col[i * 3 + 2] = tone.b * f;
    }
    p.visible = any;
    at.needsUpdate = tint.needsUpdate = true;
  });
  return (
    <points ref={pts} geometry={geo} position={position} frustumCulled={false} visible={false} renderOrder={4} userData={{ noCast: true }}>
      <pointsMaterial map={tex} vertexColors size={size} sizeAttenuation transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}
