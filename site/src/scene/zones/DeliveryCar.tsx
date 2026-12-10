import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { textPlate } from '../../lib/textures';
import { person } from '../../content';
import { useStore } from '../../state/store';
import { Hoverable, chrome, useGlow } from '../common';
import { TiledBox, useDisc, useSheet } from '../materials';
import { play } from '../../audio/sound';
import { HOME, atHome, car } from '../drive/drive';
import { blob } from '../walk/Walker';
import { walker } from '../walk/walk';

/** Overall width of the body, door skin to door skin. */
const WIDE = 1.64;

/** The body in profile (nose at +x), with both wheel arches cut out, pulled across the car's width. */
function bodyGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-2.12, 0.34);
  s.lineTo(-2.16, 0.62);
  s.lineTo(-2.08, 0.8);
  s.lineTo(-0.95, 0.84);
  s.lineTo(-0.8, 0.86);
  s.lineTo(0.55, 0.86);
  s.lineTo(0.7, 0.9);
  s.quadraticCurveTo(1.5, 0.9, 2.02, 0.8);
  s.quadraticCurveTo(2.16, 0.74, 2.16, 0.6);
  s.lineTo(2.12, 0.34);
  s.lineTo(1.82, 0.3);
  s.absarc(1.38, 0.3, 0.44, 0, Math.PI, false);
  s.lineTo(-0.94, 0.3);
  s.absarc(-1.38, 0.3, 0.44, 0, Math.PI, false);
  s.lineTo(-2.12, 0.34);
  const bevel = 0.11;
  const g = new THREE.ExtrudeGeometry(s, { depth: WIDE - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.09, bevelOffset: -0.09, bevelSegments: 5, curveSegments: 14 });
  g.translate(0, 0, -(WIDE - bevel * 2) / 2);
  return g;
}

/** One tail fin, seen from the side. */
function finGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.75, 0.8);
  s.lineTo(-2.24, 1.1);
  s.lineTo(-2.2, 0.72);
  s.lineTo(-0.9, 0.72);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelOffset: -0.03, bevelSegments: 2 });
  g.translate(0, 0, -0.05);
  return g;
}

/** A wheel: `steer` turns it about its king pin (the front pair), `roll` about its axle. */
function Wheel({ x, side, steer, roll }: { x: number; side: 1 | -1; steer?: (g: THREE.Group | null) => void; roll: (g: THREE.Group | null) => void }) {
  const tread = useSheet('tread', 5, 2), face = useDisc('wheel', 0.875);
  return (
    <group ref={steer} position={[x, 0.33, side * 0.7]}>
      <group ref={roll}>
        {/* the tyre is squeezed a little narrower than it is tall, so its face stands proud of the sidewall */}
        <mesh scale={[1, 1, 0.72]}><torusGeometry args={[0.23, 0.1, 12, 26]} /><meshStandardMaterial color="#8a8683" map={tread} bumpMap={tread} bumpScale={2} roughness={0.92} /></mesh>
        {/* the wheel's face is a picture: whitewall, chrome hub cap; a dome over the middle gives it a real glint */}
        <mesh position={[0, 0, side * 0.076]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}><circleGeometry args={[0.289, 32]} /><meshStandardMaterial map={face} roughness={0.4} metalness={0.25} /></mesh>
        <mesh position={[0, 0, side * 0.076]} scale={[1, 1, 0.4]}><sphereGeometry args={[0.05, 14, 10]} /><meshStandardMaterial {...chrome} /></mesh>
      </group>
    </group>
  );
}

/** The courier at the wheel, from the chest up: the rest is below the door line. */
function AtTheWheel() {
  const cloth = useSheet('cloth', 3, 2);
  const suit = { color: P.tomato, roughness: 0.72, map: cloth, bumpMap: cloth, bumpScale: 1 };
  return (
    <group position={[-0.34, 0.99, 0.36]} rotation={[0, Math.PI / 2, 0]}>
      <mesh position={[0, 0.2, 0]}><capsuleGeometry args={[0.19, 0.22, 8, 14]} /><meshStandardMaterial {...suit} /></mesh>
      {[1, -1].map((x) => (
        <group key={x} position={[x * 0.25, 0.36, 0.06]} rotation={[-1.05, 0, x * 0.32]}>
          <mesh position={[0, -0.24, 0]}><capsuleGeometry args={[0.062, 0.36, 6, 10]} /><meshStandardMaterial {...suit} /></mesh>
          <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.075, 12, 10]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.5, 0]}><cylinderGeometry args={[0.1, 0.13, 0.1, 14]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.215, 26, 20]} /><meshPhysicalMaterial color={P.cream} roughness={0.3} clearcoat={1} clearcoatRoughness={0.15} /></mesh>
      <mesh position={[0, 0.7, 0]}><sphereGeometry args={[0.2185, 28, 12, Math.PI / 2 - 1.15, 2.3, 1.0, 0.66]} /><meshStandardMaterial color="#17110e" metalness={0.95} roughness={0.08} /></mesh>
      <mesh position={[0, 0.7, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.2165, 0.013, 6, 30, Math.PI]} /><meshStandardMaterial color={P.tomato} roughness={0.5} /></mesh>
    </group>
  );
}

/**
 * A fifties convertible in house red: fins, whitewalls, a chrome grin. It is the Delivery
 * zone: the pizza box on its hood pops open to show a contact pass. In walk mode it can be
 * driven (scene/drive): this draws it wherever the driving has left it.
 */
export function DeliveryCar() {
  const active = useStore((s) => s.zone === 'delivery');
  const driving = useStore((s) => s.driving);
  const gold = useStore((s) => s.goldCar);
  const mobile = useStore((s) => s.mobile);
  const root = useRef<THREE.Group>(null), shade = useRef<THREE.Mesh>(null);
  const rolls = useRef<(THREE.Group | null)[]>([]), steers = useRef<(THREE.Group | null)[]>([]);
  const away = useRef(false);
  const soft = useMemo(() => (mobile ? blob() : null), [mobile]);
  const setZone = useStore((s) => s.setZone);
  const lid = useRef<THREE.Mesh>(null);
  const card = useRef<THREE.Group>(null);
  const since = useRef(0);
  const emblem = useTexture('/art/emblem.webp');
  const body = useMemo(() => bodyGeometry(), []);
  const fin = useMemo(() => finGeometry(), []);
  const boxTex = useMemo(() => textPlate("ZHANTONIO'S\nATOMIC DELIVERY", { bg: '#caa36d', fg: P.tomato, font: 'bold 54px Righteous, sans-serif', w: 512, h: 256, border: P.tomato }), []);
  const cardTex = useMemo(() => textPlate(`ACCESS PASS\n${person.name}\n${person.title}`, { bg: P.cream, fg: '#2a1a0c', font: 'bold 34px VT323, monospace', w: 512, h: 288, border: P.teal }), []);
  const head = useGlow(2.4, 2.2, 0.5);
  const tail = useGlow(2.4, 1.6, 0.5);

  useFrame((_, dt) => {
    const g = root.current;
    if (g) {
      g.position.set(car.x, car.y + car.lift, car.z);
      g.rotation.set(car.roll, car.heading, car.pitch, 'YZX');
      for (const w of rolls.current) if (w) w.rotation.z = -car.spin;
      for (const w of steers.current) if (w) w.rotation.y = car.steer;
      // on a phone the sun's shadow is drawn once: away from its spot the car gets a painted one
      const off = mobile && (driving || !atHome());
      if (off !== away.current) { away.current = off; g.userData.noCast = off; walker.remark = true; }
      if (shade.current) {
        shade.current.visible = off;
        shade.current.position.set(car.x, car.y + 0.03, car.z);
        shade.current.rotation.set(-Math.PI / 2, 0, car.heading);
      }
    }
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

  const vinyl = useSheet('vinyl', 1, 1, false), kraft = useSheet('card', 1, 1);
  // house red; or, for a regular with five secrets on the card, gold
  const paint = gold
    ? { color: '#d9a326', roughness: 0.22, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.08 }
    : { color: '#c22a22', roughness: 0.34, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 };
  return (
    <>
    <group ref={root} position={[HOME.x, 0, HOME.z]} rotation={[0, HOME.heading, 0]}>
      <Hoverable hid="delivery" glow={0.14} onActivate={() => { play('whoosh', 1.4); setZone('delivery'); }} disabled={active || driving}>
        <mesh geometry={body}><meshPhysicalMaterial {...paint} /></mesh>
        {[1, -1].map((side) => (
          <group key={side}>
            <mesh geometry={fin} position={[0, 0, side * (WIDE / 2 - 0.07)]}><meshPhysicalMaterial {...paint} /></mesh>
            {/* tail lamp at the tip of the fin */}
            <mesh position={[-2.2, 0.93, side * (WIDE / 2 - 0.07)]} scale={[1.5, 1, 1]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial ref={side > 0 ? tail : undefined} color="#7a0f0c" emissive="#ff2a1a" emissiveIntensity={1.4} roughness={0.3} /></mesh>
            {/* the cream sweep down the rear quarter, the chrome spear above it */}
            <mesh position={[-1.25, 0.56, side * (WIDE / 2 + 0.004)]}><boxGeometry args={[1.5, 0.16, 0.012]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
            <mesh position={[-0.1, 0.665, side * (WIDE / 2 + 0.008)]}><boxGeometry args={[3.7, 0.028, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
            {/* the house emblem on the door */}
            <mesh position={[0.02, 0.5, side * (WIDE / 2 + 0.012)]} rotation={[0, side > 0 ? 0 : Math.PI, 0]}><circleGeometry args={[0.15, 32]} /><meshStandardMaterial map={emblem} transparent roughness={0.6} polygonOffset polygonOffsetFactor={-2} /></mesh>
            <Wheel x={1.38} side={side as 1 | -1} steer={(w) => { steers.current[side > 0 ? 0 : 1] = w; }} roll={(w) => { rolls.current[side > 0 ? 0 : 1] = w; }} />
            <Wheel x={-1.38} side={side as 1 | -1} roll={(w) => { rolls.current[side > 0 ? 2 : 3] = w; }} />
            {/* headlamp in its chrome bezel */}
            <mesh position={[2.08, 0.7, side * 0.58]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.135, 0.12, 0.2, 18]} /><meshStandardMaterial {...chrome} /></mesh>
            <mesh position={[2.17, 0.7, side * 0.58]} scale={[0.4, 1, 1]}><sphereGeometry args={[0.105, 14, 12]} /><meshStandardMaterial ref={side > 0 ? head : undefined} color={P.lampHot} emissive={P.lampHot} emissiveIntensity={1.8} toneMapped={false} /></mesh>
            {/* bumper guards */}
            <mesh position={[2.3, 0.44, side * 0.36]} rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.07, 0.2, 12]} /><meshStandardMaterial {...chrome} /></mesh>
          </group>
        ))}
        {/* chrome: bumpers, the grille and its bars, the hood ornament */}
        {[2.22, -2.2].map((x) => <mesh key={x} position={[x, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.07, 1.62, 6, 14]} /><meshStandardMaterial {...chrome} /></mesh>)}
        <mesh position={[2.15, 0.58, 0]}><boxGeometry args={[0.06, 0.17, 0.86]} /><meshStandardMaterial color="#1c1512" roughness={0.6} metalness={0.4} /></mesh>
        {[0.53, 0.58, 0.63].map((y) => <mesh key={y} position={[2.185, y, 0]}><boxGeometry args={[0.03, 0.018, 0.9]} /><meshStandardMaterial {...chrome} /></mesh>)}
        <mesh position={[1.95, 0.87, 0]} rotation={[0, 0, -Math.PI / 2 - 0.15]}><coneGeometry args={[0.035, 0.26, 10]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* the cockpit: a dark tub, a two-tone bench, the dash and the wheel */}
        <mesh position={[-0.12, 0.868, 0]}><boxGeometry args={[1.34, 0.02, WIDE - 0.3]} /><meshStandardMaterial color="#231712" roughness={0.95} /></mesh>
        {/* the bench is laid out sideways and turned, so the pleats run front to back on the cushion */}
        <TiledBox position={[-0.3, 0.94, 0]} rotation={[0, Math.PI / 2, 0]} size={[WIDE - 0.4, 0.14, 0.52]} tile={[0.93, 0.52]}><meshStandardMaterial color={P.cream} map={vinyl} bumpMap={vinyl} bumpScale={2} roughness={0.5} /></TiledBox>
        <TiledBox position={[-0.62, 1.06, 0]} rotation={[0, 0, 0.16]} size={[0.16, 0.4, WIDE - 0.4]} tile={[0.93, 0.8]}><meshStandardMaterial color={P.cream} map={vinyl} bumpMap={vinyl} bumpScale={2} roughness={0.5} /></TiledBox>
        <mesh position={[-0.655, 1.27, 0]} rotation={[0, 0, 0.16]}><boxGeometry args={[0.18, 0.05, WIDE - 0.38]} /><meshStandardMaterial color={P.tomato} roughness={0.5} /></mesh>
        <mesh position={[0.5, 0.93, 0]}><boxGeometry args={[0.16, 0.12, WIDE - 0.34]} /><meshStandardMaterial color={P.tomato} roughness={0.45} /></mesh>
        <mesh position={[0.3, 1.04, 0.36]} rotation={[0, Math.PI / 2, 0.35]}><torusGeometry args={[0.16, 0.016, 8, 24]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
        <mesh position={[0.39, 1.0, 0.36]} rotation={[0, 0, Math.PI / 2 - 0.35]}><cylinderGeometry args={[0.014, 0.014, 0.22, 8]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* the raked windscreen in its chrome frame */}
        <group position={[0.68, 0.9, 0]} rotation={[0, 0, 0.42]}>
          <mesh position={[0, 0.235, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[WIDE - 0.24, 0.46]} /><meshStandardMaterial color="#bfe3dc" transparent opacity={0.26} roughness={0.05} metalness={0.7} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          <mesh position={[0, 0.48, 0]}><boxGeometry args={[0.035, 0.035, WIDE - 0.2]} /><meshStandardMaterial {...chrome} /></mesh>
          {[1, -1].map((side) => <mesh key={side} position={[0, 0.235, side * (WIDE / 2 - 0.11)]}><boxGeometry args={[0.035, 0.5, 0.035]} /><meshStandardMaterial {...chrome} /></mesh>)}
        </group>
        {/* a whip aerial on the rear deck */}
        <mesh position={[-1.55, 1.3, 0.55]} rotation={[0, 0, 0.12]}><cylinderGeometry args={[0.005, 0.008, 0.95, 6]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* the pizza box on the hood: hinged on the windscreen side, so it opens toward whoever walks up */}
        <group position={[1.32, 0.955, 0]} rotation={[0, Math.PI / 2, 0]}>
          <mesh><boxGeometry args={[0.5, 0.12, 0.5]} /><meshStandardMaterial color="#f2dcb8" map={kraft} roughness={0.9} /></mesh>
          <mesh position={[0, 0, 0.251]}><planeGeometry args={[0.48, 0.1]} /><meshStandardMaterial color="#b58d55" /></mesh>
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
        {driving && <AtTheWheel />}
      </Hoverable>
    </group>
    {soft && (
      <mesh ref={shade} visible={false} renderOrder={2}>
        <planeGeometry args={[5.6, 2.6]} />
        <meshBasicMaterial map={soft} color="#2a120a" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    )}
    </>
  );
}
