import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { useStore } from '../../state/store';
import { BEAM } from '../fx';
import { LightPool } from '../common';
import { day } from '../daylight';

/** Two headlamp beams as one geometry: cones lying along +x from `x`, at height `y`, `half` apart either side. */
export function beamGeometry(x: number, y: number, half: number, length: number, radius: number) {
  return mergeGeometries([1, -1].map((side) => {
    const g = new THREE.CylinderGeometry(0.06, radius, length, 20, 1, true);
    // the cone is built standing on its mouth: laid down with its apex at the lamp, dipped toward the road
    g.translate(0, -length / 2, 0);
    g.rotateZ(Math.PI / 2 - 0.05);
    g.translate(x, y, side * half);
    return g;
  }))!;
}

/**
 * Headlamps after dark, for a car whose nose points along +x: the two beams in the dusty air and
 * the light they throw on the ground ahead. No light source: by day there is nothing to draw.
 */
export function CarBeams({ x = 2.2, y = 0.7, half = 0.58, reach = 6.5, offset = 2.4 }: { x?: number; y?: number; half?: number; reach?: number; offset?: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const geo = useMemo(() => beamGeometry(x, y, half, reach, 0.95), [x, y, half, reach]);
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(P.lampHot) }, uPower: { value: 0 } }), []);
  useFrame(() => {
    const p = powerAt(useStore.getState().powerT, offset, 0.5, reduced) * day.night;
    if (mesh.current) mesh.current.visible = p > 0.01;
    if (mat.current) mat.current.uniforms.uPower.value = p * 0.34;
  });
  return (
    <group userData={{ noCast: true }}>
      <mesh ref={mesh} geometry={geo} renderOrder={3} visible={false}>
        <shaderMaterial ref={mat} vertexShader={BEAM.vertex} fragmentShader={BEAM.fragment} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
      <LightPool dark position={[x + reach * 0.55, 0.035, 0]} size={[reach * 1.25, 3.6]} strength={0.55} offset={offset} color={P.lampHot} />
    </group>
  );
}
