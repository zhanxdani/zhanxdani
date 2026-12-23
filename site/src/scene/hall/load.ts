import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { lightByBake, makePane, setMirrors, topOf, type Lit } from './light';
import { makeReadings, makeScope, makeTerminal } from './screens';

const DIR = '/hall/';

/** Where the recorder's pen touches the paper: how far along it, and from where to where it can go across. */
type Pen = { along: number; from: number; to: number };

/**
 * Lays the recorder's paper out in metres. The mesh only knows which row is which; the shader that
 * rules and inks it wants to know how far each one is from the slot the paper comes out of.
 */
function rule(paper: THREE.Mesh, pen: THREE.Object3D): Pen & { size: THREE.Vector2 } {
  const pos = paper.geometry.getAttribute('position'), uv = paper.geometry.getAttribute('uv');
  type Row = { v: number; s: number; ends: THREE.Vector3[] };
  const rows = new Map<number, Row>();
  const rowOf = (i: number) => Math.round(uv.getY(i) * 1000);
  for (let i = 0; i < pos.count; i++) {
    const k = rowOf(i), row = rows.get(k) ?? { v: uv.getY(i), s: 0, ends: [] };
    rows.set(k, row);
    const side = uv.getX(i) < 0.01 ? 0 : uv.getX(i) > 0.99 ? 1 : -1;
    if (side >= 0) row.ends[side] = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(paper.matrixWorld);
  }
  const list = [...rows.values()].sort((a, b) => a.v - b.v);
  const nib = pen.getWorldPosition(new THREE.Vector3());
  const line = new THREE.Line3(), near = new THREE.Vector3();
  let best = Infinity, along = 0;
  list.forEach((row, i) => {
    if (!i) return;
    const last = list[i - 1], step = row.ends[0].distanceTo(last.ends[0]);
    row.s = last.s + step;
    line.start.lerpVectors(last.ends[0], last.ends[1], 0.5);
    line.end.lerpVectors(row.ends[0], row.ends[1], 0.5);
    const k = line.closestPointToPointParameter(nib, true), d = line.at(k, near).distanceTo(nib);
    if (d < best) { best = d; along = last.s + step * k; }
  });
  const metres = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) { metres[i * 2] = uv.getX(i); metres[i * 2 + 1] = rows.get(rowOf(i))!.s; }
  paper.geometry.setAttribute('uv', new THREE.BufferAttribute(metres, 2));
  const [a, b] = list[0].ends;
  return { along, from: a.z, to: b.z, size: new THREE.Vector2(a.distanceTo(b), list[list.length - 1].s) };
}

async function build(gl: THREE.WebGLRenderer) {
  const packed = new KTX2Loader().detectSupport(gl);
  const plain = new THREE.TextureLoader();
  const sharp = Math.min(8, gl.capabilities.getMaxAnisotropy());

  /** A compressed picture for the model's own layout. */
  const ktx = async (name: string) => { const t = await packed.loadAsync(`${DIR}${name}.ktx2`); t.anisotropy = sharp; return t; };
  /** A picture laid out like the model: from the top down. */
  const webp = async (path: string, wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping) => {
    const t = await plain.loadAsync(path);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = sharp;
    t.wrapS = t.wrapT = wrap;
    return t;
  };
  /** Baked light changes slowly: it is never seen smaller than it is, and can do without the smaller copies. */
  const light = async (name: string) => { const t = await webp(`${DIR}${name}.webp`); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.anisotropy = 1; return t; };
  const grey = async (name: string) => { const t = await light(name); t.format = THREE.RedFormat; t.colorSpace = THREE.NoColorSpace; return t; };
  const round = async (name: string) => {
    const t = await plain.loadAsync(`${DIR}${name}.webp`);
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const [gltf, props, propsOrm, floor, floorOrm, lampsProps, ownProps, skyProps, lampsRoom, ownRoom, skyRoom, near, far, tin, wood, paper, poster] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${DIR}hall.glb`),
    ktx('props'), ktx('props-orm'), ktx('floor'), ktx('floor-orm'), ktx('lamps-props'), grey('own-props'), grey('sky-props'),
    light('lamps-room'), grey('own-room'), grey('sky-room'), round('probe-lamps'), round('probe-sky'),
    webp(`${DIR}tin.webp`, THREE.RepeatWrapping), webp('/art/wood.webp', THREE.RepeatWrapping), webp('/art/wallpaper.webp', THREE.MirroredRepeatWrapping), webp(`${DIR}poster.webp`),
  ]);
  packed.dispose();
  for (const t of [floor, floorOrm]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  tin.colorSpace = THREE.NoColorSpace;

  const film = new THREE.PMREMGenerator(gl);
  setMirrors(film.fromEquirectangular(near).texture, film.fromEquirectangular(far).texture);
  film.dispose(); near.dispose(); far.dispose();

  const room: Lit = { lamps: lampsRoom, own: ownRoom, sky: skyRoom, top: topOf('room') };
  const things: Lit = { lamps: lampsProps, own: ownProps, sky: skyProps, top: topOf('props') };
  const { scene } = gltf;
  scene.updateMatrixWorld(true);
  const part = (name: string) => {
    const o = scene.getObjectByName(name);
    if (!o) throw new Error(`hall: the model has no "${name}"`);
    return o as THREE.Mesh;
  };

  const readings = makeReadings(), terminal = makeTerminal(), scope = makeScope();
  const pen = rule(part('live_paper'), part('live_pen'));
  const chart = { tSeries: { value: readings.tex }, uRun: { value: 0 }, uPen: { value: pen.along }, uPaper: { value: pen.size } };

  const surface = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const skin = { map: props, roughnessMap: propsOrm, metalnessMap: propsOrm, roughness: 1, metalness: 1 };
  /** What each mesh is made of, and which of its layouts the baked light follows. */
  const dress: Record<string, [THREE.Material, string?]> = {
    floor: [lightByBake(surface({ map: floor, roughnessMap: floorOrm, metalnessMap: floorOrm, roughness: 1, metalness: 1 }), room, { tiles: true }), 'uv1'],
    wood: [lightByBake(surface({ map: wood, color: '#c9a888', roughness: 0.42 }), room), 'uv1'],
    paper: [lightByBake(surface({ map: paper, roughness: 0.85 }), room), 'uv1'],
    ceiling: [lightByBake(surface({ color: '#e6dcc4', normalMap: tin, normalScale: new THREE.Vector2(1, -1), roughness: 0.42 }), room, { tin: true }), 'uv1'],
    trim: [lightByBake(surface({}), room, { painted: true }), 'uv'],
    props: [lightByBake(surface(skin), things, { glows: true }), 'uv'],
    poster: [lightByBake(surface({ map: poster, roughness: 0.75 }), things), 'uv1'],
    live_paper: [lightByBake(surface({ roughness: 0.9, side: THREE.DoubleSide }), things, { chart }), 'uv1'],
    live_term: [terminal.mat],
    live_scope: [scope.mat],
    glass: [makePane()],
  };
  const moving = lightByBake(surface(skin), things);

  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const [material, layout] = dress[m.name] ?? [moving, 'uv'];
    m.material = material;
    const g = m.geometry;
    if (layout) g.setAttribute('baked', g.getAttribute(layout));
    for (const [from, to] of [['_i', 'part'], ['_col', 'paint'], ['_rm', 'finish']]) {
      if (!g.hasAttribute(from)) continue;
      g.setAttribute(to, g.getAttribute(from));
      g.deleteAttribute(from);
    }
    if (m.name in dress) { m.updateMatrix(); m.matrixAutoUpdate = false; }
  });
  // the roof and the outer walls already keep the sun off these
  for (const name of ['floor', 'ceiling', 'paper']) part(name).userData.noCast = true;

  return { scene, part, readings, terminal, scope, chart, pen };
}

export type HallParts = Awaited<ReturnType<typeof build>>;

/** One hall to a renderer: what is on its graphics card is of no use to another. */
const halls = new WeakMap<THREE.WebGLRenderer, Promise<HallParts>>();

export function loadHall(gl: THREE.WebGLRenderer) {
  let hall = halls.get(gl);
  if (!hall) halls.set(gl, hall = build(gl));
  return hall;
}
