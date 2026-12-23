import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { useMat } from '../materials';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { dataScience } from '../../content';
import { useStore } from '../../state/store';
import { makeCrtMaterial, textCanvas } from '../CrtMaterial';
import { powerAt } from '../../lib/power';
import { Hoverable, chrome, Label } from '../common';
import { Z } from '../layout';
import { play } from '../../audio/sound';

const LOG = [
  '> showmerain --run',
  'fetch open-meteo ... timeout',
  'fallback: cached hourly set',
  'rows: 8 760  nulls: 0',
  'rain events: 213',
  'pipeline ok  (3.2s)',
  '> pandas.describe()',
  'mean 4.1  std 2.7  max 28',
  '> plot --oscilloscope',
  'drawing...',
];

/** Terminal, oscilloscope and chart recorder on the right wall. Charts draw when the zone is active. */
export function DataLab() {
  const active = useStore((s) => s.zone === 'datalab');
  const reduced = useStore((s) => s.reducedMotion);
  const setZone = useStore((s) => s.setZone);
  const desk = useMat('walnut', 2, 1);
  const enamel = useMat('hammer');
  const rain = useTexture('/art/rain.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; });
  const since = useRef(0);
  const pen = useRef<THREE.Mesh>(null);

  const term = useMemo(() => textCanvas(512, 384), []);
  const termMat = useMemo(() => makeCrtMaterial({ color: P.phosphorAmber, map: term.tex, lines: 120 }), [term]);
  const scope = useMemo(() => textCanvas(256, 256), []);
  const scopeMat = useMemo(() => makeCrtMaterial({ color: P.phosphorAmber, map: scope.tex, lines: 90 }), [scope]);
  const paper = useMemo(() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const ctx = c.getContext('2d')!;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return { c, ctx, tex };
  }, []);
  const lastDraw = useRef(0);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const s = useStore.getState();
    since.current = active ? since.current + dt : Math.max(0, since.current - dt * 2);
    const p = powerAt(s.powerT, 2.8, 1.0, reduced);
    termMat.uniforms.uTime.value = t;
    termMat.uniforms.uPower.value = p;
    scopeMat.uniforms.uTime.value = t;
    scopeMat.uniforms.uPower.value = p;
    if (t - lastDraw.current < 0.08) return;
    lastDraw.current = t;
    // terminal: scrolling log
    const n = Math.floor(t * 1.2) % (LOG.length + 4);
    const lines = LOG.slice(Math.max(0, n - 9), n + 1);
    term.draw(lines.length ? lines : ['> _'], P.phosphorAmber, 32);
    // oscilloscope: trace that draws progressively when active
    const ctx = scope.ctx;
    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(255,179,71,0.25)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 8; i++) { ctx.beginPath(); ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, 256); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, i * 32); ctx.lineTo(256, i * 32); ctx.stroke(); }
    const prog = active ? Math.min(1, since.current / 2.5) : 1;
    const amp = active ? 1 : 0.5;
    ctx.strokeStyle = P.phosphorAmber; ctx.lineWidth = 3; ctx.shadowColor = P.phosphorAmber; ctx.shadowBlur = 8;
    ctx.beginPath();
    const N = 128;
    for (let i = 0; i <= N * prog; i++) {
      const x = (i / N) * 256;
      const y = 128 - Math.sin(i / 7 + t * (reduced ? 0.5 : 2)) * 40 * amp - Math.sin(i / 2.3 + t * 3) * 12 * amp;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    scope.tex.needsUpdate = true;
    // chart recorder: the series drawn as a line down the paper strip
    const pc = paper.ctx;
    pc.fillStyle = '#efe6cf'; pc.fillRect(0, 0, 256, 512);
    pc.strokeStyle = 'rgba(120,90,60,0.35)'; pc.lineWidth = 1;
    for (let i = 0; i < 16; i++) { pc.beginPath(); pc.moveTo(0, i * 32 + ((t * 20) % 32)); pc.lineTo(256, i * 32 + ((t * 20) % 32)); pc.stroke(); }
    for (let i = 0; i <= 8; i++) { pc.beginPath(); pc.moveTo(i * 32, 0); pc.lineTo(i * 32, 512); pc.stroke(); }
    pc.strokeStyle = P.tomato; pc.lineWidth = 3; pc.beginPath();
    const ser = dataScience.series, top = Math.max(...ser) || 1;
    const shown = active ? Math.floor(ser.length * Math.min(1, since.current / 3)) : ser.length;
    for (let i = 0; i < shown; i++) {
      const y = 512 - ((i + 0.5) / ser.length) * 512 + ((t * 20) % 32) - 32;
      const x = 30 + (ser[i] / top) * 196 + Math.sin(t * 5 + i) * 2;
      i === 0 ? pc.moveTo(x, y) : pc.lineTo(x, y);
    }
    pc.stroke();
    paper.tex.needsUpdate = true;
    if (pen.current) pen.current.position.x = -0.18 + ((shown > 0 ? ser[shown - 1] : 0) / top) * 0.36;
  });

  return (
    <group position={[Z.datalab.x, 0, Z.datalab.z]} rotation={[0, -Math.PI / 2, 0]}>
      <Hoverable hid="datalab" onActivate={() => { play('tvOn', 1.3); setZone('datalab'); }} disabled={active}>
        {/* desk */}
        <mesh castShadow position={[0, 0.78, 0]}><boxGeometry args={[2.4, 0.08, 0.8]} /><meshStandardMaterial map={desk} roughness={0.55} /></mesh>
        {[-1.1, 1.1].map((x) => <mesh key={x} position={[x, 0.38, 0]}><boxGeometry args={[0.08, 0.76, 0.7]} /><meshStandardMaterial {...chrome} /></mesh>)}
        {/* CRT terminal */}
        <group position={[-0.6, 1.2, 0]}>
          <mesh><boxGeometry args={[0.9, 0.72, 0.7]} /><meshStandardMaterial map={enamel} bumpMap={enamel} bumpScale={0.5} color="#e6dcc0" roughness={0.55} metalness={0.15} /></mesh>
          <mesh position={[0, 0.02, 0.36]}><planeGeometry args={[0.74, 0.56]} /><primitive object={termMat} attach="material" /></mesh>
          <mesh position={[0, -0.32, 0.3]}><boxGeometry args={[0.2, 0.05, 0.1]} /><meshStandardMaterial color={P.red} /></mesh>
          <Label font="vt323" size={0.08} color="#5a4a3a" position={[0.3, -0.3, 0.36]}>DATA-LAB 1</Label>
        </group>
        {/* keyboard */}
        <mesh position={[-0.6, 0.85, 0.5]} rotation={[0.1, 0, 0]}><boxGeometry args={[0.7, 0.05, 0.25]} /><meshStandardMaterial color="#bfb59c" roughness={0.8} /></mesh>
        {/* oscilloscope */}
        <group position={[0.45, 1.12, 0]}>
          <mesh><boxGeometry args={[0.62, 0.56, 0.6]} /><meshStandardMaterial map={enamel} bumpMap={enamel} bumpScale={0.5} color="#4d6470" metalness={0.45} roughness={0.5} /></mesh>
          <mesh position={[-0.08, 0.03, 0.31]}><circleGeometry args={[0.2, 32]} /><primitive object={scopeMat} attach="material" /></mesh>
          <mesh position={[-0.08, 0.03, 0.305]}><torusGeometry args={[0.2, 0.02, 8, 32]} /><meshStandardMaterial {...chrome} /></mesh>
          {[[0.2, 0.12], [0.2, -0.02], [0.2, -0.16]].map(([x, y], i) => (
            <mesh key={i} position={[x, y, 0.31]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 0.03, 12]} /><meshStandardMaterial color={i === 1 ? P.tomato : P.chrome} metalness={0.7} roughness={0.3} /></mesh>
          ))}
        </group>
        {/* chart recorder with paper strip and pen */}
        <group position={[1.0, 0.95, 0.05]}>
          <mesh><boxGeometry args={[0.5, 0.26, 0.6]} /><meshStandardMaterial map={enamel} bumpMap={enamel} bumpScale={0.5} color="#8a9198" metalness={0.5} roughness={0.45} /></mesh>
          <mesh position={[0, 0.135, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.4, 0.5]} /><meshStandardMaterial map={paper.tex} roughness={0.9} /></mesh>
          <mesh ref={pen} position={[0, 0.2, -0.1]}><cylinderGeometry args={[0.012, 0.012, 0.12, 6]} /><meshStandardMaterial color={P.tomato} /></mesh>
          <mesh position={[0, 0.2, -0.1]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.008, 0.008, 0.46, 6]} /><meshStandardMaterial {...chrome} /></mesh>
        </group>
      </Hoverable>
      {/* a pinned poster: "SHOW ME RAIN" */}
      <mesh position={[0.2, 2.2, -0.742]}><boxGeometry args={[0.78, 1.02, 0.02]} /><meshStandardMaterial color="#3a2618" roughness={0.7} /></mesh>
      <mesh position={[0.2, 2.2, -0.73]}><planeGeometry args={[0.72, 0.955]} /><meshStandardMaterial map={rain} roughness={0.85} emissive="#ffffff" emissiveMap={rain} emissiveIntensity={0.12} /></mesh>
      {/* the title sits in the blank cream band the poster was painted with */}
      <Label font="righteous" size={0.082} color={P.tomato} position={[0.2, 2.6, -0.725]}>SHOW ME RAIN</Label>
      <Label font="vt323" size={0.05} color="#4a3a2a" position={[0.2, 2.525, -0.725]}>ETL that survives bad weather APIs</Label>
    </group>
  );
}
