import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { hazard, trefoil, textPlate } from '../../lib/textures';
import { fuelRods, sceneText } from '../../content';
import { useStore } from '../../state/store';
import { powerAt } from '../../lib/power';
import { Hoverable, chrome } from '../common';
import { Label } from '../Label';
import { useMat } from '../materials';
import { Z } from '../layout';
import { play } from '../../audio/sound';
import { kitchen } from './kitchen';

function Gauge({ position, label, idx }: { position: [number, number, number]; label: string; idx: number }) {
  const needle = useRef<THREE.Group>(null);
  const face = useMemo(() => textPlate(label, { bg: '#f1e6c8', fg: '#2a1a0c', font: 'bold 44px Righteous, sans-serif', w: 256, h: 256 }), [label]);
  useFrame(({ clock }) => {
    const s = useStore.getState();
    const t = clock.elapsedTime;
    const active = s.zone === 'reactor' ? 0.9 : 0.35;
    const base = -0.9 + active * 1.6 + (s.overload ? 1.0 : 0);
    const jitter = s.reducedMotion ? 0 : Math.sin(t * (3 + idx)) * 0.06 + Math.sin(t * 11 + idx) * 0.03;
    if (needle.current) needle.current.rotation.z = -Math.min(1.1, base + jitter);
  });
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.2, 0.2, 0.06, 24]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0, 0.032]}><circleGeometry args={[0.17, 24]} /><meshStandardMaterial map={face} /></mesh>
      {/* red zone */}
      <mesh position={[0, 0, 0.034]} rotation={[0, 0, -0.3]}><ringGeometry args={[0.13, 0.165, 12, 1, 0, 1.0]} /><meshBasicMaterial color={P.tomato} /></mesh>
      <mesh position={[0, 0, 0.034]} rotation={[0, 0, 1.0]}><ringGeometry args={[0.13, 0.165, 12, 1, 0, 1.6]} /><meshBasicMaterial color={P.reactor} /></mesh>
      <group ref={needle} position={[0, 0, 0.04]}>
        <mesh position={[0, 0.07, 0]}><boxGeometry args={[0.012, 0.15, 0.005]} /><meshBasicMaterial color="#1a1a1a" /></mesh>
      </group>
      <mesh position={[0, 0, 0.045]}><sphereGeometry args={[0.018, 8, 8]} /><meshStandardMaterial {...chrome} /></mesh>
    </group>
  );
}

/** The reactor oven: a glowing green core behind thick glass, gauges, pipes, and fuel rods for the stack. */
export function ReactorOven() {
  const core = useRef<THREE.MeshStandardMaterial>(null);
  const coreLight = useRef<THREE.PointLight>(null);
  const crit = useRef<THREE.MeshStandardMaterial>(null);
  const rods = useRef<THREE.Group[]>([]);
  const reduced = useStore((s) => s.reducedMotion);
  const active = useStore((s) => s.zone === 'reactor');
  const setZone = useStore((s) => s.setZone);
  const hz = useMemo(() => hazard(), []);
  const tre = useMemo(() => trefoil(), []);
  // riveted copper boiler plate: four mirrored repeats close seamlessly around the vessel
  const hull = useMat('copper', 4, 2);
  const pipe = useMat('copper', 2, 1);
  const plate = useMemo(() => textPlate('REACTOR OVEN  MK-II', { bg: '#1a1a1a', fg: P.cream, font: 'bold 48px Righteous, sans-serif', w: 768, h: 96 }), []);
  const critPlate = useMemo(() => textPlate(sceneText.criticalLamp, { bg: '#1a1a1a', fg: P.hazard, font: '40px VT323, monospace', w: 512, h: 64 }), []);
  const since = useRef(0);

  useFrame(({ clock }, dt) => {
    const s = useStore.getState();
    const t = clock.elapsedTime;
    const p = powerAt(s.powerT, 0.3, 1.4, reduced);
    since.current = active ? since.current + dt : 0;
    const pulse = reduced ? 0.8 : 0.65 + 0.35 * Math.sin(t * 2.2);
    const boost = active ? 1.4 + Math.max(0, 1 - since.current) : 1;
    const over = s.overload ? 1.8 : 1;
    // with a pizza inside, the core runs hotter
    const bake = 1 + kitchen.bake * 0.9;
    if (core.current) core.current.emissiveIntensity = p * pulse * 2.6 * boost * over * bake;
    if (coreLight.current) coreLight.current.intensity = p * pulse * 3.2 * boost * over * bake;
    if (crit.current) crit.current.emissiveIntensity = p * (Math.floor(t * 1.2) % 2 === 0 ? 2.5 : 0.2);
    rods.current.forEach((g, i) => {
      if (!g) return;
      const drop = active ? Math.max(0, Math.min(1, (since.current - 0.3 - i * 0.28) * 1.6)) : 0;
      const ease = 1 - Math.pow(1 - drop, 3);
      g.position.y = 3.75 - ease * 0.85;
    });
  });

  return (
    <group position={[Z.reactor.x, 0, Z.reactor.z]}>
      <Hoverable hid="reactor" onActivate={() => { play('switch'); setZone('reactor'); }} disabled={active}>
        {/* vessel */}
        <mesh castShadow position={[0, 1.2, 0]}><cylinderGeometry args={[0.95, 1.05, 2.4, 28]} /><meshStandardMaterial map={hull} bumpMap={hull} bumpScale={1.6} metalness={0.6} roughness={0.5} /></mesh>
        <mesh position={[0, 2.45, 0]}><cylinderGeometry args={[0.7, 0.95, 0.3, 28]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[1.12, 1.15, 0.12, 28]} /><meshStandardMaterial map={hz} /></mesh>
        {/* hoops */}
        {[0.5, 1.9].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.99, 0.04, 8, 40]} /><meshStandardMaterial {...chrome} /></mesh>
        ))}
        {/* window with the core */}
        <group position={[0, 1.25, 0.9]}>
          <mesh><torusGeometry args={[0.52, 0.07, 10, 36]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}><sphereGeometry args={[0.5, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshPhysicalMaterial color="#d8ffe0" transparent opacity={0.2} roughness={0.05} metalness={0.2} clearcoat={1} side={THREE.DoubleSide} /></mesh>
          {[0.0, 0.26, -0.26].map((y, i) => (
            <mesh key={i} position={[0, y, 0.3]}><boxGeometry args={[0.9, 0.025, 0.02]} /><meshStandardMaterial color={P.chromeDark} metalness={0.8} /></mesh>
          ))}
        </group>
        <mesh position={[0, 1.25, 1.05]}>
          <icosahedronGeometry args={[0.32, 1]} />
          <meshStandardMaterial ref={core} color={P.reactor} emissive={P.reactor} emissiveIntensity={0} toneMapped={false} flatShading />
        </mesh>
        <pointLight ref={coreLight} position={[0, 1.25, 1.3]} color={P.reactor} intensity={0} distance={3.6} decay={2} />
        {/* gauges and the critical lamp */}
        <Gauge position={[-0.62, 2.0, 0.82]} label="CORE" idx={0} />
        <Gauge position={[0, 2.05, 1.02]} label="TEMP" idx={1} />
        <Gauge position={[0.62, 2.0, 0.82]} label="CRUST" idx={2} />
        <mesh position={[0, 0.5, 0.98]}><planeGeometry args={[1.1, 0.14]} /><meshStandardMaterial map={plate} /></mesh>
        <group position={[0.55, 0.78, 0.85]} rotation={[0, 0.4, 0]}>
          <mesh><sphereGeometry args={[0.05, 10, 10]} /><meshStandardMaterial ref={crit} color={P.red} emissive={P.red} emissiveIntensity={0} toneMapped={false} /></mesh>
          <mesh position={[0.32, -0.12, 0]}><planeGeometry args={[0.7, 0.09]} /><meshStandardMaterial map={critPlate} transparent /></mesh>
        </group>
        {/* trefoil on the side */}
        <mesh position={[-0.75, 0.9, 0.62]} rotation={[0, -0.7, 0]}><circleGeometry args={[0.17, 24]} /><meshStandardMaterial map={tre} transparent /></mesh>
        {/* pipes to the wall */}
        <mesh position={[0.9, 1.6, -0.5]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.07, 1.0, 10]} /><meshStandardMaterial map={pipe} metalness={0.6} roughness={0.5} /></mesh>
        <mesh position={[-0.95, 2.0, -0.4]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.06, 0.8, 10]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[0, 2.75, -0.5]}><cylinderGeometry args={[0.12, 0.12, 0.5, 10]} /><meshStandardMaterial map={pipe} metalness={0.6} roughness={0.5} /></mesh>
      </Hoverable>
      {/* fuel rods: the stack, lowered into the core one by one */}
      {fuelRods.map((r, i) => {
        const a = (i / fuelRods.length) * Math.PI * 2;
        const rad = 0.45;
        return (
          <group key={r.name} ref={(g) => { if (g) rods.current[i] = g; }} position={[Math.cos(a) * rad, 3.75, Math.sin(a) * rad]}>
            <mesh><cylinderGeometry args={[0.035, 0.035, 0.9, 8]} /><meshStandardMaterial color={P.chrome} metalness={0.9} roughness={0.3} emissive={P.reactor} emissiveIntensity={active ? 0.5 : 0} /></mesh>
            <mesh position={[0, 0.47, 0]}><boxGeometry args={[0.1, 0.05, 0.1]} /><meshStandardMaterial color={P.hazard} /></mesh>
            <Label font="vt323" size={0.11} color={P.cream} position={[0, 0.6, 0]} rotation={[0, -a + Math.PI / 2, 0] as never}>{r.name}</Label>
          </group>
        );
      })}
    </group>
  );
}
