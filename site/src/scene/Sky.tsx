import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { day } from './daylight';
import { SUN_AZIMUTH } from './layout';
import { MAT } from './materials';
import { useTexture } from './picture';

const R = 60;
/** The painting is mirrored twice around the horizon, so each copy spans half the circle. */
const H = (Math.PI * R * 864) / 1536;
/** The painted horizon sits 26.5% up from the bottom edge. */
const HORIZON = 0.2646;
const GROUND_Y = -0.12;
/** The whole frame is exposed for the sunlit dirt, which would leave the painting dull: lift it back. */
const GAIN = 1.3;

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
// The one golden-hour painting does for every hour: it is tinted from the horizon up, its glow
// is moved to the other side of the sky for the morning, and the stars are drawn over it.
const fragment = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uLow;
  uniform vec3 uHigh;
  uniform float uFlip;
  uniform float uStars;
  uniform float uTime;
  varying vec2 vUv;
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  void main() {
    // mirrored wrapping: one unit further round is the same painting seen from the opposite side
    vec2 uv = vec2(vUv.x * 2.0, vUv.y);
    vec3 c = mix(texture2D(map, uv).rgb, texture2D(map, uv + vec2(1.0, 0.0)).rgb, uFlip) * ${GAIN.toFixed(2)};
    float up = smoothstep(${HORIZON.toFixed(4)}, 0.52, vUv.y);
    c *= mix(uLow, uHigh, up);
    if (uStars > 0.001) {
      // one star at most to a cell of the grid, thicker along a band that arches over the diner
      vec2 g = vec2(vUv.x * 264.0, vUv.y * 74.0);
      vec2 id = floor(g);
      vec2 f = fract(g);
      float band = smoothstep(0.2, 0.0, abs(vUv.y - 0.6 - 0.14 * sin(vUv.x * 6.2832 + 0.6)));
      float lit = step(0.7 - 0.3 * band, hash(id + 7.0));
      vec2 at = 0.22 + 0.56 * vec2(hash(id + 1.0), hash(id + 2.0));
      float big = pow(hash(id + 3.0), 5.0);
      float d = distance(f, at);
      float star = smoothstep(0.07 + 0.13 * big, 0.0, d) * (0.35 + 1.9 * big);
      float twinkle = 0.78 + 0.22 * sin(uTime * (0.7 + 2.0 * hash(id + 11.0)) + 6.2832 * hash(id + 5.0));
      vec3 tone = mix(vec3(1.0, 0.86, 0.68), vec3(0.86, 0.92, 1.0), hash(id + 13.0));
      // none down in the haze, where the painted mesas stand
      float clear = smoothstep(${(HORIZON + 0.03).toFixed(4)}, ${(HORIZON + 0.13).toFixed(4)}, vUv.y);
      c += tone * star * lit * twinkle * clear * uStars * 1.25;
      c += vec3(0.035, 0.036, 0.055) * band * clear * uStars;
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

/** A round glow that falls away from a hard middle: the sun's disc and its halo in one sprite. */
function glowTexture(core: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(core, 'rgba(255,255,255,1)');
  g.addColorStop(core + 0.06, 'rgba(255,255,255,0.32)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.07)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** The moon's face: an ivory disc with a few grey seas, soft at the rim. */
function moonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.closePath();
  const g = ctx.createRadialGradient(52, 50, 6, 64, 64, 62);
  g.addColorStop(0, '#fffaf0'); g.addColorStop(0.8, '#f3e6c8'); g.addColorStop(0.97, '#e6d5b0'); g.addColorStop(1, 'rgba(230,213,176,0)');
  ctx.fillStyle = g; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(150,140,130,0.2)';
  for (const [x, y, r] of [[44, 46, 17], [72, 38, 11], [82, 70, 15], [52, 84, 12], [66, 58, 8]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Where the moon is seen: low over the desert to the right of the sign, where the home view has sky to spare. */
const MOON_SEEN = new THREE.Vector3(Math.sin(2.62) * Math.cos(0.1), Math.sin(0.1), Math.cos(2.62) * Math.cos(0.1)).multiplyScalar(56);

const setSky = (t: THREE.Texture) => {
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.MirroredRepeatWrapping;
  t.needsUpdate = true;
};

/**
 * The backdrop: a painted sky wrapped around the diorama, its glow turned to where the sun
 * stands, re-tinted through the day by `daylight.ts`; the stars, the sun's disc and the moon.
 * The sand that runs out to meet it is the terrain in Desert.tsx.
 */
export function Sky() {
  const sky = useTexture(MAT.sky, setSky);
  const reduced = useStore((s) => s.reducedMotion);
  const paint = useRef<THREE.ShaderMaterial>(null);
  const cap = useRef<THREE.MeshBasicMaterial>(null);
  const sun = useRef<THREE.Sprite>(null);
  const moon = useRef<THREE.Sprite>(null);
  const halo = useRef<THREE.Sprite>(null);
  const uniforms = useMemo(() => ({
    map: { value: sky },
    uLow: { value: new THREE.Color(1, 1, 1) },
    uHigh: { value: new THREE.Color(1, 1, 1) },
    uFlip: { value: 0 }, uStars: { value: 0 }, uTime: { value: 0 },
  }), [sky]);
  const zenith = useMemo(() => new THREE.Color(P.zenith).multiplyScalar(GAIN), []);
  const [sunTex, haloTex, moonTex] = useMemo(() => [glowTexture(0.1), glowTexture(0), moonTexture()], []);

  useFrame(({ clock }) => {
    const u = paint.current?.uniforms;
    if (u) {
      u.uLow.value.copy(day.low);
      u.uHigh.value.copy(day.high);
      u.uFlip.value = day.flip;
      u.uStars.value = day.stars;
      u.uTime.value = reduced ? 0 : clock.elapsedTime;
    }
    cap.current?.color.copy(zenith).multiply(day.high);
    if (sun.current) {
      // the disc goes down behind the dunes; its sprite is put away a little after it
      sun.current.position.copy(day.sun).multiplyScalar(56);
      sun.current.visible = day.sun.y > -0.09;
      sun.current.material.color.copy(day.sunColor).multiplyScalar(2.6);
    }
    if (moon.current && halo.current) {
      moon.current.visible = halo.current.visible = day.moonUp > 0.01;
      moon.current.material.opacity = day.moonUp;
      halo.current.material.opacity = day.moonUp * 0.3;
    }
  });

  return (
    <group>
      <mesh position={[0, GROUND_Y + H / 2 - H * HORIZON, 0]} rotation={[0, SUN_AZIMUTH, 0]}>
        <cylinderGeometry args={[R, R, H, 64, 1, true]} />
        <shaderMaterial ref={paint} vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} fog={false} toneMapped={false} />
      </mesh>
      <mesh position={[0, GROUND_Y + H * (1 - HORIZON) - 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[R + 0.5, 48]} />
        <meshBasicMaterial ref={cap} color={zenith} fog={false} toneMapped={false} />
      </mesh>
      <sprite ref={sun} scale={22}>
        <spriteMaterial map={sunTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} toneMapped={false} />
      </sprite>
      <sprite ref={halo} position={MOON_SEEN} scale={26} visible={false}>
        <spriteMaterial map={haloTex} color="#b9c4e8" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} toneMapped={false} />
      </sprite>
      <sprite ref={moon} position={MOON_SEEN} scale={4.6} visible={false}>
        <spriteMaterial map={moonTex} color="#fff4dc" transparent opacity={0} depthWrite={false} fog={false} toneMapped={false} />
      </sprite>
    </group>
  );
}
