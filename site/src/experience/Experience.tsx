import { Suspense, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { Pizzeria } from '../scene/Pizzeria';
import { CameraRig } from './CameraRig';
import { P } from '../lib/palette';
import { DebugPanel } from '../easter/DebugPanel';
import { Pace } from './Pace';
import { ladder } from './quality';

function Effects({ msaa }: { msaa: number }) {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const fx = useStore((s) => s.fx);
  return (
    <EffectComposer multisampling={msaa} enableNormalPass={false}>
      <Bloom luminanceThreshold={fx.bloomThreshold} luminanceSmoothing={0.3} intensity={fx.bloom} mipmapBlur radius={0.6} />
      {/* the sunlit dirt and the bulbs are both brighter than white: roll them off like film */}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette offset={0.3} darkness={0.5} />
      {reduced || !fx.grain ? <></> : <Noise opacity={0.055} premultiply />}
      {mobile || reduced || !fx.aberration ? <></> : <ChromaticAberration offset={new THREE.Vector2(0.0009, 0.0006)} radialModulation modulationOffset={0.3} />}
    </EffectComposer>
  );
}

/** `?hq` pins the picture at its best: for screenshots, and for anyone who would rather have pixels than frames. */
const pinned = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('hq');

export function Experience() {
  const mobile = useStore((s) => s.mobile);
  // Quality follows the frame rate, one rung at a time: see ./quality and ./Pace.
  const { rungs, start } = useMemo(() => ladder(mobile, typeof window === 'undefined' ? 1 : window.devicePixelRatio), [mobile]);
  const [rung, setRung] = useState(pinned ? rungs.length - 1 : start);
  const { dpr, msaa } = rungs[rung];
  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      camera={{ fov: mobile ? 58 : 45, near: 0.3, far: 120, position: [-14, 14, 42] }}
      // every frame goes through the effect composer, which smooths the edges itself: the canvas need not
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.78 }}
      style={{ position: 'fixed', inset: 0 }}
      onCreated={({ gl }) => gl.setClearColor(P.haze)}
    >
      {!pinned && <Pace top={rungs.length - 1} start={start} onRung={setRung} />}
      <Suspense fallback={null}>
        <Pizzeria />
        <CameraRig />
        <Effects msaa={msaa} />
        <DebugPanel />
      </Suspense>
    </Canvas>
  );
}
