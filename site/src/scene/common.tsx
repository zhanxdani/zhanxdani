import { useTexture } from '@react-three/drei';
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { HOUSE_PIZZA } from '../content';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { pizzaShape } from './pizza';
import type { ThreeElements, ThreeEvent } from '@react-three/fiber';

type HoverProps = ThreeElements['group'] & {
  hid: string;
  onActivate?: (e: ThreeEvent<MouseEvent>) => void;
  children: ReactNode;
  disabled?: boolean;
  /**
   * For large objects, where the full glow would flood the whole thing: a fixed, gentler
   * strength, applied only to parts that are not lamps themselves.
   */
  glow?: number;
  /** In first person only what is within reach answers: this is. */
  seated?: boolean;
};

/** A pointer that travelled further than this between going down and coming up was looking around, not pressing. */
export const DRAG = 8;

/** The pointer meets the whole thing or nothing: if it met the parts, it would leave the thing and come back on its way from one to the next. */
function asOne(this: THREE.Object3D, raycaster: THREE.Raycaster, hits: THREE.Intersection[]) {
  const own: THREE.Intersection[] = [];
  for (const part of this.children) raycaster.intersectObject(part, true, own);
  if (own.length) hits.push({ distance: own[0].distance, point: own[0].point, object: this });
  return false;
}

/**
 * Wraps a clickable object: pointer cursor, warm lamp glow on hover, and a callback on click/tap.
 */
export function Hoverable({ hid: id, onActivate, children, disabled, glow, seated, ...rest }: HoverProps) {
  const group = useRef<THREE.Group>(null);
  const saved = useRef<Map<THREE.MeshStandardMaterial, [THREE.Color, number]>>(new Map());
  const lit = useRef(false);
  const set = useStore((s) => s.set);
  const deaf = () => !!disabled || (useStore.getState().seat && !seated);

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
  const dim = () => {
    if (!lit.current) return;
    lit.current = false;
    apply(false);
    if (useStore.getState().hovered === id) set({ hovered: null });
    document.body.style.cursor = '';
  };
  // a thing that goes away from under the pointer is never told that the pointer has left
  const gone = useRef(dim);
  useLayoutEffect(() => { gone.current = dim; });
  useLayoutEffect(() => () => gone.current(), []);

  return (
    <group
      ref={group}
      name={id}
      raycast={asOne}
      {...rest}
      onPointerOver={(e) => {
        if (deaf()) return;
        e.stopPropagation();
        if (!lit.current) { lit.current = true; apply(true); set({ hovered: id }); document.body.style.cursor = 'pointer'; }
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        dim();
      }}
      onClick={(e) => {
        if (deaf() || e.delta > DRAG) return;
        e.stopPropagation();
        onActivate?.(e);
      }}
    >
      {children}
    </group>
  );
}

export const chrome = { color: P.chrome, metalness: 0.95, roughness: 0.25 };

const setupPizza = (t: THREE.Texture | THREE.Texture[]) => {
  for (const x of Array.isArray(t) ? t : [t]) {
    x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8;
    // crop a hair inside the crust so the dark corners of the artwork never show on the rim
    x.center.set(0.5, 0.5); x.repeat.set(0.975, 0.975);
  }
};

/** The house's own pizza. Nothing shows it larger than its small picture is (scripts/hall/pack.py small). */
const HOUSE = HOUSE_PIZZA.replace('/art/', '/art/small/');

/** A pizza with a puffed rim. `art` is a square top-down painting of a whole pizza, laid over it from above. */
export function Pizza({ radius = 0.26, art = HOUSE }: { radius?: number; art?: string }) {
  const top = useTexture(art, setupPizza);
  return (
    <mesh geometry={pizzaShape(radius)}>
      <meshStandardMaterial map={top} bumpMap={top} bumpScale={3} roughness={0.62} emissive="#ffffff" emissiveMap={top} emissiveIntensity={0.22} />
    </mesh>
  );
}
