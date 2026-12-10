import { useLayoutEffect, useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT } from '../materials';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { ScooterModel } from '../zones/DeliveryScooter';
import { Pizza } from '../zones/MenuKiosk';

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

/** A tumbleweed that rolls across the lot now and then: three crossed cards of dry twigs. */
export function Tumbleweed() {
  const g = useRef<THREE.Group>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const tex = useTexture(MAT.weed);
  useLayoutEffect(() => { tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true; }, [tex]);
  const geo = useMemo(() => mergeGeometries([0, 1, 2].map((i) => {
    const card = new THREE.PlaneGeometry(0.8, 0.8);
    // one card faces the camera's side of the roll, the other two cross it
    if (i === 1) card.rotateY(Math.PI / 2);
    if (i === 2) card.rotateX(Math.PI / 2);
    return card;
  }))!, []);
  useFrame(({ clock }) => {
    if (!g.current) return;
    const period = 31, dur = 9;
    const cyc = (clock.elapsedTime + 3) % period;
    const on = cyc < dur && !reduced && useStore.getState().powerT > 5;
    g.current.visible = on;
    if (!on) return;
    const u = cyc / dur;
    g.current.position.set(13 - u * 26, 0.38 + Math.abs(Math.sin(u * 40)) * 0.25, 6.5 + Math.sin(u * 5) * 0.6);
    g.current.rotation.z = u * 30;
    g.current.rotation.x = Math.sin(u * 7) * 0.4;
  });
  return (
    <group ref={g} visible={false} userData={{ noCast: true }}>
      <mesh geometry={geo}>
        <meshStandardMaterial map={tex} alphaTest={0.45} side={THREE.DoubleSide} color="#d9c4a4" roughness={1} />
      </mesh>
    </group>
  );
}

/** Steam and green sparks rising from the pizza on the counter. */
export function Steam({ position }: { position: [number, number, number] }) {
  const N = 40;
  const ref = useRef<THREE.Points>(null);
  const data = useMemo(() => {
    const p = new Float32Array(N * 3), life = new Float32Array(N);
    for (let i = 0; i < N; i++) life[i] = Math.random();
    return { p, life };
  }, []);
  const reduced = useStore((s) => s.reducedMotion);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const { p, life } = data;
    for (let i = 0; i < N; i++) {
      life[i] += dt * (reduced ? 0.15 : 0.35);
      if (life[i] > 1) { life[i] = 0; p[i * 3] = (Math.random() - 0.5) * 0.3; p[i * 3 + 2] = (Math.random() - 0.5) * 0.3; }
      p[i * 3 + 1] = life[i] * 0.9;
      p[i * 3] += Math.sin(life[i] * 9 + i) * dt * 0.08;
    }
    ref.current.geometry.attributes.position.needsUpdate = true;
    (ref.current.material as THREE.PointsMaterial).opacity = useStore.getState().powerT > 3 ? 0.55 : 0;
  });
  return (
    <group position={position}>
      <Pizza />
      <points ref={ref}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[data.p, 3]} /></bufferGeometry>
        <pointsMaterial color={P.reactor} size={0.05} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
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
    if (!inst.current || !light.current) return;
    const t = clock.elapsedTime;
    if (!over) { inst.current.visible = false; light.current.intensity = 0; t0.current = t; return; }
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
    // 1.5 Hz red flash: slow enough to be safe
    light.current.intensity = Math.floor(t * 1.5) % 2 === 0 ? 6 : 0.5;
  });
  return (
    <>
      <instancedMesh ref={inst} args={[undefined, undefined, N]} visible={false} userData={{ noCast: true }}>
        <cylinderGeometry args={[0.3, 0.3, 0.06, 12]} />
        <meshStandardMaterial color={P.mustard} emissive={P.reactor} emissiveIntensity={1.5} toneMapped={false} />
      </instancedMesh>
      <pointLight ref={light} position={[0, 6, 4]} color={P.red} intensity={0} distance={30} decay={1.2} />
    </>
  );
}
