import { usePark, useSeen, wentOut } from './park';
import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Canvas, events, useFrame } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette, Noise, ChromaticAberration, ToneMapping, SMAA } from '@react-three/postprocessing';
import { ToneMappingMode, type EffectComposer as Composer, type VignetteEffect } from 'postprocessing';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { Pizzeria } from '../scene/Pizzeria';
import { useWhole } from '../scene/whole';
import { CameraRig } from './CameraRig';
import { Guide } from '../tour/Guide';
import { P } from '../lib/palette';
import { counter } from '../scene/seat/counter';
import { INTRO_POS } from '../scene/layout';
import { LENS } from '../scene/seat/head';
import { useScreen } from '../state/screen';
import { DebugPanel } from '../easter/DebugPanel';
import { GFX, useProto } from '../ui/proto';
import { guard } from './glow';
import { Pace } from './Pace';
import { Warm } from './Warm';
import { ladder, span } from './quality';

/**
 * A zone's panel lies over the picture, but inside the same frame: a click on it would go on to the scene, and
 * land wherever the same few pixels are in the picture. What is not on the picture itself meets nothing.
 */
const pointer: typeof events = (store) => {
  const own = events(store);
  return {
    ...own,
    compute(event, state, previous) {
      if (event.target === state.gl.domElement) own.compute?.(event, state, previous);
      else state.raycaster.camera = null!;
    },
  };
};

function Effects({ msaa, composer }: { msaa: number; composer: RefObject<Composer | null> }) {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const fx = useStore((s) => s.fx);
  const smaa = !!GFX[useProto((s) => s.gfx)]?.smaa;
  const corners = useRef<VignetteEffect>(null);
  // the corners of the picture go dark while somebody looks into a pizza
  useFrame(() => { if (corners.current) corners.current.darkness = 0.5 + 0.22 * Math.max(...counter.grown); });
  // edges are smoothed more or less without building all of this anew: while that goes on there is no picture
  const [first] = useState(msaa);
  return (
    <EffectComposer ref={(c: Composer | null) => { composer.current = c; if (c && c.multisampling !== msaa) c.multisampling = msaa; }} key={`${smaa}`} multisampling={first} enableNormalPass={false}>
      <Bloom ref={guard} luminanceThreshold={fx.bloomThreshold} luminanceSmoothing={0.3} intensity={fx.bloom} mipmapBlur radius={0.6} />
      {/* the sunlit dirt and the bulbs are both brighter than white: roll them off like film */}
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette ref={corners} offset={0.3} darkness={0.5} />
      {reduced || !fx.grain ? <></> : <Noise opacity={0.055} premultiply />}
      {mobile || reduced || !fx.aberration ? <></> : <ChromaticAberration offset={new THREE.Vector2(0.0009, 0.0006)} radialModulation modulationOffset={0.3} />}
      {/* edge smoothing works on the finished picture, so it goes last */}
      {smaa ? <SMAA /> : <></>}
    </EffectComposer>
  );
}

/** What the scene begins with: another lens later on is for scene/seat/head.ts to change, and where the camera stands for CameraRig. */
const EYES = { fov: useScreen.getState().upright ? LENS.tall : LENS.wide, near: LENS.near, far: 120, position: INTRO_POS };

/** `?hq` pins the picture at its best: for screenshots, and for anyone who would rather have pixels than frames. */
const pinned = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('hq');

/**
 * The scene's own time. Whenever the canvas starts or stops drawing by itself, which it does on every way between the table
 * and the diner, its clock begins at nought again; whatever remembers when something was would have to wait for that to come
 * round once more. So the time goes on from where it was.
 */
function Time() {
  const last = useRef(0);
  // (before all others, who read it)
  useFrame(({ clock }) => {
    if (clock.elapsedTime < last.current) clock.elapsedTime += last.current;
    last.current = clock.elapsedTime;
  }, -1000);
  return null;
}

/** Sets nothing up before all of the scene has come. */
const Whole = ({ children }: { children: (whole: ReturnType<typeof useWhole>) => ReactNode }) => children(useWhole());

export function Experience() {
  const mobile = useStore((s) => s.mobile);
  // Quality follows the frame rate: see ./quality and ./pace. A preset on
  // trial (`?proto`) brings a ladder of its own, or holds one rung.
  const seen = useSeen(), idle = useStore((s) => s.phase !== 'loading') && !seen;
  const gfx = useProto((s) => s.gfx);
  const preset = GFX[gfx];
  const { rungs, start } = useMemo(() => {
    const native = typeof window === 'undefined' ? 1 : Math.max(window.devicePixelRatio, 1);
    return preset ? span(Math.min(native, preset.floor), Math.min(native, preset.ceiling), preset.msaa) : ladder(mobile, native);
  }, [mobile, preset]);
  const adapt = !pinned && (!preset || preset.adapt);
  // a preset picked while the site is open starts again from its own first rung
  const [at, setAt] = useState({ gfx, rung: -1 });
  const rung = at.gfx === gfx && at.rung >= 0 ? Math.min(at.rung, rungs.length - 1) : adapt ? start : rungs.length - 1;
  const { dpr, msaa } = rungs[rung];
  const [warm, setWarm] = useState(false);
  // with its picture taken away the scene draws nothing more: what the card would be given again is not all there any longer
  const out = usePark((s) => !!s.out);
  const composer = useRef<Composer>(null);
  useEffect(() => { useProto.setState({ dpr }); }, [dpr]);
  return (
    <Canvas
      events={pointer}
      frameloop={!warm || out ? 'never' : seen ? 'always' : 'demand'}
      shadows="percentage"
      dpr={dpr}
      camera={EYES}
      // every frame goes through the effect composer, which smooths the edges itself: the canvas need not
      gl={{ antialias: false, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.78 }}
      style={{ position: 'fixed', inset: 0 }}
      onCreated={({ gl }) => {
        gl.setClearColor(P.haze);
        // asking after faults in a shader makes the page wait until it is built
        gl.debug.checkShaderErrors = import.meta.env.DEV;
        // the picture can be taken away at any time: what happens then is for Home to say.
        // (A scene taken off the page gives its picture back by itself half a second later, which reads the same:
        // by then its canvas is off the page too, and that is no loss.)
        gl.domElement.addEventListener('webglcontextlost', () => { if (gl.domElement.isConnected) wentOut(); });
      }}
    >
      <Time />
      {adapt && <Pace key={gfx} rungs={rungs} start={start} seen={seen} idle={idle} onRung={(r) => setAt({ gfx, rung: r })} />}
      <Suspense fallback={null}>
        <Whole>
          {({ Building, last }) => (
            <>
              <Guide />
              <Pizzeria Building={Building} />
              <CameraRig />
              <Effects msaa={msaa} composer={composer} />
              <DebugPanel />
              <Warm samples={msaa} last={last} composer={composer} onWarm={() => setWarm(true)} />
            </>
          )}
        </Whole>
      </Suspense>
    </Canvas>
  );
}
