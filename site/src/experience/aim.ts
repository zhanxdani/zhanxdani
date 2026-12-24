import * as THREE from 'three';
import type { ZoneId } from '../content';
import { CAMS, HOME, type CamPreset } from '../scene/layout';
import { LENS } from '../scene/seat/head';
import type { Shift } from '../scene/shift';
import { fit } from '../scene/view';
import { useScreen } from '../state/screen';
import { room } from '../ui/dock';

/** Where the camera belongs in the window as it is now. */
export type Aim = { preset: CamPreset; eye: THREE.Vector3; look: THREE.Vector3; /** How far it is from one to the other. */ far: number; /** How far the picture makes way for what lies over it. */ shift: Shift };

/** For looking at a zone with its panel open, or, without one, at the whole diner. */
export function aim(zone: ZoneId | null): Aim {
  const s = useScreen.getState(), preset = zone ? CAMS[zone] : HOME, view = s.upright ? preset.tall : preset.wide;
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), shift = { x: 0, y: 0 };
  fit(view, room(s, !!zone), s.w / s.h, s.upright ? LENS.tall : LENS.wide, eye, look, shift);
  return { preset, eye, look, far: eye.distanceTo(look), shift };
}
