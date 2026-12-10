import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { TiledBox, useSheet } from '../materials';
import { SPEED, clearance, floorY, indoors, input, nearZone, resolve, walker } from './walk';

const WALK = SPEED.walk, RUN = SPEED.run, JUMP = 4.4, GRAVITY = 13;
const MIN_PITCH = 0.06, MAX_PITCH = 1.15, MIN_DIST = 2.4, MAX_DIST = 10;

// scratch vectors for the one courier there is
const want = new THREE.Vector3(), eye = new THREE.Vector3();

/** The shortest way round from one angle to another. */
const turn = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** A soft round shadow for phones, where the sun's shadow map is not redrawn as the courier moves. */
function blob() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/**
 * The courier: an atomic-age delivery rider in a jumpsuit and a bubble helmet, pizza bag on
 * the back. Built facing +z; the limbs hang from pivots so the walk cycle is four rotations.
 */
function Courier({ legL, legR, armL, armR, body }: Record<'legL' | 'legR' | 'armL' | 'armR' | 'body', React.RefObject<THREE.Group | null>>) {
  const emblem = useTexture('/art/emblem.webp');
  const cloth = useSheet('cloth', 3, 2), bag = useSheet('bag', 1, 1, false);
  const suit = { color: P.tomato, roughness: 0.72, map: cloth, bumpMap: cloth, bumpScale: 1 };
  const trim = { color: P.cream, roughness: 0.5 };
  const limb = (ref: React.RefObject<THREE.Group | null>, x: number) => (
    <group ref={ref} position={[x, 0.86, 0]}>
      <mesh castShadow position={[0, -0.36, 0]}><capsuleGeometry args={[0.088, 0.5, 6, 12]} /><meshStandardMaterial {...suit} /></mesh>
      <mesh castShadow position={[0, -0.78, 0.045]}><boxGeometry args={[0.16, 0.13, 0.29]} /><meshStandardMaterial {...trim} /></mesh>
    </group>
  );
  const arm = (ref: React.RefObject<THREE.Group | null>, x: number) => (
    <group ref={ref} position={[x, 1.4, 0]} rotation={[0, 0, x > 0 ? 0.1 : -0.1]}>
      <mesh castShadow position={[0, -0.25, 0]}><capsuleGeometry args={[0.066, 0.36, 6, 10]} /><meshStandardMaterial {...suit} /></mesh>
      <mesh castShadow position={[0, -0.54, 0]}><sphereGeometry args={[0.082, 12, 10]} /><meshStandardMaterial {...trim} /></mesh>
    </group>
  );
  return (
    <group ref={body}>
      {limb(legL, 0.115)}
      {limb(legR, -0.115)}
      {/* jumpsuit, belt and buckle, the house emblem on the chest */}
      <mesh castShadow position={[0, 1.17, 0]}><capsuleGeometry args={[0.2, 0.34, 8, 16]} /><meshStandardMaterial {...suit} /></mesh>
      <mesh position={[0, 0.93, 0]}><cylinderGeometry args={[0.205, 0.205, 0.07, 18]} /><meshStandardMaterial {...trim} /></mesh>
      <mesh position={[0, 0.93, 0.2]}><boxGeometry args={[0.09, 0.075, 0.03]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 1.3, 0.202]}><circleGeometry args={[0.075, 24]} /><meshStandardMaterial map={emblem} transparent roughness={0.6} /></mesh>
      {arm(armL, 0.28)}
      {arm(armR, -0.28)}
      {/* helmet: cream enamel, a dark visor that mirrors the sky, a racing stripe, an aerial with a bulb */}
      <mesh position={[0, 1.5, 0]}><cylinderGeometry args={[0.1, 0.13, 0.1, 14]} /><meshStandardMaterial {...trim} /></mesh>
      <mesh castShadow position={[0, 1.7, 0]}><sphereGeometry args={[0.215, 26, 20]} /><meshPhysicalMaterial color={P.cream} roughness={0.3} clearcoat={1} clearcoatRoughness={0.15} /></mesh>
      <mesh position={[0, 1.7, 0]}><sphereGeometry args={[0.2185, 28, 12, Math.PI / 2 - 1.15, 2.3, 1.0, 0.66]} /><meshStandardMaterial color="#17110e" metalness={0.95} roughness={0.08} /></mesh>
      <mesh position={[0, 1.7, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.2165, 0.013, 6, 30, Math.PI]} /><meshStandardMaterial color={P.tomato} roughness={0.5} /></mesh>
      <mesh position={[0.13, 1.93, -0.04]} rotation={[0, 0, -0.25]}><cylinderGeometry args={[0.005, 0.007, 0.2, 6]} /><meshStandardMaterial color={P.chrome} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0.157, 2.03, -0.04]}><sphereGeometry args={[0.026, 10, 8]} /><meshStandardMaterial color={P.lampHot} emissive={P.lamp} emissiveIntensity={2.2} toneMapped={false} /></mesh>
      {/* the insulated pizza bag */}
      <TiledBox castShadow position={[0, 1.2, -0.3]} size={[0.4, 0.4, 0.2]} tile={0.4}><meshStandardMaterial map={bag} bumpMap={bag} bumpScale={1.2} roughness={0.6} /></TiledBox>
      <mesh position={[0, 1.2, -0.402]} rotation={[0, Math.PI, 0]}><circleGeometry args={[0.13, 28]} /><meshStandardMaterial map={emblem} transparent roughness={0.6} /></mesh>
      <mesh position={[0, 1.405, -0.3]}><boxGeometry args={[0.41, 0.02, 0.21]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
    </group>
  );
}

/**
 * Walk mode: moves the courier from the keys or the touch stick, keeps it out of the furniture,
 * and flies the camera behind it. Dragging on the scene turns the camera; the wheel or a pinch
 * moves it in and out. While a zone is open the courier steps out of the shot.
 */
export function Walker() {
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  const mobile = useStore((s) => s.mobile);
  const active = useStore((s) => s.walk && s.phase === 'scene' && !s.zone && !s.admin);
  const root = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null), legR = useRef<THREE.Group>(null), armL = useRef<THREE.Group>(null), armR = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null);
  const shade = useRef<THREE.Mesh>(null);
  const stride = useRef(0);
  const speed = useRef(0);
  const vy = useRef(0);
  const air = useRef(0);
  const blend = useRef(0);
  const dragged = useRef(-10);
  const near = useRef<string | null>(null);
  const soft = useMemo(() => (mobile ? blob() : null), [mobile]);

  // every time the courier comes on: ease the camera in, and have the sun enrol it as a caster
  useEffect(() => {
    blend.current = 0;
    walker.remark = true;
    if (!active) { input.keys.clear(); input.jx = input.jy = 0; useStore.setState({ near: null }); near.current = null; }
  }, [active]);

  // drag to look, wheel or pinch to move the camera in and out
  useEffect(() => {
    if (!active) return;
    const touches = new Map<number, [number, number]>();
    let spread = 0;
    const down = (e: PointerEvent) => { touches.set(e.pointerId, [e.clientX, e.clientY]); spread = 0; };
    const up = (e: PointerEvent) => { touches.delete(e.pointerId); spread = 0; };
    const move = (e: PointerEvent) => {
      const last = touches.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (spread) walker.dist = THREE.MathUtils.clamp(walker.dist * (spread / d), MIN_DIST, MAX_DIST);
        spread = d;
        return;
      }
      walker.yaw -= dx * 0.0052;
      walker.pitch = THREE.MathUtils.clamp(walker.pitch + dy * 0.004, MIN_PITCH, MAX_PITCH);
      dragged.current = performance.now() / 1000;
    };
    const wheel = (e: WheelEvent) => { walker.dist = THREE.MathUtils.clamp(walker.dist * (1 + Math.sign(e.deltaY) * 0.1), MIN_DIST, MAX_DIST); };
    dom.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    dom.addEventListener('wheel', wheel, { passive: true });
    return () => {
      dom.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      dom.removeEventListener('wheel', wheel);
    };
  }, [active, dom]);

  useFrame((_, delta) => {
    const g = root.current;
    if (!g) return;
    // coming on or going off, the shadow map has to be drawn again: with the courier in it, or without
    if (g.visible !== active) { g.visible = active; walker.dirty = true; }
    if (!active) return;
    const dt = Math.min(delta, 0.05);
    const k = input.keys;

    // what is being asked for, in the camera's frame: x to its right, y away from it
    let ix = input.jx + (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    let iy = input.jy + (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const mag = Math.hypot(ix, iy);
    if (mag > 1) { ix /= mag; iy /= mag; }
    const push = Math.min(1, mag);
    const stick = input.jx !== 0 || input.jy !== 0;
    let top = k.has('ShiftLeft') || k.has('ShiftRight') || (stick && walker.sprint) ? RUN : WALK * (stick ? 1.25 : 1);
    if (walker.stun > 0) { walker.stun -= dt; top *= 0.28; }
    speed.current += (push * top - speed.current) * (1 - Math.exp(-dt * 10));

    const p = walker.pos;
    const before = eye.copy(p);
    if (push > 0.05) {
      const sin = Math.sin(walker.yaw), cos = Math.cos(walker.yaw);
      const wx = ix * cos - iy * sin, wz = -ix * sin - iy * cos;
      const aim = Math.atan2(wx, wz);
      walker.heading += turn(walker.heading, aim) * (1 - Math.exp(-dt * 12));
      p.x += (wx / push) * speed.current * dt;
      p.z += (wz / push) * speed.current * dt;
      // with no hand on the camera it swings round behind the courier, unless it is walking toward us
      const behind = turn(walker.yaw, walker.heading + Math.PI);
      if (performance.now() / 1000 - dragged.current > 1.2 && Math.abs(behind) < 2.2) walker.yaw += behind * (1 - Math.exp(-dt * 0.9));
    }

    resolve(p);

    // up and down: a hop on the space bar, otherwise follow the ground
    const floor = floorY(p.x, p.z);
    if (input.jump && air.current === 0) { vy.current = JUMP; air.current = 1e-4; }
    input.jump = false;
    if (air.current > 0) {
      vy.current -= GRAVITY * dt;
      air.current += vy.current * dt;
      if (air.current <= 0) { air.current = 0; vy.current = 0; }
    }
    p.y += (floor - p.y) * (1 - Math.exp(-dt * 14));
    walker.air = air.current;
    const moving = before.distanceToSquared(p) > 1e-7 || air.current > 0;

    // the walk cycle
    stride.current += speed.current * dt * 2.9;
    const amp = Math.min(1, speed.current / WALK) * (air.current > 0 ? 0.35 : 1);
    const sw = Math.sin(stride.current) * 0.62 * amp;
    if (legL.current) legL.current.rotation.x = -sw;
    if (legR.current) legR.current.rotation.x = sw;
    if (armL.current) armL.current.rotation.x = sw * 0.8;
    if (armR.current) armR.current.rotation.x = -sw * 0.8;
    if (body.current) {
      // a bob on every step, and a slow breath when standing
      body.current.position.y = Math.abs(Math.cos(stride.current)) * 0.045 * amp - 0.02 * amp + Math.sin(performance.now() / 620) * 0.008 * (1 - amp);
      body.current.rotation.x = Math.min(0.2, speed.current * 0.028);
      // tripped: a wobble from side to side
      body.current.rotation.z = walker.stun > 0 ? Math.sin(performance.now() / 45) * 0.16 : 0;
    }
    g.position.set(p.x, p.y + air.current, p.z);
    g.rotation.y = walker.heading;
    if (shade.current) {
      shade.current.position.set(p.x, p.y + 0.025, p.z);
      (shade.current.material as THREE.MeshBasicMaterial).opacity = 0.5 / (1 + air.current * 1.5);
    }
    if (moving) walker.dirty = true;

    // which zone is within reach
    const nz = nearZone(p.x, p.z);
    if (nz !== near.current) { near.current = nz; useStore.setState({ near: nz }); }

    // the camera: behind and above, pulled in under the roof and wherever a wall is in the way
    const inside = indoors(p.x, p.z);
    const dist = inside ? Math.min(walker.dist, 3.4) : walker.dist;
    const pitch = inside ? Math.min(walker.pitch, 0.5) : walker.pitch;
    eye.set(p.x, p.y + 1.45 + air.current * 0.5, p.z);
    want.set(Math.sin(walker.yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(walker.yaw) * Math.cos(pitch)).multiplyScalar(dist).add(eye);
    want.lerpVectors(eye, want, clearance(eye, want));
    want.y = Math.max(want.y, floorY(want.x, want.z) + 0.35);
    blend.current = Math.min(1, blend.current + dt / 1.1);
    const ease = 1 - Math.exp(-dt * (2.5 + 11 * blend.current));
    camera.position.lerp(want, ease);
    walker.look.lerp(eye, ease);
    camera.lookAt(walker.look);
  });

  return (
    <>
      <group ref={root} visible={false} userData={{ noCast: mobile }} scale={0.96}>
        <Courier legL={legL} legR={legR} armL={armL} armR={armR} body={body} />
      </group>
      {soft && (
        <mesh ref={shade} rotation={[-Math.PI / 2, 0, 0]} visible={active} renderOrder={2}>
          <planeGeometry args={[1.1, 1.1]} />
          <meshBasicMaterial map={soft} color="#2a120a" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}
