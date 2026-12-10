import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { textPlate } from '../../lib/textures';
import { useStore } from '../../state/store';
import { play } from '../../audio/sound';
import { RECORDS, jukebox, nextRecord } from '../../audio/jukebox';
import { Hoverable, chrome } from '../common';
import { useSheet } from '../materials';

/** Where the machine stands: against the back wall, between the cook and the lab bench. */
export const JUKEBOX: [number, number, number] = [1.85, 0, -2.2];

const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** The cabinet's face: a rectangle with a round top, as wide as `w` and `h` tall in all. */
function archShape(w: number, h: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w / 2);
  s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true);
  s.lineTo(w / 2, 0);
  s.closePath();
  return s;
}

/**
 * The jukebox: a round-topped wooden cabinet with a lit amber arch, a record turning behind
 * glass and a row of keys. Click it (or press J) and it changes the record: the tunes are in
 * audio/jukebox.ts. Its light is the diner's tungsten, a little deeper; nothing here is neon.
 */
export function Jukebox() {
  const reduced = useStore((s) => s.reducedMotion);
  const toast = useStore((s) => s.toast$);
  const disc = useRef<THREE.Group>(null);
  const arm = useRef<THREE.Group>(null);
  const arch = useRef<THREE.MeshStandardMaterial>(null);
  const glass = useRef<THREE.MeshStandardMaterial>(null);
  const keys = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const wood = useSheet('card', 1, 2);
  const cloth = useSheet('cloth', 3, 3);
  const { body, band } = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(archShape(0.92, 1.56), { depth: 0.5, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2, curveSegments: 20 });
    body.translate(0, 0, -0.25);
    // the lit arch: a band that follows the cabinet's outline up one side, over the top and down the other
    const path = new THREE.CurvePath<THREE.Vector3>();
    const r = 0.37, top = 1.56 - 0.46;
    path.add(new THREE.LineCurve3(new THREE.Vector3(-r, 0.62, 0), new THREE.Vector3(-r, top, 0)));
    const curve = new THREE.EllipseCurve(0, top, r, r, Math.PI, 0, true);
    path.add(new THREE.CatmullRomCurve3(curve.getPoints(16).map((p) => new THREE.Vector3(p.x, p.y, 0))));
    path.add(new THREE.LineCurve3(new THREE.Vector3(r, top, 0), new THREE.Vector3(r, 0.62, 0)));
    return { body, band: new THREE.TubeGeometry(path, 48, 0.045, 8, false) };
  }, []);
  const label = useMemo(() => textPlate('ATOMIC HI-FI', { bg: '#2a1a12', fg: P.lampHot, font: 'bold 44px Righteous, sans-serif', w: 512, h: 96 }), []);

  const change = () => {
    play('switch', 1.5);
    const title = nextRecord();
    toast(`♪ Now playing: ${title}${useStore.getState().soundOn ? '' : ' (sound is off: M)'}`, 2600);
  };
  const onKey = useRef(change);
  useEffect(() => { onKey.current = change; });
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if (e.code !== 'KeyJ' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || typing(e.target) || s.admin || s.phase !== 'scene') return;
      onKey.current();
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, []);

  useFrame(({ clock }, dt) => {
    const p = powerAt(useStore.getState().powerT, 2.2, 0.8, reduced);
    const t = clock.elapsedTime;
    // for a moment after a change the arm is up and the lights run along the keys
    const since = (performance.now() - jukebox.changedAt) / 1000;
    const changing = since < 1.1;
    if (disc.current && !reduced) disc.current.rotation.z -= dt * (changing ? 0.6 : 3.4) * p;
    if (arm.current) arm.current.rotation.z += ((changing ? 0.5 : 0.12) - arm.current.rotation.z) * Math.min(1, dt * 6);
    const breathe = reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 1.3);
    if (arch.current) arch.current.emissiveIntensity = p * (1.5 * breathe + (changing ? 0.9 * (1 - since / 1.1) : 0));
    if (glass.current) glass.current.emissiveIntensity = p * 0.5;
    keys.current.forEach((m, i) => { if (m) m.emissiveIntensity = p * (i === jukebox.now ? 2.2 : changing && !reduced && Math.floor(since * 12) % RECORDS.length === i ? 1.2 : 0.15); });
  });

  return (
    <group position={JUKEBOX} rotation={[0, -0.1, 0]}>
      <Hoverable hid="jukebox" glow={0.12} onActivate={change}>
        <mesh castShadow geometry={body}><meshStandardMaterial color="#8a5230" map={wood} roughness={0.55} metalness={0.05} /></mesh>
        {/* the arch of light, in its chrome channel */}
        <mesh geometry={band} position={[0, 0, 0.27]}><meshStandardMaterial ref={arch} color="#f2c98a" emissive={P.lamp} emissiveIntensity={0} roughness={0.35} toneMapped={false} /></mesh>
        <mesh position={[0, 0.6, 0.275]}><boxGeometry args={[0.86, 0.035, 0.05]} /><meshStandardMaterial {...chrome} /></mesh>
        {/* the window: a record on its platter, the tone arm, a warm bulb behind */}
        <mesh position={[0, 1.02, 0.262]}><planeGeometry args={[0.62, 0.72]} /><meshStandardMaterial ref={glass} color="#2a1810" emissive={P.lamp} emissiveIntensity={0} roughness={0.5} /></mesh>
        <group position={[0, 1.02, 0.285]} rotation={[-0.5, 0, 0]}>
          <group ref={disc}>
            <mesh><circleGeometry args={[0.2, 36]} /><meshStandardMaterial color="#141110" roughness={0.3} metalness={0.4} /></mesh>
            <mesh position={[0, 0, 0.002]}><ringGeometry args={[0.1, 0.105, 32]} /><meshStandardMaterial color="#3a332e" roughness={0.3} /></mesh>
            <mesh position={[0, 0, 0.003]}><circleGeometry args={[0.07, 24]} /><meshStandardMaterial color={P.tomato} roughness={0.6} /></mesh>
            <mesh position={[0.035, 0, 0.004]}><circleGeometry args={[0.012, 10]} /><meshStandardMaterial color={P.cream} /></mesh>
          </group>
          <group ref={arm} position={[0.24, 0.17, 0.02]} rotation={[0, 0, 0.12]}>
            <mesh position={[-0.1, -0.06, 0]} rotation={[0, 0, 1.03]}><boxGeometry args={[0.014, 0.24, 0.012]} /><meshStandardMaterial {...chrome} /></mesh>
            <mesh><cylinderGeometry args={[0.022, 0.022, 0.03, 10]} /><meshStandardMaterial {...chrome} /></mesh>
          </group>
        </group>
        {/* the name plate and the keys: one for each record */}
        <mesh position={[0, 0.52, 0.283]}><planeGeometry args={[0.6, 0.11]} /><meshStandardMaterial map={label} emissive="#ffffff" emissiveMap={label} emissiveIntensity={0.35} /></mesh>
        {RECORDS.map((r, i) => (
          <mesh key={r.title} position={[(i - (RECORDS.length - 1) / 2) * 0.13, 0.41, 0.29]}>
            <boxGeometry args={[0.09, 0.05, 0.03]} />
            <meshStandardMaterial ref={(m) => { keys.current[i] = m; }} color={P.cream} emissive={P.lamp} emissiveIntensity={0.15} roughness={0.4} toneMapped={false} />
          </mesh>
        ))}
        {/* the speaker: gold cloth behind chrome bars */}
        <mesh position={[0, 0.2, 0.281]}><planeGeometry args={[0.7, 0.3]} /><meshStandardMaterial color="#b8893f" map={cloth} bumpMap={cloth} bumpScale={1.2} roughness={0.9} /></mesh>
        {[-0.24, -0.08, 0.08, 0.24].map((x) => <mesh key={x} position={[x, 0.2, 0.29]}><boxGeometry args={[0.025, 0.3, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>)}
        <mesh position={[0, 0.03, 0]}><boxGeometry args={[1.0, 0.06, 0.6]} /><meshStandardMaterial color="#2a1a12" roughness={0.7} /></mesh>
      </Hoverable>
    </group>
  );
}
