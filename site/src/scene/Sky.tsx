import { useLayoutEffect, useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { SUN_AZIMUTH } from './layout';

const R = 60;
/** The painting is mirrored twice around the horizon, so each copy spans half the circle. */
const H = (Math.PI * R * 864) / 1536;
/** The painted horizon sits 26.5% up from the bottom edge. */
const HORIZON = 0.2646;
const GROUND_Y = -0.12;
/** The whole frame is exposed for the sunlit dirt, which would leave the painting dull: lift it back. */
const GAIN = 1.3;

/**
 * The golden-hour backdrop: a painted sky wrapped around the diorama, its glow turned
 * to where the sun stands. The sand that runs out to meet it is the terrain in Desert.tsx.
 */
export function Sky() {
  const sky = useTexture('/art/sky.webp');
  useLayoutEffect(() => {
    sky.colorSpace = THREE.SRGBColorSpace;
    sky.wrapS = THREE.MirroredRepeatWrapping;
    sky.repeat.set(2, 1);
    sky.needsUpdate = true;
  }, [sky]);
  const gain = useMemo(() => new THREE.Color(GAIN, GAIN, GAIN), []);
  const cap = useMemo(() => new THREE.Color(P.zenith).multiplyScalar(GAIN), []);
  return (
    <group>
      <mesh position={[0, GROUND_Y + H / 2 - H * HORIZON, 0]} rotation={[0, SUN_AZIMUTH, 0]}>
        <cylinderGeometry args={[R, R, H, 64, 1, true]} />
        <meshBasicMaterial map={sky} color={gain} side={THREE.BackSide} fog={false} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[0, GROUND_Y + H * (1 - HORIZON) - 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 0.5, 48]} />
        <meshBasicMaterial color={cap} fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
