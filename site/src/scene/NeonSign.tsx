import { useRef, useState, useCallback } from 'react';
import { useFrame } from '@react-three/fiber';
import { Text } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { powerAt } from '../lib/power';
import { play } from '../audio/sound';
import { person, sceneText } from '../content';
import { AtomSign } from './AtomSign';
import { Label } from './common';

type TroikaMesh = THREE.Mesh & { textRenderInfo?: { blockBounds: [number, number, number, number] } };

const neon = (hex: string, k = 2.4) => new THREE.Color(hex).multiplyScalar(k);

/**
 * "Zhantonio's Pizza" in neon over the entrance. The final "s" is the flaky
 * tube: it sputters now and then, and five clicks burn it out (then fix it).
 */
export function NeonSign() {
  const [w1, setW1] = useState(0);
  const [w2, setW2] = useState(0);
  const main = useRef<TroikaMesh>(null);
  const flaky = useRef<TroikaMesh>(null);
  const line2 = useRef<TroikaMesh>(null);
  const sub = useRef<TroikaMesh>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const clicks = useRef(0);
  const burnt = useRef(0);

  const sync1 = useCallback((m: TroikaMesh) => { const b = m.textRenderInfo?.blockBounds; if (b) setW1(b[2] - b[0]); }, []);
  const sync2 = useCallback((m: TroikaMesh) => { const b = m.textRenderInfo?.blockBounds; if (b) setW2(b[2] - b[0]); }, []);

  useFrame(({ clock }) => {
    const s = useStore.getState();
    const t = clock.elapsedTime;
    const p = powerAt(s.powerT, 2.2, 1.1, reduced);
    const base = reduced ? 1 : 0.92 + 0.08 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
    const setK = (m: TroikaMesh | null, k: number) => {
      if (!m) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0.08, k);
      mat.transparent = true;
    };
    setK(main.current, p * base);
    setK(line2.current, p * base);
    setK(sub.current, p * (reduced ? 1 : 0.9 + 0.1 * Math.sin(t * 1.3)));
    // the flaky letter: sputters for ~0.6s every ~7s, never faster than 3 Hz
    let fk = p * base;
    if (!reduced && !s.signBroken) {
      const cyc = t % 7.3;
      if (cyc > 6.5) fk *= Math.floor(cyc * 3) % 2 === 0 ? 0.2 : 1;
    }
    if (s.signBroken) fk = 0.05;
    setK(flaky.current, fk);
  });

  const onFlakyClick = () => {
    const s = useStore.getState();
    if (s.signBroken) return;
    clicks.current += 1;
    play('glitch', 1.4);
    if (clicks.current >= 5) {
      clicks.current = 0;
      burnt.current += 1;
      s.set({ signBroken: true });
      window.setTimeout(() => {
        useStore.getState().set({ signBroken: false });
        play('switch');
        useStore.getState().toast$(sceneText.bugFixed);
      }, 2600);
    }
  };

  const total = w1 + w2;
  const x1 = -total / 2; // left edge of line 1
  return (
    <group position={[0.2, 5.35, 3.6]} rotation={[0.04, 0, 0]}>
      {/* sign board */}
      <mesh position={[0, 0.25, -0.12]}><boxGeometry args={[8.0, 2.1, 0.1]} /><meshStandardMaterial color="#1b1f26" roughness={0.9} /></mesh>
      <mesh position={[0, 0.25, -0.06]}><boxGeometry args={[8.1, 2.2, 0.02]} /><meshStandardMaterial color={P.chrome} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 0.25, -0.05]}><boxGeometry args={[7.9, 2.0, 0.02]} /><meshStandardMaterial color="#141820" roughness={0.9} /></mesh>
      <Text ref={main} font="/fonts/Monoton.ttf" fontSize={0.8} anchorX="left" anchorY="middle" position={[x1 + 0.6, 0.78, 0]} color={neon(P.neonPink)} onSync={sync1}>
        {"Zhantonio'"}
      </Text>
      <Text
        ref={flaky} font="/fonts/Monoton.ttf" fontSize={0.8} anchorX="left" anchorY="middle" position={[x1 + 0.6 + w1, 0.78, 0]} color={neon(P.neonPink)}
        onSync={sync2}
        onClick={(e) => { e.stopPropagation(); onFlakyClick(); }}
        onPointerOver={() => (document.body.style.cursor = 'pointer')}
        onPointerOut={() => (document.body.style.cursor = '')}
      >
        s
      </Text>
      <Text ref={line2} font="/fonts/Monoton.ttf" fontSize={0.8} anchorX="center" anchorY="middle" position={[0.6, -0.05, 0]} color={neon(P.teal, 2.2)}>
        Pizza
      </Text>
      <group position={[-3.1, 0.2, 0.15]} scale={0.5}><AtomSign position={[0, 0, 0]} speed={1.6} /></group>
      <Label ref={sub as never} font="righteous" size={0.19} color={P.lampHot} position={[0.6, -0.78, 0]}>{person.tagline}</Label>
    </group>
  );
}
