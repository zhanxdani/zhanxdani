import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { powerAt } from '../../lib/power';
import { useStore } from '../../state/store';
import { BEAM, beamGeometry, poolTexture } from '../fx';
import { day } from '../daylight';

/** Where the delivery car's headlamps are, in the car's own frame (nose along +x), and how far they reach. */
const LAMP = { x: 2.2, y: 0.7, half: 0.58, reach: 6.5 };
/** The car's place in the power-on sequence. */
const OFFSET = 2.4;

/** The beams and the pool of light ahead of them, as one group in the car's frame. */
function makeRig() {
  const beam = new THREE.Mesh(
    beamGeometry(LAMP.x, LAMP.y, LAMP.half, LAMP.reach, 0.95),
    new THREE.ShaderMaterial({ vertexShader: BEAM.vertex, fragmentShader: BEAM.fragment, uniforms: { uColor: { value: new THREE.Color(P.lampHot) }, uPower: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  beam.renderOrder = 3;
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(LAMP.reach * 1.25, 3.6),
    new THREE.MeshBasicMaterial({ map: poolTexture(), color: P.lampHot, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(LAMP.x + LAMP.reach * 0.55, 0.035, 0);
  pool.renderOrder = 2;
  const group = new THREE.Group();
  group.add(beam, pool);
  group.visible = false;
  group.userData.noCast = true;
  return { group, beam, pool };
}

/**
 * The delivery car's headlamps after dark: two beams in the dusty air and the light they throw on
 * the ground ahead. No light source, and by day there is nothing to draw. The beams are hung on
 * the car's own group, found by the name its hover target carries, so they go wherever the car
 * goes without the car's model knowing about them.
 */
export function CarBeams() {
  const scene = useThree((s) => s.scene);
  const reduced = useStore((s) => s.reducedMotion);
  const rig = useRef<ReturnType<typeof makeRig> | null>(null);
  useEffect(() => {
    const r = (rig.current = makeRig());
    return () => {
      rig.current = null;
      r.group.removeFromParent();
      r.beam.geometry.dispose(); r.beam.material.dispose();
      r.pool.geometry.dispose(); r.pool.material.dispose();
    };
  }, []);
  useFrame(() => {
    if (!rig.current) return;
    const { group, beam, pool } = rig.current;
    // the car mounts when it mounts: look for it until it is there
    if (!group.parent) scene.getObjectByName('delivery')?.parent?.add(group);
    const p = powerAt(useStore.getState().powerT, OFFSET, 0.5, reduced) * day.night;
    group.visible = p > 0.01;
    beam.material.uniforms.uPower.value = p * 0.34;
    pool.material.opacity = p * 0.22;
  });
  return null;
}
