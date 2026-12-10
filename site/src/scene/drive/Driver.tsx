import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../../state/store';
import { stamp } from '../../loyalty/card';
import { LOT_R, ROAD, roadDist } from '../terrain';
import { blob } from '../walk/Walker';
import { useLook } from '../walk/useLook';
import { carGap, clearance, floorY, walker } from '../walk/walk';
import { TOP, car, drive } from './drive';

const PUFFS = 40;
const want = new THREE.Vector3(), eye = new THREE.Vector3(), last = new THREE.Vector3();
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A streak of fire on the ground: bright at the head, torn at the edges, gone at the tail. */
function flameTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255,90,20,0)');
  g.addColorStop(0.55, 'rgba(255,120,30,0.55)');
  g.addColorStop(0.9, 'rgba(255,200,90,0.95)');
  g.addColorStop(1, 'rgba(255,240,190,1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 32);
  ctx.globalCompositeOperation = 'destination-in';
  const v = ctx.createLinearGradient(0, 0, 0, 32);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(0.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 256, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * At the wheel: runs the car from the keys or the touch stick and flies the chase camera.
 * It also keeps watch while the courier is on foot, to offer the car when it is in reach,
 * and draws what driving leaves behind: dust off the sand, and two trails of fire at 88.
 */
export function Driver() {
  const camera = useThree((s) => s.camera);
  const out = useStore((s) => s.walk && s.phase === 'scene' && !s.zone && !s.admin);
  const active = useStore((s) => s.driving) && out;
  const reduced = useStore((s) => s.reducedMotion);
  const blend = useRef(0);
  const near = useRef(false);
  const walked = useRef(0);
  const dust = useRef<THREE.Points>(null);
  const fire = useRef<THREE.Group>(null);
  const next = useRef(0);
  const soft = useMemo(() => blob(), []);
  const flame = useMemo(() => flameTexture(), []);
  // every puff: where it is, how old, how long it lasts
  const puffs = useMemo(() => ({ pos: new Float32Array(PUFFS * 3), col: new Float32Array(PUFFS * 4), age: new Float32Array(PUFFS).fill(9), vel: new Float32Array(PUFFS * 3) }), []);

  useLook(active);
  useEffect(() => { blend.current = 0; last.copy(walker.pos); }, [active]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const s = useStore.getState();

    // on foot: is the car in reach? and the first stamp is for walking a little
    if (out && !s.driving) {
      const p = walker.pos;
      const can = s.game.status === 'idle' && carGap(p.x, p.z) < 0.95;
      if (can !== near.current) { near.current = can; useStore.setState({ nearCar: can }); }
      walked.current += Math.min(1, last.distanceTo(p));
      last.copy(p);
      if (walked.current > 12) stamp('walk');
    } else if (near.current) { near.current = false; useStore.setState({ nearCar: false }); }

    if (active) {
      drive(dt);
      // the camera: behind and above. Left alone, it swings round to follow the nose.
      const behind = Math.atan2(-Math.cos(car.heading), Math.sin(car.heading));
      if (performance.now() / 1000 - walker.dragged > 1.4 && Math.abs(car.speed) > 0.4) {
        const to = car.speed < -0.4 ? behind + Math.PI : behind;
        walker.yaw += turn(walker.yaw, to) * (1 - Math.exp(-dt * 2.6));
      }
      const pitch = Math.max(0.16, walker.pitch), dist = walker.dist + 2.2 + Math.abs(car.speed) * 0.12;
      eye.set(car.x, car.y + 1.5, car.z);
      want.set(Math.sin(walker.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(walker.yaw) * Math.cos(pitch)).multiplyScalar(dist).add(eye);
      want.lerpVectors(eye, want, clearance(eye, want));
      want.y = Math.max(want.y, floorY(want.x, want.z) + 0.5);
      blend.current = Math.min(1, blend.current + dt / 1.1);
      const ease = 1 - Math.exp(-dt * (2.5 + 9 * blend.current));
      camera.position.lerp(want, ease);
      walker.look.lerp(eye, ease);
      camera.lookAt(walker.look);
    }

    // dust: a puff off each rear wheel while the car is moving over sand
    const d = dust.current;
    if (d) {
      const onSand = Math.hypot(car.x, car.z) > LOT_R && roadDist(car.x, car.z) > ROAD.half;
      const pace = Math.abs(car.speed) / TOP.paved;
      next.current -= dt;
      if (active && !reduced && pace > 0.12 && next.current <= 0) {
        next.current = (onSand ? 0.035 : 0.14) / (0.4 + pace);
        let i = 0;
        for (let j = 1; j < PUFFS; j++) if (puffs.age[j] > puffs.age[i]) i = j;
        const fx = Math.cos(car.heading), fz = -Math.sin(car.heading), side = Math.random() < 0.5 ? 1 : -1;
        puffs.pos.set([car.x - fx * 1.5 + fz * side * 0.7, car.y + 0.2, car.z - fz * 1.5 - fx * side * 0.7], i * 3);
        puffs.vel.set([-fx * car.speed * 0.12 + (Math.random() - 0.5) * 0.6, 0.5 + Math.random() * 0.7, -fz * car.speed * 0.12 + (Math.random() - 0.5) * 0.6], i * 3);
        puffs.age[i] = 0;
        puffs.col[i * 4 + 3] = onSand ? 0.5 : 0.16;
      }
      let live = false;
      for (let i = 0; i < PUFFS; i++) {
        const a = (puffs.age[i] += dt);
        if (a > 1.6) { puffs.col[i * 4 + 3] = 0; continue; }
        live = true;
        for (let c = 0; c < 3; c++) puffs.pos[i * 3 + c] += puffs.vel[i * 3 + c] * dt;
        puffs.col[i * 4 + 3] *= Math.exp(-dt * 2.2);
      }
      d.visible = live;
      if (live) {
        d.geometry.attributes.position.needsUpdate = true;
        d.geometry.attributes.color.needsUpdate = true;
      }
    }

    // the two trails left at eighty-eight, burning down
    const f = fire.current;
    if (f) {
      f.visible = car.fire >= 0 && car.fire < 6;
      if (f.visible) {
        f.position.set(car.fireX, floorY(car.fireX, car.fireZ) + 0.05, car.fireZ);
        f.rotation.y = car.fireHeading;
        const k = Math.max(0, 1 - car.fire / 6);
        for (const m of f.children as THREE.Mesh[]) (m.material as THREE.MeshBasicMaterial).opacity = k * (0.75 + 0.25 * Math.sin(performance.now() / 38 + m.position.z * 9));
      }
    }
  });

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    for (let i = 0; i < PUFFS; i++) puffs.col.set([0.86, 0.7, 0.52, 0], i * 4);
    g.setAttribute('position', new THREE.BufferAttribute(puffs.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(puffs.col, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80);
    return g;
  }, [puffs]);

  return (
    <>
      <points ref={dust} geometry={geo} visible={false} renderOrder={4}>
        <pointsMaterial map={soft} size={1.5} sizeAttenuation vertexColors transparent depthWrite={false} />
      </points>
      {/* laid along the car's x: the head of each trail is where the wheels were */}
      <group ref={fire} visible={false}>
        {[0.7, -0.7].map((z) => (
          <mesh key={z} position={[-4.5, 0, z]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={4}>
            <planeGeometry args={[9, 0.5]} />
            <meshBasicMaterial map={flame} color="#ffffff" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}
