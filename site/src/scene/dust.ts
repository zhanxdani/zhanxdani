import * as THREE from 'three';

/** The colour of the dust in the air this hour: the horizon's haze. Daylight.tsx keeps it up to date. */
export const dustColor = { value: new THREE.Color() };

/**
 * Dust lying on open ground: the surface takes on a share of the haze's colour. It softens sunlit
 * dirt toward the sky it sits under, and because the haze darkens with the hour, so does the dust.
 * Hand the result to a lit material's `onBeforeCompile`.
 */
export const dusty = (amount: number) => (shader: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }) => {
  shader.uniforms.uDust = dustColor;
  shader.uniforms.uDustAmount = { value: amount };
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', 'uniform vec3 uDust;\nuniform float uDustAmount;\nvoid main() {')
    .replace('#include <fog_fragment>', '#include <fog_fragment>\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, uDust, uDustAmount );');
};
