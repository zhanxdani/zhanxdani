import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { lightLive } from '../hall/live';
import { BASKET, desk } from './desk';

/** How long a ball flies, in seconds, how high it goes over the straight way, and how many are kept. */
const FLIGHT = 0.8, ARC = 0.42, MANY = 8;

const mouth = new THREE.Vector3(...BASKET.at), at = new THREE.Vector3(), rim = new THREE.Vector3(), floor = new THREE.Vector3();
const spin = new THREE.Quaternion(), axis = new THREE.Vector3(0.6, 0.3, 0.74), whole = new THREE.Vector3(1, 1, 1), pose = new THREE.Matrix4();

/** The paper balls that were thrown at the lab's waste basket. Those that missed lie about on the floor. */
export function Balls() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geometry, material } = useMemo(() => {
    const geometry = new THREE.IcosahedronGeometry(0.034, 1), pos = geometry.getAttribute('position'), p = new THREE.Vector3();
    // crumpled: every corner is somewhere between the middle and where it was, and always the same one for the same corner
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      const n = Math.sin(Math.round(p.x * 1e3) * 12.99 + Math.round(p.y * 1e3) * 78.23 + Math.round(p.z * 1e3) * 37.72) * 43758.55;
      p.multiplyScalar(0.72 + 0.36 * (n - Math.floor(n)));
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    geometry.computeVertexNormals();
    const material = new THREE.MeshStandardMaterial({ color: '#efe4c8', roughness: 0.95 });
    lightLive(material);
    return { geometry, material };
  }, []);

  useFrame(({ camera }) => {
    const balls = ref.current!;
    balls.visible = desk.balls.length > 0;
    balls.count = desk.balls.length;
    desk.balls.forEach((b, i) => {
      // out of the hand, which is down on the right
      if (Number.isNaN(b.from.x)) b.from.set(0.2, -0.22, -0.35).applyMatrix4(camera.matrixWorld);
      const t = (performance.now() - b.at) / 1000 / FLIGHT, a = b.at;
      rim.copy(mouth);
      if (!b.hit) { rim.x -= BASKET.r + 0.03; rim.z += 0.05; }
      if (t < 1) {
        at.lerpVectors(b.from, rim, t);
        at.y += 4 * ARC * t * (1 - t);
      } else {
        // in: down to the others. Missed: off the rim, one hop, and still
        const k = Math.min(1, (t - 1) / (b.hit ? 0.25 : 0.55));
        floor.set(mouth.x + Math.cos(a) * 0.055, 0.14 + (Math.floor(b.at) % 3) * 0.035, mouth.z + Math.sin(a) * 0.055);
        if (!b.hit) floor.set(mouth.x - 0.38 - 0.16 * Math.abs(Math.cos(a)), 0.034, mouth.z + 0.1 + 0.3 * Math.sin(a));
        at.lerpVectors(rim, floor, k);
        if (!b.hit) at.y += 0.36 * k * (1 - k);
      }
      balls.setMatrixAt(i, pose.compose(at, spin.setFromAxisAngle(axis, a + Math.min(t, 1.4) * 9), whole));
    });
    balls.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, material, MANY]} visible={false} frustumCulled={false} />;
}
