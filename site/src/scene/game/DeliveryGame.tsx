import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { PICKUP, run, tick } from '../../game/delivery';
import { MAT, usePicture, useSheet } from '../materials';
import { floorY, walker } from '../walk/walk';
import { Figure } from './Figures';

const MAX_WEEDS = 7;
const GOLD = '#ffcf4a';

/** A column of light that marks where to go, bright enough to find from across the desert. */
function Beam({ color, height = 20 }: { color: string; height?: number }) {
  return (
    <>
      <mesh position={[0, height / 2, 0]} renderOrder={3}>
        <cylinderGeometry args={[0.42, 0.62, height, 20, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.16} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} renderOrder={3}>
        <ringGeometry args={[1.05, 1.3, 44]} />
        <meshBasicMaterial color={color} transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}

/**
 * The delivery game in the scene: the pickup spot outside the diner, the customer under a beam,
 * (one of the regulars in Figures.tsx), the box on the courier's bag, and the tumbleweeds that roll across the run. The rules are in
 * game/delivery.ts; this ticks them and draws what they say.
 */
export function DeliveryGame() {
  const boxTop = usePicture('boxlid'), kraft = useSheet('card', 1, 1);
  const weedTex = useTexture(MAT.weed, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; });
  const weedGeo = useMemo(() => mergeGeometries([0, 1, 2].map((i) => {
    const card = new THREE.PlaneGeometry(1.15, 1.15);
    if (i === 1) card.rotateY(Math.PI / 2);
    if (i === 2) card.rotateX(Math.PI / 2);
    return card;
  }))!, []);

  const pickup = useRef<THREE.Group>(null), pickupBeam = useRef<THREE.Group>(null), tray = useRef<THREE.Group>(null);
  const customer = useRef<THREE.Group>(null), customerBeam = useRef<THREE.Group>(null), star = useRef<THREE.Mesh>(null);
  const arm = useRef<THREE.Group>(null);
  const kind = useStore((s) => s.game.kind), hue = useStore((s) => s.game.hue), gold = useStore((s) => s.game.gold);
  const carried = useRef<THREE.Group>(null), lid = useRef<THREE.MeshStandardMaterial>(null), lidTop = useRef<THREE.MeshStandardMaterial>(null);
  const weeds = useRef<(THREE.Mesh | null)[]>([]);
  const shown = useRef<object | null>(null);

  useFrame(({ clock }, delta) => {
    const s = useStore.getState();
    const out = s.walk && s.phase === 'scene' && !s.zone && !s.admin && !s.driving;
    if (out) tick(Math.min(delta, 0.05));
    const t = clock.elapsedTime, playing = run.status === 'playing', o = run.order;

    // the pickup spot: on show whenever the courier is out, lit up when a pizza is waiting
    if (pickup.current) {
      pickup.current.visible = out && run.status !== 'over';
      const waiting = !playing || !run.carrying;
      if (pickupBeam.current) pickupBeam.current.visible = waiting;
      if (tray.current) {
        tray.current.visible = waiting;
        tray.current.position.y = 1.05 + Math.sin(t * 2.2) * 0.08;
        tray.current.rotation.y = t * 1.1;
      }
    }

    // the customer and their beam
    if (customer.current) {
      customer.current.visible = out && playing && !!o;
      if (o && playing) {
        if (shown.current !== o) {
          shown.current = o;
          customer.current.position.set(o.x, floorY(o.x, o.z), o.z);
        }
        customer.current.rotation.y = Math.atan2(walker.pos.x - o.x, walker.pos.z - o.z);
        if (arm.current) arm.current.rotation.z = -0.5 + Math.sin(t * 7) * 0.45;
        if (customerBeam.current) customerBeam.current.visible = run.carrying;
        if (star.current) { star.current.visible = o.gold; star.current.rotation.y = t * 2.4; star.current.position.y = 2.25 + Math.sin(t * 3) * 0.08; }
      }
    }

    // the box riding on the courier's bag, its lid glowing for as long as the pizza is hot
    if (carried.current) {
      carried.current.visible = out && playing && run.carrying;
      if (carried.current.visible && o) {
        const h = walker.heading, p = walker.pos;
        carried.current.position.set(p.x - Math.sin(h) * 0.29, p.y + walker.air + 1.42, p.z - Math.cos(h) * 0.29);
        carried.current.rotation.y = h;
        const glow = Math.max(0, run.heat / o.hot);
        lid.current?.emissive.setRGB(1, 0.42, 0.08).multiplyScalar(1.6 * glow);
        lidTop.current?.emissive.setRGB(1, 0.42, 0.08).multiplyScalar(0.45 * glow);
      }
    }

    for (let i = 0; i < MAX_WEEDS; i++) {
      const m = weeds.current[i], w = run.weeds[i];
      if (!m) continue;
      m.visible = out && playing && !!w;
      if (!w || !m.visible) continue;
      m.position.set(w.x, floorY(w.x, w.z) + 0.55 + Math.abs(Math.sin(w.turn * 0.9)) * 0.22, w.z);
      m.rotation.set(w.turn, Math.atan2(w.vx, w.vz), 0, 'YXZ');
    }
  });

  return (
    <group userData={{ noCast: true }}>
      <group ref={pickup} position={[PICKUP[0], 0, PICKUP[1]]} visible={false}>
        <group ref={pickupBeam}><Beam color={P.lampHot} height={9} /></group>
        <group ref={tray}>
          <mesh><boxGeometry args={[0.56, 0.07, 0.56]} /><meshStandardMaterial color="#f2dcb8" map={kraft} roughness={0.8} emissive={P.lamp} emissiveIntensity={0.35} /></mesh>
          <mesh position={[0, 0.0355, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.56, 0.56]} /><meshStandardMaterial color="#e6d8c4" map={boxTop} roughness={0.8} emissive={P.lamp} emissiveMap={boxTop} emissiveIntensity={0.18} /></mesh>
        </group>
      </group>

      <group ref={customer} visible={false}>
        <Figure kind={kind} hue={hue} gold={gold} arm={arm} />
        <group ref={customerBeam}><Beam color={P.lamp} /></group>
        <mesh ref={star} position={[0, 2.25, 0]}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.8} metalness={0.6} roughness={0.3} toneMapped={false} />
        </mesh>
      </group>

      <group ref={carried} visible={false}>
        <mesh><boxGeometry args={[0.44, 0.06, 0.44]} /><meshStandardMaterial ref={lid} color="#f2dcb8" map={kraft} roughness={0.8} /></mesh>
        <mesh position={[0, 0.0305, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.44, 0.44]} /><meshStandardMaterial ref={lidTop} color="#dccbb4" map={boxTop} emissiveMap={boxTop} roughness={0.8} /></mesh>
      </group>

      {Array.from({ length: MAX_WEEDS }, (_, i) => (
        <mesh key={i} ref={(m) => { weeds.current[i] = m; }} geometry={weedGeo} visible={false}>
          <meshStandardMaterial map={weedTex} alphaTest={0.45} side={THREE.DoubleSide} color="#d9c4a4" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}
