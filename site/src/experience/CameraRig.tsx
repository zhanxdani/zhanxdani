import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import gsap from 'gsap';
gsap.ticker.lagSmoothing(0);
import * as THREE from 'three';
import { useStore } from '../state/store';
import type { ZoneId } from '../content';
import { HOME, INTRO_POS } from '../scene/layout';
import { play } from '../audio/sound';
import { walker } from '../scene/walk/walk';
import { quit } from '../game/delivery';
import { leaveCar } from '../scene/drive/drive';
import { ahead, stepBack } from '../scene/seat/head';
import { readShift, setShift, type Shift } from '../scene/shift';
import { useScreen } from '../state/screen';
import { aim } from './aim';
import { usePark } from './park';

/**
 * Owns the camera: the intro flight after the lever is pulled, the GSAP flights
 * between zones, and the per-zone orbit limits. The visitor can always orbit.
 * In walk mode, with no zone open, it stands down and scene/walk/Walker.tsx flies the camera; in first
 * person scene/seat/Seat.tsx does, and on the tour tour/Guide.tsx.
 */
export function CameraRig() {
  const controls = useRef<OrbitControlsImpl>(null);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const get = useThree((s) => s.get);
  const reduced = useStore((s) => s.reducedMotion);
  const tween = useRef<gsap.core.Timeline | null>(null);
  /** When the flight that is on lands, and what happens then. */
  const flight = useRef<{ lands: number; onDone?: () => void }>({ lands: 0 });
  /** How far the picture is moved out of the way of what lies over it. */
  const shift = useRef<Shift>({ x: 0, y: 0 });
  /** Whether the visitor has turned the view by hand since the camera landed. */
  const turned = useRef(false);
  const move = () => setShift(camera, get().size, shift.current);

  const flyTo = (zone: ZoneId | null, dur: number, onDone?: () => void) => {
    const c = controls.current;
    if (!c) return;
    tween.current?.kill();
    c.enabled = turned.current = false;
    // free the limits while in flight so the tween is never clamped
    c.minDistance = 0; c.maxDistance = Infinity; c.minPolarAngle = 0; c.maxPolarAngle = Math.PI; c.minAzimuthAngle = -Infinity; c.maxAzimuthAngle = Infinity;
    const { preset, eye, look, far, shift: aside } = aim(zone);
    const duration = reduced ? Math.min(dur, 0.7) : dur, ease = reduced ? 'none' : 'power2.inOut';
    flight.current = { lands: performance.now() + duration * 1000, onDone };
    tween.current = gsap.timeline({
      onUpdate: () => { move(); c.update(); },
      onComplete: () => {
        c.enabled = true;
        c.minDistance = Math.min(preset.minDist, far); c.maxDistance = Math.max(preset.maxDist, far * 1.1);
        c.minPolarAngle = preset.minPolar; c.maxPolarAngle = preset.maxPolar; c.minAzimuthAngle = preset.minAzimuth; c.maxAzimuthAngle = preset.maxAzimuth;
        const { onDone } = flight.current;
        flight.current.onDone = undefined;
        onDone?.();
      },
    })
      .to(camera.position, { x: eye.x, y: eye.y, z: eye.z, duration, ease }, 0)
      .to(c.target, { x: look.x, y: look.y, z: look.z, duration, ease }, 0)
      .to(shift.current, { x: aside.x, y: aside.y, duration, ease }, 0);
  };

  // intro flight
  const phase = useStore((s) => s.phase);
  useEffect(() => {
    if (phase !== 'entering') return;
    camera.position.set(...INTRO_POS);
    controls.current?.target.set(0, 2, 0);
    flyTo(null, 3.4, () => useStore.getState().set({ phase: 'scene' }));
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
    // whoever wants something before the camera has come all the way in has arrived: this flight takes the place of that one
    if (useStore.getState().phase === 'entering') useStore.getState().set({ phase: 'scene' });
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
    flyTo(zone, 1.5, () => {
      if (zone) useStore.getState().set({ glitchAt: performance.now() });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zone, walk, seat, tour]);

  // The window has got another shape: what there is to see finds its place in it again. Whoever has turned the view by hand
  // keeps it as it is, only moved out of the way; but not on a phone that was turned, where that would show the wrong thing.
  const { w, h, upright } = useScreen();
  const last = useRef({ w, h, upright });
  useEffect(() => {
    const before = last.current, c = controls.current, s = useStore.getState();
    last.current = { w, h, upright };
    if (!c || (before.w === w && before.h === h) || s.seat || s.tour || (s.walk && !s.zone) || (s.phase !== 'entering' && s.phase !== 'scene')) return;
    if (turned.current && before.upright === upright) {
      gsap.to(shift.current, { ...aim(s.zone).shift, duration: 0.4, onUpdate: move });
      return;
    }
    const { lands, onDone } = flight.current;
    flyTo(s.zone, Math.max(0.6, (lands - performance.now()) / 1000), onDone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, upright]);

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
      onStart={() => { turned.current = true; }}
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
