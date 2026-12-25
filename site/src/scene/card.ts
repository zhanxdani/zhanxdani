import type * as THREE from 'three';
import { breath, piecemeal } from '../lib/calm';

/**
 * Once the graphics card has a picture, the copy of it in the page's own memory is of no use, and a baked layer of light is
 * four megabytes there. This lets go of the copy as soon as the picture has gone over. Only for pictures that nothing here
 * changes, copies or reads afterwards: they cannot be given to the card a second time. (A card that loses all it was
 * given is not given it again piece by piece either: the page is opened anew for that, see Home.)
 */
export function spent<T extends THREE.Texture>(picture: T) {
  picture.onUpdate = () => {
    picture.onUpdate = null!;
    const image = picture.image as (Partial<ImageBitmap> & { tagName?: string }) | null;
    if (image?.close) image.close();
    else if (image?.tagName === 'CANVAS') (image as HTMLCanvasElement).width = (image as HTMLCanvasElement).height = 0;
    for (const level of picture.mipmaps ?? []) (level as { data: unknown }).data = null;
    // and what cannot be given a second time is not taken away either: a part of the scene that goes takes its pictures along otherwise
    picture.dispose = () => {};
  };
  return picture;
}

/** Milliseconds after which the scene is drawn with whatever shaders there are, and those that one portion of it may take. */
const PATIENCE = 20000, SPELL = 4000;

/** Resolves once the graphics card is through with what it was given: otherwise it all piles up there, and the page waits after all. */
export async function caughtUp(gl: THREE.WebGLRenderer) {
  const card = gl.getContext() as WebGL2RenderingContext, mark = card.fenceSync(card.SYNC_GPU_COMMANDS_COMPLETE, 0), late = performance.now() + SPELL;
  card.flush();
  do await breath(8); while (mark && card.getSyncParameter(mark, card.SYNC_STATUS) !== card.SIGNALED && !card.isContextLost() && performance.now() < late);
  card.deleteSync(mark);
}

type Program = { /** Gone once it has been thrown away. */ program?: unknown; isReady(): boolean; getUniforms(): unknown; getAttributes(): unknown };
const programs = (gl: THREE.WebGLRenderer) => (gl.info.programs ?? []) as unknown as Program[];

/** Asks for shaders, which are then built beside the page, and says which ones are new. */
export async function asked(gl: THREE.WebGLRenderer, ask: () => void | Promise<void>) {
  const had = new Set(programs(gl));
  await ask();
  return programs(gl).filter((p) => !had.has(p));
}
/**
 * Resolves once these are built, and it is known what each of them wants to be told: that is work too, and the first such
 * question is only answered when the card is through with everything it was given before. Whatever else it is busy with is `first`.
 */
export async function built(gl: THREE.WebGLRenderer, these: Program[], first?: Promise<unknown>) {
  const late = performance.now() + PATIENCE;
  // (one that was thrown away in the meantime never says that it is ready)
  while (these.some((p) => p.program && !p.isReady()) && performance.now() < late) await breath(16);
  await first;
  await caughtUp(gl);
  await piecemeal((function* () { for (const p of these) { yield; if (!p.program) continue; p.getUniforms(); p.getAttributes(); } })());
}
