import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { play } from '../../audio/sound';
import { Z } from '../layout';

const N = 420;

/** A pizza made of warm sparks, like filament glow, hovering over the kiosk. Click: it scatters and reassembles. */
export function HoloPizza() {
  const pts = useRef<THREE.Points>(null);
  const burst = useRef(0);
  const reduced = useStore((s) => s.reducedMotion);
  const { home, vel, pos } = useMemo(() => {
    const home = new Float32Array(N * 3), vel = new Float32Array(N * 3), pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const slice = i < 48;
      const a = Math.random() * Math.PI * 2;
      const r = slice ? 0.62 : Math.sqrt(Math.random()) * 0.6;
      home[i * 3] = Math.cos(a) * r;
      home[i * 3 + 1] = (Math.random() - 0.5) * 0.04 + (r > 0.55 ? 0.03 : 0);
      home[i * 3 + 2] = Math.sin(a) * r;
    }
    pos.set(home);
    return { home, vel, pos };
  }, []);
  const colors = useMemo(() => {
    const c = new Float32Array(N * 3);
    const g = new THREE.Color(P.lampHot), y = new THREE.Color(P.lamp), r = new THREE.Color(P.tomato);
    for (let i = 0; i < N; i++) {
      const rr = Math.hypot(home[i * 3], home[i * 3 + 2]);
      const col = rr > 0.55 ? y : Math.random() < 0.18 ? r : g;
      c[i * 3] = col.r; c[i * 3 + 1] = col.g; c[i * 3 + 2] = col.b;
    }
    return c;
  }, [home]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const p = pts.current;
    if (!p) return;
    p.rotation.y = t * (reduced ? 0.15 : 0.5);
    p.position.y = 3.7 + Math.sin(t * 0.8) * 0.06;
    const arr = p.geometry.attributes.position.array as Float32Array;
    const k = Math.min(1, dt * 3);
    for (let i = 0; i < N * 3; i++) {
      if (burst.current > 0) {
        arr[i] += vel[i] * dt;
        vel[i] *= 0.96;
      } else {
        arr[i] += (home[i] - arr[i]) * k;
      }
    }
    burst.current = Math.max(0, burst.current - dt);
    p.geometry.attributes.position.needsUpdate = true;
    (p.material as THREE.PointsMaterial).opacity = useStore.getState().powerT > 3 ? 0.9 : 0;
  });

  const scatter = () => {
    for (let i = 0; i < N; i++) {
      vel[i * 3] = (Math.random() - 0.5) * 3;
      vel[i * 3 + 1] = Math.random() * 2;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    burst.current = 1.0;
    play('ding');
  };

  return (
    <group position={[Z.menu.x, 0, Z.menu.z - 0.1]}>
      <points
        ref={pts}
        onClick={(e) => { e.stopPropagation(); scatter(); }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pos, 3]} />
          <bufferAttribute attach="attributes-color" args={[colors, 3]} />
        </bufferGeometry>
        <pointsMaterial size={0.045} vertexColors transparent opacity={0} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      {/* projector cone from the canopy */}
      <mesh position={[0, 3.22, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[0.7, 0.8, 20, 1, true]} /><meshBasicMaterial color={P.lamp} transparent opacity={0.06} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    </group>
  );
}
