import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tireTracks, TRACKS_SPAN } from '../lib/textures';
import { Sky } from './Sky';
import { Desert } from './Desert';
import { CACTI, LOT_R, groundY } from './terrain';
import { LightCones } from './Atmosphere';
import { useMat } from './materials';
import { dusty } from './dust';
import { lampLit } from './front/light';

/** The street lamp's beam, from its hood down to the dirt. */
const STREET_CONE = [{ apex: [7.62, 4.3, 6.5] as [number, number, number], height: 4.3, radius: 2.7 }];

/**
 * The lot wears some of the haze: this is what keeps its packed dirt pale under an orange sun. The light of the
 * lamps on the ground is a baked picture.
 */
const LOT = lampLit(dusty(0.4)), TRACKS = lampLit();
// (three.js tells programs apart by the text of the hook, and `lampLit` always hands back the same text)
const LOT_KEY = () => 'lot', TRACKS_KEY = () => 'tracks';

/** One saguaro as a single geometry: trunk, two arms, their elbows and domed tips. */
function saguaro() {
  // each part carries its own tiling of the ribbed skin, baked into the UVs
  const part = (g: THREE.BufferGeometry, u: number, v: number, pos: [number, number, number], rotZ = 0, sy = 1) => {
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    g.scale(1, sy, 1);
    g.rotateZ(rotZ);
    g.translate(...pos);
    return g;
  };
  const dome = (r: number, seg: number) => new THREE.SphereGeometry(r, seg, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.22, 0.28, 2.2, 14), 2, 3, [0, 1.1, 0]),
    part(dome(0.22, 14), 2, 0.5, [0, 2.2, 0], 0, 0.8),
    part(new THREE.CylinderGeometry(0.13, 0.15, 0.5, 12), 2, 1, [0.45, 1.3, 0], Math.PI / 2),
    part(new THREE.CylinderGeometry(0.13, 0.14, 0.9, 12), 2, 1, [0.62, 1.7, 0]),
    part(dome(0.13, 12), 2, 0.5, [0.62, 2.15, 0], 0, 0.8),
    part(new THREE.SphereGeometry(0.145, 12, 8), 2, 0.5, [0.62, 1.3, 0]),
    part(new THREE.CylinderGeometry(0.12, 0.14, 0.4, 12), 2, 1, [-0.4, 0.9, 0], Math.PI / 2),
    part(new THREE.CylinderGeometry(0.12, 0.13, 0.75, 12), 2, 1, [-0.55, 1.25, 0]),
    part(dome(0.12, 12), 2, 0.5, [-0.55, 1.625, 0], 0, 0.8),
    part(new THREE.SphereGeometry(0.135, 12, 8), 2, 0.5, [-0.55, 0.9, 0]),
  ])!;
}

/** Every saguaro in one draw call. */
function Cacti() {
  const skin = useMat('cactus', 1, 1);
  const geo = useMemo(() => saguaro(), []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    CACTI.forEach(([x, z, s, turn], i) => {
      // on the lot they stand on packed dirt; out in the desert, on the sand
      const y = Math.hypot(x, z) < LOT_R ? 0 : groundY(x, z) - 0.05;
      im.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(s, s, s)));
    });
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, []);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, CACTI.length]}>
      <meshStandardMaterial map={skin} bumpMap={skin} bumpScale={1.2} color="#c9d6bd" roughness={0.9} />
    </instancedMesh>
  );
}

export function Ground() {
  // packed dirt at the scale of the sand around it, so the lot reads as worn ground, not a slab
  const dirt = useMat('sand', LOT_R * 2 / 4.65);
  const tracks = useMemo(() => tireTracks(), []);
  return (
    <group>
      <Sky />
      {/* the lot: hard-packed dirt; the looser sand in Desert.tsx laps over its rim */}
      <mesh position={[0, -0.25, 0]}>
        <cylinderGeometry args={[15, 15.4, 0.5, 64]} />
        <meshStandardMaterial map={dirt} bumpMap={dirt} bumpScale={0.9} color="#a8806a" roughness={1} onBeforeCompile={LOT} customProgramCacheKey={LOT_KEY} />
      </mesh>
      {/* tyre tracks worn into it */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <planeGeometry args={[TRACKS_SPAN, TRACKS_SPAN]} />
        <meshStandardMaterial color="#4b2a1b" alphaMap={tracks} transparent opacity={0.5} depthWrite={false} roughness={1} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} onBeforeCompile={TRACKS} customProgramCacheKey={TRACKS_KEY} />
      </mesh>
      <Desert />
      <Cacti />
      <LightCones cones={STREET_CONE} offset={2.6} strength={0.16} />
    </group>
  );
}
