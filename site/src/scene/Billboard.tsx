import { useLayoutEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { rust } from '../lib/textures';
import { person, sceneText } from '../content';
import { Label, Lamp } from './common';

/** Breaks a short sentence into two lines at the space nearest its middle. */
function halves(text: string): string[] {
  const mid = text.length / 2;
  let cut = -1;
  for (let i = 0; i < text.length; i++) if (text[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  return cut < 0 ? [text] : [text.slice(0, cut), text.slice(cut + 1)];
}

/**
 * The roadside billboard: Atomo the chef, painted in a 50s ad style, with the
 * slogan set in the empty right-hand side of the artwork.
 */
export function Billboard() {
  const art = useTexture('/art/billboard.webp');
  useLayoutEffect(() => { art.colorSpace = THREE.SRGBColorSpace; art.anisotropy = 8; art.needsUpdate = true; }, [art]);
  const rustT = useMemo(() => rust('#6b3a1e', 'poles'), []);
  const [l1, l2] = person.slogan.split('. ').map((s, i, a) => (i < a.length - 1 ? `${s}.` : s));
  return (
    <group position={[9.2, 0, -0.6]} rotation={[0, -0.7, 0]}>
      {[-1.6, 1.6].map((x) => (
        <mesh key={x} position={[x, 1.6, -0.1]}><cylinderGeometry args={[0.07, 0.09, 3.2, 8]} /><meshStandardMaterial map={rustT} roughness={0.9} /></mesh>
      ))}
      <mesh position={[0, 3.6, -0.1]}><boxGeometry args={[4.7, 2.66, 0.1]} /><meshStandardMaterial color="#4a2e1c" roughness={0.9} /></mesh>
      <mesh position={[0, 3.6, -0.04]}><planeGeometry args={[4.5, 2.53]} /><meshStandardMaterial map={art} roughness={0.8} emissive="#ffffff" emissiveMap={art} emissiveIntensity={0.16} /></mesh>
      {/* copy, set in the blank right-hand 40% of the painting, clear of the pizza */}
      <group position={[1.24, 3.6, -0.03]}>
        <Label font="vt323" size={0.14} color="#6b4a2b" position={[0, 1.0, 0]}>{`${sceneText.billboardChef} says:`}</Label>
        {[...halves(l1), ...halves(l2 ?? '')].map((line, i) => (
          <Label key={line} font="righteous" size={0.26} color={i < 2 ? P.tomato : '#1f4d4a'} position={[0, 0.7 - i * 0.29, 0]}>{line}</Label>
        ))}
        <mesh position={[0, -0.39, 0]}><planeGeometry args={[1.5, 0.012]} /><meshBasicMaterial color="#6b4a2b" /></mesh>
        <Label font="vt323" size={0.135} color="#4a3524" position={[0, -0.55, 0]}>From idea and design</Label>
        <Label font="vt323" size={0.135} color="#4a3524" position={[0, -0.7, 0]}>to code, AI and data.</Label>
        <Label font="vt323" size={0.135} color="#4a3524" position={[0, -0.92, 0]}>One engineer.</Label>
        <Label font="vt323" size={0.135} color="#4a3524" position={[0, -1.07, 0]}>Zero agents in between.</Label>
      </group>
      {/* hooded lamps lighting the board */}
      {[-1.4, 0, 1.4].map((x) => (
        <group key={x} position={[x, 5.05, 0.5]}>
          <mesh position={[0, 0, -0.3]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.015, 0.015, 0.6, 6]} /><meshStandardMaterial color={P.chromeDark} metalness={0.8} roughness={0.4} /></mesh>
          <mesh rotation={[0.6, 0, 0]}><coneGeometry args={[0.16, 0.22, 12, 1, true]} /><meshStandardMaterial color={P.mintDeep} metalness={0.3} roughness={0.5} side={THREE.DoubleSide} /></mesh>
          <Lamp position={[0, -0.1, 0.05]} offset={3.2 + x * 0.1} intensity={2.6} distance={6} size={0.045} light={x === 0} />
        </group>
      ))}
    </group>
  );
}
