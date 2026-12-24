import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { products } from '../content';
import { useStore } from '../state/store';
import { day, useDay } from '../scene/daylight';

/** `#debug` in the address opens a lil-gui panel with scene knobs. Loaded lazily so visitors never pay for it. */
export function DebugPanel() {
  const debug = useStore((s) => s.debug);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  // What one frame costs, every pass of the post-processing chain included. The renderer resets its
  // counters on each pass, so with the panel open they are left to add up and read once per frame.
  const stats = useRef({ drawCalls: 0, triangles: 0, geometries: 0, textures: 0, dpr: 1 });
  useEffect(() => {
    if (!debug) return;
    gl.info.autoReset = false;
    return () => { gl.info.autoReset = true; };
  }, [debug, gl]);
  useFrame(() => {
    if (!debug) return;
    const s = stats.current;
    s.drawCalls = gl.info.render.calls;
    s.triangles = gl.info.render.triangles;
    s.geometries = gl.info.memory.geometries;
    s.textures = gl.info.memory.textures;
    s.dpr = gl.getPixelRatio();
    gl.info.reset();
  });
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
      // the hour sets the exposure every frame, so the knob is a gain on top of it
      const rp = { exposure: day.gain, dpr: Math.min(2, window.devicePixelRatio) };
      r.add(rp, 'exposure', 0.3, 2.5, 0.05).onChange((v: number) => (day.gain = v));
      r.add(rp, 'dpr', 0.5, 2, 0.25).onChange((v: number) => gl.setPixelRatio(v));
      // the clock, by hand: 0 golden hour, 0.25 dusk, 0.5 night, 0.75 dawn
      const hour = { time: day.t };
      g.addFolder('Time of day').add(hour, 'time', 0, 1, 0.005).onChange((v: number) => {
        useDay.getState().setAuto(false);
        day.goal = v % 1;
        day.rate = 6;
      });
      const p = g.addFolder('Frame cost (read-only)');
      for (const k of ['drawCalls', 'triangles', 'geometries', 'textures', 'dpr'] as const) p.add(stats.current, k).listen().disable();
      const c = g.addFolder('Camera (read-only)');
      c.add(camera.position, 'x').listen().disable();
      c.add(camera.position, 'y').listen().disable();
      c.add(camera.position, 'z').listen().disable();
      const e = g.addFolder('Easter eggs');
      e.add({ overload: () => useStore.setState({ overload: true }) }, 'overload');
      e.add({ pineapple: () => useStore.setState({ pineapple: true }) }, 'pineapple');
      e.add({ unlock: () => useStore.setState({ viewedPizzas: products.filter((p) => !p.secret).map((p) => p.id) }) }, 'unlock');
    });
    return () => gui?.destroy();
  }, [debug, gl, camera]);
  return null;
}
