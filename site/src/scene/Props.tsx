import { useMemo } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../lib/palette';
import { highwayShield, rust, textPlate } from '../lib/textures';
import { TiledBox, useMat, usePicture, useSheet } from './materials';
import { rng } from './terrain';

/** A 55-gallon drum: two rolled hoops, a rim, a recessed lid. */
function Drum({ position, color, turn = 0, tilt = 0, worn }: { position: [number, number, number]; color: string; turn?: number; tilt?: number; worn?: THREE.Texture }) {
  const shell = useMemo(() => {
    const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.29, 0.29, 0.88, 22, 1, true).translate(0, 0.44, 0)];
    for (const y of [0.03, 0.3, 0.58, 0.85]) parts.push(new THREE.TorusGeometry(0.29, 0.018, 6, 22).rotateX(Math.PI / 2).translate(0, y, 0));
    return mergeGeometries(parts)!;
  }, []);
  return (
    <group position={position} rotation={[tilt, turn, 0]}>
      <mesh geometry={shell}><meshStandardMaterial color={color} map={worn} roughness={0.7} metalness={0.35} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.84, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.285, 22]} /><meshStandardMaterial color={color} map={worn} roughness={0.8} metalness={0.3} /></mesh>
      <mesh position={[0.14, 0.85, 0.05]}><cylinderGeometry args={[0.035, 0.035, 0.03, 10]} /><meshStandardMaterial color="#2b2623" roughness={0.6} metalness={0.6} /></mesh>
    </group>
  );
}

/** Bald tyres, stacked and leaning: every desert lot has a pile. */
function Tyres({ position }: { position: [number, number, number] }) {
  const tread = useSheet('tread', 5, 2);
  const geo = useMemo(() => {
    const tyre = () => new THREE.TorusGeometry(0.27, 0.115, 10, 22).rotateX(Math.PI / 2);
    return mergeGeometries([
      tyre().translate(0, 0.115, 0),
      tyre().translate(0.04, 0.345, -0.03),
      tyre().translate(-0.03, 0.575, 0.02),
      // one propped against the stack
      new THREE.TorusGeometry(0.27, 0.115, 10, 22).rotateY(0.5).rotateZ(0.32).translate(0.62, 0.36, 0.1),
    ])!;
  }, []);
  return <mesh geometry={geo} position={position}><meshStandardMaterial color="#8a8683" map={tread} bumpMap={tread} bumpScale={2} roughness={0.95} /></mesh>;
}

/** Slatted shipping crates with a stencil on the front one. */
function Crates({ position, turn = 0 }: { position: [number, number, number]; turn?: number }) {
  const wood = useMat('walnut');
  const stencil = useMemo(() => textPlate('ATOMIC\nTOMATOES', { bg: '#b98a55', fg: '#5a2516', font: 'bold 58px Righteous, sans-serif', w: 384, h: 192 }), []);
  const mat = <meshStandardMaterial map={wood} color="#d9b58a" roughness={0.9} />;
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <TiledBox position={[0, 0.36, 0]} size={[0.8, 0.72, 0.8]} tile={0.8}>{mat}</TiledBox>
      <TiledBox position={[0.92, 0.28, 0.12]} rotation={[0, 0.3, 0]} size={[0.62, 0.56, 0.62]} tile={0.7}>{mat}</TiledBox>
      <TiledBox position={[0.06, 0.98, -0.04]} rotation={[0, -0.25, 0]} size={[0.56, 0.5, 0.56]} tile={0.7}>{mat}</TiledBox>
      <mesh position={[0, 0.36, 0.404]}><planeGeometry args={[0.6, 0.3]} /><meshStandardMaterial map={stencil} roughness={0.95} /></mesh>
      {/* corner battens on the big crate */}
      {[-1, 1].map((s) => <mesh key={s} position={[s * 0.37, 0.36, 0.405]}><boxGeometry args={[0.07, 0.72, 0.02]} /><meshStandardMaterial color="#6d4a2c" roughness={1} /></mesh>)}
    </group>
  );
}

/** Where the ranch fence runs: along the back-left rim of the lot. */
const FENCE_FROM: [number, number] = [-13.6, 3.2];
const FENCE_TO: [number, number] = [-9.4, -10.6];
const FENCE_POSTS = 8;

/** A weathered post-and-wire fence, the posts each leaning their own way. Two draw calls. */
function Fence() {
  const pole = useMat('pole', 1, 1);
  const [posts, wires] = useMemo(() => {
    const rand = rng(91);
    const tops: THREE.Vector3[] = [];
    const p: THREE.BufferGeometry[] = [];
    for (let i = 0; i < FENCE_POSTS; i++) {
      const t = i / (FENCE_POSTS - 1);
      const x = FENCE_FROM[0] + (FENCE_TO[0] - FENCE_FROM[0]) * t + (rand() - 0.5) * 0.2;
      const z = FENCE_FROM[1] + (FENCE_TO[1] - FENCE_FROM[1]) * t + (rand() - 0.5) * 0.2;
      const h = 1.05 + rand() * 0.25;
      const lx = (rand() - 0.5) * 0.22, lz = (rand() - 0.5) * 0.22;
      const g = new THREE.CylinderGeometry(0.05, 0.065, h, 7).translate(0, h / 2, 0).rotateX(lz).rotateZ(-lx).translate(x, -0.04, z);
      p.push(g);
      tops.push(new THREE.Vector3(x + Math.sin(lx) * h, h, z + Math.sin(lz) * h));
    }
    const w: THREE.BufferGeometry[] = [];
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), q = new THREE.Quaternion();
    for (let i = 0; i < tops.length - 1; i++) {
      for (const k of [0.86, 0.5]) {
        const a = tops[i].clone().multiply(new THREE.Vector3(1, k, 1)), b = tops[i + 1].clone().multiply(new THREE.Vector3(1, k, 1));
        dir.subVectors(b, a);
        const len = dir.length();
        const g = new THREE.CylinderGeometry(0.008, 0.008, len, 4);
        g.applyQuaternion(q.setFromUnitVectors(up, dir.normalize()));
        g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
        w.push(g);
      }
    }
    return [mergeGeometries(p)!, mergeGeometries(w)!];
  }, []);
  return (
    <group>
      <mesh geometry={posts}><meshStandardMaterial map={pole} bumpMap={pole} bumpScale={1.5} roughness={0.95} /></mesh>
      <mesh geometry={wires}><meshStandardMaterial color="#3b302a" roughness={0.6} metalness={0.7} /></mesh>
    </group>
  );
}

/** The highway shield on its post, where the driveway leaves the road. */
function Shield({ position, turn = 0 }: { position: [number, number, number]; turn?: number }) {
  const face = useMemo(() => highwayShield('ROUTE', '66'), []);
  const rustT = useMemo(() => rust('#6b3a1e'), []);
  return (
    <group position={position} rotation={[0, turn, 0.03]}>
      <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.04, 0.05, 2.3, 8]} /><meshStandardMaterial map={rustT} roughness={0.9} /></mesh>
      <mesh position={[0, 2.05, 0.045]}><planeGeometry args={[0.86, 0.86]} /><meshStandardMaterial map={face} alphaTest={0.5} roughness={0.6} metalness={0.2} side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/** A sandwich board out front. */
function OpenBoard({ position, turn = 0 }: { position: [number, number, number]; turn?: number }) {
  const tin = usePicture('tin');
  const face = useMemo(() => textPlate('OPEN', { bg: P.cream, fg: P.tomato, font: 'bold 150px Righteous, sans-serif', w: 512, h: 384, border: P.tomato, wear: tin.image as CanvasImageSource }), [tin]);
  return (
    <group position={position} rotation={[0, turn, 0]}>
      {[1, -1].map((s) => (
        <group key={s} position={[0, 0, s * 0.2]} rotation={[s * -0.2, 0, 0]}>
          <mesh position={[0, 0.52, 0]}><boxGeometry args={[0.74, 1.04, 0.035]} /><meshStandardMaterial color="#6d4a2c" roughness={0.9} /></mesh>
          <mesh position={[0, 0.6, s * 0.019]} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[0.66, 0.5]} /><meshStandardMaterial map={face} roughness={0.8} emissive="#ffffff" emissiveMap={face} emissiveIntensity={0.22} /></mesh>
        </group>
      ))}
    </group>
  );
}

/** Two panels on the roof, tipped toward the evening sun: the reactor has a backup. */
function Solar({ position }: { position: [number, number, number] }) {
  const cells = useSheet('solar', 0.75, 0.5, false);
  return (
    <group position={position} rotation={[-0.16, 0.25, 0.42]}>
      {[-0.56, 0.56].map((z) => (
        <group key={z} position={[0, 0.3, z]}>
          <mesh><boxGeometry args={[1.5, 0.05, 1.04]} /><meshStandardMaterial color="#8d9299" metalness={0.8} roughness={0.4} /></mesh>
          <mesh position={[0, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1.44, 0.98]} /><meshStandardMaterial map={cells} roughness={0.18} metalness={0.6} /></mesh>
        </group>
      ))}
      {[-0.5, 0.5].map((x) => <mesh key={x} position={[x, 0.12, 0]}><boxGeometry args={[0.05, 0.3, 2.0]} /><meshStandardMaterial color="#6f747a" metalness={0.7} roughness={0.5} /></mesh>)}
    </group>
  );
}

/** The clutter that makes the lot look lived in. None of it is interactive. */
export function Props() {
  const rustT = useMemo(() => rust('#8a4b2a', 'drum'), []);
  return (
    <group>
      <Drum position={[-5.75, 0, 0.3]} color="#3f8f82" turn={0.4} />
      <Drum position={[-6.45, 0, -0.1]} color={P.mustard} turn={1.9} />
      <Drum position={[-5.95, 0, -0.75]} color="#ffffff" turn={2.6} worn={rustT} />
      <Tyres position={[-7.9, 0, 1.3]} />
      <Crates position={[8.3, 0, 1.9]} turn={-0.5} />
      <Fence />
      <Shield position={[-11.2, 0, 9.6]} turn={0.5} />
      <OpenBoard position={[2.5, 0, 5.9]} turn={-0.25} />
      <Solar position={[-3.7, 3.55, -1.3]} />
    </group>
  );
}
