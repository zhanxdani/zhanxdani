import { useMemo } from 'react';
import { P } from '../lib/palette';
import { rust, textPlate } from '../lib/textures';
import { sceneText } from '../content';
import { Sky } from './Sky';
import { Lamp, LightPool, StringLights } from './common';
import { useMat, usePicture } from './materials';

function Cactus({ position, scale = 1, rot = 0 }: { position: [number, number, number]; scale?: number; rot?: number }) {
  // ribbed saguaro skin: twelve ribs around the trunk and around each arm
  const trunk = useMat('cactus', 2, 3);
  const arm = useMat('cactus', 2, 1);
  const tip = useMat('cactus', 2, 0.5);
  const skin = (map: typeof trunk) => <meshStandardMaterial map={map} bumpMap={map} bumpScale={1.2} color="#c9d6bd" roughness={0.9} />;
  return (
    <group position={position} scale={scale} rotation={[0, rot, 0]}>
      <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.22, 0.28, 2.2, 14]} />{skin(trunk)}</mesh>
      <mesh position={[0, 2.2, 0]} scale={[1, 0.8, 1]}><sphereGeometry args={[0.22, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />{skin(tip)}</mesh>
      <mesh position={[0.45, 1.3, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.13, 0.15, 0.5, 12]} />{skin(arm)}</mesh>
      <mesh position={[0.62, 1.7, 0]}><cylinderGeometry args={[0.13, 0.14, 0.9, 12]} />{skin(arm)}</mesh>
      <mesh position={[0.62, 2.15, 0]} scale={[1, 0.8, 1]}><sphereGeometry args={[0.13, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />{skin(tip)}</mesh>
      <mesh position={[0.62, 1.3, 0]}><sphereGeometry args={[0.145, 12, 8]} />{skin(tip)}</mesh>
      <mesh position={[-0.4, 0.9, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.14, 0.4, 12]} />{skin(arm)}</mesh>
      <mesh position={[-0.55, 1.25, 0]}><cylinderGeometry args={[0.12, 0.13, 0.75, 12]} />{skin(arm)}</mesh>
      <mesh position={[-0.55, 1.625, 0]} scale={[1, 0.8, 1]}><sphereGeometry args={[0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />{skin(tip)}</mesh>
      <mesh position={[-0.55, 0.9, 0]}><sphereGeometry args={[0.135, 12, 8]} />{skin(tip)}</mesh>
    </group>
  );
}

function RoadSign() {
  const tin = usePicture('tin');
  const plate = useMemo(() => textPlate(sceneText.roadSign, { bg: '#2f5f3a', fg: '#f1e6c8', font: 'bold 60px Righteous, sans-serif', w: 512, h: 256, border: '#f1e6c8', wear: tin.image as CanvasImageSource }), [tin]);
  const rustT = useMemo(() => rust('#6b3a1e'), []);
  return (
    <group position={[9.5, 0, -6]} rotation={[0, -0.6, 0]}>
      <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.06, 0.07, 2.8, 8]} /><meshStandardMaterial map={rustT} roughness={0.9} /></mesh>
      <mesh position={[0, 2.5, 0]} rotation={[0, 0, 0.04]}>
        <boxGeometry args={[1.8, 0.9, 0.05]} />
        <meshStandardMaterial map={plate} roughness={0.8} />
      </mesh>
      {/* bullet holes: every desert sign has them */}
      {[[-0.5, 2.7], [0.3, 2.3], [0.6, 2.75]].map(([x, y], i) => (
        <mesh key={i} position={[x, y, 0.03]}><circleGeometry args={[0.035, 8]} /><meshBasicMaterial color="#000" /></mesh>
      ))}
    </group>
  );
}

export function Ground() {
  const asph = useMat('asphalt', 4, 4, false);
  const drift = useMat('sand', 3, 1.5);
  const pole = useMat('pole', 2, 5);
  return (
    <group>
      <Sky />
      {/* the lot: a pad of cracked asphalt on the desert floor */}
      <mesh receiveShadow position={[0, -0.25, 0]}>
        <cylinderGeometry args={[15, 15.4, 0.5, 64]} />
        <meshStandardMaterial map={asph} bumpMap={asph} bumpScale={1.4} color="#7a6c65" roughness={0.93} />
      </mesh>
      {/* sand drifts at the edges */}
      {[[-10, 2, 0.9], [11, 4, 0.7], [-6, -10, 1.1], [7, -9.5, 0.8], [2, 11, 0.6]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, -0.08, z]} scale={[s * 3.5, s * 0.5, s * 2.2]}>
          <sphereGeometry args={[1, 10, 6]} />
          <meshStandardMaterial map={drift} color="#7c6258" roughness={1} />
        </mesh>
      ))}
      <Cactus position={[-11.5, 0, -4]} scale={1.2} rot={0.4} />
      <Cactus position={[-9, 0, -9]} scale={0.9} rot={2.1} />
      <Cactus position={[12, 0, 2]} scale={1.05} rot={1.2} />
      <Cactus position={[6, 0, -11]} scale={1.3} rot={2.8} />
      <Cactus position={[-12.5, 0, 6]} scale={0.8} rot={0.9} />
      <RoadSign />
      {/* a leaning, rusted power pole with a hooded street lamp */}
      <group position={[8.5, 0, 6.5]} rotation={[0, 0, -0.06]}>
        <mesh position={[0, 2.5, 0]}><cylinderGeometry args={[0.09, 0.12, 5, 12]} /><meshStandardMaterial map={pole} bumpMap={pole} bumpScale={1.5} roughness={0.95} /></mesh>
        <mesh position={[0, 4.6, 0]}><boxGeometry args={[1.2, 0.08, 0.08]} /><meshStandardMaterial color="#4a3324" roughness={1} /></mesh>
        <mesh position={[-0.55, 4.45, 0]}><coneGeometry args={[0.22, 0.2, 14, 1, true]} /><meshStandardMaterial color={P.mintDeep} roughness={0.5} side={2} /></mesh>
        <Lamp position={[-0.55, 4.36, 0]} offset={2.6} intensity={2.2} distance={11} size={0.07} />
      </group>
      <LightPool position={[8.1, 0.03, 6.5]} size={8} strength={0.32} offset={2.6} />
      {/* festoons from the roof corner out to the pole, and across to the billboard */}
      <StringLights from={[5.2, 4.05, 3.9]} to={[8.75, 4.6, 6.5]} count={9} sag={0.5} offset={2.5} />
      <StringLights from={[8.75, 4.6, 6.5]} to={[10.3, 4.75, 0.4]} count={12} sag={0.7} offset={2.9} />
      {/* the light that spills out of the diner onto the lot */}
      <LightPool position={[0, 0.03, 5.6]} size={[18, 10]} strength={0.5} offset={1.6} />
    </group>
  );
}
