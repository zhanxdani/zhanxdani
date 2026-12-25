import * as THREE from 'three';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { LETTERS } from '../../lang';
import { piecemeal, type Work } from '../../lib/calm';
import { fetchParts } from '../ktx';
import { signLines } from '../signLines';
import { sceneText } from '../../content';
import notes from './baked.json';
import { makeBulbs } from './bulbs';
import { makeCar } from './car';
import { kioskPictures, makeKiosk } from './kiosk';
import { makeLetters } from './letters';
import { ground, outdoors, type Baked } from './light';
import { makePies } from './pies';
import { makeWorlds } from './worlds';
import { makeWriting } from './writing';

/** A spot on the model where the site puts something of its own: its x runs to the right, its y up, its z out toward whoever looks. */
export type Place = {
  at: THREE.Matrix4;
  w: number;
  h: number;
  /** Where on the picture of light its middle lies, and how far on that goes for every metre to the right and up. */
  lit: number[];
  /** Pairs of x and y, where there are several of a thing. */
  spots: number[];
};

/** Lettering is drawn on canvases: it has to wait for the fonts, though not for ever. */
const fonts = () => Promise.race([
  Promise.all(['Righteous', 'VT323'].map((f) => document.fonts?.load(`64px ${f}`, LETTERS))),
  new Promise((done) => { window.setTimeout(done, 4000); }),
]).catch(() => undefined);

/** The light on the lot as numbers, for what drives about on it. */
function lotLight(picture: THREE.Texture) {
  const N = 48, c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(picture.image as CanvasImageSource, 0, 0, N, N);
  const px = ctx.getImageData(0, 0, N, N).data, [x0, z0, wide] = notes.lot;
  return (x: number, z: number, out: THREE.Color) => {
    const i = Math.floor(((x - x0) / wide + 0.5) * N), j = Math.floor(((z - z0) / wide + 0.5) * N);
    if (i < 0 || j < 0 || i >= N || j >= N) return out.setRGB(0, 0, 0);
    const k = (j * N + i) * 4;
    return out.setRGB(px[k] / 255, px[k + 1] / 255, px[k + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(notes.ground);
  };
}

async function build(gl: THREE.WebGLRenderer) {
  const pictures = kioskPictures();
  const [gltf, light, mask, lot, art] = await fetchParts(gl, '/front/', ({ model, ktx, webp }) => Promise.all([model('front'), ktx('light', true), ktx('mask', true), webp('ground'), webp('/art/billboard.webp', THREE.ClampToEdgeWrapping, false), fonts(), pictures.ready]));
  ground.value = lot;
  return piecemeal(assemble(gl, gltf, { light, mask }, lot, art, pictures));
}

function* assemble(gl: THREE.WebGLRenderer, { scene }: GLTF, baked: Baked, lot: THREE.Texture, art: THREE.Texture, pictures: ReturnType<typeof kioskPictures>): Work<FrontParts> {
  scene.updateMatrixWorld(true);
  const meshes = new Map<string, THREE.Mesh>(), places = new Map<string, Place>();
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.set(o.name, o as THREE.Mesh);
    else if (o.name.startsWith('at_')) {
      const { w = 0, h = 0, lit = [0, 0, 0, 0, 0, 0], spots = [] } = o.userData as Partial<Place>;
      places.set(o.name.slice(3), { at: o.matrixWorld.clone(), w, h, lit, spots });
    }
  });
  const part = (name: string) => {
    const m = meshes.get(name);
    if (!m) throw new Error(`front: the model has no "${name}"`);
    return m;
  };
  const place = (name: string) => {
    const p = places.get(name);
    if (!p) throw new Error(`front: the model has no place "${name}"`);
    return p;
  };
  for (const m of meshes.values()) {
    const g = m.geometry;
    if (g.hasAttribute('uv')) g.setAttribute('baked', g.getAttribute('uv'));
    g.setAttribute('part', g.getAttribute('_part'));
    g.deleteAttribute('_part');
    m.matrixAutoUpdate = false;
  }

  /**
   * Takes a mesh out of the model that turns, drives off or is needed more than once. Packing has moved its
   * middle about: what comes back is the shape, how it lies about the point it turns on, and where that was.
   */
  const loose = (name: string) => {
    const m = part(name), [x, y, z, ...turn] = m.userData.pivot as number[];
    const stands = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(...turn as [number, number, number, number]), new THREE.Vector3(1, 1, 1));
    const lies = stands.clone().invert().multiply(m.matrixWorld);
    m.removeFromParent();
    return { shape: m.geometry, lies, stands };
  };

  const still = outdoors(new THREE.MeshStandardMaterial(), baked);
  /** The lamps over the billboard: they are not on by day. */
  const floods = { value: 0 };
  for (const name of ['front', 'west', 'east']) part(name).material = still;

  // the ventilator on the roof turns
  const vent = loose('live_fan'), turner = new THREE.Group(), blades = new THREE.Mesh(vent.shape, outdoors(new THREE.MeshStandardMaterial(), baked, { loose: true }));
  blades.matrixAutoUpdate = false;
  blades.matrix.copy(vent.lies);
  turner.applyMatrix4(vent.stands);
  turner.name = 'ventilator';
  turner.add(blades);

  // a picture was meant for the billboard's sheet: it is laid over it by where each corner is
  const bill = part('bill'), sheet = place('bill');
  {
    const g = bill.geometry, at = g.getAttribute('position'), v = new THREE.Vector3(), home = sheet.at.clone().invert().multiply(bill.matrixWorld);
    const uv = new Float32Array(at.count * 2);
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(home);
      uv[i * 2] = v.x / sheet.w + 0.5;
      uv[i * 2 + 1] = v.y / sheet.h + 0.5;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    bill.material = outdoors(new THREE.MeshStandardMaterial({ map: art, roughness: 0.85 }), baked, { picture: true, lamps: floods });
  }

  yield;
  const letters = yield* makeLetters(place('sign'), signLines(sceneText.sign), baked);
  yield;
  const writing = makeWriting(place, baked);
  yield;
  const bulbs = makeBulbs(place);
  yield;
  const kiosk = yield* makeKiosk(loose, place, still, baked, pictures);
  yield;
  const pies = makePies(gl, place('dish').lit, baked), worlds = makeWorlds(gl);
  yield;
  const convertible = makeCar(loose, place, baked, { shape: writing.lid, ink: writing.ink });
  scene.add(turner, letters.mesh, writing.mesh, bulbs.mesh, bulbs.wires, pies.group, worlds.group);

  return { scene, place, turner, floods, letters, writing, bulbs, kiosk, pies, worlds, convertible, lightAt: lotLight(lot) };
}

export type FrontParts = {
  scene: THREE.Group;
  place: (name: string) => Place;
  turner: THREE.Group;
  floods: { value: number };
  letters: Made<typeof makeLetters>;
  writing: ReturnType<typeof makeWriting>;
  bulbs: ReturnType<typeof makeBulbs>;
  kiosk: Made<typeof makeKiosk>;
  pies: ReturnType<typeof makePies>;
  worlds: ReturnType<typeof makeWorlds>;
  convertible: ReturnType<typeof makeCar>;
  lightAt: ReturnType<typeof lotLight>;
};
type Made<F> = F extends (...a: never[]) => Work<infer T> ? T : never;

/** One front to a renderer: what is on its graphics card is of no use to another. */
const fronts = new WeakMap<THREE.WebGLRenderer, Promise<FrontParts>>();

export function loadFront(gl: THREE.WebGLRenderer) {
  let front = fronts.get(gl);
  if (!front) fronts.set(gl, front = build(gl));
  return front;
}
