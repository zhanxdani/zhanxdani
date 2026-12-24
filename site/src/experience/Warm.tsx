import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';

/** Milliseconds of work at a stretch, before the page gets its turn. */
const STRETCH = 8;
/** Milliseconds after which the scene is drawn with whatever shaders there are, and those that one portion of it may take. */
const PATIENCE = 20000, SPELL = 4000;
/** How many things are shown to the graphics card at a time, and the layer that is theirs meanwhile. */
const FEW = 6, LAYER = 30;
const pause = (ms = 0) => new Promise<void>((ok) => { window.setTimeout(ok, ms); });

/**
 * Has every shader of the scene built before anything is drawn. Left to the first frame, the
 * browser builds some eighty of them one after the other, and all the while nothing on the page
 * moves or can be pressed. Handed over beforehand they are built beside the page, several at a time.
 */
async function build(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, into: THREE.WebGLRenderTarget) {
  let since = performance.now();
  const rest = async () => { if (performance.now() - since > STRETCH) { await pause(); since = performance.now(); } };
  const things: THREE.Object3D[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).material) things.push(o); });
  // one thing after the other: to hand them all over at once took more than a second on a slow phone
  for (const o of things) {
    gl.setRenderTarget(into);
    gl.compile(o, camera, scene);
    gl.setRenderTarget(null);
    await rest();
  }
  const programs = [...(gl.info.programs ?? [])] as unknown as { isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown }[];
  const late = performance.now() + PATIENCE;
  while (programs.some((p) => !p.isReady()) && performance.now() < late) await pause(16);
  // asking what a shader wants to be told is work too
  since = performance.now();
  for (const p of programs) {
    p.getUniforms(); p.getAttributes();
    await rest();
  }
}

/** Resolves once the graphics card is through with what it was given: otherwise it all piles up there, and the page waits after all. */
async function caughtUp(gl: WebGL2RenderingContext) {
  const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), late = performance.now() + SPELL;
  gl.flush();
  do await pause(8); while (mark && gl.getSyncParameter(mark, gl.SYNC_STATUS) !== gl.SIGNALED && !gl.isContextLost() && performance.now() < late);
  gl.deleteSync(mark);
}

/**
 * Draws everything once, a few things at a time, into a picture the size of a stamp: shapes and
 * pictures go over to the graphics card in small portions, and the page gets its frames in between.
 */
async function introduce(gl: THREE.WebGLRenderer, scene: THREE.Scene, into: THREE.WebGLRenderTarget) {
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
    // and nothing that receives shadows can be drawn before there is a map of them, be it an empty one
    const { shadow } = o as THREE.DirectionalLight;
    if (o.castShadow && shadow) shadow.needsUpdate = true;
  }
  for (let i = 0; i < things.length; i += FEW) {
    const few = things.slice(i, i + FEW);
    for (const o of few) o.layers.enable(LAYER);
    gl.setRenderTarget(into);
    gl.render(scene, eye);
    gl.setRenderTarget(null);
    for (const o of few) o.layers.disable(LAYER);
    await caughtUp(gl.getContext() as WebGL2RenderingContext);
  }
  for (const o of lights) o.layers.disable(LAYER);
}

async function warm(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, samples: number) {
  // the scene is drawn into the effects' picture and not onto the page: shaders for the one are not those for the other
  const into = new THREE.WebGLRenderTarget(32, 32, { type: THREE.HalfFloatType, samples });
  try {
    await build(gl, scene, camera, into);
    await introduce(gl, scene, into);
  } finally { gl.setRenderTarget(null); into.dispose(); }
}

/** Stands last in the scene, so that everything else is there when it comes to life. Says when the scene may be drawn, and when it has been. */
export function Warm({ samples, onWarm }: { samples: number; onWarm: () => void }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera);
  const done = useRef(onWarm), drawn = useRef(false);
  useEffect(() => {
    let gone = false;
    // a shader that cannot be built says so again when it is drawn with
    warm(gl, scene, camera, samples).catch(() => {}).then(() => { if (!gone) done.current(); });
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
