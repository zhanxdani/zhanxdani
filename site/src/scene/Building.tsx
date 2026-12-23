import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../lib/palette';
import { rust } from '../lib/textures';
import { Lamp, Pendant, StringLights, chrome } from './common';
import { TiledBox, useDisc, useMat } from './materials';
import { LightCones } from './Atmosphere';
import { day } from './daylight';
import { NEW_CORNER } from './hall/flag';

/** The haze under the four pendants: three over the counter, one over the dining floor. */
const PENDANT_CONES = [
  ...[-2.5, -1.0, 0.5].map((x) => ({ apex: [x, NEW_CORNER ? 2.5 : 2.62, 0.9] as [number, number, number], height: NEW_CORNER ? 1.44 : 1.56, radius: 0.82 })),
  { apex: (NEW_CORNER ? [2.75, 2.6, -0.35] : [2.9, 2.66, -0.2]) as [number, number, number], height: 2.62, radius: 1.2 },
];

/** The rebuilt room lines the outer walls from inside: they stand back a little, so that the two do not fight for one depth. */
const OUT = NEW_CORNER ? 0.02 : 0;
/** Its back window is a real one, and the roof stops short behind it to let the low sun in. */
const EAVE = NEW_CORNER ? 0.3 : 0;
/** Walls and roof throw shade with their outer faces too: what lies right behind the inner ones would catch the sun. */
const SHADE = NEW_CORNER ? THREE.DoubleSide : null;
/** How high the ends of the side walls go: up to the roof, now that the walls do. */
const CAP = NEW_CORNER ? 3.82 : 3.2;

/** The window strip in the back wall: it shows whatever colour the sky behind the diner is at this hour. */
function BackWindow() {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const glow = useMemo(() => new THREE.Color(P.horizon), []);
  useFrame(() => { mat.current?.emissive.copy(glow).multiply(day.low); });
  return <mesh position={[1.5, 2.35, -2.55]}><boxGeometry args={[3.4, 0.7, 0.02]} /><meshStandardMaterial ref={mat} color="#5a2a2a" emissive={P.horizon} emissiveIntensity={0.55} roughness={0.15} metalness={0.2} /></mesh>;
}

/** Eight-pointed Googie starburst: a 50s wall ornament. Its rays and hub are one mesh, coloured per vertex. */
export function Starburst({ position, scale = 1, color = P.mustard, rotation }: { position: [number, number, number]; scale?: number; color?: string; rotation?: [number, number, number] }) {
  const geo = useMemo(() => {
    const paint = (g: THREE.BufferGeometry, hex: string) => {
      const c = new THREE.Color(hex);
      const n = g.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return g;
    };
    const rays = Array.from({ length: 8 }, (_, i) => {
      const g = new THREE.BoxGeometry(i % 2 ? 0.5 : 0.7, 0.03, 0.03);
      g.rotateZ((i * Math.PI) / 4);
      return paint(g, i % 2 ? P.chrome : color);
    });
    return mergeGeometries([...rays, paint(new THREE.SphereGeometry(0.06, 10, 10), color)])!;
  }, [color]);
  return (
    <mesh geometry={geo} position={position} scale={scale} rotation={rotation}>
      <meshStandardMaterial vertexColors metalness={0.8} roughness={0.3} />
    </mesh>
  );
}

function Stool({ x }: { x: number }) {
  const seat = useDisc('stool', 0.93);
  return (
    <group position={[x, 0, 1.7]}>
      <mesh position={[0, 0.3, 0]}><cylinderGeometry args={[0.05, 0.07, 0.6, 10]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.22, 0.24, 0.04, 16]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0.66, 0]}><cylinderGeometry args={[0.24, 0.24, 0.12, 18]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
      {/* the upholstered top: sparkle vinyl with a covered button */}
      <mesh position={[0, 0.7215, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.24, 28]} /><meshStandardMaterial map={seat} roughness={0.42} /></mesh>
      <mesh position={[0, 0.59, 0]}><cylinderGeometry args={[0.25, 0.25, 0.03, 18]} /><meshStandardMaterial {...chrome} /></mesh>
    </group>
  );
}

/** The wedge between the level top of a side wall and the rising roof. Daylight used to come in there. */
function Gable({ children }: { children: React.ReactNode }) {
  const geo = useMemo(() => {
    const side = new THREE.Shape([new THREE.Vector2(-1.08, 3.2), new THREE.Vector2(2.8, 3.2), new THREE.Vector2(2.8, 3.84)]);
    const g = new THREE.ExtrudeGeometry(side, { depth: 0.2, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.1, 0, 0);
    // the enamel panels go on from the wall below
    const { position, uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (position.getZ(i) + 2.8) / 1.6, position.getY(i) / 1.6);
    return g;
  }, []);
  return <mesh geometry={geo}>{children}</mesh>;
}

/** The room as it was first built: flat walls and a painted window. The rebuilt one is in ./hall. */
function FirstRoom() {
  const [floor, wallBack, paper] = useTexture(['/art/floor.webp', '/art/wood.webp', '/art/wallpaper.webp']);
  useLayoutEffect(() => {
    // the wallpaper was not painted seamless: mirrored repeats hide the joins
    paper.colorSpace = THREE.SRGBColorSpace; paper.wrapS = paper.wrapT = THREE.MirroredRepeatWrapping; paper.anisotropy = 8; paper.repeat.set(6, 3.4); paper.needsUpdate = true;
    for (const t of [floor, wallBack]) { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; }
    floor.repeat.set(2.15, 1.4);
    wallBack.repeat.set(4.3, 1.6);
  }, [floor, wallBack, paper]);
  return (
    <group>
      {/* floor */}
      <mesh receiveShadow position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8.6, 5.6]} />
        <meshStandardMaterial map={floor} roughness={0.38} metalness={0.05} />
      </mesh>
      {/* back wall with a long window strip */}
      <mesh receiveShadow position={[0, 1.6, -2.7]}><boxGeometry args={[8.6, 3.2, 0.2]} /><meshStandardMaterial map={wallBack} roughness={0.6} /></mesh>
      <mesh position={[1.5, 2.35, -2.56]}><boxGeometry args={[3.5, 0.8, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
      <BackWindow />
      {[0.37, 1.5, 2.63].map((x) => <mesh key={x} position={[x, 2.35, -2.535]}><boxGeometry args={[0.04, 0.7, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>)}
      {/* atomic wallpaper inside, above a chrome dado rail */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 4.094, 0, 0]} rotation={[0, -s * Math.PI / 2, 0]}>
          <mesh position={[0, 1.6, 0]}><planeGeometry args={[5.6, 3.2]} /><meshStandardMaterial map={paper} roughness={0.92} /></mesh>
          <mesh position={[0, 0.5, 0.004]}><planeGeometry args={[5.6, 1.0]} /><meshStandardMaterial color={P.mintDeep} roughness={0.7} /></mesh>
          <mesh position={[0, 1.02, 0.012]}><boxGeometry args={[5.6, 0.05, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
        </group>
      ))}
      {/* the lab's lamp, and a warm wash low on the back wall */}
      <Pendant position={[2.9, 3.3, -0.2]} drop={0.6} offset={2.3} intensity={1.7} distance={8} shade={P.mintDeep} />
      <Lamp position={[1.2, 0.5, -2.2]} offset={2.8} intensity={0.7} distance={5} size={0.001} />
    </group>
  );
}

/** The counter, its stools and lamps, and what hung on the walls before the hall was rebuilt. */
function FirstFurniture() {
  const [postcard, emblem] = useTexture(['/art/postcard.webp', '/art/emblem.webp']);
  useLayoutEffect(() => {
    for (const t of [postcard, emblem]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; }
  }, [postcard, emblem]);
  const quilt = useMat('quilt');
  return (
    <group>
      {/* a framed postcard from the road, by the television */}
      <group position={[-4.07, 2.2, 1.75]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.012]}><boxGeometry args={[1.0, 0.78, 0.03]} /><meshStandardMaterial color={P.brass} metalness={0.8} roughness={0.4} /></mesh>
        <mesh position={[0, 0, 0.006]}><planeGeometry args={[0.92, 0.694]} /><meshStandardMaterial map={postcard} roughness={0.8} emissive="#ffffff" emissiveMap={postcard} emissiveIntensity={0.1} /></mesh>
      </group>
      {/* portholes on the left wall */}
      {[-1.2, 0.6].map((z) => (
        <group key={z} position={[-4.075, 2.1, z]} rotation={[0, Math.PI / 2, 0]}>
          <mesh><torusGeometry args={[0.36, 0.06, 10, 28]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh><circleGeometry args={[0.34, 24]} /><meshStandardMaterial color="#3a2420" emissive={P.lamp} emissiveIntensity={0.25} metalness={0.3} roughness={0.2} /></mesh>
        </group>
      ))}
      {/* counter with chrome trim */}
      <group position={[-1.0, 0, 0.8]}>
        {/* quilted stainless steel, the way a diner counter is skinned */}
        <TiledBox castShadow position={[0, 0.5, 0]} size={[4.4, 1.0, 0.7]} tile={0.8}><meshStandardMaterial map={quilt} bumpMap={quilt} bumpScale={0.8} color="#f3ebdc" roughness={0.42} metalness={0.55} /></TiledBox>
        <mesh position={[0, 0.5, 0.36]}><boxGeometry args={[4.4, 0.35, 0.02]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
        {/* laminate top with a chrome edge: bare chrome under the pendants blew out into one white hotspot */}
        <mesh position={[0, 1.03, 0]}><boxGeometry args={[4.6, 0.06, 0.9]} /><meshStandardMaterial color="#d6bd94" roughness={0.7} metalness={0} /></mesh>
        <mesh position={[0, 1.03, 0.455]}><boxGeometry args={[4.62, 0.07, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[0, 0.2, 0.36]}><boxGeometry args={[4.4, 0.05, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* the house emblem on the front of the counter */}
        <mesh position={[1.55, 0.56, 0.375]}><circleGeometry args={[0.27, 40]} /><meshStandardMaterial map={emblem} transparent roughness={0.6} emissive="#ffffff" emissiveMap={emblem} emissiveIntensity={0.12} /></mesh>
      </group>
      <Stool x={-2.4} />
      <Stool x={-1.3} />
      <Stool x={-0.2} />
      {/* shelf with pizza boxes on the back wall */}
      <mesh position={[-0.2, 1.9, -2.45]}><boxGeometry args={[1.8, 0.05, 0.4]} /><meshStandardMaterial {...chrome} /></mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[-0.5 + i * 0.4 * (i === 2 ? 1.6 : 1), 1.98 + (i === 1 ? 0.1 : 0), -2.45]} rotation={[0, i * 0.2, 0]}>
          <boxGeometry args={[0.42, 0.1, 0.42]} />
          <meshStandardMaterial color={i === 1 ? P.tomato : '#caa36d'} roughness={0.8} />
        </mesh>
      ))}
      {/* starbursts on the walls */}
      <Starburst position={[-2.8, 2.5, -2.58]} />
      <Starburst position={[-3.6, 1.9, -2.58]} scale={0.6} color={P.tomato} />
      {/* pendant lamps over the counter */}
      <Pendant position={[-2.5, 3.42, 0.9]} drop={0.75} offset={1.4} intensity={1.9} distance={9} />
      <Pendant position={[-1.0, 3.42, 0.9]} drop={0.75} offset={1.65} intensity={1.9} distance={9} shade={P.mustard} />
      <Pendant position={[0.5, 3.42, 0.9]} drop={0.75} offset={1.9} intensity={1.9} distance={9} />
      {/* a wall sconce by the reactor */}
      <Lamp position={[-3.9, 2.55, -1.9]} offset={2.6} intensity={1.0} distance={6} size={0.06} />
    </group>
  );
}

/** The haze under the pendants, and round the walls and the roof as they were first built: the rebuilt ones are in ./front. */
export function Building() {
  return (
    <group>
      {!NEW_CORNER && <><FirstRoom /><FirstFurniture /><FirstWalls /></>}
      <LightCones cones={PENDANT_CONES} offset={1.9} strength={0.2} />
    </group>
  );
}

function FirstWalls() {
  // generated material sheets: enamel wall panels and the standing-seam roof
  const wall = useMat('mint');
  const roofT = useMat('roof');
  const finT = useMat('mustard');
  const rustT = useMemo(() => rust(), []);
  const enamel = <meshStandardMaterial map={wall} bumpMap={wall} bumpScale={0.6} roughness={0.5} metalness={0.1} shadowSide={SHADE} />;

  return (
    <group>
      {/* the slab stops a hair under the tiles: level with them, the two fought for the same depth */}
      <mesh position={[0, -0.056, 0]}><boxGeometry args={[9.2, 0.12, 6.2]} /><meshStandardMaterial color="#5a4a42" roughness={0.9} /></mesh>
      {/* side walls */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (4.2 + OUT), 1.6, 0]}>
          <TiledBox receiveShadow size={[0.2, 3.2, 5.6]} tile={1.6}>{enamel}</TiledBox>
          {NEW_CORNER && <group position={[0, -1.6, 0]}><Gable>{enamel}</Gable></group>}
          {/* a chrome cap closes the end of the wall that faces the street */}
          <mesh position={[-s * OUT, CAP / 2 - 1.6, 2.81]}><boxGeometry args={[0.24 + OUT * 2, CAP, 0.04]} /><meshStandardMaterial {...chrome} /></mesh>
        </group>
      ))}
      {/* the boomerang roof: a slab swept up toward the street */}
      <group position={[0, 3.55, 0.4]} rotation={[-0.16, 0, 0]}>
        <TiledBox castShadow position={[0, 0, EAVE / 2]} size={[10.4, 0.22, 7.2 - EAVE]} tile={[1.3, 2.4]}><meshStandardMaterial map={roofT} bumpMap={roofT} bumpScale={0.8} color="#c9b3ab" roughness={0.6} metalness={0.15} shadowSide={SHADE} /></TiledBox>
        <mesh position={[0, 0, 3.62]}><boxGeometry args={[10.5, 0.3, 0.08]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[0, 0.1, 3.4]}><boxGeometry args={[10.4, 0.04, 0.5]} /><meshStandardMaterial color={P.cream} roughness={0.7} /></mesh>
        <mesh position={[-5.2, 0, EAVE / 2]}><boxGeometry args={[0.08, 0.3, 7.2 - EAVE]} /><meshStandardMaterial {...chrome} /></mesh>
        <mesh position={[5.2, 0, EAVE / 2]}><boxGeometry args={[0.08, 0.3, 7.2 - EAVE]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* festoons of bare bulbs under the front edge */}
        {[-5.1, -1.7, 1.7].map((x, i) => (
          <StringLights key={x} from={[x, -0.2, 3.68]} to={[x + 3.4, -0.2, 3.68]} count={11} sag={0.28} offset={1.8 + i * 0.25} />
        ))}
      </group>
      {/* the upswept fin on the right, a Googie trademark */}
      <group position={[4.9, 3.9, -1.5]} rotation={[0, 0, 0.55]}>
        <TiledBox size={[0.12, 2.6, 1.6]} tile={[1.6, 1.3]}><meshStandardMaterial map={finT} bumpMap={finT} bumpScale={0.6} roughness={0.5} metalness={0.1} /></TiledBox>
        <mesh position={[0, 1.3, 0]}><boxGeometry args={[0.16, 0.1, 1.6]} /><meshStandardMaterial {...chrome} /></mesh>
      </group>
      {/* front columns */}
      {[-4.0, 4.0].map((x) => (
        <group key={x} position={[x, 0, 2.9]} rotation={[0.12, 0, 0]}>
          <mesh position={[0, 1.9, 0]}><cylinderGeometry args={[0.09, 0.11, 3.9, 12]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.25, 0.28, 0.08, 14]} /><meshStandardMaterial map={rustT} /></mesh>
        </group>
      ))}
    </group>
  );
}
