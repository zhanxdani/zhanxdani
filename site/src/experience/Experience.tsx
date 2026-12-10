import { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { Pizzeria } from '../scene/Pizzeria';
import { CameraRig } from './CameraRig';
import { P } from '../lib/palette';
import { DebugPanel } from '../easter/DebugPanel';

function Effects() {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const fx = useStore((s) => s.fx);
  return (
    <EffectComposer multisampling={mobile ? 0 : 4} enableNormalPass={false}>
      <Bloom luminanceThreshold={fx.bloomThreshold} luminanceSmoothing={0.3} intensity={fx.bloom} mipmapBlur radius={0.6} />
      {/* the sunlit dirt and the bulbs are both brighter than white: roll them off like film */}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.5} />
      {reduced || !fx.grain ? <></> : <Noise opacity={0.055} premultiply />}
      {mobile || reduced || !fx.aberration ? <></> : <ChromaticAberration offset={new THREE.Vector2(0.0009, 0.0006)} radialModulation modulationOffset={0.3} />}
    </EffectComposer>
  );
}

/** `?hq` pins the resolution at its ceiling: for screenshots, and for anyone who would rather have pixels than frames. */
const pinned = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('hq');

export function Experience() {
  const mobile = useStore((s) => s.mobile);
  // Resolution follows the frame rate: start at the device's own density (capped), step down
  // when the scene cannot hold its pace, and back up when there is headroom again.
  const ceiling = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio, mobile ? 1.5 : 2);
  const floor = Math.min(ceiling, mobile ? 0.7 : 0.8);
  const [dpr, setDpr] = useState(ceiling);
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      camera={{ fov: mobile ? 58 : 45, near: 0.3, far: 120, position: [-14, 14, 42] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.78 }}
      style={{ position: 'fixed', inset: 0 }}
      onCreated={({ gl }) => gl.setClearColor(P.haze)}
    >
      {!pinned && (
        <PerformanceMonitor
          bounds={(refresh) => (refresh > 90 ? [50, 80] : [38, 55])}
          flipflops={3}
          onChange={({ factor }) => setDpr(Math.round((floor + (ceiling - floor) * factor) * 10) / 10)}
          onFallback={() => setDpr(floor)}
        />
      )}
      <Suspense fallback={null}>
        <Pizzeria />
        <CameraRig />
        <Effects />
        <DebugPanel />
      </Suspense>
    </Canvas>
  );
}
