import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useStore } from '../state/store';

/** `#debug` in the address opens a lil-gui panel with scene knobs. Loaded lazily so visitors never pay for it. */
export function DebugPanel() {
  const debug = useStore((s) => s.debug);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (!debug) return;
    let gui: { destroy: () => void } | undefined;
    import('lil-gui').then(({ GUI }) => {
      const g = new GUI({ title: 'Reactor control room' });
      gui = g;
      const st = useStore.getState();
      const fx = { ...st.fx };
      const f = g.addFolder('Post-processing');
      f.add(fx, 'bloom', 0, 3, 0.05).onChange(() => useStore.setState({ fx: { ...fx } }));
      f.add(fx, 'bloomThreshold', 0, 2, 0.05).onChange(() => useStore.setState({ fx: { ...fx } }));
      f.add(fx, 'grain').onChange(() => useStore.setState({ fx: { ...fx } }));
      f.add(fx, 'aberration').onChange(() => useStore.setState({ fx: { ...fx } }));
      const r = g.addFolder('Renderer');
      const rp = { exposure: gl.toneMappingExposure, dpr: Math.min(2, window.devicePixelRatio) };
      r.add(rp, 'exposure', 0.3, 2.5, 0.05).onChange((v: number) => (gl.toneMappingExposure = v));
      r.add(rp, 'dpr', 0.5, 2, 0.25).onChange((v: number) => gl.setPixelRatio(v));
      const c = g.addFolder('Camera (read-only)');
      c.add(camera.position, 'x').listen().disable();
      c.add(camera.position, 'y').listen().disable();
      c.add(camera.position, 'z').listen().disable();
      const e = g.addFolder('Easter eggs');
      e.add({ overload: () => useStore.setState({ overload: true }) }, 'overload');
      e.add({ pineapple: () => useStore.setState({ pineapple: true }) }, 'pineapple');
      e.add({ unlock: () => useStore.setState({ viewedPizzas: ['tourricon', 'fit-fresh', 'mobile-jarvis', 'jpass'] }) }, 'unlock');
    });
    return () => gui?.destroy();
  }, [debug, gl, camera]);
  return null;
}
