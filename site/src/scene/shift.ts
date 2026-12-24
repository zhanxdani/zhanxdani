import type * as THREE from 'three';

/** How far a camera's picture is moved out of the way of what lies over it: to the left and up, as shares of its width and its height. */
export type Shift = { x: number; y: number };

export function readShift(camera: THREE.Camera): Shift {
  const v = (camera as THREE.PerspectiveCamera).view;
  return v?.enabled ? { x: v.offsetX / v.fullWidth, y: v.offsetY / v.fullHeight } : { x: 0, y: 0 };
}

export function setShift(camera: THREE.PerspectiveCamera, { width: w, height: h }: { width: number; height: number }, { x, y }: Shift) {
  if (Math.abs(x) > 1e-4 || Math.abs(y) > 1e-4) camera.setViewOffset(w, h, x * w, y * h, w, h);
  else if (camera.view?.enabled) camera.clearViewOffset();
}
