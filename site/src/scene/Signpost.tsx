import { useMemo } from 'react';
import { P } from '../lib/palette';
import { textPlate } from '../lib/textures';
import { useMat, usePicture } from './materials';
import { zones, type ZoneId } from '../content';
import { Hoverable, Lamp, LightPool } from './common';
import { useStore } from '../state/store';
import { play } from '../audio/sound';

const colors = ['#d9453a', '#e3b23c', '#5fa893', '#f4e7c5', '#c9973f', '#1f5d5b'];
const fg = ['#f4e7c5', '#2a1a0c', '#0f2a24', '#2a1a0c', '#2a1a0c', '#f4e7c5'];

/** The weathered signpost with one worn tin plate per zone: the site's main navigation. */
export function Signpost() {
  const post = useMat('pole', 2, 4);
  const tin = usePicture('tin');
  const setZone = useStore((s) => s.setZone);
  const plates = useMemo(() => zones.map((z, i) => textPlate(z.label.toUpperCase(), { bg: colors[i], fg: fg[i], font: 'bold 64px Righteous, sans-serif', w: 512, h: 112, wear: tin.image as CanvasImageSource })), [tin]);
  return (
    <group position={[-6.3, 0, 3.6]} rotation={[0, 0.35, 0.03]}>
      <mesh position={[0, 1.9, 0]}><cylinderGeometry args={[0.09, 0.12, 3.8, 12]} /><meshStandardMaterial map={post} bumpMap={post} bumpScale={1.5} roughness={0.95} /></mesh>
      <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[0.35, 0.4, 0.08, 12]} /><meshStandardMaterial color="#3a3a3f" roughness={1} /></mesh>
      <Lamp position={[0, 3.95, 0]} offset={1.2} intensity={1.4} distance={6} size={0.07} />
      <LightPool position={[0, 0.04, 0.4]} size={5} strength={0.28} offset={1.2} />
      {zones.map((z, i) => {
        const y = 3.45 - i * 0.46;
        const side = i % 2 === 0 ? 1 : -1;
        const rot = side * (0.35 + (i % 3) * 0.12);
        return (
          <Hoverable
            key={z.id}
            hid={`sign-${z.id}`}
            position={[0, y, 0]}
            rotation={[0, rot, side * 0.03]}
            onActivate={() => { play('switch', 1.2); setZone(z.id as ZoneId); }}
          >
            <mesh position={[side * 0.62, 0, 0]}>
              <boxGeometry args={[1.25, 0.3, 0.04]} />
              <meshStandardMaterial map={plates[i]} roughness={0.7} metalness={0.2} />
            </mesh>
            {/* pointed end */}
            <mesh position={[side * 1.27, 0, 0]} rotation={[0, 0, side * Math.PI / 4]}>
              <boxGeometry args={[0.21, 0.21, 0.04]} />
              <meshStandardMaterial color={colors[i]} roughness={0.7} metalness={0.2} />
            </mesh>
            <mesh position={[side * 0.06, 0, 0.03]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.02, 6]} /><meshStandardMaterial color={P.chromeDark} metalness={0.9} /></mesh>
          </Hoverable>
        );
      })}
    </group>
  );
}
