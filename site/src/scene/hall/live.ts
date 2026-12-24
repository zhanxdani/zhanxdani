import * as THREE from 'three';
import { P } from '../../lib/palette';

/**
 * The light of the hall's lamps for whatever is not part of the model: the guests, the pizzas, the
 * courier. The model carries its light in pictures, so there are no lamps in the scene that could
 * light anything else; and a lamp of three.js would be worked out for every pixel of the desert too.
 * Here only these few things pay for it.
 */

/** How far the lamps are up, and what colour that leaves them: shared with the baked light (light.ts sets it). */
export const lampPower = { value: new THREE.Vector3() };

const v = (x: number, y: number, z: number, w: number) => `vec4( ${[x, y, z, w].map((n) => n.toFixed(3)).join(', ')} )`;
const hue = new THREE.Color(P.lamp);
/** The pendants: where the bulbs hang, and how bright each is at one metre. As in scripts/hall/hall.py. */
const PENDANTS = [v(-2.5, 2.53, 0.9, 8), v(-1, 2.53, 0.9, 8), v(0.5, 2.53, 0.9, 8), v(2.75, 2.76, -0.35, 9.5)];

const LAMPS = /* glsl */ `{
  vec3 here = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
  const vec3 warm = vec3( ${[hue.r, hue.g, hue.b].map((n) => n.toFixed(3)).join(', ')} );
  vec4 bulbs[ ${PENDANTS.length} ] = vec4[]( ${PENDANTS.join(', ')} );
  directLight.visible = true;
  for ( int i = 0; i < ${PENDANTS.length}; i ++ ) {
    vec3 to = bulbs[ i ].xyz - here;
    float far = max( dot( to, to ), 0.09 ), down = to.y / sqrt( far );
    directLight.direction = normalize( ( viewMatrix * vec4( to, 0.0 ) ).xyz );
    // a dome over each keeps its light off the ceiling
    directLight.color = warm * ( uLampPower * bulbs[ i ].w * smoothstep( 0.12, 0.5, down ) / far );
    RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
  // the bare bulbs along the edge of the roof: one long lamp
  vec3 edge = vec3( 0.0, 3.74, 4.07 ) - here;
  edge.x = clamp( edge.x, - 0.8, 0.8 );
  float off = max( length( edge ), 0.3 );
  directLight.direction = normalize( ( viewMatrix * vec4( edge, 0.0 ) ).xyz );
  directLight.color = warm * ( uLampPower * 1.9 / off );
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  // and what the floor, the counter and the walls send back
  float inside = smoothstep( 4.6, 2.6, here.z ) * smoothstep( 5.0, 4.0, abs( here.x ) );
  irradiance += warm * uLampPower * inside * mix( 0.62, 0.38, 0.5 + 0.5 * dot( geometryNormal, normalize( viewMatrix[ 1 ].xyz ) ) );
}`;

/** Lets one material see the hall's lamps. */
export function lightLive(m: THREE.Material) {
  if (!(m as THREE.MeshStandardMaterial).isMeshStandardMaterial || m.userData.live) return;
  m.userData.live = true;
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    s.uniforms.uLampPower = lampPower;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLampPower;')
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>\n${LAMPS}`);
  };
  m.customProgramCacheKey = () => `${key} under the lamps`;
}

/** The same for everything in a group. */
export const lightAll = (o: THREE.Object3D | null) => o?.traverse((c) => {
  const m = (c as THREE.Mesh).material;
  if (Array.isArray(m)) m.forEach(lightLive); else if (m) lightLive(m);
});
