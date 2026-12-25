import { use, useLayoutEffect } from 'react';
import * as THREE from 'three';
import { calm } from '../lib/calm';

/** A file that gets lost on the way is asked for again: without it there is no scene at all. */
export async function again<T>(ask: () => Promise<T>, pauses = [400, 1500]): Promise<T> {
  try {
    return await ask();
  } catch (lost) {
    if (!pauses.length) throw lost;
    await new Promise((on) => { window.setTimeout(on, pauses[0]); });
    return again(ask, pauses.slice(1));
  }
}

/** Whether pictures can be unpacked beside the page. (Older browsers than these do it wrongly, or not at all: three.js does not ask them to either.) */
const beside = (() => {
  const agent = navigator.userAgent, version = (re: RegExp) => Number(re.exec(agent)?.[1] ?? 0);
  if (typeof createImageBitmap !== 'function') return false;
  if (/Firefox\//.test(agent)) return version(/Firefox\/(\d+)/) >= 98;
  if (/Chrom(e|ium)\//.test(agent)) return true;
  return Math.max(version(/Version\/(\d+)/), version(/ OS (\d+)_/)) >= 17;
})();

/**
 * Fetches a picture and unpacks it. Left to the moment it goes over to the graphics card, unpacking keeps the whole page
 * waiting. `down`: it is laid out from the top down, as the baked ones are, and not the way three.js has them.
 */
export async function unpack(url: string, down = false) {
  let t: THREE.Texture;
  if (beside) {
    const from = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: down ? 'none' : 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    t = new THREE.Texture(await again(() => from.loadAsync(url)) as unknown as HTMLImageElement);
    t.flipY = false;
    t.needsUpdate = true;
  } else {
    t = await again(() => new THREE.TextureLoader().loadAsync(url));
    t.flipY = !down;
  }
  await calm();
  return t;
}

const pictures = new Map<string, Promise<THREE.Texture>>();
/** A picture by its address: everybody who asks gets the same one, and it stays. */
export function fetchTexture(url: string) {
  let picture = pictures.get(url);
  if (!picture) {
    pictures.set(url, picture = unpack(url));
    // (said again to whoever wants to draw it)
    picture.catch(() => {});
  }
  return picture;
}

/** The same for a component, which waits for it. `set` says how it is to be used. */
export function useTexture(url: string, set?: (t: THREE.Texture) => void) {
  const t = use(fetchTexture(url));
  useLayoutEffect(() => { set?.(t); }, [t, set]);
  return t;
}
