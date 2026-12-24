import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { advance, alarm, day, greet } from './daylight';
import { dustColor } from './dust';
import { Sun } from './sun';

const HAZE = new THREE.Color(P.haze), RED = new THREE.Color(P.red);

/**
 * Runs the clock and lights the scene by it: the sun (or the moon), the sky's bounce off the
 * dirt, a cool fill in the shade, the colour of the lot's dust, and how far the camera's iris is
 * open. It is mounted first and runs ahead of everything else, so the rest of the scene reads
 * this frame's values.
 */
export function Daylight() {
  const hemi = useRef<THREE.HemisphereLight>(null);
  const amb = useRef<THREE.AmbientLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);

  useFrame(({ gl }, dt) => {
    const s = useStore.getState();
    if (s.phase === 'scene') greet();
    advance(Math.min(dt, 0.1), s.phase === 'scene', s.reducedMotion);
    if (hemi.current) {
      hemi.current.color.copy(day.sky);
      hemi.current.groundColor.copy(day.ground);
      hemi.current.intensity = day.hemi;
      // an alarm glows down on everything, whatever the hour
      hemi.current.color.r += RED.r * alarm.value / day.hemi;
      hemi.current.groundColor.r += RED.r * 0.4 * alarm.value / day.hemi;
    }
    // the two small fills follow the sky light: both are its colour, and fade with it
    if (amb.current) { amb.current.color.copy(day.sky); amb.current.intensity = 0.2 * day.hemi; }
    if (fill.current) { fill.current.color.copy(day.sky); fill.current.intensity = 0.4 * day.hemi * (1 - 0.6 * day.night); }
    // the dust on the lot is the colour the painted sky has at the horizon: that haze, settled
    dustColor.value.copy(HAZE).multiply(day.low);
    gl.toneMappingExposure = day.exposure * day.gain;
  }, -1);

  return (
    <>
      <Sun />
      <hemisphereLight ref={hemi} intensity={0.5} color="#cfd0ea" groundColor="#c47a4c" />
      <ambientLight ref={amb} intensity={0.1} color="#b9c2e8" />
      <directionalLight ref={fill} position={[8, 6, 14]} intensity={0.2} color="#c9d0ee" />
    </>
  );
}
