/** Swaps one piece of a shader, and says so when the library it comes from has changed and the piece is no longer there. */
export function swap(src: string, from: string, to: string) {
  if (!src.includes(from)) throw new Error(`shader: there is no longer a "${from.slice(0, 60)}"`);
  return src.replace(from, () => to);
}

/** A number as GLSL wants it written. */
export const number = (x: number) => x.toFixed(4);
