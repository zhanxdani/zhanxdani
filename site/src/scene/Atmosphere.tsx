import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../lib/palette';
import { powerAt } from '../lib/power';
import { useStore } from '../state/store';

type Cone = { apex: [number, number, number]; height: number; radius: number };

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

/**
 * The haze a lamp lights up beneath it: additive cones with a view-dependent falloff.
 * All the cones of one group share a geometry, a material and a place in the power sequence.
 */
export function LightCones({ cones, offset = 1.6, strength = 0.2, color = P.lamp }: { cones: Cone[]; offset?: number; strength?: number; color?: string }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const geo = useMemo(() => mergeGeometries(cones.map((c) => {
    const g = new THREE.CylinderGeometry(0.04, c.radius, c.height, 28, 1, true);
    g.translate(c.apex[0], c.apex[1] - c.height / 2, c.apex[2]);
    return g;
  }))!, [cones]);
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color(color) }, uPower: { value: 0 } }), [color]);
  useFrame(({ clock }) => {
    if (!mat.current) return;
    const breathe = reduced ? 1 : 0.94 + 0.06 * Math.sin(clock.elapsedTime * 0.9 + offset);
    mat.current.uniforms.uPower.value = powerAt(useStore.getState().powerT, offset, 0.8, reduced) * strength * breathe;
  });
  return (
    <mesh geometry={geo} renderOrder={3}>
      <shaderMaterial ref={mat} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
  );
}

let moteTex: THREE.CanvasTexture | null = null;
function moteTexture() {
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

/** The box of air in front of the diner that the dust drifts through: centre and half-size. */
const AIR = { c: [0.5, 2.4, 4.2], h: [9.5, 2.1, 4.5] } as const;

/**
 * Dust hanging in the lamp light in front of the diner. It comes up with the lamps and holds
 * still when motion is reduced. Plain textured points on purpose: drei's Sparkles divides by the
 * distance to a point's centre, and the infinity at the centre pixel blacked out whole frames
 * once it reached the bloom.
 */
export function Dust() {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const N = mobile ? 40 : 96;
  const mat = useRef<THREE.PointsMaterial>(null);
  const pts = useRef<THREE.Points>(null);
  const tex = useMemo(() => moteTexture(), []);
  const { pos, seed } = useMemo(() => {
    const pos = new Float32Array(N * 3), seed = new Float32Array(N * 4);
    let a = 12345;
    const rand = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
    for (let i = 0; i < N; i++) {
      for (let k = 0; k < 3; k++) seed[i * 4 + k] = (rand() * 2 - 1) * AIR.h[k];
      seed[i * 4 + 3] = rand() * 6.3;
    }
    return { pos, seed };
  }, [N]);
  useFrame(({ clock }) => {
    if (mat.current) mat.current.opacity = powerAt(useStore.getState().powerT, 2.4, 0.8, reduced) * 0.5;
    if (!pts.current) return;
    const t = reduced ? 0 : clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const ph = seed[i * 4 + 3];
      // a slow drift along the street with a lazy bob; each mote wraps round inside the box
      const x = seed[i * 4] + t * (0.1 + (ph % 1) * 0.08);
      pos[i * 3] = AIR.c[0] + (((x + AIR.h[0]) % (AIR.h[0] * 2)) + AIR.h[0] * 2) % (AIR.h[0] * 2) - AIR.h[0];
      pos[i * 3 + 1] = AIR.c[1] + seed[i * 4 + 1] + Math.sin(t * 0.35 + ph) * 0.22;
      pos[i * 3 + 2] = AIR.c[2] + seed[i * 4 + 2] + Math.cos(t * 0.27 + ph * 1.7) * 0.3;
    }
    pts.current.geometry.attributes.position.needsUpdate = true;
  });
  return (
    <points ref={pts} frustumCulled={false} renderOrder={4}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[pos, 3]} /></bufferGeometry>
      <pointsMaterial ref={mat} map={tex} color={P.lampHot} size={0.075} sizeAttenuation transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}
