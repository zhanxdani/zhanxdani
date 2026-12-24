import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * The files the baked parts of the scene are made of: meshes packed with meshopt, pictures that stay
 * packed on the graphics card, and small ones for the light. One unpacker serves them all, and goes
 * when the last of them is done with it.
 */
let unpacker: KTX2Loader | null = null, users = 0;

/** A file that gets lost on the way is asked for again: without it there is no scene at all. */
async function again<T>(ask: () => Promise<T>, pauses = [400, 1500]): Promise<T> {
  try {
    return await ask();
  } catch (lost) {
    if (!pauses.length) throw lost;
    await new Promise((on) => { window.setTimeout(on, pauses[0]); });
    return again(ask, pauses.slice(1));
  }
}

export async function fetchParts<T>(gl: THREE.WebGLRenderer, dir: string, load: (from: ReturnType<typeof loaders>) => Promise<T>) {
  unpacker ??= new KTX2Loader().detectSupport(gl);
  users++;
  try {
    return await load(loaders(gl, dir, unpacker));
  } finally {
    if (--users === 0) { unpacker.dispose(); unpacker = null; }
  }
}

function loaders(gl: THREE.WebGLRenderer, dir: string, packed: KTX2Loader) {
  const plain = new THREE.TextureLoader();
  const sharp = Math.min(8, gl.capabilities.getMaxAnisotropy());
  /** A picture laid out like the model: from the top down. */
  const webp = async (path: string, wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping) => {
    const t = await again(() => plain.loadAsync(path.startsWith('/') ? path : `${dir}${path}.webp`));
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = sharp;
    t.wrapS = t.wrapT = wrap;
    return t;
  };
  /** Baked light changes slowly: it is never seen smaller than it is, and can do without the smaller copies. */
  const light = async (name: string) => { const t = await webp(name); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; return t; };
  return {
    webp,
    light,
    /** The same without colour. */
    grey: async (name: string) => { const t = await light(name); t.format = THREE.RedFormat; t.colorSpace = THREE.NoColorSpace; return t; },
    /** A compressed picture for the model's own layout. A soft one has nothing in it that a finer filter would bring out, and the filter is dear. */
    ktx: async (name: string, soft = false) => { const t = await again(() => packed.loadAsync(`${dir}${name}.ktx2`)); t.anisotropy = soft ? 1 : sharp; return t; },
    /** A panorama, for what polished things mirror. */
    round: async (name: string) => {
      const t = await again(() => plain.loadAsync(`${dir}${name}.webp`));
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    },
    model: (name: string) => again(() => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${dir}${name}.glb`)),
  };
}
