import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
gsap.ticker.lagSmoothing(0);
import * as THREE from 'three';
import { useStore } from '../state/store';
import { CAMS, HOME, INTRO_POS, type CamPreset } from '../scene/layout';
import { play } from '../audio/sound';
import { walker } from '../scene/walk/walk';
import { quit } from '../game/delivery';
import { leaveCar } from '../scene/drive/drive';
import { ahead, stepBack } from '../scene/seat/head';
import { readShift, setShift } from '../scene/shift';
import { usePark } from './park';

/**
 * Owns the camera: the intro flight after the lever is pulled, the GSAP flights
 * between zones, and the per-zone orbit limits. The visitor can always orbit.
 * In walk mode, with no zone open, it stands down and scene/walk/Walker.tsx flies the camera; in first
 * person scene/seat/Seat.tsx does, and on the tour tour/Guide.tsx.
 */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const tween = useRef<gsap.core.Timeline | null>(null);

  const applyLimits = (p: CamPreset) => {
    const c = controls.current;
    if (!c) return;
    c.minDistance = p.minDist * (mobile ? 1.1 : 1);
    c.maxDistance = p.maxDist * (mobile ? 1.6 : 1);
    c.minPolarAngle = p.minPolar;
    c.maxPolarAngle = p.maxPolar;
    c.minAzimuthAngle = p.minAzimuth;
    c.maxAzimuthAngle = p.maxAzimuth;
  };

  /** The picture moved up over a phone's sheet; whoever had the camera before may have left it moved aside too. */
  const shift = useRef({ x: 0, y: 0 });
  const move = () => setShift(camera as THREE.PerspectiveCamera, size, shift.current);

  /** Portrait phones see the same framing from further back. */
  const fit = (p: CamPreset): [number, number, number] => {
    if (!mobile) return p.pos;
    if (p.phone) return p.phone.pos;
    const t = new THREE.Vector3(...p.target), v = new THREE.Vector3(...p.pos).sub(t).multiplyScalar(p === HOME ? 1.13 : 1.25).add(t);
    return [v.x, v.y, v.z];
  };
  /** On a phone the info sheet covers the lower half, so aim lower to lift the object into the top half. */
  const fitTarget = (p: CamPreset): [number, number, number] => (mobile && p.phone ? p.phone.target : mobile && p !== HOME ? [p.target[0], p.target[1] - 1.1, p.target[2]] : p.target);

  const flyTo = (p: CamPreset, dur: number, onDone?: () => void) => {
    const c = controls.current;
    if (!c) return;
    tween.current?.kill();
    c.enabled = false;
    // free the limits while in flight so the tween is never clamped
    c.minDistance = 0; c.maxDistance = Infinity; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI; c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity;
    const pos = fit(p);
    const d = reduced ? Math.min(dur, 0.7) : dur;
    const ease = reduced ? 'none' : 'power2.inOut';
    const tl = gsap.timeline({
      onUpdate: () => c.update(),
      onComplete: () => { c.enabled = true; applyLimits(p); onDone?.(); },
    });
    tl.to(camera.position, { x: pos[0], y: pos[1], z: pos[2], duration: d, ease }, 0);
    const tg = fitTarget(p);
    tl.to(c.target, { x: tg[0], y: tg[1], z: tg[2], duration: d, ease }, 0);
    const up = mobile && p.phone ? p.phone.lift : 0;
    if (up !== shift.current.y || shift.current.x) tl.to(shift.current, { x: 0, y: up, duration: d, ease, onUpdate: move }, 0);
    tween.current = tl;
  };

  // intro flight
  const phase = useStore((s) => s.phase);
  useEffect(() => {
    if (phase !== 'entering') return;
    camera.position.set(...INTRO_POS);
    controls.current?.target.set(0, 2, 0);
    flyTo(HOME, 3.4, () => useStore.getState().set({ phase: 'scene' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // zone flights, and handing the camera to walk mode and taking it back
  const zone = useStore((s) => s.zone);
  const walk = useStore((s) => s.walk);
  const seat = useStore((s) => s.seat);
  const tour = useStore((s) => s.tour);
  const first = useRef(true);
  const following = useRef(false), seated = useRef(false), touring = useRef(false);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const c = controls.current;
    if (!c) return;
    if (seat || tour) {
      tween.current?.kill();
      c.enabled = false;
      following.current = false;
      seated.current = seat;
      touring.current = tour;
      return;
    }
    if (seated.current || touring.current) {
      // whoever takes over looks where the visitor looked last
      if (seated.current) ahead(c.target); else camera.getWorldDirection(c.target).multiplyScalar(6).add(camera.position);
      Object.assign(shift.current, readShift(camera));
      seated.current = touring.current = false;
    }
    if (walk && !zone) {
      // the follow camera picks up from wherever this one was looking
      tween.current?.kill();
      c.enabled = false;
      shift.current.x = shift.current.y = 0;
      move();
      if (!following.current) walker.look.copy(c.target);
      following.current = true;
      return;
    }
    // coming back from the follow camera: start the flight from where it was looking
    if (following.current) { c.target.copy(walker.look); following.current = false; }
    const p = zone ? CAMS[zone] : HOME;
    flyTo(p, 1.5, () => {
      if (zone) useStore.getState().set({ glitchAt: performance.now() });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone, walk, seat, tour]);

  // Escape = back: the loyalty card first, then from a thing to the room and up from the chair, out of a zone, a delivery shift, the car, and walk mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || usePark.getState().parked) return;
      const s = useStore.getState();
      if (s.cardOpen || s.zone || (!s.admin && (s.game.status !== 'idle' || s.driving || s.walk))) play('tap');
      if (s.cardOpen) s.set({ cardOpen: false });
      else if (s.seat) stepBack();
      else if (s.zone) s.setZone(null);
      else if (s.admin) return;
      else if (s.game.status !== 'idle') quit();
      else if (s.driving) leaveCar();
      else if (s.walk) s.set({ walk: false });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
      target={[0, 1.6, 0]}
      minDistance={HOME.minDist}
      maxDistance={HOME.maxDist}
      minPolarAngle={HOME.minPolar}
      maxPolarAngle={HOME.maxPolar}
      minAzimuthAngle={HOME.minAzimuth}
      maxAzimuthAngle={HOME.maxAzimuth}
    />
  );
}
