import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { day } from './daylight';
import { walker } from './walk/walk';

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

/** How far the light reaches, from where to where along its way. */
const NEAR = 5, FAR = 120;

/**
 * The shadow map. three.js would make it itself, with a colour picture beside the depth that nobody ever looks at,
 * four bytes to a dot, and with depth in 24 bits, where 16 divide these 115 metres into steps of under 2 mm. Made
 * here it takes 12 MB of the graphics card instead of 32.
 */
function shadowMap(size: number) {
  const map = new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat });
  const depth = map.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedShortType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  return map;
}

/** How far the light has to turn before its shadows are drawn again, and the least time between two drawings. */
const TURN = { desktop: [0.006, 0.08], mobile: [0.05, 0.5] } as const;

/**
 * The sun (by night, the moon) and its shadow. The diorama is all but static, so the shadow map
 * is drawn a handful of times while the scene settles and then kept: long shadows for the price
 * of none per frame. As the hours pass the light itself turns smoothly, and the map is drawn
 * again only once it has turned far enough to tell: about once a second at sunset on a desktop,
 * every few seconds on a phone, and once more when the clock stops. The other exception is walk
 * mode, where it is redrawn on the frames the courier moves.
 */
export function Sun() {
  const light = useRef<THREE.DirectionalLight>(null);
  const scene = useThree((s) => s.scene);
  const mobile = useStore((s) => s.mobile);
  const clock = useRef(0);
  const due = useRef<number[]>([...BAKES]);
  const zone = useStore((s) => s.zone);
  const lastZone = useRef(zone);
  const drawnFor = useRef(new THREE.Vector3());
  const drawnAt = useRef(0);

  useLayoutEffect(() => {
    const l = light.current!;
    l.shadow.autoUpdate = false;
    l.shadow.map ??= shadowMap(l.shadow.mapSize.x);
    l.target.position.set(0, 0, 0);
    l.target.updateMatrixWorld();
  }, []);

  useFrame((_, dt) => {
    const l = light.current;
    if (!l) return;
    const now = (clock.current += Math.min(dt, 0.1));
    l.position.copy(day.light).multiplyScalar(50);
    l.color.copy(day.lightColor);
    l.intensity = day.lightPower;
    // the light has turned since its shadows were drawn: far enough to show, or a little and now at rest
    const turned = 1 - drawnFor.current.dot(day.light);
    const [far, wait] = mobile ? TURN.mobile : TURN.desktop;
    const stale = far * far * 0.5;
    if (now - drawnAt.current > wait && (turned > stale || (turned > 1e-7 && !day.moving))) l.shadow.needsUpdate = true;
    // a zone opening moves a lid or a door: draw the shadows once more when the camera has landed
    if (lastZone.current !== zone) { lastZone.current = zone; due.current.push(now + 1.6); }
    if (walker.remark || due.current.some((t) => now >= t)) {
      walker.remark = false;
      due.current = due.current.filter((t) => now < t);
      mark(scene, false);
      l.shadow.needsUpdate = true;
    }
    if (l.shadow.needsUpdate) { drawnFor.current.copy(day.light); drawnAt.current = now; }
    // the one thing that moves and still casts: the courier in walk mode. On phones it gets a
    // painted shadow instead, so nothing is redrawn there.
    if (walker.dirty) {
      walker.dirty = false;
      if (!mobile) { l.shadow.needsUpdate = true; drawnFor.current.copy(day.light); drawnAt.current = now; }
    }
  });

  return (
    <directionalLight
      ref={light} castShadow color={day.lightColor} intensity={day.lightPower}
      position={[day.light.x * 50, day.light.y * 50, day.light.z * 50]}
      shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.06}
    >
      <orthographicCamera attach="shadow-camera" args={[-27, 27, 27, -27, NEAR, FAR]} />
    </directionalLight>
  );
}
