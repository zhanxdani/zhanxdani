import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../state/store';

/** The square of ground that is shaded, how high above it a thing still darkens it, and the map's size. */
const SPAN = 30, REACH = 6, RES = 512;
/** Seconds after the scene mounts at which the shade is drawn again: just after the sun has decided what casts. */
const BAKES = [1.3, 3, 5.6, 9.6];
/** The camera looks only at this layer, so nothing but the casters is drawn into the map. */
const LAYER = 9;

const BLUR = {
  vertex: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragment: /* glsl */ `
    uniform sampler2D tMap;
    uniform vec2 uStep;
    varying vec2 vUv;
    void main() {
      vec4 sum = texture2D(tMap, vUv) * 0.1633;
      sum += (texture2D(tMap, vUv - uStep) + texture2D(tMap, vUv + uStep)) * 0.1531;
      sum += (texture2D(tMap, vUv - 2.0 * uStep) + texture2D(tMap, vUv + 2.0 * uStep)) * 0.12245;
      sum += (texture2D(tMap, vUv - 3.0 * uStep) + texture2D(tMap, vUv + 3.0 * uStep)) * 0.0918;
      sum += (texture2D(tMap, vUv - 4.0 * uStep) + texture2D(tMap, vUv + 4.0 * uStep)) * 0.051;
      gl_FragColor = sum;
    }
  `,
};

function makeRig(color: string) {
  const target = new THREE.WebGLRenderTarget(RES, RES), scratch = new THREE.WebGLRenderTarget(RES, RES);
  target.texture.generateMipmaps = scratch.texture.generateMipmaps = false;
  // from just above the dirt, looking straight up: what is near the ground is near the camera
  const camera = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 0, REACH);
  camera.position.set(0, 0.02, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 1, 0);
  camera.updateMatrixWorld();
  camera.layers.set(LAYER);
  // depth as shade: dark and opaque at the ground, gone by the time a thing is REACH above it
  const depth = new THREE.MeshDepthMaterial();
  depth.depthTest = depth.depthWrite = false;
  depth.onBeforeCompile = (shader) => {
    shader.uniforms.uShade = { value: new THREE.Color(color) };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 uShade;\nvoid main() {')
      .replace('vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'vec4( uShade * fragCoordZ * 2.0, 1.0 - fragCoordZ );');
  };
  const blur = new THREE.ShaderMaterial({ vertexShader: BLUR.vertex, fragmentShader: BLUR.fragment, uniforms: { tMap: { value: null }, uStep: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
  quad.frustumCulled = false;
  // the plane the shade is painted on, with each corner's uv taken from where the camera saw it
  const plane = new THREE.PlaneGeometry(SPAN, SPAN).rotateX(-Math.PI / 2);
  const at = plane.attributes.position, uv = plane.attributes.uv, v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.set(at.getX(i), 1, at.getZ(i)).project(camera);
    uv.setXY(i, v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
  }
  return { target, scratch, camera, depth, blur, quad, plane, flat: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}

/** Draws the map afresh: the casters seen from under the ground, then blurred. Leaves the renderer as it found it. */
function bake(gl: THREE.WebGLRenderer, scene: THREE.Scene, rig: ReturnType<typeof makeRig>, blur: number) {
  // who is drawn: whatever casts the sun's shadow, less what comes and goes
  const car = scene.getObjectByName('delivery')?.parent;
  const enrol = (o: THREE.Object3D) => {
    o.layers.disable(LAYER);
    if (!o.visible || o === car || o.userData.noCast === true || o.userData.noGround === true) { o.traverse((c) => c.layers.disable(LAYER)); return; }
    if ((o as THREE.Mesh).isMesh && o.castShadow) o.layers.enable(LAYER);
    for (const c of o.children) enrol(c);
  };
  enrol(scene);

  const { target, scratch, camera, depth, blur: pass, quad, flat } = rig;
  const before = { target: gl.getRenderTarget(), colour: gl.getClearColor(new THREE.Color()), alpha: gl.getClearAlpha(), background: scene.background, override: scene.overrideMaterial, auto: gl.shadowMap.autoUpdate };
  gl.shadowMap.autoUpdate = false;
  gl.setClearColor(0x000000, 0);
  scene.background = null;
  scene.overrideMaterial = depth;
  gl.setRenderTarget(target);
  gl.clear();
  gl.render(scene, camera);
  scene.overrideMaterial = before.override;
  scene.background = before.background;
  // two rounds of a separable blur, the second finer, to smooth what the first leaves
  for (const reach of [blur, blur * 0.4]) {
    pass.uniforms.tMap.value = target.texture; pass.uniforms.uStep.value.set(reach / 256, 0);
    gl.setRenderTarget(scratch); gl.clear(); gl.render(quad, flat);
    pass.uniforms.tMap.value = scratch.texture; pass.uniforms.uStep.value.set(0, reach / 256);
    gl.setRenderTarget(target); gl.clear(); gl.render(quad, flat);
  }
  gl.setRenderTarget(before.target);
  gl.setClearColor(before.colour, before.alpha);
  gl.shadowMap.autoUpdate = before.auto;
}

/**
 * The soft shade everything standing on the lot leaves on the dirt around its foot: what holds the
 * diner, the kiosk and the clutter to the ground when the sun is low or gone and only lamps are lit.
 * It is drawn a few times while the scene settles and then kept. Only what casts the sun's shadow
 * is drawn into it (so not the terrain, the pools of lamp light or anything that moves), and the
 * map is cleared to nothing first: left to the renderer's own clear colour, the whole square
 * would be painted with a veil of it, which no night can darken.
 */
export function Grounding({ opacity = 0.5, blur = 2.4, color = '#2a120a' }: { opacity?: number; blur?: number; color?: string }) {
  const rig = useMemo(() => makeRig(color), [color]);
  const mesh = useRef<THREE.Mesh>(null);
  const clock = useRef(0);
  const due = useRef([...BAKES]);
  useEffect(() => () => {
    rig.target.dispose(); rig.scratch.dispose(); rig.depth.dispose(); rig.blur.dispose(); rig.quad.geometry.dispose(); rig.plane.dispose();
  }, [rig]);

  useFrame(({ gl, scene }, dt) => {
    const now = (clock.current += Math.min(dt, 0.1));
    if (!due.current.some((t) => now >= t)) return;
    const s = useStore.getState();
    // a courier out walking, or a customer under a beam, would be drawn into the dirt for good
    if (s.walk || s.game.status === 'playing') return;
    due.current = due.current.filter((t) => now < t);

    bake(gl, scene, rig, blur);
    if (mesh.current) mesh.current.visible = true;
  });

  return (
    <mesh ref={mesh} geometry={rig.plane} position={[0, 0.02, 0]} visible={false} userData={{ noCast: true }}>
      <meshBasicMaterial map={rig.target.texture} transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}
