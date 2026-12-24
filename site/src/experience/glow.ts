import type { BloomEffect } from 'postprocessing';
import { swap } from '../scene/shader';

/**
 * The glow spreads whatever is bright all over the picture, and with it any point that came out as no number at all, on a
 * surface seen from its very edge, say: one such point, and for a moment everything is black. A point that came out far too
 * bright would light everything up instead. So the glow leaves out the one, and takes the other for a hundred times white.
 */
export function guard(glow: BloomEffect | null) {
  if (!glow) return;
  const m = glow.luminanceMaterial, read = 'vec4 texel=texture2D(inputBuffer,vUv);';
  m.fragmentShader = swap(m.fragmentShader, read, `${read}if(any(isnan(texel))||any(isinf(texel)))texel=vec4(0.0);texel=min(texel,100.0);`);
  m.needsUpdate = true;
}
