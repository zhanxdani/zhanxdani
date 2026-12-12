import { useRef, useState, useCallback, useMemo } from 'react';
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
import { usePicture } from './materials';

type TroikaMesh = THREE.Mesh & { textRenderInfo?: { blockBounds: [number, number, number, number] } };

/** Lit lettering: a colour pushed past white so the bloom pass reads it as a light source. */
const lit = (hex: string, k = 1.5) => new THREE.Color(hex).multiplyScalar(k);

const W = 8.0, H = 2.1;
const FONT = '/fonts/Righteous.ttf';
/** How wide a line of lettering may run before it is shrunk to fit between the atom and the bulbs. */
const ROOM = 5.5;

/**
 * The sign's wording comes from the operator console as one line: the last word goes on the
 * second row in capitals, everything before it on the first. A line break in the text, if
 * there is one, says where to split instead.
 */
function signLines(text: string): [string, string] {
  const t = text.trim().replace(/[ \t]+/g, ' ');
  const nl = t.indexOf('\n');
  const cut = nl >= 0 ? nl : t.lastIndexOf(' ');
  if (cut < 0) return [t, ''];
  return [t.slice(0, cut).replace(/\s+/g, ' ').trim(), t.slice(cut + 1).replace(/\s+/g, ' ').trim().toUpperCase()];
}

/** Bulb positions around the sign face, evenly spaced along the perimeter. */
function perimeter(w: number, h: number, step: number) {
  const pts: [number, number][] = [];
  const nx = Math.round(w / step), ny = Math.round(h / step);
  for (let i = 0; i < nx; i++) pts.push([-w / 2 + (i * w) / nx, h / 2]);
  for (let i = 0; i < ny; i++) pts.push([w / 2, h / 2 - (i * h) / ny]);
  for (let i = 0; i < nx; i++) pts.push([w / 2 - (i * w) / nx, -h / 2]);
  for (let i = 0; i < ny; i++) pts.push([-w / 2, -h / 2 + (i * h) / ny]);
  return pts;
}

/**
 * The diner's name as a theatre marquee over the entrance: lit letters on a
 * painted board, ringed by chasing tungsten bulbs. The first row's last letter is the flaky
 * letter: it sputters now and then, and five clicks burn it out (then fix it).
 */
export function MarqueeSign() {
  const [w1, setW1] = useState(0);
  const [w2, setW2] = useState(0);
  const [w3, setW3] = useState(0);
  const [top, bottom] = useMemo(() => signLines(sceneText.sign), []);
  const main = useRef<TroikaMesh>(null);
  const flaky = useRef<TroikaMesh>(null);
  const line2 = useRef<TroikaMesh>(null);
  const sub = useRef<TroikaMesh>(null);
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const wash = useRef<THREE.PointLight>(null);
  const reduced = useStore((s) => s.reducedMotion);
  // sun-bleached enamel: the worn-plate sheet under a coat of teal
  const worn = usePicture('tin');
  const clicks = useRef(0);

  const ring = useMemo(() => perimeter(W + 0.34, H + 0.34, 0.3), []);
  const hot = useMemo(() => new THREE.Color(P.lampHot), []);
  const tmp = useMemo(() => new THREE.Color(), []);

  const sync1 = useCallback((m: TroikaMesh) => { const b = m.textRenderInfo?.blockBounds; if (b) setW1(b[2] - b[0]); }, []);
  const sync2 = useCallback((m: TroikaMesh) => { const b = m.textRenderInfo?.blockBounds; if (b) setW2(b[2] - b[0]); }, []);
  const sync3 = useCallback((m: TroikaMesh) => { const b = m.textRenderInfo?.blockBounds; if (b) setW3(b[2] - b[0]); }, []);

  useFrame(({ clock }) => {
    const s = useStore.getState();
    const t = clock.elapsedTime;
    const p = powerAt(s.powerT, 2.2, 1.1, reduced);
    const base = reduced ? 1 : 0.95 + 0.05 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
    const setK = (m: TroikaMesh | null, k: number) => {
      if (!m) return;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0.1, k);
      mat.transparent = true;
    };
    setK(main.current, p * base);
    setK(line2.current, p * base);
    setK(sub.current, Math.max(0.35, p));
    // the flaky letter: sputters for ~0.6s every ~7s, never faster than 3 Hz
    let fk = p * base;
    if (!reduced && !s.signBroken) {
      const cyc = t % 7.3;
      if (cyc > 6.5) fk *= Math.floor(cyc * 3) % 2 === 0 ? 0.2 : 1;
    }
    if (s.signBroken) fk = 0.05;
    setK(flaky.current, fk);
    // the bulb chase: every third bulb rests, and the gap walks round at 2 steps a second
    const im = bulbs.current;
    if (im) {
      const step = reduced ? 0 : Math.floor(t * 2);
      for (let i = 0; i < ring.length; i++) {
        const resting = !reduced && (i + step) % 3 === 0;
        im.setColorAt(i, tmp.copy(hot).multiplyScalar(0.1 + p * (resting ? 0.45 : 2.4)));
      }
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    if (wash.current) wash.current.intensity = p * 26;
  });

  const onFlakyClick = () => {
    const s = useStore.getState();
    if (s.signBroken) return;
    clicks.current += 1;
    play('glitch', 1.4);
    if (clicks.current >= 5) {
      clicks.current = 0;
      s.set({ signBroken: true });
      window.setTimeout(() => {
        useStore.getState().set({ signBroken: false });
        play('switch');
        useStore.getState().toast$(sceneText.bugFixed);
      }, 2600);
    }
  };

  const total = w1 + w2;
  // a longer name than the board was painted for is set smaller, not cut off
  const k1 = total > ROOM ? ROOM / total : 1, k2 = w3 > ROOM ? ROOM / w3 : 1;
  const x1 = -total / 2; // left edge of line 1, before it is scaled about the board's middle
  return (
    <group position={[0.2, 5.35, 3.6]} rotation={[0.04, 0, 0]}>
      {/* sign board: tomato frame, sun-bleached teal face, brass trim */}
      <mesh position={[0, 0.25, -0.14]}><boxGeometry args={[W + 0.7, H + 0.7, 0.16]} /><meshStandardMaterial color={P.tomato} roughness={0.55} /></mesh>
      <mesh position={[0, 0.25, -0.055]}><boxGeometry args={[W + 0.08, H + 0.08, 0.02]} /><meshStandardMaterial color={P.brass} metalness={0.9} roughness={0.3} /></mesh>
      <mesh position={[0, 0.25, -0.045]}><boxGeometry args={[W - 0.1, H - 0.1, 0.02]} /><meshStandardMaterial color="#38a39b" map={worn} roughness={0.8} /></mesh>
      {/* the ring of bulbs */}
      <instancedMesh
        ref={(im) => {
          bulbs.current = im;
          if (!im) return;
          const m = new THREE.Matrix4();
          ring.forEach(([x, y], i) => { im.setMatrixAt(i, m.makeTranslation(x, y + 0.25, -0.03)); im.setColorAt(i, hot); });
          im.instanceMatrix.needsUpdate = true;
        }}
        args={[undefined, undefined, ring.length]}
      >
        <sphereGeometry args={[0.062, 10, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <group position={[0.6, 0.8, 0]} scale={k1}>
        <Text ref={main} font={FONT} fontSize={0.78} anchorX="left" anchorY="middle" position={[x1, 0, 0]} color={lit(P.lampHot, 1.55)} onSync={sync1}>
          {top.slice(0, -1)}
        </Text>
        <Text
          ref={flaky} font={FONT} fontSize={0.78} anchorX="left" anchorY="middle" position={[x1 + w1, 0, 0]} color={lit(P.lampHot, 1.55)}
          onSync={sync2}
          onClick={(e) => { e.stopPropagation(); onFlakyClick(); }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          {top.slice(-1)}
        </Text>
      </group>
      <group position={[0.6, -0.08, 0]} scale={k2}>
        <Text ref={line2} font={FONT} fontSize={0.92} letterSpacing={0.18} anchorX="center" anchorY="middle" color={lit('#ff5a30', 1.35)} outlineWidth={0.028} outlineColor={P.cream} onSync={sync3}>
          {bottom}
        </Text>
      </group>
      <group position={[-3.1, 0.2, 0.15]} scale={0.5}><AtomSign position={[0, 0, 0]} speed={1.6} /></group>
      <Label ref={sub as never} font="righteous" size={0.17} color={P.cream} position={[0.6, -0.72, 0]}>{person.tagline}</Label>
      {/* the sign's own glow on the roof edge and the lot below */}
      <pointLight ref={wash} position={[0, -0.4, 1.6]} color={P.lamp} intensity={0} distance={13} decay={1.8} />
    </group>
  );
}
