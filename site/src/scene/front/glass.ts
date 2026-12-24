import * as THREE from 'three';
import { swap } from '../shader';

/**
 * Clear glass: what it mirrors is laid over what is seen through it, and at a flat angle there is more of
 * it. three.js's own transparency would thin out the reflections together with the glass. `smoke`, a
 * number for every copy of an instanced mesh, makes one of them all but opaque. Out here all there is to
 * mirror is red sand, and glass that takes on its whole colour looks like pink plastic: it keeps a third.
 */
export function clearGlass(o: { color: THREE.ColorRepresentation; veil: number; smoky?: boolean }) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (s) => {
    if (o.smoky) {
      s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nattribute float smoke;\nvarying float vSmoke;');
      s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', '#include <uv_vertex>\nvSmoke = smoke;');
      s.fragmentShader = swap(s.fragmentShader, '#include <common>', '#include <common>\nvarying float vSmoke;');
      s.fragmentShader = swap(s.fragmentShader, '#include <color_fragment>', 'diffuseColor.rgb *= 1.0 - 0.94 * vSmoke;');
    }
    s.fragmentShader = swap(s.fragmentShader, '#include <opaque_fragment>', /* glsl */ `
      float flat_ = pow( 1.0 - saturate( abs( dot( normal, normalize( vViewPosition ) ) ) ), 5.0 );
      float veil = mix( ${o.veil.toFixed(3)}, 1.0, ${o.smoky ? '0.72 * vSmoke' : '0.0'} );
      veil += ( 1.0 - veil ) * flat_ * 0.55;
      vec3 seen = totalDiffuse * veil + min( totalSpecular, vec3( 4.0 ) );
      gl_FragColor = vec4( mix( vec3( dot( seen, vec3( 0.2126, 0.7152, 0.0722 ) ) ), seen, 0.35 ), veil );`);
  };
  m.customProgramCacheKey = () => `clear ${o.veil} ${!!o.smoky}`;
  return m;
}
