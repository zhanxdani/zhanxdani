import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { BEAM, beamGeometry, poolTexture } from '../fx';
import { car } from '../drive/drive';
import { traffic } from './highway';
import { day } from '../daylight';
import { ROAD, roadPoint } from '../terrain';
import { walker } from '../walk/walk';

/**
 * The highway's traffic: now and then a sedan, a pickup or a freight truck comes down the road,
 * one at most each way. They are shapes of the fifties in general, not any maker's model: a few
 * boxes and one extruded profile each, merged so that a whole vehicle is half a dozen draw calls.
 * After dark they drive on their headlamps. Nothing here casts a shadow: the sun's shadow map is
 * only drawn on demand.
 */

type Kind = 'sedan' | 'pickup' | 'truck';
type Model = {
  /** The painted bodywork, in whatever colour this one came in. */
  paint: THREE.BufferGeometry;
  /** Everything else, coloured per vertex: glass, tyres, chrome, the trailer. */
  trim: THREE.BufferGeometry;
  head: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
  beam: THREE.BufferGeometry;
  /** Where the nose is, for the pool of light ahead of it. */
  nose: number;
  speed: [number, number];
};

const tint = (g: THREE.BufferGeometry, hex: string) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed(), hex);
/** A wheel on its side of the car: a dark tyre with a pale hub cap. */
const wheel = (x: number, z: number, r = 0.34, w = 0.22) => [
  tint(new THREE.CylinderGeometry(r, r, w, 14).rotateX(Math.PI / 2).translate(x, r, z).toNonIndexed(), '#17120f'),
  tint(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.03, 10).rotateX(Math.PI / 2).translate(x, r, z).toNonIndexed(), '#b9b4aa'),
];
const lamps = (x: number, y: number, half: number, r: number) =>
  mergeGeometries([1, -1].map((s) => new THREE.SphereGeometry(r, 10, 8).scale(0.5, 1, 1).translate(x, y, s * half)))!;
/** A side view, pulled across the vehicle's width with softened edges. */
const profile = (pts: [number, number][], width: number, curves: Record<number, [number, number]> = {}) => {
  const s = new THREE.Shape();
  s.moveTo(...pts[0]);
  pts.slice(1).forEach((p, i) => (curves[i + 1] ? s.quadraticCurveTo(...curves[i + 1], ...p) : s.lineTo(...p)));
  s.closePath();
  const bevel = 0.08;
  const g = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.07, bevelOffset: -0.07, bevelSegments: 3, curveSegments: 8 });
  return g.translate(0, 0, -(width - bevel * 2) / 2);
};
const merge = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((g) => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; }))!;

function sedan(): Model {
  const W = 1.76;
  const paint = profile([[-2.3, 0.32], [-2.34, 0.78], [-1.3, 0.9], [-0.85, 1.38], [0.3, 1.4], [0.85, 0.93], [2.05, 0.86], [2.32, 0.62], [2.28, 0.32]], W, { 3: [-1.2, 1.3], 5: [0.7, 1.36], 7: [2.3, 0.86] });
  const trim = merge([
    // glass all round, a cream roof, bumpers and a strip of chrome down the side
    box(1.42, 0.36, W + 0.01, -0.22, 1.14, 0, '#1d2a33'),
    box(1.1, 0.04, W - 0.2, -0.26, 1.41, 0, '#efe3c6'),
    box(0.12, 0.14, W + 0.1, 2.3, 0.44, 0, '#c9ced3'), box(0.12, 0.14, W + 0.1, -2.33, 0.44, 0, '#c9ced3'),
    box(3.6, 0.03, W + 0.015, 0, 0.7, 0, '#c9ced3'),
    ...[1.4, -1.45].flatMap((x) => [1, -1].flatMap((s) => wheel(x, s * 0.8))),
  ]);
  return { paint, trim, head: lamps(2.3, 0.7, 0.62, 0.11), tail: lamps(-2.35, 0.72, 0.68, 0.08), beam: beamGeometry(2.3, 0.7, 0.62, 9, 1.15), nose: 2.3, speed: [13, 17] };
}

function pickup(): Model {
  const W = 1.8;
  const paint = profile([[-2.4, 0.42], [-2.42, 1.02], [-0.42, 1.02], [-0.36, 1.58], [0.62, 1.6], [1.05, 1.08], [2.2, 1.0], [2.42, 0.74], [2.38, 0.42]], W, { 5: [0.9, 1.56], 7: [2.4, 1.0] });
  const trim = merge([
    box(1.06, 0.38, W + 0.01, 0.16, 1.3, 0, '#1d2a33'),
    box(0.12, 0.16, W + 0.1, 2.4, 0.52, 0, '#c9ced3'), box(0.1, 0.14, W + 0.06, -2.42, 0.5, 0, '#3a3230'),
    // the load: a few crates and a tarpaulin roll under a rope
    box(0.8, 0.5, 0.8, -1.2, 1.27, -0.3, '#a98050'), box(0.7, 0.42, 0.7, -1.85, 1.23, 0.36, '#8f6a44'), box(0.6, 0.3, 0.6, -1.0, 1.17, 0.5, '#b58a5a'),
    tint(new THREE.CylinderGeometry(0.17, 0.17, 1.4, 10).rotateX(Math.PI / 2).translate(-2.0, 1.2, -0.05).toNonIndexed(), '#5f6b52'),
    ...[1.5, -1.5].flatMap((x) => [1, -1].flatMap((s) => wheel(x, s * 0.82, 0.38, 0.24))),
  ]);
  return { paint, trim, head: lamps(2.4, 0.86, 0.64, 0.12), tail: lamps(-2.44, 0.8, 0.74, 0.07), beam: beamGeometry(2.4, 0.86, 0.64, 9, 1.15), nose: 2.4, speed: [11, 15] };
}

function truck(): Model {
  const W = 2.1;
  // the tractor: a long hood ahead of a tall cab
  const paint = profile([[-1.1, 0.55], [-1.1, 2.3], [0.3, 2.36], [0.68, 1.74], [1.95, 1.6], [2.1, 1.3], [2.1, 0.55]], W, { 3: [0.55, 2.3], 5: [2.1, 1.58] });
  const trim = merge([
    box(0.9, 0.5, W + 0.01, -0.06, 1.96, 0, '#1d2a33'),
    box(0.14, 0.2, W + 0.14, 2.12, 0.6, 0, '#c9ced3'),
    box(0.06, 0.66, 1.1, 2.11, 1.14, 0, '#c9ced3'),
    // two exhaust stacks behind the cab
    ...[1, -1].map((s) => tint(new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8).translate(-0.98, 2.4, s * 0.9).toNonIndexed(), '#c9ced3')),
    // the trailer: ribbed aluminium, with a band of the house red, on a dark frame
    box(8.0, 2.45, 2.3, -5.6, 2.3, 0, '#d9d2c2'),
    box(8.02, 0.34, 2.32, -5.6, 1.9, 0, '#b8372e'),
    box(8.04, 0.06, 2.34, -5.6, 3.5, 0, '#a9a294'), box(8.04, 0.06, 2.34, -5.6, 1.1, 0, '#a9a294'),
    box(8.0, 0.2, 1.0, -5.6, 0.92, 0, '#2a2422'),
    ...[1.35, -0.75, -7.5, -8.6].flatMap((x) => [1, -1].flatMap((s) => wheel(x, s * 0.95, 0.46, 0.34))),
  ]);
  return { paint, trim, head: lamps(2.12, 1.14, 0.8, 0.13), tail: lamps(-9.62, 1.3, 0.9, 0.09), beam: beamGeometry(2.12, 1.14, 0.8, 10, 1.3), nose: 2.12, speed: [10, 12.5] };
}

const KINDS: Kind[] = ['sedan', 'pickup', 'truck'];
/** Paint of the period: dusty pastels and a few plain working colours. */
const PAINTS = ['#7fb3ad', '#e6d9b8', '#b9453a', '#d6a53c', '#5d7f9c', '#93a570', '#3b4a4f', '#c98f7a'];

/** The road as a line: where a vehicle `u` metres along it is, and how long it is. */
const LENGTH = (ROAD.z0 - ROAD.z1) / -ROAD.dz;
const LANE = 1.65;
/** They come into being beyond the near end and are gone past the far one, behind the painted sky. */
const FROM = -16, TO = LENGTH + 8;

const DIRS = [1, -1] as const;
type Slot = { dir: 1 | -1; on: boolean; u: number; v: number; cruise: number; wait: number; kind: number };

// the first of each comes soon after the lights are on; after that the road is mostly empty
const SLOTS: Slot[] = [
  { dir: 1, on: false, u: 0, v: 0, cruise: 0, wait: 7, kind: 0 },
  { dir: -1, on: false, u: 0, v: 0, cruise: 0, wait: 19, kind: 0 },
];
if (import.meta.env.DEV) (window as unknown as { __traffic: Slot[] }).__traffic = SLOTS;

type Livery = ReturnType<typeof makeLivery>;
const makeLivery = () => ({
  trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15 }),
  paints: [0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.3 })),
  head: new THREE.MeshBasicMaterial({ color: P.lampHot, toneMapped: false }),
  tail: new THREE.MeshBasicMaterial({ color: '#ff2a1a', toneMapped: false }),
  beam: new THREE.ShaderMaterial({ vertexShader: BEAM.vertex, fragmentShader: BEAM.fragment, uniforms: { uColor: { value: new THREE.Color(P.lampHot) }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  pool: new THREE.MeshBasicMaterial({ map: poolTexture(), color: P.lampHot, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  hot: new THREE.Color(P.lampHot), red: new THREE.Color('#ff2a1a'),
});
let made: Livery | null = null;
/** The paint and the lamps every vehicle shares, made once: the frame loop dims and lights them by the hour. */
const livery = () => (made ??= makeLivery());

export function Traffic() {
  const reduced = useStore((s) => s.reducedMotion);
  const models = useMemo<Record<Kind, Model>>(() => ({ sedan: sedan(), pickup: pickup(), truck: truck() }), []);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const mats = useMemo(() => livery(), []);
  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.1);
    const s = useStore.getState();
    const running = s.phase === 'scene' && s.powerT > 5 && !reduced;
    const dark = Math.min(1, day.night * 1.6);
    const shared = livery();
    shared.head.color.copy(shared.hot).multiplyScalar(0.5 + 2.6 * dark);
    shared.tail.color.copy(shared.red).multiplyScalar(0.35 + 1.5 * dark);
    shared.beam.uniforms.uPower.value = dark * 0.3;
    shared.pool.opacity = dark * 0.3;
    SLOTS.forEach((c, i) => {
      const g = groups.current[i];
      if (!g) return;
      if (!c.on) {
        c.wait -= running ? dt : 0;
        if (c.wait <= 0 && running) {
          // a freight truck one time in four
          const r = Math.random();
          c.kind = r < 0.25 ? 2 : r < 0.62 ? 1 : 0;
          const m = models[KINDS[c.kind]];
          c.cruise = c.v = m.speed[0] + Math.random() * (m.speed[1] - m.speed[0]);
          c.u = c.dir > 0 ? FROM : TO;
          c.on = true;
          shared.paints[i].color.set(PAINTS[Math.floor(Math.random() * PAINTS.length)]);
          g.children.forEach((k, j) => { k.visible = j === c.kind; });
        }
      }
      g.visible = c.on && !reduced;
      traffic[i].on = g.visible;
      if (!g.visible) { c.on = c.on && !reduced; return; }
      const side = -c.dir * LANE;
      // whoever is on the road gets waited for: the courier on foot, or the delivery car when it is being driven
      let go = c.cruise;
      if (s.walk) {
        const [wx, wz] = roadPoint(0, 0);
        const px = s.driving ? car.x : walker.pos.x, pz = s.driving ? car.z : walker.pos.z;
        const along = (px - wx) * ROAD.dx + (pz - wz) * ROAD.dz, across = (px - wx) * ROAD.dz - (pz - wz) * ROAD.dx;
        const here = c.u - ROAD.z0 / -ROAD.dz, ahead = (along - here) * c.dir;
        if (Math.abs(across - side) < 2.3 && ahead > 0 && ahead < 16) go = 0;
      }
      c.v += Math.sign(go - c.v) * Math.min(Math.abs(go - c.v), (go < c.v ? 16 : 5) * dt);
      c.u += c.v * c.dir * dt;
      if (c.u > TO || c.u < FROM) { c.on = false; c.wait = 9 + Math.random() * 22; g.visible = false; traffic[i].on = false; return; }
      const [x, z] = roadPoint(ROAD.z0 + c.u * ROAD.dz, side);
      // a little life in the springs
      g.position.set(x, Math.sin(clock.elapsedTime * 9 + i * 2) * 0.012 * Math.min(1, c.v / 6), z);
      traffic[i].x = x; traffic[i].z = z; traffic[i].big = c.kind === 2;
    });
  });

  return (
    <group userData={{ noCast: true }}>
      {DIRS.map((dir, i) => (
        <group key={i} ref={(g) => { groups.current[i] = g; }} visible={false} rotation={[0, Math.atan2(-ROAD.dz * dir, ROAD.dx * dir), 0]}>
          {KINDS.map((k) => {
            const m = models[k];
            return (
              <group key={k} visible={false}>
                <mesh geometry={m.paint} material={mats.paints[i]} />
                <mesh geometry={m.trim} material={mats.trim} />
                <mesh geometry={m.head} material={mats.head} />
                <mesh geometry={m.tail} material={mats.tail} />
                <mesh geometry={m.beam} material={mats.beam} renderOrder={3} />
                <mesh position={[m.nose + 5.4, 0.035, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.pool} renderOrder={2}><planeGeometry args={[12, 4.4]} /></mesh>
              </group>
            );
          })}
        </group>
      ))}
    </group>
  );
}
