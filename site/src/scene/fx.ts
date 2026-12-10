import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Small things the lamps, the dust and the headlamps share: one beam shader and two soft textures.

/** The shader of a lamp's beam in hazy air: a cone drawn from its apex (uv.y = 1) to its mouth. */
const vertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vDrop;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    vDrop = uv.y;
    gl_Position = projectionMatrix * mv;
  }
`;
// Brightest where the cone faces the eye and near the bulb; gone at the silhouette and at the floor,
// so there is no hard edge to give the trick away.
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPower;
  varying vec3 vNormal;
  varying vec3 vView;
  varying float vDrop;
  void main() {
    // multisampling can push an interpolated value just outside its range, and pow() of a
    // negative is NaN: one such pixel is enough for the bloom to black out the whole frame
    float drop = clamp(vDrop, 0.0, 1.0);
    float facing = clamp(abs(dot(normalize(vNormal), normalize(vView))), 0.0, 1.0);
    float beam = pow(facing, 2.4) * pow(drop, 1.7) * smoothstep(0.0, 0.12, drop);
    gl_FragColor = vec4(uColor * max(beam * uPower, 0.0), 1.0);
  }
`;

export const BEAM = { vertex, fragment };


let moteTex: THREE.CanvasTexture | null = null;
/** A soft round dot: dust, moths, fireflies, steam. */
export function moteTexture() {
  if (moteTex) return moteTex;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  moteTex = new THREE.CanvasTexture(c);
  return moteTex;
}

let poolTex: THREE.CanvasTexture | null = null;
/** A soft round pool of light, for lamp light painted on the ground. */
export function poolTexture() {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
}

/** Two headlamp beams as one geometry: cones lying along +x from `x`, at height `y`, `half` apart either side. */
export function beamGeometry(x: number, y: number, half: number, length: number, radius: number) {
  return mergeGeometries([1, -1].map((side) => {
    const g = new THREE.CylinderGeometry(0.06, radius, length, 20, 1, true);
    // the cone is built standing on its mouth: laid down with its apex at the lamp, dipped toward the road
    g.translate(0, -length / 2, 0);
    g.rotateZ(Math.PI / 2 - 0.05);
    g.translate(x, y, side * half);
    return g;
  }))!;
}
