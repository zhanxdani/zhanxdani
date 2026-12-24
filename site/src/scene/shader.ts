import { ShaderChunk } from 'three';

/** Swaps one piece of a shader, and says so when the library it comes from has changed and the piece is no longer there. */
export function swap(src: string, from: string, to: string) {
  if (!src.includes(from)) throw new Error(`shader: there is no longer a "${from.slice(0, 60)}"`);
  return src.replace(from, () => to);
}

/** A number as GLSL wants it written. */
export const number = (x: number) => x.toFixed(4);

// Where a face is seen all but from its edge, three's own way of bending the light over a bump map takes the direction of
// nothing, which is no number: a telegraph pole at the rim of the picture is enough. There the face stays as flat as it is.
ShaderChunk.bumpmap_pars_fragment = swap(ShaderChunk.bumpmap_pars_fragment, 'return normalize( abs( fDet ) * surf_norm - vGrad );', `vec3 bent = abs( fDet ) * surf_norm - vGrad;
		float size = dot( bent, bent );
		return size > 0.0 && size < 1e6 ? bent * inversesqrt( size ) : surf_norm;`);
