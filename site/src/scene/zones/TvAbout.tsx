import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { person } from '../../content';
import { useStore } from '../../state/store';
import { makeCrtMaterial, textCanvas } from '../CrtMaterial';
import { powerAt } from '../../lib/power';
import { wornPaint } from '../../lib/textures';
import { Hoverable, chrome } from '../common';
import { Z } from '../layout';
import { play } from '../../audio/sound';

/** A wooden-cabinet valve television on a stand. Clicking turns it on like the old sets did. */
export function TvAbout() {
  const active = useStore((s) => s.zone === 'about');
  const reduced = useStore((s) => s.reducedMotion);
  const setZone = useStore((s) => s.setZone);
  const since = useRef(0);
  const dot = useRef<THREE.Mesh>(null);
  const screen = useMemo(() => textCanvas(512, 384), []);
  const mat = useMemo(() => makeCrtMaterial({ color: P.phosphorAmber, map: screen.tex, lines: 110 }), [screen]);
  const wood = useMemo(() => wornPaint('#6b4a2b', '#2a1608', 0.7, 'tvwood'), []);
  const last = useRef(0);
  // the idle picture: a painted station card, drawn into the screen canvas once it has loaded
  const card = useMemo(() => { const img = new Image(); img.src = '/art/testcard.webp'; return img; }, []);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const s = useStore.getState();
    since.current = active ? since.current + dt : 0;
    const p = powerAt(s.powerT, 3.4, 0.6, reduced);
    // the white dot: a horizontal line that opens into the picture
    const open = active ? Math.min(1, since.current / 1.1) : 0;
    if (dot.current) {
      const sx = reduced ? open : Math.min(1, open * 2.2);
      const sy = reduced ? open : Math.max(0.02, (open - 0.45) / 0.55);
      dot.current.scale.set(sx, open < 1 ? sy : 1, 1);
      dot.current.visible = active && open < 1;
    }
    mat.uniforms.uTime.value = t;
    mat.uniforms.uPower.value = active && open >= 1 ? 1 : p * 0.15;
    if (t - last.current < 0.15) return;
    last.current = t;
    if (active) {
      const lines = [
        `  ${person.name.toUpperCase()}`,
        `  ${person.title}`,
        '',
        ...person.path.map((p, i) => `  ${i === person.path.length - 1 ? '└' : '├'}─ ${p}`),
        '',
        `  ${person.location}`,
        `  ${person.languages.join(' · ')}`,
      ];
      screen.draw(lines, P.phosphorAmber, 30, true);
    } else {
      // idle: a test card
      const c = screen.ctx;
      c.clearRect(0, 0, 512, 384);
      if (card.complete && card.naturalWidth > 0) {
        c.drawImage(card, 0, 0, 512, 384);
      } else {
        const bars = ['#f4e7c5', '#e3b23c', '#ffb14a', '#5fa893', '#d9453a', '#a9d4bd', '#3a2a22'];
        bars.forEach((b, i) => { c.fillStyle = b; c.fillRect(i * (512 / 7), 0, 512 / 7 + 1, 384); });
      }
      screen.tex.needsUpdate = true;
    }
  });

  return (
    <group position={[Z.about.x, 0, Z.about.z]} rotation={[0, 0.15, 0]}>
      <Hoverable hid="about" onActivate={() => { play('tvOn'); setZone('about'); }} disabled={active}>
        {/* stand */}
        {[-0.3, 0.3].map((x) => <mesh key={x} position={[x, 0.3, 0]} rotation={[0, 0, x > 0 ? -0.15 : 0.15]}><cylinderGeometry args={[0.025, 0.03, 0.62, 8]} /><meshStandardMaterial {...chrome} /></mesh>)}
        <mesh position={[0, 0.6, 0]}><boxGeometry args={[0.9, 0.04, 0.5]} /><meshStandardMaterial color={P.wood} /></mesh>
        {/* cabinet */}
        <mesh castShadow position={[0, 1.05, 0]}><boxGeometry args={[1.1, 0.86, 0.7]} /><meshStandardMaterial map={wood} roughness={0.6} /></mesh>
        <mesh position={[-0.12, 1.07, 0.355]}><boxGeometry args={[0.78, 0.62, 0.02]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
        <mesh position={[-0.12, 1.07, 0.37]}><planeGeometry args={[0.72, 0.56]} /><primitive object={mat} attach="material" /></mesh>
        <mesh ref={dot} position={[-0.12, 1.07, 0.375]} visible={false}><planeGeometry args={[0.72, 0.56]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>
        {/* dials and speaker cloth */}
        <mesh position={[0.4, 1.25, 0.36]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.06, 0.06, 0.03, 16]} /><meshStandardMaterial color={P.mustard} metalness={0.5} roughness={0.4} /></mesh>
        <mesh position={[0.4, 1.05, 0.36]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.06, 0.06, 0.03, 16]} /><meshStandardMaterial color={P.cream} roughness={0.5} /></mesh>
        <mesh position={[0.4, 0.82, 0.355]}><planeGeometry args={[0.18, 0.14]} /><meshStandardMaterial color="#b89a6a" roughness={1} /></mesh>
        {/* rabbit ears */}
        {[-0.35, 0.35].map((r) => <mesh key={r} position={[r * 0.6, 1.75, -0.1]} rotation={[0, 0, r]}><cylinderGeometry args={[0.008, 0.008, 0.6, 6]} /><meshStandardMaterial {...chrome} /></mesh>)}
      </Hoverable>
    </group>
  );
}
