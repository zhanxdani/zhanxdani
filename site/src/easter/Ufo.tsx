import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { loop, play } from '../audio/sound';
import { PICKUP } from '../game/delivery';
import { stamp } from '../loyalty/card';
import { car } from '../scene/drive/drive';
import { poolTexture } from '../scene/fx';
import { NEW_CORNER } from '../scene/hall/flag';
import { floorY } from '../scene/walk/walk';

/** Seconds into the visit: -1 when nobody is calling. */
const visit = { t: -1 };
const LAMPS = 12, HOVER = 7.2;
const ARRIVE = 3.2, LIFT0 = 3.9, LIFT1 = 7.6, LEAVE = 8.5, END = 11.5;
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };
const from = new THREE.Vector3(), over = new THREE.Vector3(), away = new THREE.Vector3();

/** Calls the saucer down. It comes for a pizza, as everybody does. */
export function summonUfo() {
  const s = useStore.getState();
  if (visit.t >= 0 || s.phase !== 'scene') return;
  visit.t = 0;
  stamp('ufo');
  loop('ufo', true);
}

/** The hull in profile: a wide rim, a shallow belly, the collar the dome sits on. */
function hull() {
  const pts = [[0, -0.34], [0.5, -0.33], [0.95, -0.2], [1.75, -0.03], [1.9, 0.03], [1.72, 0.1], [0.95, 0.26], [0.62, 0.3], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(pts, 40);
}

/**
 * A secret: honk the car's horn three times running, or type "ufo", and a saucer drops in,
 * lifts a pizza up its beam and leaves. Over the car if somebody is at the wheel, otherwise
 * over the pickup spot in front of the diner.
 */
export function Ufo() {
  const root = useRef<THREE.Group>(null), ship = useRef<THREE.Group>(null), beam = useRef<THREE.Mesh>(null), pool = useRef<THREE.Mesh>(null);
  const box = useRef<THREE.Group>(null), lamps = useRef<THREE.InstancedMesh>(null), glow = useRef<THREE.PointLight>(null), spot = useRef<THREE.MeshBasicMaterial>(null);
  const geo = useMemo(() => hull(), []);
  const told = useRef(false);
  const tmp = useMemo(() => new THREE.Color(), []);

  useEffect(() => {
    const on = () => summonUfo();
    let typed = '';
    const key = (e: KeyboardEvent) => {
      if (e.key.length !== 1 || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? '')) return;
      typed = (typed + e.key.toLowerCase()).slice(-3);
      if (typed === 'ufo') { typed = ''; summonUfo(); }
    };
    window.addEventListener('zp-ufo', on);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('zp-ufo', on); window.removeEventListener('keydown', key); loop('ufo', false); };
  }, []);

  useFrame(({ clock }, delta) => {
    const g = root.current;
    if (!g) return;
    if (visit.t < 0) { g.visible = false; return; }
    const t = (visit.t += Math.min(delta, 0.05));
    if (t > END) { visit.t = -1; told.current = false; g.visible = false; loop('ufo', false); return; }
    g.visible = true;

    // over the car, wherever it is going, or over the pickup spot
    const s = useStore.getState();
    const tx = s.driving ? car.x + Math.cos(car.heading) * 1.3 : PICKUP[0], tz = s.driving ? car.z - Math.sin(car.heading) * 1.3 : PICKUP[1];
    const ground = s.driving ? car.y + 1.0 : floorY(tx, tz) + 1.05;
    over.set(tx, ground + HOVER, tz);
    from.set(tx + 34, ground + 30, tz - 48);
    away.set(tx - 40, ground + 46, tz - 60);
    const sh = ship.current!;
    if (t < ARRIVE) sh.position.lerpVectors(from, over, 1 - Math.pow(1 - t / ARRIVE, 3));
    else if (t < LEAVE) sh.position.copy(over);
    else sh.position.lerpVectors(over, away, Math.pow((t - LEAVE) / (END - LEAVE), 2.4));
    // a hover is never quite still
    const hover = t > ARRIVE && t < LEAVE ? 1 : 0;
    sh.position.y += Math.sin(clock.elapsedTime * 2.3) * 0.12 * hover;
    sh.rotation.set(Math.sin(clock.elapsedTime * 1.7) * 0.05, clock.elapsedTime * 0.9, Math.cos(clock.elapsedTime * 1.3) * 0.05 + (t > LEAVE ? 0.35 * ease((t - LEAVE) / 0.6) : 0));

    // the beam, and the pizza going up it
    const lit = ease((t - ARRIVE) / 0.6) * (1 - ease((t - LIFT1) / 0.5));
    if (beam.current) {
      beam.current.visible = lit > 0.01;
      beam.current.position.set(tx, ground + HOVER / 2 - 0.2, tz);
      (beam.current.material as THREE.MeshBasicMaterial).opacity = lit * (0.2 + 0.04 * Math.sin(clock.elapsedTime * 14));
    }
    if (pool.current) {
      pool.current.visible = lit > 0.01;
      pool.current.position.set(tx, floorY(tx, tz) + 0.06, tz);
      (pool.current.material as THREE.MeshBasicMaterial).opacity = lit * 0.55;
    }
    if (glow.current) glow.current.intensity = lit * 30;
    if (spot.current) spot.current.opacity = lit * 0.5;
    if (box.current) {
      const k = (t - LIFT0) / (LIFT1 - LIFT0);
      box.current.visible = k > 0 && k < 1;
      box.current.position.set(tx, ground + ease(k) * (HOVER - 0.5), tz);
      box.current.rotation.set(Math.sin(t * 2) * 0.2, t * 3.2, 0);
      box.current.scale.setScalar(1 - ease((k - 0.8) / 0.2) * 0.7);
    }
    if (t > LIFT1 && !told.current) {
      told.current = true;
      play('pop', 0.7);
      s.toast$('Order for Tourist Zorp: collected.', 3800);
    }
    // the rim lamps chase round
    const im = lamps.current;
    if (im) {
      const head = Math.floor(clock.elapsedTime * 10) % LAMPS;
      for (let i = 0; i < LAMPS; i++) im.setColorAt(i, tmp.set(P.lampHot).multiplyScalar((i - head + LAMPS) % LAMPS < 3 ? 3.2 : 0.5));
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  });

  const dots = useMemo(() => Array.from({ length: LAMPS }, (_, i) => {
    const a = (i / LAMPS) * Math.PI * 2;
    return new THREE.Matrix4().makeTranslation(Math.cos(a) * 1.5, -0.1, Math.sin(a) * 1.5);
  }), []);
  useEffect(() => { dots.forEach((m, i) => lamps.current?.setMatrixAt(i, m)); if (lamps.current) lamps.current.instanceMatrix.needsUpdate = true; }, [dots]);

  return (
    <group ref={root} visible={false} userData={{ noCast: true }}>
      <group ref={ship}>
        <mesh geometry={geo}><meshStandardMaterial color="#c9ced3" metalness={0.95} roughness={0.22} /></mesh>
        <mesh position={[0, 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.86, 0.05, 8, 48]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
        {/* the dome, lit from inside like a diner lamp, and whoever is driving */}
        <mesh position={[0, 0.3, 0]}><sphereGeometry args={[0.62, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#ffe9c0" emissive={P.lamp} emissiveIntensity={0.7} transparent opacity={0.42} roughness={0.08} metalness={0.3} depthWrite={false} /></mesh>
        <mesh position={[0, 0.52, 0]} scale={[1, 1.15, 1]}><sphereGeometry args={[0.2, 16, 12]} /><meshStandardMaterial color="#7fbf6a" roughness={0.6} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[s * 0.08, 0.57, 0.16]} scale={[0.7, 1.2, 0.5]} rotation={[0, 0, s * 0.4]}><sphereGeometry args={[0.055, 10, 8]} /><meshStandardMaterial color="#120d0a" roughness={0.15} /></mesh>)}
        <instancedMesh ref={lamps} args={[undefined, undefined, LAMPS]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
        <mesh position={[0, -0.34, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[0.5, 24]} /><meshBasicMaterial color={P.lampHot} toneMapped={false} /></mesh>
        {!NEW_CORNER && <pointLight ref={glow} position={[0, -0.6, 0]} color="#fff0cf" intensity={0} distance={14} decay={1.6} />}
      </group>
      <mesh ref={beam} visible={false} renderOrder={5}>
        <cylinderGeometry args={[0.5, 1.5, HOVER - 0.4, 28, 1, true]} />
        <meshBasicMaterial color="#fff0cf" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} toneMapped={false} />
      </mesh>
      <mesh ref={pool} visible={false} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <ringGeometry args={[1.25, 1.55, 44]} />
        <meshBasicMaterial color="#fff0cf" transparent opacity={0} depthWrite={false} toneMapped={false} />
        {/* the rebuilt diner has no lamps in the scene, and one that comes with the saucer would have every material made anew: there the light is painted on the ground */}
        {NEW_CORNER && (
          <mesh position={[0, 0, -0.01]} renderOrder={2}>
            <planeGeometry args={[8, 8]} />
            <meshBasicMaterial ref={spot} map={poolTexture()} color="#e0a878" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </mesh>
        )}
      </mesh>
      <group ref={box} visible={false}>
        <mesh><boxGeometry args={[0.5, 0.07, 0.5]} /><meshStandardMaterial color="#e9cfa2" roughness={0.8} emissive={P.lamp} emissiveIntensity={0.5} /></mesh>
        <mesh position={[0, 0.037, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.16, 20]} /><meshStandardMaterial color={P.tomato} roughness={0.7} emissive={P.tomato} emissiveIntensity={0.3} /></mesh>
      </group>
    </group>
  );
}

declare global { interface Window { __ufo: { visit: typeof visit; summonUfo: typeof summonUfo } } }
if (typeof window !== 'undefined') window.__ufo = { visit, summonUfo };
