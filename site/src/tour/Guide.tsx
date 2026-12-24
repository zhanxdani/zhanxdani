import { useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { OrbitControls } from 'three-stdlib';
import * as THREE from 'three';
import { usePark } from '../experience/park';
import { HOME } from '../scene/layout';
import { useStore } from '../state/store';
import { begin, tick } from './tour';

/** How far the camera is from the diner when a visitor has landed: whoever scrolls on from there wants to be shown round. */
const FAR = new THREE.Vector3(...HOME.pos).distanceTo(new THREE.Vector3(...HOME.target)) - 0.05;
/** Milliseconds without a turn of the wheel that make the next one a new wish, and not the rest of the last. */
const PAUSE = 300;

/** Leads the camera on the tour. It stands first in the scene, for everything that goes by the camera to go by where it is in this frame. */
export function Guide() {
  const get = useThree((s) => s.get);
  useFrame(({ camera, size }, dt) => {
    if (useStore.getState().tour) tick(Math.min(dt, 0.1), camera as THREE.PerspectiveCamera, size);
  });

  // the wheel comes closer to the diner and goes back again; from where it all began it leads on into the tour
  useEffect(() => {
    // (before the controls get to hear of it: they listen further out)
    const picture = get().gl.domElement;
    let last = 0;
    const onWheel = (e: WheelEvent) => {
      const before = last, s = useStore.getState(), { camera, controls } = get();
      last = e.timeStamp;
      if (e.ctrlKey || e.deltaY <= 0 || usePark.getState().parked) return;
      if (s.phase !== 'scene' || s.tour || s.zone || s.walk || s.driving || s.admin || s.cardOpen || s.game.status !== 'idle') return;
      const orbit = controls as unknown as OrbitControls | null;
      if (!orbit?.enabled || camera.position.distanceTo(orbit.target) < FAR) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.timeStamp - before > PAUSE) begin();
    };
    picture.addEventListener('wheel', onWheel, { passive: false });
    return () => picture.removeEventListener('wheel', onWheel);
  }, [get]);
  return null;
}
