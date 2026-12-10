import { useRef, useState, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { aiWorkflow } from '../../content';
import { useStore } from '../../state/store';
import { Hoverable, chrome } from '../common';
import { useDisc, useMat, usePicture, useSheet } from '../materials';
import { Z } from '../layout';
import { play } from '../../audio/sound';
import { Pizza } from './MenuKiosk';

function useTyped(text: string, on: boolean, cps = 28) {
  const [out, setOut] = useState('');
  useEffect(() => {
    if (!on) { setOut(''); return; }
    let i = 0;
    setOut('');
    const id = window.setInterval(() => {
      i += 1;
      setOut(text.slice(0, i));
      if (i % 3 === 0) play('blip', 1.6 + Math.random() * 0.4);
      if (i >= text.length) window.clearInterval(id);
    }, 1000 / cps);
    return () => window.clearInterval(id);
  }, [text, on, cps]);
  return out;
}

/** Atomo-9: a chrome 50s robot with a glass-jar head, antennae and claws. */
export function RobotChef() {
  const root = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const dough = useRef<THREE.Group>(null);
  const antenna = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.MeshStandardMaterial[]>([]);
  const brain = useRef<THREE.MeshStandardMaterial>(null);
  const active = useStore((s) => s.zone === 'chef');
  const pineapple = useStore((s) => s.pineapple);
  const reduced = useStore((s) => s.reducedMotion);
  const setZone = useStore((s) => s.setZone);
  const chest = usePicture('chest');
  const doughTop = useDisc('dough', 0.95);
  const tread = useMat('hammer', 1, 1);
  const track = useSheet('tread', 1, 2), linen = useSheet('cloth', 3, 2);
  const [lineIdx, setLineIdx] = useState(0);
  const line = pineapple ? aiWorkflow.pineappleLine : aiWorkflow.robotLines[lineIdx % aiWorkflow.robotLines.length];
  const typed = useTyped(line, active || pineapple);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setLineIdx((i) => i + 1), 6500);
    return () => window.clearInterval(id);
  }, [active]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const sp = reduced ? 0.5 : 1;
    if (root.current) {
      const targetY = active || pineapple ? 0.15 : -0.35;
      root.current.rotation.y += (targetY - root.current.rotation.y) * Math.min(1, dt * 3);
    }
    // dough toss: arms pump, dough flies up and spins
    const toss = (Math.sin(t * 2.2 * sp) + 1) / 2;
    if (armL.current) armL.current.rotation.x = -1.1 - toss * 0.6;
    if (armR.current) armR.current.rotation.x = -1.1 - toss * 0.6;
    if (dough.current) {
      const h = Math.max(0, Math.sin(t * 2.2 * sp));
      dough.current.position.y = 1.55 + h * 0.7;
      dough.current.rotation.y = t * 4 * sp;
      dough.current.scale.setScalar(1 + h * 0.25);
    }
    // adjusts the antenna every so often
    if (antenna.current) {
      const cyc = t % 9;
      antenna.current.rotation.z = cyc > 8 ? Math.sin((cyc - 8) * Math.PI * 4) * 0.25 : Math.sin(t * 1.3) * 0.04;
    }
    const glow = active || pineapple ? 2.8 : 0.9;
    eyes.current.forEach((m) => m && (m.emissiveIntensity += (glow - m.emissiveIntensity) * Math.min(1, dt * 4)));
    if (brain.current) brain.current.emissiveIntensity = 1.2 + Math.sin(t * 3) * 0.5 + (active ? 1 : 0);
  });

  const eyeMat = (i: number) => <meshStandardMaterial ref={(m) => { if (m) eyes.current[i] = m; }} color={P.lampHot} emissive={P.lamp} emissiveIntensity={0.9} toneMapped={false} />;

  return (
    <group position={[Z.chef.x, 0, Z.chef.z]}>
      <Hoverable hid="chef" onActivate={() => { play('blip'); setZone('chef'); }} disabled={active}>
        <group ref={root} rotation={[0, -0.35, 0]}>
          {/* tracked base */}
          <mesh position={[0, 0.18, 0]}><boxGeometry args={[0.8, 0.3, 0.6]} /><meshStandardMaterial map={tread} bumpMap={tread} bumpScale={0.8} color="#8f959c" metalness={0.6} roughness={0.45} /></mesh>
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} position={[x, 0.17, 0]}><boxGeometry args={[0.1, 0.34, 0.66]} /><meshStandardMaterial color="#8a8683" map={track} bumpMap={track} bumpScale={2} roughness={0.9} /></mesh>
          ))}
          {/* torso: a chrome barrel with a tomato bib */}
          <mesh castShadow position={[0, 0.95, 0]}><cylinderGeometry args={[0.34, 0.42, 1.2, 20]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.1, 0.36]}><boxGeometry args={[0.38, 0.5, 0.04]} /><meshStandardMaterial {...chrome} /></mesh>
          {/* the chest plate: an enamelled control panel with a gauge, lamps and a speaker */}
          <mesh position={[0, 1.1, 0.3815]}><planeGeometry args={[0.36, 0.48]} /><meshStandardMaterial map={chest} roughness={0.45} metalness={0.15} emissive="#ffffff" emissiveMap={chest} emissiveIntensity={0.14} /></mesh>
          {/* chest dials */}
          <mesh position={[-0.2, 0.75, 0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 12]} /><meshStandardMaterial color={P.mustard} /></mesh>
          <mesh position={[0.2, 0.75, 0.4]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.03, 12]} /><meshStandardMaterial color={P.cream} /></mesh>
          {/* neck and glass-jar head */}
          <mesh position={[0, 1.6, 0]}><cylinderGeometry args={[0.12, 0.14, 0.12, 12]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.66, 0]}><cylinderGeometry args={[0.3, 0.3, 0.04, 20]} /><meshStandardMaterial {...chrome} /></mesh>
          <mesh position={[0, 1.95, 0]}>
            <sphereGeometry args={[0.3, 24, 18]} />
            <meshPhysicalMaterial color="#ffe9c8" transparent opacity={0.3} roughness={0.05} metalness={0.1} clearcoat={1} />
          </mesh>
          <mesh position={[0, 1.95, 0]}>
            <icosahedronGeometry args={[0.13, 1]} />
            <meshStandardMaterial ref={brain} color={P.lamp} emissive={P.ember} emissiveIntensity={1} toneMapped={false} flatShading />
          </mesh>
          {/* eyes */}
          <mesh position={[-0.1, 1.98, 0.26]}><sphereGeometry args={[0.045, 10, 10]} />{eyeMat(0)}</mesh>
          <mesh position={[0.1, 1.98, 0.26]}><sphereGeometry args={[0.045, 10, 10]} />{eyeMat(1)}</mesh>
          {/* a tiny chef's hat on the jar */}
          <mesh position={[0, 2.28, 0]}><cylinderGeometry args={[0.16, 0.14, 0.1, 16]} /><meshStandardMaterial color={P.cream} map={linen} bumpMap={linen} bumpScale={1} roughness={0.9} /></mesh>
          <mesh position={[0, 2.4, 0]}><sphereGeometry args={[0.17, 12, 10]} /><meshStandardMaterial color={P.cream} map={linen} bumpMap={linen} bumpScale={1} roughness={0.9} /></mesh>
          {/* antennae */}
          <group ref={antenna} position={[0.18, 2.2, 0]} rotation={[0, 0, 0]}>
            <mesh position={[0, 0.15, 0]} rotation={[0, 0, -0.3]}><cylinderGeometry args={[0.01, 0.01, 0.35, 6]} /><meshStandardMaterial {...chrome} /></mesh>
            <mesh position={[0.05, 0.33, 0]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color={P.red} emissive={P.red} emissiveIntensity={1.5} toneMapped={false} /></mesh>
          </group>
          <group position={[-0.18, 2.2, 0]}>
            <mesh position={[0, 0.12, 0]} rotation={[0, 0, 0.3]}><cylinderGeometry args={[0.01, 0.01, 0.28, 6]} /><meshStandardMaterial {...chrome} /></mesh>
            <mesh position={[-0.04, 0.27, 0]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color={P.mustard} /></mesh>
          </group>
          {/* arms with claws */}
          {[-1, 1].map((s) => (
            <group key={s} ref={s < 0 ? armL : armR} position={[s * 0.42, 1.35, 0.1]}>
              <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.045, 0.04, 0.5, 10]} /><meshStandardMaterial {...chrome} /></mesh>
              <mesh position={[0, -0.5, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshStandardMaterial color={P.mustard} metalness={0.6} roughness={0.4} /></mesh>
              <mesh position={[0, -0.72, 0]}><cylinderGeometry args={[0.035, 0.04, 0.4, 10]} /><meshStandardMaterial {...chrome} /></mesh>
              <mesh position={[-0.05, -0.98, 0]} rotation={[0, 0, 0.4]}><boxGeometry args={[0.04, 0.16, 0.05]} /><meshStandardMaterial {...chrome} /></mesh>
              <mesh position={[0.05, -0.98, 0]} rotation={[0, 0, -0.4]}><boxGeometry args={[0.04, 0.16, 0.05]} /><meshStandardMaterial {...chrome} /></mesh>
            </group>
          ))}
          {/* the dough */}
          <group ref={dough} position={[0, 1.55, 0.75]} scale={1}>
            <mesh><cylinderGeometry args={[0.22, 0.22, 0.04, 28]} /><meshStandardMaterial color="#ead2a2" roughness={0.9} /></mesh>
            {[1, -1].map((s) => (
              <mesh key={s} position={[0, s * 0.0205, 0]} rotation={[-s * Math.PI / 2, 0, 0]}><circleGeometry args={[0.219, 32]} /><meshStandardMaterial map={doughTop} roughness={0.9} /></mesh>
            ))}
          </group>
        </group>
      </Hoverable>
      {/* pineapple pizza appears on the counter when summoned */}
      {pineapple && (
        <group position={[1.1, 1.08, 1.7]}>
          <Pizza />
          <mesh position={[0, 0.07, 0]}><cylinderGeometry args={[0.07, 0.07, 0.03, 8]} /><meshStandardMaterial color="#ffd23f" /></mesh>
        </group>
      )}
      {(active || pineapple) && (
        <Html position={[0.55, 2.75, 0.3]} center distanceFactor={5} zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
          <div className="bubble">{typed}<span className="cursor">▌</span></div>
        </Html>
      )}
    </group>
  );
}
