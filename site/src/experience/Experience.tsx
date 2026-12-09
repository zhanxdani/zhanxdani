import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration } from '@react-three/postprocessing';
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
      <Vignette offset={0.25} darkness={0.75} />
      {reduced || !fx.grain ? <></> : <Noise opacity={0.055} premultiply />}
      {mobile || reduced || !fx.aberration ? <></> : <ChromaticAberration offset={new THREE.Vector2(0.0009, 0.0006)} radialModulation modulationOffset={0.3} />}
    </EffectComposer>
  );
}

export function Experience() {
  const mobile = useStore((s) => s.mobile);
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ fov: mobile ? 58 : 45, near: 0.3, far: 120, position: [-14, 14, 42] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.2 }}
      style={{ position: 'fixed', inset: 0 }}
      onCreated={({ gl }) => gl.setClearColor(P.night)}
    >
      <Suspense fallback={null}>
        <Pizzeria />
        <CameraRig />
        <Effects />
        <DebugPanel />
      </Suspense>
    </Canvas>
  );
}
