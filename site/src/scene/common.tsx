import { useFrame } from '@react-three/fiber';
import { Text, useTexture } from '@react-three/drei';
import { useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { HOUSE_PIZZA } from '../content';
import { P } from '../lib/palette';
import { powerAt } from '../lib/power';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { day } from './daylight';
import { poolTexture } from './fx';
import { pizzaShape } from './pizza';
import type { ThreeElements } from '@react-three/fiber';

/** Every Lamp's light is scaled by this, so the whole diner can be dimmed or brightened in one place. */
export const LAMP_GAIN = 3.2;

/** A glowing bulb plus a point light that obey the power-on sequence. */
export function Lamp({
  position, color = P.lamp, intensity = 1.2, distance = 7, offset = 1, size = 0.08, light = true, decay = 1.6,
}: { position: [number, number, number]; color?: string; intensity?: number; distance?: number; offset?: number; size?: number; light?: boolean; decay?: number }) {
  const bulb = useRef<THREE.Mesh>(null);
  const pl = useRef<THREE.PointLight>(null);
  const reduced = useStore((s) => s.reducedMotion);
  useFrame(({ clock }) => {
    const t = useStore.getState().powerT;
    const p = powerAt(t, offset, 0.8, reduced) * (0.96 + 0.04 * Math.sin(clock.elapsedTime * 9 + position[0]));
    if (bulb.current) (bulb.current.material as THREE.MeshStandardMaterial).emissiveIntensity = p * 3;
    if (pl.current) pl.current.intensity = p * intensity * LAMP_GAIN;
  });
  return (
    <group position={position}>
      <mesh ref={bulb}>
        <sphereGeometry args={[size, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0} toneMapped={false} />
      </mesh>
      {light && <pointLight ref={pl} color={color} intensity={0} distance={distance} decay={decay} />}
    </group>
  );
}

/** Emissive-only glow tied to the power sequence, no light source. */
export function useGlow(offset: number, max = 2.5, flicker = 0.9) {
  const ref = useRef<THREE.MeshStandardMaterial>(null);
  const reduced = useStore((s) => s.reducedMotion);
  useFrame(() => {
    const p = powerAt(useStore.getState().powerT, offset, flicker, reduced);
    if (ref.current) ref.current.emissiveIntensity = p * max;
  });
  return ref;
}

type HoverProps = ThreeElements['group'] & {
  hid: string;
  onActivate?: () => void;
  children: ReactNode;
  disabled?: boolean;
  /**
   * For large objects, where the full glow would flood the whole thing: a fixed, gentler
   * strength, applied only to parts that are not lamps themselves.
   */
  glow?: number;
};

/** The pointer meets the whole thing or nothing: if it met the parts, it would leave the thing and come back on its way from one to the next. */
function asOne(this: THREE.Object3D, raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
  const own: THREE.Intersection[] = [];
  for (const part of this.children) raycaster.intersectObject(part, true, own);
  if (own.length) hits.push({ distance: own[0].distance, point: own[0].point, object: this });
  return false;
}

/**
 * Wraps a clickable object: pointer cursor, warm lamp glow on hover,
 * a Geiger click, and a callback on click/tap.
 */
export function Hoverable({ hid: id, onActivate, children, disabled, glow, ...rest }: HoverProps) {
  const group = useRef<THREE.Group>(null);
  const saved = useRef<Map<THREE.MeshStandardMaterial, [THREE.Color, number]>>(new Map());
  const lit = useRef(false);
  const set = useStore((s) => s.set);

  const apply = (on: boolean) => {
    const g = group.current;
    if (!g) return;
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || !(m as THREE.MeshStandardMaterial).emissive) return;
      if (on) {
        // with a fixed glow, whatever already shines (a headlamp, a tail lamp) keeps its own light
        if (glow !== undefined && m.emissive.getHex() !== 0) return;
        if (!saved.current.has(m)) saved.current.set(m, [m.emissive.clone(), m.emissiveIntensity]);
        m.emissive.set(P.lamp);
        m.emissiveIntensity = glow ?? Math.max(m.emissiveIntensity, 0.4);
      } else {
        const s = saved.current.get(m);
        if (s) { m.emissive.copy(s[0]); m.emissiveIntensity = s[1]; }
      }
    });
    if (!on) saved.current.clear();
  };

  return (
    <group
      ref={group}
      name={id}
      raycast={asOne}
      {...rest}
      onPointerOver={(e) => {
        if (disabled) return;
        e.stopPropagation();
        if (!lit.current) { lit.current = true; apply(true); set({ hovered: id }); play('geiger', 1.1); document.body.style.cursor = 'pointer'; }
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (lit.current) { lit.current = false; apply(false); if (useStore.getState().hovered === id) set({ hovered: null }); document.body.style.cursor = ''; }
      }}
      onClick={(e) => {
        if (disabled) return;
        e.stopPropagation();
        onActivate?.();
      }}
    >
      {children}
    </group>
  );
}

/** 3D text with the self-hosted fonts. */
export function Label({
  children, font = 'righteous', size = 0.3, color = P.cream, ...rest
}: { children: string; font?: 'righteous' | 'vt323' | 'monoton'; size?: number; color?: string } & Omit<ThreeElements['mesh'], 'children'>) {
  const file = font === 'vt323' ? '/fonts/VT323.ttf' : font === 'monoton' ? '/fonts/Monoton.ttf' : '/fonts/Righteous.ttf';
  return (
    <Text font={file} fontSize={size} color={color} anchorX="center" anchorY="middle" {...(rest as object)}>
      {children}
    </Text>
  );
}

/** Rounded box helper (drei's RoundedBox is heavier than needed everywhere). */
export function Box({ size, color, metalness = 0.1, roughness = 0.7, ...rest }: { size: [number, number, number]; color: string; metalness?: number; roughness?: number } & ThreeElements['mesh']) {
  return (
    <mesh castShadow receiveShadow {...rest}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} metalness={metalness} roughness={roughness} />
    </mesh>
  );
}

export const chrome = { color: P.chrome, metalness: 0.95, roughness: 0.25 };

/** A pendant diner lamp: cord, enamel shade and a tungsten bulb. `drop` is the cord length. */
export function Pendant({ position, drop = 0.5, offset = 1.5, intensity = 1.6, distance = 8, shade = P.tomato }: { position: [number, number, number]; drop?: number; offset?: number; intensity?: number; distance?: number; shade?: string }) {
  return (
    <group position={position}>
      <mesh position={[0, -drop / 2, 0]}><cylinderGeometry args={[0.008, 0.008, drop, 5]} /><meshStandardMaterial color="#1a1512" roughness={0.9} /></mesh>
      <mesh position={[0, -drop - 0.06, 0]}><coneGeometry args={[0.24, 0.2, 20, 1, true]} /><meshStandardMaterial color={shade} roughness={0.45} metalness={0.2} side={THREE.DoubleSide} emissive={P.lamp} emissiveIntensity={0.08} /></mesh>
      <mesh position={[0, -drop + 0.05, 0]}><cylinderGeometry args={[0.035, 0.05, 0.06, 10]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.35} /></mesh>
      <Lamp position={[0, -drop - 0.13, 0]} offset={offset} intensity={intensity} distance={distance} size={0.075} color={P.lamp} />
    </group>
  );
}

/**
 * A festoon of bare bulbs on a sagging wire between two points. The bulbs are
 * one instanced mesh with no light sources, so a string costs almost nothing.
 */
export function StringLights({ from, to, count = 12, sag = 0.35, offset = 2, size = 0.055 }: { from: [number, number, number]; to: [number, number, number]; count?: number; sag?: number; offset?: number; size?: number }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const { curve, matrices } = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const m = new THREE.Matrix4();
    const matrices = Array.from({ length: count }, (_, i) => {
      const p = curve.getPoint((i + 0.5) / count);
      return m.clone().makeTranslation(p.x, p.y - size * 1.4, p.z);
    });
    return { curve, matrices };
  }, [from, to, count, sag, size]);
  const hot = useMemo(() => new THREE.Color(P.lampHot), []);
  useFrame(({ clock }) => {
    const p = powerAt(useStore.getState().powerT, offset, 0.8, reduced);
    const breathe = reduced ? 1 : 0.94 + 0.06 * Math.sin(clock.elapsedTime * 1.7 + from[0]);
    if (mat.current) mat.current.color.copy(hot).multiplyScalar(0.12 + p * 2.3 * breathe);
  });
  return (
    <group>
      <mesh><tubeGeometry args={[curve, 20, 0.008, 4, false]} /><meshStandardMaterial color="#1a1512" roughness={0.9} /></mesh>
      <instancedMesh args={[undefined, undefined, count]} ref={(im) => { if (im) { matrices.forEach((mx, i) => im.setMatrixAt(i, mx)); im.instanceMatrix.needsUpdate = true; } }}>
        <sphereGeometry args={[size, 10, 8]} />
        <meshBasicMaterial ref={mat} color={P.lampHot} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}

/**
 * In daylight a lamp only warms the ground under it: every painted pool of light is scaled by this,
 * and then by the hour (`day.lamp`), so that after dark the same pools are what the lot is lit by.
 */
const POOL_GAIN = 0.4;

/** A soft pool of lamp light painted on the ground: the cheap half of every street lamp. */
export function LightPool({ position, size = 5, strength = 0.5, offset = 1.5, color = P.lamp, dark = false }: { position: [number, number, number]; size?: number | [number, number]; strength?: number; offset?: number; color?: string; /** A lamp that is only lit after dark, like a headlamp. */ dark?: boolean }) {
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const tex = useMemo(() => poolTexture(), []);
  useFrame(() => {
    if (mat.current) mat.current.opacity = powerAt(useStore.getState().powerT, offset, 0.8, reduced) * strength * POOL_GAIN * (dark ? day.night : day.lamp);
  });
  const [w, h] = Array.isArray(size) ? size : [size, size];
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial ref={mat} map={tex} color={color} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </mesh>
  );
}

const setupPizza = (t: THREE.Texture | THREE.Texture[]) => {
  for (const x of Array.isArray(t) ? t : [t]) {
    x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8;
    // crop a hair inside the crust so the dark corners of the artwork never show on the rim
    x.center.set(0.5, 0.5); x.repeat.set(0.975, 0.975);
  }
};

/** A pizza with a puffed rim. `art` is a square top-down painting of a whole pizza, laid over it from above. */
export function Pizza({ radius = 0.26, art = HOUSE_PIZZA }: { radius?: number; art?: string }) {
  const top = useTexture(art, setupPizza);
  return (
    <mesh geometry={pizzaShape(radius)}>
      <meshStandardMaterial map={top} bumpMap={top} bumpScale={3} roughness={0.62} emissive="#ffffff" emissiveMap={top} emissiveIntensity={0.22} />
    </mesh>
  );
}
