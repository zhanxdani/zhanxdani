import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { BEAM, poolTexture } from '../fx';
import { car } from '../drive/drive';
import { traffic } from './highway';
import { day } from '../daylight';
import { ROAD, roadPoint } from '../terrain';
import { walker } from '../walk/walk';
import { KINDS, models } from './vehicles';

/**
 * The highway's traffic: now and then a sedan, a pickup or a freight truck comes down the road,
 * one at most each way. They are shapes of the fifties in general, not any maker's model: a few
 * boxes and one extruded profile each, merged so that a whole vehicle is half a dozen draw calls.
 * After dark they drive on their headlamps. Nothing here casts a shadow: the sun's shadow map is
 * only drawn on demand.
 */

/** Paint of the period: dusty pastels and a few plain working colours. */
const PAINTS = ['#7fb3ad', '#e6d9b8', '#b9453a', '#d6a53c', '#5d7f9c', '#93a570', '#3b4a4f', '#c98f7a'];

/** The road as a line: where a vehicle `u` metres along it is, and how long it is. */
const LENGTH = (ROAD.z0 - ROAD.z1) / -ROAD.dz;
const LANE = 1.65;
/** They come into being beyond the near end and are gone past the far one. */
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
