import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { walker } from './walk';

export const LOOK = { minPitch: 0.06, maxPitch: 1.15, minDist: 2.4, maxDist: 10 };

/**
 * The follow camera's hand controls, shared by the courier and the car: drag on the scene to
 * turn it, the wheel or a pinch to move it in and out.
 */
export function useLook(active: boolean) {
  const dom = useThree((s) => s.gl.domElement);
  useEffect(() => {
    if (!active) return;
    const touches = new Map<number, [number, number]>();
    let spread = 0;
    const down = (e: PointerEvent) => { touches.set(e.pointerId, [e.clientX, e.clientY]); spread = 0; };
    const up = (e: PointerEvent) => { touches.delete(e.pointerId); spread = 0; };
    const move = (e: PointerEvent) => {
      const last = touches.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()];
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (spread) walker.dist = THREE.MathUtils.clamp(walker.dist * (spread / d), LOOK.minDist, LOOK.maxDist);
        spread = d;
        return;
      }
      walker.yaw -= dx * 0.0052;
      walker.pitch = THREE.MathUtils.clamp(walker.pitch + dy * 0.004, LOOK.minPitch, LOOK.maxPitch);
      walker.dragged = performance.now() / 1000;
    };
    const wheel = (e: WheelEvent) => { walker.dist = THREE.MathUtils.clamp(walker.dist * (1 + Math.sign(e.deltaY) * 0.1), LOOK.minDist, LOOK.maxDist); };
    dom.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    dom.addEventListener('wheel', wheel, { passive: true });
    return () => {
      dom.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      dom.removeEventListener('wheel', wheel);
    };
  }, [active, dom]);
}
