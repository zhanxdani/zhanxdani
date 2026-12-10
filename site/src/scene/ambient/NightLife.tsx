import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { useStore } from '../../state/store';
import { moteTexture } from '../fx';
import { day } from '../daylight';
import { rng } from '../terrain';

/** The lamps the moths come to: the street lamp, the two festoons, the roof's edge. Each with how many it draws. */
const LAMPS: [number, number, number, number][] = [
  [7.95, 4.3, 6.5, 0.4],
  [6.9, 3.95, 5.1, 0.2],
  [9.6, 4.05, 3.5, 0.2],
  [-0.4, 3.75, 3.5, 0.2],
];

/**
 * What comes out after dark: moths circling the lamps, and fireflies low over the scrub at the
 * edge of the lot. Two sets of points; both fade in with the night and hold still when motion
 * is reduced.
 */
export function NightLife() {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const M = mobile ? 12 : 28, F = mobile ? 16 : 40;
  const moths = useRef<THREE.Points>(null), flies = useRef<THREE.Points>(null);
  const mothMat = useRef<THREE.PointsMaterial>(null), flyMat = useRef<THREE.PointsMaterial>(null);
  const tex = useMemo(() => moteTexture(), []);
  const data = useMemo(() => {
    const rand = rng(77);
    // a moth: its lamp, the size and tilt of its orbit, its speed and where on the orbit it starts
    const moth = Array.from({ length: M }, () => {
      let pick = rand(), lamp = 0;
      while (lamp < LAMPS.length - 1 && pick > LAMPS[lamp][3]) { pick -= LAMPS[lamp][3]; lamp++; }
      return { lamp, r: 0.22 + rand() * 0.55, tilt: (rand() - 0.5) * 1.6, speed: (2.2 + rand() * 3.2) * (rand() < 0.5 ? -1 : 1), ph: rand() * 6.28 };
    });
    // a firefly: a home out by the rim of the lot, on the side the visitor sees, and its own rhythm
    const fly = Array.from({ length: F }, () => {
      const a = -0.5 + rand() * 4.1, r = 10.5 + rand() * 6.5;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r * 0.82 + 2, y: 0.35 + rand() * 1.3, ph: rand() * 6.28, rate: 0.5 + rand() * 0.7 };
    });
    const buffer = (n: number) => new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    const mothGeo = new THREE.BufferGeometry().setAttribute('position', buffer(M));
    const flyGeo = new THREE.BufferGeometry().setAttribute('position', buffer(F)).setAttribute('color', buffer(F));
    return { moth, fly, mothGeo, flyGeo };
  }, [M, F]);
  const amber = useMemo(() => new THREE.Color('#ffc861'), []);

  useFrame(({ clock }) => {
    const on = powerAt(useStore.getState().powerT, 3, 0.8, reduced);
    const dark = day.night;
    const show = dark > 0.04 && on > 0;
    if (moths.current) moths.current.visible = show;
    if (flies.current) flies.current.visible = show;
    if (!show) return;
    const t = reduced ? 0 : clock.elapsedTime;
    if (!moths.current || !flies.current) return;
    const { moth, fly } = data;
    // the points' own buffers, reached through the meshes
    const mothAt = moths.current.geometry.attributes.position as THREE.BufferAttribute, mothPos = mothAt.array as Float32Array;
    const flyAt = flies.current.geometry.attributes.position as THREE.BufferAttribute, flyPos = flyAt.array as Float32Array;
    const flyTint = flies.current.geometry.attributes.color as THREE.BufferAttribute, flyCol = flyTint.array as Float32Array;
    for (let i = 0; i < M; i++) {
      const m = moth[i], L = LAMPS[m.lamp];
      // a wobbling, tilted loop that keeps closing in on the bulb and being thrown back out
      const a = m.ph + t * m.speed, r = m.r * (0.75 + 0.35 * Math.sin(t * 1.7 + m.ph * 3));
      mothPos[i * 3] = L[0] + Math.cos(a) * r;
      mothPos[i * 3 + 1] = L[1] - 0.15 + Math.sin(a) * r * Math.sin(m.tilt) + Math.sin(t * 5.1 + m.ph) * 0.05;
      mothPos[i * 3 + 2] = L[2] + Math.sin(a) * r * Math.cos(m.tilt);
    }
    for (let i = 0; i < F; i++) {
      const f = fly[i];
      flyPos[i * 3] = f.x + Math.sin(t * 0.31 * f.rate + f.ph) * 0.9;
      flyPos[i * 3 + 1] = f.y + Math.sin(t * 0.53 * f.rate + f.ph * 2) * 0.3;
      flyPos[i * 3 + 2] = f.z + Math.cos(t * 0.27 * f.rate + f.ph * 1.3) * 0.9;
      // each one glows for a breath and goes dark for two; with motion reduced they simply glow
      const glow = reduced ? 0.7 : Math.pow(Math.max(0, Math.sin(t * f.rate * 1.4 + f.ph)), 3);
      flyCol[i * 3] = amber.r * glow; flyCol[i * 3 + 1] = amber.g * glow; flyCol[i * 3 + 2] = amber.b * glow;
    }
    mothAt.needsUpdate = flyAt.needsUpdate = flyTint.needsUpdate = true;
    if (mothMat.current) mothMat.current.opacity = Math.min(1, dark * 1.6) * on * 0.85;
    if (flyMat.current) flyMat.current.opacity = Math.max(0, dark * 1.5 - 0.5) * on;
  });

  return (
    <group userData={{ noCast: true }}>
      <points ref={moths} geometry={data.mothGeo} frustumCulled={false} visible={false} renderOrder={4}>
        <pointsMaterial ref={mothMat} map={tex} color={P.lampHot} size={0.085} sizeAttenuation transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <points ref={flies} geometry={data.flyGeo} frustumCulled={false} visible={false} renderOrder={4}>
        <pointsMaterial ref={flyMat} map={tex} vertexColors size={0.16} sizeAttenuation transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  );
}
