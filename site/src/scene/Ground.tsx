import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../lib/palette';
import { rust, textPlate, tireTracks, TRACKS_SPAN } from '../lib/textures';
import { sceneText } from '../content';
import { Sky } from './Sky';
import { Desert } from './Desert';
import { CACTI, LOT_R, groundY } from './terrain';
import { Lamp, LightPool, StringLights } from './common';
import { LightCones } from './Atmosphere';
import { NEW_CORNER } from './hall/flag';

/** The street lamp's beam, from its hood down to the dirt. */
const STREET_CONE = [{ apex: (NEW_CORNER ? [7.62, 4.3, 6.5] : [8.21, 4.3, 6.5]) as [number, number, number], height: 4.3, radius: 2.7 }];
import { useMat, usePicture } from './materials';
import { dusty } from './dust';
import { lampLit } from './front/light';

/** How much of the haze the lot's packed dirt wears: this is what keeps it pale under an orange sun. */
const LOT_DUST = dusty(0.4);
/** Round the rebuilt diner the light of the lamps on the ground is a baked picture. */
const LOT = NEW_CORNER ? lampLit(LOT_DUST) : LOT_DUST, TRACKS = NEW_CORNER ? lampLit() : undefined;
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

function RoadSign() {
  const tin = usePicture('tin');
  const plate = useMemo(() => textPlate(sceneText.roadSign, { bg: '#2f5f3a', fg: '#f1e6c8', font: 'bold 60px Righteous, sans-serif', w: 512, h: 256, border: '#f1e6c8', wear: tin.image as CanvasImageSource }), [tin]);
  const rustT = useMemo(() => rust('#6b3a1e'), []);
  return (
    <group position={[9.5, 0, -6]} rotation={[0, -0.6, 0]}>
      <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.06, 0.07, 2.8, 8]} /><meshStandardMaterial map={rustT} roughness={0.9} /></mesh>
      <mesh position={[0, 2.5, 0]} rotation={[0, 0, 0.04]}>
        <boxGeometry args={[1.8, 0.9, 0.05]} />
        <meshStandardMaterial map={plate} roughness={0.8} />
      </mesh>
      {/* bullet holes: every desert sign has them */}
      {[[-0.5, 2.7], [0.3, 2.3], [0.6, 2.75]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.03]}><circleGeometry args={[0.035, 8]} /><meshBasicMaterial color="#000" /></mesh>
      ))}
    </group>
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
      {!NEW_CORNER && <FirstLamps />}
      <LightCones cones={STREET_CONE} offset={2.6} strength={0.16} />
    </group>
  );
}

/** The road sign, the street lamp and what the lamps threw on the ground before the diner was rebuilt. */
function FirstLamps() {
  const pole = useMat('pole', 2, 5);
  return (
    <group>
      <RoadSign />
      {/* a leaning, rusted power pole with a hooded street lamp */}
      <group position={[8.5, 0, 6.5]} rotation={[0, 0, -0.06]}>
        <mesh position={[0, 2.5, 0]}><cylinderGeometry args={[0.09, 0.12, 5, 12]} /><meshStandardMaterial map={pole} bumpMap={pole} bumpScale={1.5} roughness={0.95} /></mesh>
        <mesh position={[0, 4.6, 0]}><boxGeometry args={[1.2, 0.08, 0.08]} /><meshStandardMaterial color="#4a3324" roughness={1} /></mesh>
        <mesh position={[-0.55, 4.45, 0]}><coneGeometry args={[0.22, 0.2, 14, 1, true]} /><meshStandardMaterial color={P.mintDeep} roughness={0.5} side={2} /></mesh>
        <Lamp position={[-0.55, 4.36, 0]} offset={2.6} intensity={2.2} distance={11} size={0.07} />
      </group>
      <LightPool position={[8.1, 0.03, 6.5]} size={8} strength={0.32} offset={2.6} />
      {/* festoons from the roof corner out to the pole, and across to the billboard */}
      <StringLights from={[5.2, 4.05, 3.9]} to={[8.75, 4.6, 6.5]} count={9} sag={0.5} offset={2.5} />
      <StringLights from={[8.75, 4.6, 6.5]} to={[10.3, 4.75, 0.4]} count={12} sag={0.7} offset={2.9} />
      {/* the light that spills out of the diner onto the lot */}
      <LightPool position={[0, 0.03, 5.6]} size={[18, 10]} strength={0.5} offset={1.6} />
    </group>
  );
}
