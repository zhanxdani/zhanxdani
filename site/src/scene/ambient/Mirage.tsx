import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { day } from '../daylight';
import { ROAD, roadPoint } from '../terrain';

const vertex = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vWorld = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
// A mirage is the sky seen in the hot air just over the road, and only at a shallow angle: so the
// shimmer is drawn where the eye skims the asphalt, and walks away as the eye comes nearer.
const fragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uHeat;
  uniform float uTime;
  varying vec3 vWorld;
  varying vec2 vUv;
  void main() {
    vec3 toEye = cameraPosition - vWorld;
    float dist = length(toEye);
    float graze = clamp(toEye.y / max(dist, 0.001), 0.0, 1.0);
    float skim = smoothstep(0.2, 0.05, graze) * smoothstep(9.0, 20.0, dist);
    // long thin pools lying across the lanes, trembling
    float along = vUv.y * 46.0;
    float wave = sin(along + sin(vUv.x * 5.0 + uTime * 1.3) * 0.9 + uTime * 0.6) * 0.5 + 0.5;
    wave *= 0.6 + 0.4 * sin(along * 0.37 + uTime * 0.23);
    float pools = smoothstep(0.42, 0.9, wave);
    float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
    float a = clamp(skim * pools * edge * uHeat, 0.0, 1.0);
    gl_FragColor = vec4(uColor, a * 0.6);
    #include <colorspace_fragment>
  }
`;

/**
 * Heat haze on the highway: by day the far asphalt shimmers with pools of reflected sky.
 * One flat sheet just over the road; it fades out with the sun and holds still when motion is reduced.
 */
export function Mirage() {
  const reduced = useStore((s) => s.reducedMotion);
  const mesh = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.ShaderMaterial>(null);
  const length = (ROAD.z0 - ROAD.z1) / -ROAD.dz;
  const [cx, cz] = roadPoint((ROAD.z0 + ROAD.z1) / 2);
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color() }, uHeat: { value: 0 }, uTime: { value: 0 } }), []);
  const sky = useMemo(() => new THREE.Color(P.horizon), []);
  useFrame(({ clock }) => {
    // the road is hot while the sun is on it, and for a while after
    const heat = Math.max(0, 1 - day.night * 2.2) * (0.35 + 0.65 * day.sunUp);
    if (mesh.current) mesh.current.visible = heat > 0.02;
    if (!mat.current) return;
    mat.current.uniforms.uHeat.value = heat;
    mat.current.uniforms.uTime.value = reduced ? 0 : clock.elapsedTime;
    mat.current.uniforms.uColor.value.copy(sky).multiply(day.low).lerp(day.sky, 0.35);
  });
  return (
    <mesh ref={mesh} position={[cx, 0.02, cz]} rotation={[-Math.PI / 2, 0, Math.atan2(-ROAD.dx, -ROAD.dz)]} renderOrder={2} userData={{ noCast: true }}>
      <planeGeometry args={[ROAD.half * 2 - 0.3, length]} />
      <shaderMaterial ref={mat} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} transparent depthWrite={false} />
    </mesh>
  );
}
