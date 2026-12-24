import { useLayoutEffect, useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NEW_CORNER } from '../hall/flag';
import { lightAll } from '../hall/live';
import { MAT } from '../materials';
import { P } from '../../lib/palette';
import { Pizza } from '../common';
import { useStore } from '../../state/store';
import { ScooterModel } from '../zones/DeliveryScooter';
import { moteTexture } from '../fx';
import { alarm, day } from '../daylight';
import { groundY, rng } from '../terrain';

/** The scooter that flies across the sky every so often, leaving a trail of embers. */
export function FlyingScooter() {
  const g = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Points>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const positions = useMemo(() => new Float32Array(60 * 3), []);
  const head = useRef(0);
  useFrame(({ clock }, dt) => {
    if (!g.current) return;
    const period = 22, dur = 6;
    const cyc = (clock.elapsedTime + 8) % period;
    const on = cyc < dur && !reduced && useStore.getState().powerT > 4;
    g.current.visible = on;
    if (on) {
      const u = cyc / dur;
      g.current.position.set(-22 + u * 44, 7.5 + Math.sin(u * Math.PI * 2) * 1.2, -9 + Math.sin(u * 3) * 1.5);
      g.current.rotation.z = Math.cos(u * Math.PI * 2) * 0.15;
      head.current = (head.current + 1) % 60;
      positions[head.current * 3] = g.current.position.x - 1;
      positions[head.current * 3 + 1] = g.current.position.y + 0.5 + (Math.random() - 0.5) * 0.3;
      positions[head.current * 3 + 2] = g.current.position.z;
      if (trail.current) trail.current.geometry.attributes.position.needsUpdate = true;
    }
    if (trail.current) {
      trail.current.visible = on;
      (trail.current.material as THREE.PointsMaterial).opacity = Math.max(0, (trail.current.material as THREE.PointsMaterial).opacity - dt * 0.2);
      if (on) (trail.current.material as THREE.PointsMaterial).opacity = 0.9;
    }
  });
  return (
    <>
      <group ref={g} visible={false} scale={0.9} userData={{ noCast: true }}><ScooterModel flame={1.4} color={P.mustard} /></group>
      <points ref={trail} visible={false}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <pointsMaterial color={P.lamp} size={0.12} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </>
  );
}

/**
 * The runs the tumbleweeds make: from where to where (x, z), how often and how long (seconds),
 * when in the cycle, and how big. The first crosses the lot in front of the diner; the others
 * cross the highway and bowl along the desert behind.
 */
const WEED_RUNS: { from: [number, number]; to: [number, number]; period: number; dur: number; at: number; size: number }[] = [
  { from: [13, 6.5], to: [-13, 6.5], period: 31, dur: 9, at: 3, size: 1 },
  { from: [-6, -13], to: [-38, -7], period: 43, dur: 13, at: 17, size: 1.25 },
  { from: [30, -4], to: [12, -19], period: 53, dur: 12, at: 30, size: 0.8 },
  { from: [-30, 20], to: [-9, 14.5], period: 67, dur: 10, at: 44, size: 0.9 },
];

/** Tumbleweeds that roll through now and then: three crossed cards of dry twigs each. */
export function Tumbleweed() {
  const weeds = useRef<(THREE.Mesh | null)[]>([]);
  const reduced = useStore((s) => s.reducedMotion);
  const mobile = useStore((s) => s.mobile);
  const tex = useTexture(MAT.weed);
  // (without the finer filter a card seen from near its edge has no gaps between the twigs: it would be a plank)
  useLayoutEffect(() => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.needsUpdate = true; }, [tex]);
  const geo = useMemo(() => mergeGeometries([0, 1, 2].map((i) => {
    const card = new THREE.PlaneGeometry(0.8, 0.8);
    // one card faces the camera's side of the roll, the other two cross it
    if (i === 1) card.rotateY(Math.PI / 2);
    if (i === 2) card.rotateX(Math.PI / 2);
    return card;
  }))!, []);
  const runs = mobile ? WEED_RUNS.slice(0, 2) : WEED_RUNS;
  useFrame(({ clock }) => {
    const lit = !reduced && useStore.getState().powerT > 5;
    runs.forEach((r, i) => {
      const m = weeds.current[i];
      if (!m) return;
      const cyc = (clock.elapsedTime + r.at) % r.period;
      const on = lit && cyc < r.dur;
      m.visible = on;
      if (!on) return;
      const u = cyc / r.dur;
      const x = r.from[0] + (r.to[0] - r.from[0]) * u, z = r.from[1] + (r.to[1] - r.from[1]) * u + Math.sin(u * 5 + i) * 0.6;
      // it bounces as it goes, over whatever the ground does there
      m.position.set(x, Math.max(0, groundY(x, z)) + (0.38 + Math.abs(Math.sin(u * 40)) * 0.25) * r.size, z);
      m.rotation.set(Math.sin(u * 7) * 0.4, Math.atan2(r.to[0] - r.from[0], r.to[1] - r.from[1]) + Math.PI / 2, u * 30);
    });
  });
  return (
    <group userData={{ noCast: true }}>
      {runs.map((r, i) => (
        <mesh key={i} ref={(m) => { weeds.current[i] = m; }} geometry={geo} scale={r.size} visible={false}>
          <meshStandardMaterial map={tex} alphaTest={0.55} side={THREE.DoubleSide} color="#d9c4a4" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}

/** Where the dust devils wander: a stretch of open sand each, well clear of the lot. */
const DEVIL_RUNS: { from: [number, number]; to: [number, number]; period: number; at: number }[] = [
  { from: [17, -7], to: [27, 1], period: 58, at: 20 },
  { from: [-33, -16], to: [-27, 4], period: 83, at: 61 },
];
const DEVIL_LIFE = 19, DEVIL_TALL = 3.6;

/**
 * A dust devil: a thin column of sand that the hot ground spins up, walks a little way across the
 * desert and lets go of. Daytime only; one set of points, moved to whichever run is live.
 */
export function DustDevil() {
  const reduced = useStore((s) => s.reducedMotion);
  const mobile = useStore((s) => s.mobile);
  const N = mobile ? 50 : 110;
  const pts = useRef<THREE.Points>(null);
  const mat = useRef<THREE.PointsMaterial>(null);
  const tex = useMemo(() => moteTexture(), []);
  const { geo, seed } = useMemo(() => {
    const seed = new Float32Array(N * 3);
    const rand = rng(9);
    for (let i = 0; i < N * 3; i++) seed[i] = rand();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    return { geo, seed };
  }, [N]);
  useFrame(({ clock }) => {
    const p = pts.current;
    if (!p) return;
    const t = clock.elapsedTime;
    let live = -1, cyc = 0;
    if (!reduced && useStore.getState().powerT > 5 && day.night < 0.45) {
      DEVIL_RUNS.forEach((r, i) => { const c = (t + r.at) % r.period; if (c < DEVIL_LIFE) { live = i; cyc = c; } });
    }
    p.visible = live >= 0;
    if (live < 0) return;
    const r = DEVIL_RUNS[live], u = cyc / DEVIL_LIFE;
    const x = r.from[0] + (r.to[0] - r.from[0]) * u + Math.sin(t * 0.7) * 0.5, z = r.from[1] + (r.to[1] - r.from[1]) * u + Math.cos(t * 0.5) * 0.5;
    p.position.set(x, groundY(x, z), z);
    // it grows out of the ground, stands a while and thins away
    const grown = Math.min(1, u * 5) * Math.min(1, (1 - u) * 4);
    const at = p.geometry.attributes.position as THREE.BufferAttribute, pos = at.array as Float32Array;
    for (let i = 0; i < N; i++) {
      // each grain climbs the column in a spiral that widens and slows toward the top
      const h = (seed[i * 3] + t * (0.16 + seed[i * 3 + 1] * 0.14)) % 1;
      const a = seed[i * 3 + 2] * 6.283 + t * (7 - h * 4);
      const rad = (0.12 + h * h * 0.95 + seed[i * 3 + 1] * 0.2) * grown;
      pos[i * 3] = Math.cos(a) * rad + Math.sin(h * 5 + t) * 0.15 * h;
      pos[i * 3 + 1] = h * DEVIL_TALL * grown;
      pos[i * 3 + 2] = Math.sin(a) * rad;
    }
    at.needsUpdate = true;
    if (mat.current) mat.current.opacity = 0.34 * grown * (1 - day.night * 2);
  });
  return (
    <points ref={pts} geometry={geo} frustumCulled={false} visible={false} userData={{ noCast: true }}>
      <pointsMaterial ref={mat} map={tex} color="#e0b98c" size={0.34} sizeAttenuation transparent opacity={0} depthWrite={false} />
    </points>
  );
}

/** Steam and green sparks rising from the pizza on the counter. */
export function Steam({ position }: { position: [number, number, number] }) {
  const N = 40;
  const ref = useRef<THREE.Points>(null);
  const plate = useRef<THREE.Group>(null);
  const soft = useMemo(() => moteTexture(), []);
  const data = useMemo(() => {
    const p = new Float32Array(N * 3), life = new Float32Array(N);
    for (let i = 0; i < N; i++) { life[i] = Math.random(); p[i * 3] = (Math.random() - 0.5) * 0.3; p[i * 3 + 2] = (Math.random() - 0.5) * 0.3; }
    return { p, life };
  }, []);
  useLayoutEffect(() => { if (NEW_CORNER) lightAll(plate.current); });
  const reduced = useStore((s) => s.reducedMotion);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const { p, life } = data;
    for (let i = 0; i < N; i++) {
      life[i] += Math.min(dt, 0.1) * (reduced ? 0.15 : 0.35);
      if (life[i] > 1) { life[i] -= 1; p[i * 3] = (Math.random() - 0.5) * 0.3; p[i * 3 + 2] = (Math.random() - 0.5) * 0.3; }
      p[i * 3 + 1] = life[i] * 0.9;
      p[i * 3] += Math.sin(life[i] * 9 + i) * dt * 0.08;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
    (ref.current.material as THREE.PointsMaterial).opacity = useStore.getState().powerT > 3 ? 0.55 : 0;
  });
  return (
    <group ref={plate} position={position}>
      <Pizza />
      <points ref={ref}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[data.p, 3]} /></bufferGeometry>
        <pointsMaterial map={soft} color={P.reactor} size={0.06} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}

/** Konami overload: a rain of glowing pizzas (instanced) plus slow red flashing. */
export function PizzaRain() {
  const N = 60;
  const inst = useRef<THREE.InstancedMesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const over = useStore((s) => s.overload);
  const seeds = useMemo(() => Array.from({ length: N }, () => [(Math.random() - 0.5) * 16, Math.random() * 10, (Math.random() - 0.5) * 12, Math.random() * 6]), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const t0 = useRef(0);
  useFrame(({ clock }) => {
    if (!inst.current) return;
    const t = clock.elapsedTime;
    if (!over) { inst.current.visible = false; alarm.value = 0; if (light.current) light.current.intensity = 0; t0.current = t; return; }
    inst.current.visible = true;
    const e = t - t0.current;
    seeds.forEach(([x, y0, z, r], i) => {
      const y = ((y0 + 12 - e * 3.5 * (0.6 + r / 10)) % 12 + 12) % 12 - 1;
      dummy.position.set(x, y, z);
      dummy.rotation.set(e * (1 + r), e * 0.7, r);
      dummy.updateMatrix();
      inst.current!.setMatrixAt(i, dummy.matrix);
    });
    inst.current.instanceMatrix.needsUpdate = true;
    // the red comes and goes three times in four seconds: slow enough to be safe. In the rebuilt diner it is the lamps
    // themselves that turn red (hall/light.ts), for a lamp more would not show on what is baked
    if (light.current) light.current.intensity = Math.floor(t * 1.5) % 2 === 0 ? 6 : 0.5;
    else alarm.value = useStore.getState().reducedMotion ? 0.7 : 0.5 + 0.5 * Math.sin(t * 1.5 * Math.PI);
  });
  return (
    <>
      <instancedMesh ref={inst} args={[undefined, undefined, N]} visible={false} userData={{ noCast: true }}>
        <cylinderGeometry args={[0.3, 0.3, 0.06, 12]} />
        <meshStandardMaterial color={P.mustard} emissive={P.reactor} emissiveIntensity={1.5} toneMapped={false} />
      </instancedMesh>
      {!NEW_CORNER && <pointLight ref={light} position={[0, 6, 4]} color={P.red} intensity={0} distance={30} decay={1.2} />}
    </>
  );
}
