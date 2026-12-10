import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { textPlate } from '../../lib/textures';
import { person } from '../../content';
import { useStore } from '../../state/store';
import { Hoverable, chrome } from '../common';
import { Z } from '../layout';
import { play } from '../../audio/sound';

/** The scooter model is shared by the parked one (Delivery zone) and the one that flies past. */
export function ScooterModel({ flame = 0.6, color = P.tomato }: { flame?: number; color?: string }) {
  const fl = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (fl.current) {
      const t = clock.elapsedTime;
      fl.current.scale.set(1, 1 + Math.sin(t * 25) * 0.15, 1);
      (fl.current.material as THREE.MeshStandardMaterial).emissiveIntensity = flame * (2.5 + Math.sin(t * 30) * 0.5);
    }
  });
  return (
    <group>
      {/* body */}
      <mesh castShadow position={[0, 0.55, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.22, 0.9, 8, 20]} /><meshPhysicalMaterial color={color} roughness={0.35} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} /></mesh>
      <mesh position={[0, 0.52, 0]}><boxGeometry args={[1.0, 0.1, 0.5]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0.1, 0.78, 0]}><boxGeometry args={[0.5, 0.1, 0.3]} /><meshStandardMaterial color="#2a2a2e" roughness={0.9} /></mesh>
      {/* front shield and handlebars */}
      <mesh position={[0.5, 0.75, 0]} rotation={[0, 0, 0.3]}><boxGeometry args={[0.08, 0.5, 0.4]} /><meshPhysicalMaterial color={color} roughness={0.35} metalness={0.25} clearcoat={1} clearcoatRoughness={0.12} /></mesh>
      <mesh position={[0.5, 1.0, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.5, 8]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0.58, 0.9, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshStandardMaterial color={P.lampHot} emissive={P.lampHot} emissiveIntensity={1.8} toneMapped={false} /></mesh>
      {/* wheels with chrome hubs */}
      {[-0.5, 0.5].map((x) => (
        <group key={x} position={[x, 0.26, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.2, 0.07, 10, 20]} /><meshStandardMaterial color="#222" roughness={0.9} /></mesh>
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
    </group>
  );
}

/** The parked delivery scooter with a pizza box that pops open to reveal a contact pass. */
export function DeliveryScooter() {
  const active = useStore((s) => s.zone === 'delivery');
  const setZone = useStore((s) => s.setZone);
  const lid = useRef<THREE.Mesh>(null);
  const card = useRef<THREE.Group>(null);
  const since = useRef(0);
  const boxTex = useMemo(() => textPlate("ZHANTONIO'S\nATOMIC DELIVERY", { bg: '#caa36d', fg: P.tomato, font: 'bold 54px Righteous, sans-serif', w: 512, h: 256, border: P.tomato }), []);
  const cardTex = useMemo(() => textPlate(`ACCESS PASS\n${person.name}\n${person.title}`, { bg: P.cream, fg: '#2a1a0c', font: 'bold 34px VT323, monospace', w: 512, h: 288, border: P.teal }), []);

  useFrame((_, dt) => {
    since.current = active ? since.current + dt : 0;
    const open = active ? Math.min(1, since.current / 0.8) : 0;
    const e = 1 - Math.pow(1 - open, 3);
    if (lid.current) lid.current.rotation.x = -e * 2.0;
    if (card.current) {
      const rise = Math.max(0, Math.min(1, (since.current - 0.6) / 0.8));
      const r = 1 - Math.pow(1 - rise, 3);
      card.current.position.y = 0.1 + r * 0.55;
      card.current.rotation.x = -0.3 + r * 0.1;
      card.current.visible = active;
    }
  });

  return (
    <group position={[Z.delivery.x, 0, Z.delivery.z]} rotation={[0, 0.55, 0]}>
      <Hoverable hid="delivery" onActivate={() => { play('whoosh', 1.4); setZone('delivery'); }} disabled={active}>
        <ScooterModel />
        {/* kickstand */}
        <mesh position={[-0.2, 0.15, 0.2]} rotation={[0.5, 0, 0]}><cylinderGeometry args={[0.012, 0.012, 0.3, 6]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* rear rack with the pizza box */}
        <mesh position={[-0.35, 0.82, 0]}><boxGeometry args={[0.45, 0.04, 0.45]} /><meshStandardMaterial {...chrome} /></mesh>
        <group position={[-0.35, 0.9, 0]}>
          <mesh><boxGeometry args={[0.5, 0.12, 0.5]} /><meshStandardMaterial color="#caa36d" roughness={0.9} /></mesh>
          <mesh position={[0, 0, 0.251]} rotation={[0, 0, 0]}><planeGeometry args={[0.48, 0.1]} /><meshStandardMaterial color="#b58d55" /></mesh>
          <group position={[0, 0.06, -0.25]}>
            <mesh ref={lid} position={[0, 0, 0.25]}>
              <boxGeometry args={[0.5, 0.02, 0.5]} />
              <meshStandardMaterial map={boxTex} roughness={0.9} />
            </mesh>
          </group>
          <group ref={card} position={[0, 0.1, 0]} visible={false}>
            <mesh><planeGeometry args={[0.44, 0.25]} /><meshStandardMaterial map={cardTex} side={THREE.DoubleSide} /></mesh>
          </group>
        </group>
      </Hoverable>
    </group>
  );
}
