import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { SUN } from './layout';
import { walker } from './walk/walk';

const SUN_DIR = new THREE.Vector3(...SUN).normalize();

type Lit = THREE.Material & { isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean; isMeshPhongMaterial?: boolean };

/**
 * Decides, for everything in the scene, whether it casts and receives the sun's shadow.
 * Lit, solid meshes cast; anything lit receives. `userData.noCast` on an object keeps it
 * and everything under it from casting: the terrain, and whatever moves, since the shadow
 * is drawn once and kept.
 */
function mark(o: THREE.Object3D, off: boolean) {
  const noCast = off || o.userData.noCast === true;
  const m = o as THREE.Mesh;
  if (m.isMesh) {
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as Lit;
    const lit = !!(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial);
    m.receiveShadow = lit;
    m.castShadow = lit && !noCast && !mat.transparent && mat.blending === THREE.NormalBlending;
  }
  for (const c of o.children) mark(c, noCast);
}

/** Seconds after the scene mounts at which the shadow map is drawn again, to pick up what loaded late. */
const BAKES = [0.2, 1, 2.5, 5, 9];

/**
 * The sun and its shadow. The diorama is all but static, so the shadow map is drawn a handful
 * of times while the scene settles and then kept: long shadows for the price of none per frame.
 * The exception is walk mode, where it is redrawn on the frames the courier moves.
 */
export function Sun({ intensity = 15, color = '#ffb070' }: { intensity?: number; color?: string }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const scene = useThree((s) => s.scene);
  const mobile = useStore((s) => s.mobile);
  const clock = useRef(0);
  const due = useRef<number[]>([...BAKES]);
  const zone = useStore((s) => s.zone);
  const lastZone = useRef(zone);

  useLayoutEffect(() => {
    const l = light.current!;
    l.shadow.autoUpdate = false;
    l.target.position.set(0, 0, 0);
    l.target.updateMatrixWorld();
  }, []);

  useFrame((_, dt) => {
    const l = light.current;
    if (!l) return;
    const now = (clock.current += Math.min(dt, 0.1));
    // a zone opening moves a lid or a door: draw the shadows once more when the camera has landed
    if (lastZone.current !== zone) { lastZone.current = zone; due.current.push(now + 1.6); }
    if (walker.remark || due.current.some((t) => now >= t)) {
      walker.remark = false;
      due.current = due.current.filter((t) => now < t);
      mark(scene, false);
      l.shadow.needsUpdate = true;
    }
    // the one thing that moves and still casts: the courier in walk mode. On phones it gets a
    // painted shadow instead, so nothing is redrawn there.
    if (walker.dirty) {
      walker.dirty = false;
      if (!mobile) l.shadow.needsUpdate = true;
    }
  });

  const size = mobile ? 1024 : 2048;
  return (
    <directionalLight
      ref={light} castShadow color={color} intensity={intensity}
      position={[SUN_DIR.x * 50, SUN_DIR.y * 50, SUN_DIR.z * 50]}
      shadow-mapSize={[size, size]} shadow-bias={-0.0004} shadow-normalBias={0.06}
    >
      <orthographicCamera attach="shadow-camera" args={[-27, 27, 27, -27, 5, 120]} />
    </directionalLight>
  );
}
