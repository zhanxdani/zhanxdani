import { useLayoutEffect } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../lib/palette';

const R = 60;
/** The painting is mirrored twice around the horizon, so each copy spans half the circle. */
const H = (Math.PI * R * 864) / 1536;
/** The painted horizon sits 29.4% up from the bottom edge. */
const HORIZON = 0.294;
const GROUND_Y = -0.12;

/**
 * The dusk-desert backdrop: a painted sky wrapped around the diorama and a
 * sand floor that runs out to meet it, fading into the painting's own dusk.
 */
export function Sky() {
  const [sky, sand] = useTexture(['/art/sky.webp', '/art/sand.webp']);
  useLayoutEffect(() => {
    sky.colorSpace = THREE.SRGBColorSpace;
    sky.wrapS = THREE.MirroredRepeatWrapping;
    sky.repeat.set(2, 1);
    sky.needsUpdate = true;
    sand.colorSpace = THREE.SRGBColorSpace;
    sand.wrapS = sand.wrapT = THREE.MirroredRepeatWrapping;
    sand.repeat.set(26, 26);
    sand.anisotropy = 8;
    sand.needsUpdate = true;
  }, [sky, sand]);
  return (
    <group>
      <mesh position={[0, GROUND_Y + H / 2 - H * HORIZON, 0]} rotation={[0, Math.PI * 0.75, 0]}>
        <cylinderGeometry args={[R, R, H, 64, 1, true]} />
        <meshBasicMaterial map={sky} side={THREE.BackSide} fog={false} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, GROUND_Y + H * (1 - HORIZON) - 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 0.5, 48]} />
        <meshBasicMaterial color={P.night} fog={false} toneMapped={false} />
      </mesh>
      <mesh receiveShadow position={[0, GROUND_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 0.5, 64]} />
        <meshStandardMaterial map={sand} color="#9a6a58" roughness={1} />
      </mesh>
    </group>
  );
}
