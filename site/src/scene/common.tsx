import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import { useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { powerAt } from '../lib/power';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import type { ThreeElements } from '@react-three/fiber';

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
    if (pl.current) pl.current.intensity = p * intensity;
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

/** Emissive-only glow (neon tubes etc) tied to the power sequence, no light source. */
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
};

/**
 * Wraps a clickable object: pointer cursor, green emissive glow on hover,
 * a Geiger click, and a callback on click/tap.
 */
export function Hoverable({ hid: id, onActivate, children, disabled, ...rest }: HoverProps) {
  const group = useRef<THREE.Group>(null);
  const saved = useRef<Map<THREE.MeshStandardMaterial, [THREE.Color, number]>>(new Map());
  const [hover, setHover] = useState(false);
  const set = useStore((s) => s.set);

  const apply = (on: boolean) => {
    const g = group.current;
    if (!g) return;
    g.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!m || !(m as THREE.MeshStandardMaterial).emissive) return;
      if (on) {
        if (!saved.current.has(m)) saved.current.set(m, [m.emissive.clone(), m.emissiveIntensity]);
        m.emissive.set(P.reactor);
        m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.45);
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
      {...rest}
      onPointerOver={(e) => {
        if (disabled) return;
        e.stopPropagation();
        if (!hover) { setHover(true); apply(true); set({ hovered: id }); play('geiger', 1.1); document.body.style.cursor = 'pointer'; }
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        if (hover) { setHover(false); apply(false); if (useStore.getState().hovered === id) set({ hovered: null }); document.body.style.cursor = ''; }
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
