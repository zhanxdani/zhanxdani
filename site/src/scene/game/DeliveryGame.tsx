import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { PICKUP, run, tick } from '../../game/delivery';
import { MAT } from '../materials';
import { floorY, walker } from '../walk/walk';

const MAX_WEEDS = 7;
const COATS = ['#3f8f86', '#c9762c', '#6a4c93', '#2f6f9f', '#8a9a3a'];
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

/** A customer out in the desert: a poncho, a wide hat and an arm waving the courier over. */
function Customer({ coat, hat, arm }: { coat: React.RefObject<THREE.MeshStandardMaterial | null>; hat: React.RefObject<THREE.MeshStandardMaterial | null>; arm: React.RefObject<THREE.Group | null> }) {
  return (
    <>
      <mesh position={[0, 0.62, 0]}><coneGeometry args={[0.42, 1.2, 16]} /><meshStandardMaterial ref={coat} color={COATS[0]} roughness={0.85} /></mesh>
      <mesh position={[0, 0.12, 0.1]}><boxGeometry args={[0.4, 0.2, 0.4]} /><meshStandardMaterial color="#3a2418" roughness={0.9} /></mesh>
      <mesh position={[0, 1.36, 0]}><sphereGeometry args={[0.2, 18, 14]} /><meshStandardMaterial color="#e2b48c" roughness={0.7} /></mesh>
      <mesh position={[0, 1.52, 0]}><cylinderGeometry args={[0.46, 0.46, 0.03, 24]} /><meshStandardMaterial ref={hat} color={P.cream} roughness={0.8} /></mesh>
      <mesh position={[0, 1.61, 0]}><cylinderGeometry args={[0.17, 0.2, 0.17, 16]} /><meshStandardMaterial color={P.cream} roughness={0.8} /></mesh>
      <group ref={arm} position={[0.3, 1.12, 0]}>
        <mesh position={[0, 0.26, 0]}><capsuleGeometry args={[0.055, 0.42, 4, 8]} /><meshStandardMaterial color="#e2b48c" roughness={0.7} /></mesh>
      </group>
    </>
  );
}

/**
 * The delivery game in the scene: the pickup spot outside the diner, the customer under a beam,
 * the box on the courier's bag, and the tumbleweeds that roll across the run. The rules are in
 * game/delivery.ts; this ticks them and draws what they say.
 */
export function DeliveryGame() {
  const emblem = useTexture('/art/emblem.webp');
  const weedTex = useTexture(MAT.weed, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; });
  const weedGeo = useMemo(() => mergeGeometries([0, 1, 2].map((i) => {
    const card = new THREE.PlaneGeometry(1.15, 1.15);
    if (i === 1) card.rotateY(Math.PI / 2);
    if (i === 2) card.rotateX(Math.PI / 2);
    return card;
  }))!, []);

  const pickup = useRef<THREE.Group>(null), pickupBeam = useRef<THREE.Group>(null), tray = useRef<THREE.Group>(null);
  const customer = useRef<THREE.Group>(null), customerBeam = useRef<THREE.Group>(null), star = useRef<THREE.Mesh>(null);
  const coat = useRef<THREE.MeshStandardMaterial>(null), hat = useRef<THREE.MeshStandardMaterial>(null), arm = useRef<THREE.Group>(null);
  const carried = useRef<THREE.Group>(null), lid = useRef<THREE.MeshStandardMaterial>(null);
  const weeds = useRef<(THREE.Mesh | null)[]>([]);
  const shown = useRef<object | null>(null);

  useFrame(({ clock }, delta) => {
    const s = useStore.getState();
    const out = s.walk && s.phase === 'scene' && !s.zone && !s.admin;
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
          coat.current?.color.set(o.gold ? GOLD : COATS[o.hue]);
          hat.current?.color.set(o.gold ? '#fff0b8' : P.cream);
          coat.current?.emissive.set(o.gold ? '#6a4a00' : '#000000');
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
        lid.current?.emissive.setRGB(1, 0.42, 0.08).multiplyScalar(1.6 * Math.max(0, run.heat / o.hot));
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
          <mesh><boxGeometry args={[0.56, 0.07, 0.56]} /><meshStandardMaterial color="#e9d6ae" roughness={0.8} emissive={P.lamp} emissiveIntensity={0.35} /></mesh>
          <mesh position={[0, 0.037, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.2, 24]} /><meshBasicMaterial map={emblem} transparent toneMapped={false} /></mesh>
        </group>
      </group>

      <group ref={customer} visible={false}>
        <Customer coat={coat} hat={hat} arm={arm} />
        <group ref={customerBeam}><Beam color={P.lamp} /></group>
        <mesh ref={star} position={[0, 2.25, 0]}>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={1.8} metalness={0.6} roughness={0.3} toneMapped={false} />
        </mesh>
      </group>

      <group ref={carried} visible={false}>
        <mesh><boxGeometry args={[0.44, 0.06, 0.44]} /><meshStandardMaterial ref={lid} color="#e9d6ae" roughness={0.8} /></mesh>
      </group>

      {Array.from({ length: MAX_WEEDS }, (_, i) => (
        <mesh key={i} ref={(m) => { weeds.current[i] = m; }} geometry={weedGeo} visible={false}>
          <meshStandardMaterial map={weedTex} alphaTest={0.45} side={THREE.DoubleSide} color="#d9c4a4" roughness={1} />
        </mesh>
      ))}
    </group>
  );
}
