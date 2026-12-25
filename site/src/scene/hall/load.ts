import * as THREE from 'three';
import { piecemeal, type Work } from '../../lib/calm';
import { caughtUp } from '../card';
import { fuelRods } from '../../content';
import { fetchParts } from '../ktx';
import { hang } from './hang';
import { lightByBake, makeGlass, makeLit, makeMirror, makeNotice } from './light';
import { photograph } from './mirror';
import { makeTerminal, setGlass } from '../seat/computer';
import { makeDials, makeNotices, makeReadings, makeScope, makeTelevision } from './screens';

/** Where the recorder's pen touches the paper: how far along it, and from where to where it can go across. */
type Pen = { along: number; from: number; to: number };

/**
 * Lays the recorder's paper out in metres. The mesh only knows which row is which; the shader that
 * rules and inks it wants to know how far each one is from the slot the paper comes out of. Packing
 * may have left a row only one of its ends: where the other would be is read off that edge.
 */
function rule(paper: THREE.Mesh, pen: THREE.Object3D): Pen & { size: THREE.Vector2 } {
  const pos = paper.geometry.getAttribute('position'), uv = paper.geometry.getAttribute('uv');
  const rowOf = (i: number) => Math.round(uv.getY(i) * 1000);
  const edges = [new Map<number, THREE.Vector3>(), new Map<number, THREE.Vector3>()], keys = new Set<number>();
  for (let i = 0; i < pos.count; i++) {
    const side = uv.getX(i) < 0.01 ? 0 : uv.getX(i) > 0.99 ? 1 : -1;
    keys.add(rowOf(i));
    if (side >= 0) edges[side].set(rowOf(i), new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(paper.matrixWorld));
  }
  const order = [...keys].sort((a, b) => a - b), sides = edges.map((e) => [...e].sort((a, b) => a[0] - b[0]));
  const endAt = (side: number, k: number) => {
    const edge = sides[side], i = Math.max(1, edge.findIndex(([at]) => at >= k)), [k0, a] = edge[i - 1], [k1, b] = edge[i];
    return a.clone().lerp(b, THREE.MathUtils.clamp((k - k0) / (k1 - k0), 0, 1));
  };
  const list = order.map((k) => ({ k, s: 0, ends: [endAt(0, k), endAt(1, k)] }));
  const nib = pen.getWorldPosition(new THREE.Vector3());
  const line = new THREE.Line3(), near = new THREE.Vector3();
  let best = Infinity, along = 0;
  list.forEach((row, i) => {
    if (!i) return;
    const last = list[i - 1];
    line.start.lerpVectors(last.ends[0], last.ends[1], 0.5);
    line.end.lerpVectors(row.ends[0], row.ends[1], 0.5);
    const step = line.distance();
    row.s = last.s + step;
    const t = line.closestPointToPointParameter(nib, true), d = line.at(t, near).distanceTo(nib);
    if (d < best) { best = d; along = last.s + step * t; }
  });
  const far = new Map(list.map((row) => [row.k, row.s])), metres = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) { metres[i * 2] = uv.getX(i); metres[i * 2 + 1] = far.get(rowOf(i))!; }
  paper.geometry.setAttribute('uv', new THREE.BufferAttribute(metres, 2));
  const [a, b] = list[0].ends;
  return { along, from: a.z, to: b.z, size: new THREE.Vector2(a.distanceTo(b), list[list.length - 1].s) };
}

/**
 * Lifts the faces of the oven's gauges out of the mesh they were baked with: in the picture that the whole kitchen
 * shares a word on them is a dozen dots. They keep their place in the baked light, and get a layout for a picture
 * with the three faces side by side. A face is the flat disc right behind its needle.
 */
function liftFaces(from: THREE.Mesh, needles: THREE.Object3D[]) {
  const g = from.geometry, pos = g.getAttribute('position'), light = g.getAttribute('uv'), index = g.getIndex()!;
  const hubs = needles.map((n) => n.getWorldPosition(new THREE.Vector3())), toNeedle = needles.map((n) => n.matrixWorld.clone().invert());
  const p = new THREE.Vector3(), corners = new Map<number, { face: number; x: number; y: number; at: number[] }>(), size = needles.map(() => 0);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(from.matrixWorld);
    const face = hubs.findIndex((hub) => hub.distanceToSquared(p) < 0.026);
    if (face < 0) continue;
    const at = p.toArray(), { x, y, z } = p.applyMatrix4(toNeedle[face]);
    if (Math.abs(z + 0.007) > 0.002) continue;
    corners.set(i, { face, x, y, at });
    size[face] = Math.max(size[face], Math.hypot(x, y));
  }
  const kept = index.array.slice(), lifted: number[] = [], order = new Map<number, number>();
  const at: number[] = [], uv: number[] = [], baked: number[] = [];
  let n = 0;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (!corners.has(a) || !corners.has(b) || !corners.has(c)) { kept[n++] = a; kept[n++] = b; kept[n++] = c; continue; }
    for (const v of [a, b, c]) {
      if (!order.has(v)) {
        const { face, x, y, at: where } = corners.get(v)!;
        order.set(v, order.size);
        at.push(...where);
        uv.push((face + 0.5 + x / size[face] / 2) / needles.length, 0.5 - y / size[face] / 2);
        baked.push(light.getX(v), light.getY(v));
      }
      lifted.push(order.get(v)!);
    }
  }
  if (!lifted.length) throw new Error('hall: the gauges have no faces');
  g.setIndex(new THREE.BufferAttribute(kept.slice(0, n), 1));
  const faces = new THREE.BufferGeometry();
  faces.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  faces.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  faces.setAttribute('baked', new THREE.Float32BufferAttribute(baked, 2));
  faces.setIndex(lifted);
  faces.computeVertexNormals();
  return faces;
}

/** What hangs on hooks, in the order it was numbered in: see `moves` in scripts/hall/bake.py. */
const MOVES = {
  props: ['live_reel', 'live_reel2', 'live_disc', 'live_arm', 'live_pen', 'live_hour', 'live_minute', 'live_second'],
  kitchen: [
    'live_core', 'live_orbit', 'live_needle0', 'live_needle1', 'live_needle2', 'live_chef', 'live_lids', 'live_antenna',
    'live_upper_l', 'live_upper_r', 'live_fore_l', 'live_fore_r', 'live_pin', 'live_channel', 'live_rod',
  ],
} as const;

type Files = Awaited<ReturnType<typeof fetchFiles>>;
const fetchFiles = (gl: THREE.WebGLRenderer) => fetchParts(gl, '/hall/', ({ model, ktx, webp, light, grey, round }) => {
  const inLab = makeMirror('lab'), inKitchen = makeMirror('kitchen');
  /** Takes the photographs that things near these two places mirror, one after the other. Nobody has to wait for them until the first picture is drawn. */
  const mirrored = (async () => {
    const shots = ([['lab', inLab], ['kitchen', inKitchen]] as const).map(([place, mirror]) => Promise.all([mirror, round(`probe-${place}-lamps`), round(`probe-${place}-sky`)] as const));
    for (const shot of shots) shot.catch(() => { /* said again when it is its turn */ });
    const film = new THREE.PMREMGenerator(gl);
    for (const shot of shots) {
      const [mirror, near, far] = await shot, room = await photograph(gl, film, near, far);
      mirror.tRoom.value = room;
      mirror.uBlur.value = room.mipmaps!.length - 1;
      near.dispose(); far.dispose();
      await caughtUp(gl);
    }
    film.dispose();
  })();
  mirrored.catch(() => { /* then they mirror nothing */ });
  return Promise.all([
    model('hall'),
    { inLab, inKitchen, mirrored },
    Promise.all([light('lamps-room'), grey('own-room'), grey('sky-room')]),
    Promise.all([ktx('lamps-props', true), grey('own-props'), grey('sky-props')]),
    Promise.all([ktx('lamps-kitchen', true), grey('core-kitchen'), grey('sky-kitchen')]),
    ktx('props'), ktx('props-orm'), ktx('kitchen'), ktx('kitchen-orm'), ktx('floor'), ktx('floor-orm'),
    webp('tin', THREE.RepeatWrapping), webp('/art/wood.webp', THREE.RepeatWrapping), webp('/art/wallpaper.webp', THREE.MirroredRepeatWrapping),
    webp('laminate', THREE.RepeatWrapping), webp('poster'),
  ]);
});

function* assemble([gltf, { inLab, inKitchen, mirrored }, forRoom, forProps, forKitchen, props, propsOrm, kitchen, kitchenOrm, floor, floorOrm, tin, wood, paper, laminate, poster]: Files, gl: THREE.WebGLRenderer) {
  for (const t of [floor, floorOrm]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  tin.colorSpace = THREE.NoColorSpace;

  const room = makeLit('room', inLab, forRoom), lab = makeLit('props', inLab, forProps), cook = makeLit('kitchen', inKitchen, forKitchen);
  const { scene } = gltf;
  scene.updateMatrixWorld(true);
  const known = new Map<string, THREE.Mesh>();
  const part = (name: string) => {
    const o = known.get(name) ?? scene.getObjectByName(name) as THREE.Mesh | undefined;
    if (!o) throw new Error(`hall: the model has no "${name}"`);
    known.set(name, o);
    return o;
  };
  const rest = new Map<string, THREE.Quaternion>();
  /** Turns a part from the way it stood in the model, about one of its own axes: x to its right, y up, z to its front. */
  const turn = (name: string, axis: 'x' | 'y' | 'z', angle: number) => {
    const o = part(name), stood = rest.get(name) ?? o.quaternion.clone();
    rest.set(name, stood);
    o.quaternion.copy(stood);
    if (axis === 'y') o.rotateY(angle); else if (axis === 'z') o.rotateZ(angle); else o.rotateX(angle);
  };

  yield;
  const readings = makeReadings(), terminal = makeTerminal(gl), scope = makeScope(), television = makeTelevision();
  yield;
  const notices = makeNotices(), dials = makeDials();
  yield;
  const pen = rule(part('live_paper'), part('live_pen'));
  setGlass(part('live_term'));
  const chart = { tSeries: { value: readings.tex }, uRun: { value: 0 }, uPen: { value: pen.along }, uPaper: { value: pen.size } };

  const surface = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const skin = (map: THREE.Texture, orm: THREE.Texture) => surface({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1 });
  // what stands, what hangs and what there are several of are drawn in different ways: each has a copy of its own, or three.js would look for the right shader anew on every frame
  const ofLab = () => lightByBake(skin(props, propsOrm), lab, { glows: true }), ofKitchen = () => lightByBake(skin(kitchen, kitchenOrm), cook, { glows: true });
  /** What each mesh is made of, and which of its layouts the baked light follows. */
  const dress: Record<string, [THREE.Material, string?]> = {
    floor: [lightByBake(skin(floor, floorOrm), room, { tiles: true }), 'uv1'],
    wood: [lightByBake(surface({ map: wood, color: '#c9a888', roughness: 0.42 }), room), 'uv1'],
    paper: [lightByBake(surface({ map: paper, roughness: 0.85 }), room), 'uv1'],
    ceiling: [lightByBake(surface({ color: '#e6dcc4', normalMap: tin, normalScale: new THREE.Vector2(1, -1), roughness: 0.42 }), room, { tin: true }), 'uv1'],
    trim: [lightByBake(surface({}), room, { painted: true }), 'uv'],
    props: [ofLab(), 'uv'],
    props_moving: [ofLab(), 'uv'],
    kitchen: [ofKitchen(), 'uv'],
    kitchen_moving: [ofKitchen(), 'uv'],
    'live_rod-mesh': [ofKitchen(), 'uv'],
    top: [lightByBake(surface({ map: laminate, roughness: 0.34 }), cook), 'uv1'],
    poster: [lightByBake(surface({ map: poster, roughness: 0.75 }), lab), 'uv1'],
    live_paper: [lightByBake(surface({ roughness: 0.9, side: THREE.DoubleSide }), lab, { chart }), 'uv1'],
    live_term: [terminal.mat],
    live_scope: [scope.mat],
    live_tube: [television.mat],
    live_text: [makeNotice(notices.tex)],
    live_jar: [makeGlass(inKitchen)],
    glass: [makeGlass(inLab)],
  };

  const meshes: THREE.Mesh[] = [];
  scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  for (const m of meshes) {
    if (!(m.name in dress)) throw new Error(`hall: nobody knows what "${m.name}" is made of`);
    const [material, layout] = dress[m.name], g = m.geometry;
    m.material = material;
    if (layout) g.setAttribute('baked', g.getAttribute(layout));
    for (const [from, to] of [['_i', 'part'], ['_col', 'paint'], ['_rm', 'finish']]) {
      if (!g.hasAttribute(from)) continue;
      g.setAttribute(to, g.getAttribute(from));
      g.deleteAttribute(from);
    }
    m.updateMatrix();
    m.matrixAutoUpdate = false;
  }
  yield;
  // before the needles are hung: they show where the faces are
  const faces = new THREE.Mesh(liftFaces(part('kitchen'), [0, 1, 2].map((i) => part(`live_needle${i}`))), lightByBake(surface({ map: dials, roughness: 0.35 }), cook));
  faces.userData.noCast = true;
  scene.add(faces);
  for (const [set, hooks] of Object.entries(MOVES)) { yield; hang(part(`${set}_moving`), hooks.map(part)); }

  // one fuel rod was modelled: there is one for every name on the board
  const rod = part('live_rod-mesh'), rods = new THREE.InstancedMesh(rod.geometry, rod.material, fuelRods.length);
  const stood = rod.matrixWorld.clone();
  rods.frustumCulled = false;
  scene.add(rods);
  rod.removeFromParent();

  // the cook's limbs go where he turns, and his forearms where his arms do
  const chef = part('live_chef');
  for (const name of ['live_lids', 'live_antenna', 'live_upper_l', 'live_upper_r', 'live_pin', 'live_jar']) chef.attach(part(name));
  for (const side of ['l', 'r']) part(`live_upper_${side}`).attach(part(`live_fore_${side}`));

  // the roof and the outer walls already keep the sun off these
  for (const name of ['floor', 'ceiling', 'paper']) part(name).userData.noCast = true;

  return { scene, part, turn, readings, terminal, scope, television, notices, chart, pen, rods: { mesh: rods, stood }, mirrored };
}

export type HallParts = ReturnType<typeof assemble> extends Work<infer T> ? T : never;

/** One hall to a renderer: what is on its graphics card is of no use to another. */
const halls = new WeakMap<THREE.WebGLRenderer, Promise<HallParts>>();

export function loadHall(gl: THREE.WebGLRenderer) {
  let hall = halls.get(gl);
  if (!hall) halls.set(gl, hall = fetchFiles(gl).then((files) => piecemeal(assemble(files, gl))));
  return hall;
}
