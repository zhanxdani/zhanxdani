import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Effect, Pass, type EffectComposer } from 'postprocessing';
import * as THREE from 'three';
import { breath, calm, piecemeal, through } from '../lib/calm';
import { asked, built, caughtUp } from '../scene/card';
import { mark } from '../scene/casters';
import { useStore } from '../state/store';

/** How many things are shown to the graphics card at a time, and the layer that is theirs meanwhile. */
const FEW = 6, LAYER = 30;
/** How many dots of pictures it is given at a time. */
const MANY = 2 ** 21;

type Drawn = THREE.Object3D & { material?: THREE.Material | THREE.Material[] };
/** Everything that takes part, with a picture the size of a stamp to try it all out in; `last` comes while the shaders are built. */
type Stage = { gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera; composer: RefObject<EffectComposer | null>; into: THREE.WebGLRenderTarget; last: Promise<unknown> };

/**
 * Has every shader of the scene built before anything is drawn. Left to the first frame, the
 * browser builds some eighty of them one after the other, and all the while nothing on the page
 * moves or can be pressed. Handed over beforehand they are built beside the page, several at a time.
 */
async function build({ gl, scene, camera, composer, into, last }: Stage) {
  const things: THREE.Object3D[] = [], screen = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  // (the effects are drawn on a plane that knows nothing of normals, and that shows in their shaders)
  screen.geometry.deleteAttribute('normal');
  scene.traverse((o) => { if ((o as Drawn).material) things.push(o); });
  await built(gl, await asked(gl, () => piecemeal((function* () {
    // one thing after the other: to hand them all over at once took more than a second on a slow phone
    for (const o of things) {
      yield;
      gl.setRenderTarget(into);
      gl.compile(o, camera, scene);
      gl.setRenderTarget(null);
    }
    // the effects, which are put together a moment after the scene, have theirs too: all but the last are drawn into a picture of their own
    for (const pass of composer.current?.passes ?? []) for (const m of materialsOf(pass)) {
      yield;
      screen.material = m;
      gl.setRenderTarget(pass.renderToScreen && m === pass.fullscreenMaterial ? null : into);
      gl.compile(screen, camera);
      gl.setRenderTarget(null);
    }
  })())), last);
  screen.geometry.dispose();
}

/** What a pass is drawn with, and what the passes inside of it are. */
function materialsOf(pass: Pass) {
  const found = new Set<THREE.Material>();
  const look = (v: unknown) => {
    if (v instanceof THREE.Material) found.add(v);
    else if (Array.isArray(v)) v.forEach(look);
    else if (v instanceof Pass || v instanceof Effect) { if (v instanceof Pass) look(v.fullscreenMaterial); Object.values(v).forEach(look); }
  };
  look(pass);
  return found;
}

/** Hands the pictures over to the graphics card, a few million dots at a time: all of them in one go take long. */
async function hand({ gl, scene }: Stage) {
  const pictures = new Set<THREE.Texture>();
  const look = (v: unknown) => { const t = v as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture && t.version > 0) pictures.add(t); };
  scene.traverseVisible((o) => {
    for (const m of [(o as Drawn).material ?? []].flat()) {
      Object.values(m).forEach(look);
      const { uniforms } = gl.properties.get(m) as { uniforms?: Record<string, THREE.IUniform> };
      for (const u of Object.values(uniforms ?? {})) look(u.value);
    }
  });
  let dots = 0;
  for (const t of pictures) {
    const { width = 0, height = 0 } = (t.image ?? {}) as { width?: number; height?: number };
    gl.initTexture(t);
    if ((dots += width * height) < MANY) await breath(); else { dots = 0; await caughtUp(gl); }
  }
}

/**
 * Draws everything once, a few things at a time, into a picture the size of a stamp: the shapes
 * go over to the graphics card in small portions, and the page gets its frames in between.
 */
async function introduce({ gl, scene, into }: Stage) {
  // from up here all of the lot is in view
  const eye = new THREE.PerspectiveCamera(36, 1, 1, 600);
  eye.position.set(0, 110, 150);
  eye.lookAt(0, 0, 0);
  eye.updateMatrixWorld();
  eye.layers.set(LAYER);
  const lights: THREE.Object3D[] = [], things: THREE.Object3D[] = [];
  scene.traverseVisible((o) => {
    if ((o as THREE.Light).isLight) lights.push(o);
    else if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite) things.push(o);
  });
  for (const o of lights) {
    // a scene lit by fewer lamps would want other shaders
    o.layers.enable(LAYER);
  }
  // nothing that receives shadows can be drawn before there is a map of them, and what casts them is drawn with shaders of its own
  const suns = lights.filter((o) => o.castShadow) as THREE.DirectionalLight[];
  for (let i = 0; i < things.length; i += FEW) {
    const few = things.slice(i, i + FEW);
    for (const o of few) o.layers.enable(LAYER);
    if (!i || few.some((o) => o.castShadow)) for (const { shadow } of suns) shadow.needsUpdate = true;
    gl.setRenderTarget(into);
    gl.render(scene, eye);
    gl.setRenderTarget(null);
    for (const o of few) o.layers.disable(LAYER);
    await caughtUp(gl);
  }
  for (const o of lights) o.layers.disable(LAYER);
}

async function warm(given: Omit<Stage, 'into'>, samples: number) {
  // the scene is drawn into the effects' picture and not onto the page: shaders for the one are not those for the other
  const stage = { ...given, into: new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples }) };
  try {
    // the figures are still being made
    await through();
    mark(given.scene);
    await build(stage);
    await hand(stage);
    await introduce(stage);
  } finally { given.gl.setRenderTarget(null); stage.into.dispose(); }
}

/** Stands last in the scene, so that everything else is there when it comes to life. Says when the scene may be drawn, and when it has been. */
export function Warm({ samples, last, composer, onWarm }: { samples: number; last: Promise<unknown>; composer: RefObject<EffectComposer | null>; onWarm: () => void }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  const done = useRef(onWarm), drawn = useRef(false);
  useEffect(() => {
    let gone = false;
    // a shader that cannot be built says so again when it is drawn with
    warm({ gl, scene, camera, composer, last: last.catch(() => {}) }, samples).catch(() => {}).then(calm).then(() => { if (!gone) done.current(); });
    return () => { gone = true; };
    // the scene is built once; the camera moves, but stays the same one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // the first picture takes the longest: only after it may the lever be pulled
  useFrame(() => {
    if (drawn.current) return;
    drawn.current = true;
    window.setTimeout(() => useStore.setState({ built: true }));
  });
  return null;
}
