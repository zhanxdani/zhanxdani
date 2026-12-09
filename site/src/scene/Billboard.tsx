import { useMemo } from 'react';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { rust } from '../lib/textures';
import { person, sceneText } from '../content';
import { Lamp } from './common';

/** Draws Atomo, the original chef mascot, in a 50s ad style on a canvas. */
function drawBillboard() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d')!;
  // faded cream board with sunburst
  ctx.fillStyle = '#e8d9b5'; ctx.fillRect(0, 0, 1024, 512);
  ctx.save(); ctx.translate(300, 260);
  for (let i = 0; i < 24; i++) {
    ctx.rotate(Math.PI / 12);
    ctx.fillStyle = i % 2 ? 'rgba(217,69,58,0.18)' : 'rgba(0,0,0,0)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(700, -60); ctx.lineTo(700, 60); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // chef: head
  ctx.fillStyle = '#f5d0b0'; ctx.beginPath(); ctx.arc(300, 270, 110, 0, Math.PI * 2); ctx.fill();
  // toque
  ctx.fillStyle = '#fbf6ea';
  ctx.beginPath(); ctx.roundRect(215, 120, 170, 70, 18); ctx.fill();
  ctx.beginPath(); ctx.arc(255, 110, 48, 0, Math.PI * 2); ctx.arc(305, 90, 58, 0, Math.PI * 2); ctx.arc(355, 110, 48, 0, Math.PI * 2); ctx.fill();
  // atom on the toque
  ctx.strokeStyle = '#39a89d'; ctx.lineWidth = 5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(305, 100, 36, 14, (i * Math.PI) / 3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.fillStyle = '#d9453a'; ctx.beginPath(); ctx.arc(305, 100, 7, 0, Math.PI * 2); ctx.fill();
  // eyes, winking
  ctx.fillStyle = '#1e1a14'; ctx.beginPath(); ctx.arc(262, 255, 10, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = '#1e1a14'; ctx.beginPath(); ctx.arc(342, 258, 14, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // big smile and mustache
  ctx.beginPath(); ctx.arc(300, 300, 56, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#2b1a0f'; ctx.beginPath(); ctx.ellipse(272, 292, 30, 11, -0.3, 0, Math.PI * 2); ctx.ellipse(328, 292, 30, 11, 0.3, 0, Math.PI * 2); ctx.fill();
  // rosy cheeks
  ctx.fillStyle = 'rgba(217,69,58,0.35)'; ctx.beginPath(); ctx.arc(238, 300, 16, 0, Math.PI * 2); ctx.arc(362, 300, 16, 0, Math.PI * 2); ctx.fill();
  // hand holding a glowing pizza
  ctx.fillStyle = '#f5d0b0'; ctx.beginPath(); ctx.arc(455, 360, 32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e3b23c'; ctx.beginPath(); ctx.arc(470, 300, 70, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d9453a'; ctx.beginPath(); ctx.arc(470, 300, 58, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f1e6c8'; ctx.beginPath(); ctx.arc(470, 300, 50, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5cff7a';
  for (const [x, y] of [[445, 280], [490, 275], [470, 315], [500, 320], [440, 320]]) { ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(92,255,122,0.5)'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(470 + 60 + i * 12, 240 - i * 30); ctx.lineTo(470 + 90 + i * 12, 215 - i * 30); ctx.stroke(); }
  // copy
  ctx.fillStyle = '#d9453a'; ctx.font = 'bold 54px Righteous, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('Baked by fission.', 575, 200);
  ctx.fillStyle = '#2a4d47'; ctx.fillText('Shipped to', 575, 270); ctx.fillText('production.', 575, 335);
  ctx.fillStyle = '#6b4a2b'; ctx.font = '32px VT323, monospace';
  ctx.fillText(`${sceneText.billboardChef} says:`, 575, 130);
  ctx.fillText(person.pitch.length > 48 ? 'From idea and design to code, AI and data.' : person.pitch, 575, 400);
  ctx.fillText('One engineer. Zero agents in between.', 575, 440);
  // grime and scratches
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 2000; i++) { ctx.fillStyle = Math.random() > 0.5 ? '#000' : '#fff'; ctx.fillRect(Math.random() * 1024, Math.random() * 512, 3, 3); }
  ctx.globalAlpha = 0.18; ctx.fillStyle = '#5a3a20';
  ctx.beginPath(); ctx.moveTo(0, 480); ctx.lineTo(1024, 500); ctx.lineTo(1024, 512); ctx.lineTo(0, 512); ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function Billboard() {
  const tex = useMemo(() => drawBillboard(), []);
  const rustT = useMemo(() => rust('#6b3a1e', 'poles'), []);
  return (
    <group position={[9.2, 0, -0.6]} rotation={[0, -0.7, 0]}>
      {[-1.6, 1.6].map((x) => (
        <mesh key={x} position={[x, 1.6, -0.1]}><cylinderGeometry args={[0.07, 0.09, 3.2, 8]} /><meshStandardMaterial map={rustT} roughness={0.9} /></mesh>
      ))}
      <mesh position={[0, 3.6, -0.1]}><boxGeometry args={[4.6, 2.4, 0.1]} /><meshStandardMaterial color="#3a2a1c" roughness={0.9} /></mesh>
      <mesh position={[0, 3.6, -0.04]}><planeGeometry args={[4.4, 2.2]} /><meshStandardMaterial map={tex} roughness={0.85} /></mesh>
      {/* hooded lamps lighting the board */}
      {[-1.3, 1.3].map((x) => (
        <group key={x} position={[x, 5.0, 0.35]}>
          <mesh rotation={[0.6, 0, 0]}><coneGeometry args={[0.16, 0.22, 12, 1, true]} /><meshStandardMaterial color={P.chromeDark} metalness={0.8} roughness={0.3} side={THREE.DoubleSide} /></mesh>
          <Lamp position={[0, -0.1, 0.05]} offset={3.2 + x * 0.1} intensity={1.2} distance={4} size={0.04} />
        </group>
      ))}
    </group>
  );
}
