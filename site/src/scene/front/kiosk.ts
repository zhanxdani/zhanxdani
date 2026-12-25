import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HOUSE_PIZZA, products } from '../../content';
import type { Work } from '../../lib/calm';
import { P } from '../../lib/palette';
import { doughShape, pizzaShape } from '../pizza';
import { BAY } from '../layout';
import { DISH, MIDDLE, RADIUS, bayX, type Held } from '../seat/counter';
import notes from './baked.json';
import { type Cell, cellsOf, fromCell, makeSheet } from './cells';
import { clearGlass } from './glass';
import { outdoors, paintNumber, type Baked } from './light';
import type { Place } from './load';

const [X, , Z] = notes.kiosk, N = products.length;
if (notes.bay !== BAY || Math.abs(bayX(0) + bayX(N - 1) - 2 * X) > 1e-6) throw new Error('front: the stand was baked for another place than scene/layout.ts has it in');
/** The glass that stands in the dish: from its middle to its rim. */
const DOME = 0.345;
/** Most sorts of topping that are written out at once. */
const TOPPINGS = 7;
const COLORS = ['#c63a2c', '#e0ac38', '#4f9a80', '#efe0b8', '#a9752f'].map((c) => new THREE.Color(c));

/** Every poster and every pizza on one sheet: they are a hand wide here, whatever size they were painted in. */
export function kioskPictures() {
  const W = 448, H = 336, R = 256;
  const pizzas = [...new Set(products.map((p) => p.pizza ?? HOUSE_PIZZA))];
  const sheet = makeSheet(2048, Math.ceil(N / 4) * H + Math.ceil(pizzas.length / 8) * R);
  const waits: Promise<void>[] = [];
  const posters = products.map((p) => { const at = sheet.room(W, H); waits.push(sheet.picture(p.art, at)); return at.cell; });
  const tops = new Map<string, Cell>();
  for (const url of pizzas) { const at = sheet.room(R, R); waits.push(sheet.picture(url, at, 0.025)); tops.set(url, at.cell); }
  sheet.filled();
  return { tex: sheet.tex, posters, pizzas: products.map((p) => tops.get(p.pizza ?? HOUSE_PIZZA)!), ready: Promise.all(waits) };
}

type Piece = { shape: THREE.BufferGeometry; at: THREE.Matrix4 };

/** Several packed meshes as one, each where it is wanted. They are unpacked for that: packing gave each a scale of its own. */
function* joined(pieces: Piece[]): Work<THREE.BufferGeometry> {
  const v = new THREE.Vector3(), turn = new THREE.Matrix3(), loose: THREE.BufferGeometry[] = [];
  for (const { shape, at } of pieces) {
    yield;
    const g = new THREE.BufferGeometry(), n = shape.getAttribute('position').count;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), from = shape.getAttribute('position'), face = shape.getAttribute('normal');
    turn.getNormalMatrix(at);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(from, i).applyMatrix4(at).toArray(pos, i * 3);
      v.fromBufferAttribute(face, i).applyNormalMatrix(turn).toArray(nor, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    for (const name of ['part', 'baked']) {
      const a = shape.getAttribute(name), to = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { to[i * 2] = a.getX(i); to[i * 2 + 1] = a.getY(i); }
      g.setAttribute(name, new THREE.BufferAttribute(to, 2));
    }
    g.setIndex([...shape.getIndex()!.array]);
    loose.push(g);
  }
  yield;
  return mergeGeometries(loose)!;
}

/** Something that was not in the bake, for the shader of what was: all of one paint, and lit like one place. */
export function painted(shape: THREE.BufferGeometry, paint: string, lit: number[]) {
  const n = shape.attributes.position.count, part = new Float32Array(n * 2), baked = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { part[i * 2] = paintNumber(paint) / 64; baked[i * 2] = lit[0]; baked[i * 2 + 1] = lit[1]; }
  shape.setAttribute('part', new THREE.BufferAttribute(part, 2));
  shape.setAttribute('baked', new THREE.BufferAttribute(baked, 2));
  return shape;
}

type Loose = { shape: THREE.BufferGeometry; lies: THREE.Matrix4; stands: THREE.Matrix4 };

/** The size of the lit sign over a stand with this many bays: a short one gets a smaller sign. */
export const SIGN_SCALE = Math.min(1, N / 4);

/**
 * The menu stand: as many bays as there are pizzas, two round ends and the sign, all one mesh; and what is
 * done here: the lit posters, the pizzas, the glass over them, and the toppings that fly out of the one
 * that is being looked at.
 */
export function* makeKiosk(loose: (name: string) => Loose, place: (name: string) => Place, still: THREE.Material, baked: Baked, pictures: ReturnType<typeof kioskPictures>) {
  const move = (x: number, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
  const bay = loose('kiosk_bay'), left = loose('kiosk_left'), right = loose('kiosk_right'), sign = loose('kiosk_sign'), dish = place('dish'), poster = place('poster');
  // (each is a fifth of a millimetre wider than its place: packing has rounded the edges, and through the gaps one would see the dark inside as a row of dots)
  const wider = new THREE.Vector3(1 + 0.0004 / BAY, 1, 1);
  const pieces: Piece[] = products.map((_, i) => ({ shape: bay.shape, at: move(bayX(i), 0, Z).scale(wider).multiply(bay.lies) }));
  pieces.push({ shape: left.shape, at: move(X - (N * BAY) / 2, 0, Z).multiply(left.lies) }, { shape: right.shape, at: move(X + (N * BAY) / 2, 0, Z).multiply(right.lies) });
  const board = new THREE.Vector3().setFromMatrixPosition(place('menu').at);
  pieces.push({ shape: sign.shape, at: new THREE.Matrix4().makeTranslation(board).scale(new THREE.Vector3().setScalar(SIGN_SCALE)).multiply(new THREE.Matrix4().makeTranslation(board.clone().negate())).multiply(sign.stands).multiply(sign.lies) });
  // what a pizza leans on
  const prop = painted(new THREE.CylinderGeometry(0.007, 0.007, 0.16, 6), 'chrome', dish.lit);
  products.forEach((_, i) => pieces.push({ shape: prop, at: move(bayX(i), DISH + 0.08, Z - 0.13) }));
  const stand = new THREE.Mesh(yield* joined(pieces), still);
  yield;
  stand.name = 'kiosk';

  const lit = new THREE.InstancedMesh(cellsOf(new THREE.PlaneGeometry(poster.w, poster.h), pictures.posters), new THREE.MeshBasicMaterial({ map: pictures.tex }), N);
  lit.material.onBeforeCompile = fromCell;
  lit.material.customProgramCacheKey = () => 'cells';
  products.forEach((_, i) => { lit.setMatrixAt(i, move((i - (N - 1) / 2) * BAY).multiply(poster.at)); lit.setColorAt(i, new THREE.Color(0)); });
  lit.name = 'posters';

  const round = pizzaShape(RADIUS).clone(), spot = new Float32Array(round.attributes.position.count * 2);
  for (let i = 0; i < spot.length; i++) spot[i] = dish.lit[i % 2];
  round.setAttribute('baked', new THREE.BufferAttribute(spot, 2));
  const pizzas = new THREE.InstancedMesh(cellsOf(round, pictures.pizzas), outdoors(new THREE.MeshStandardMaterial({ map: pictures.tex, bumpMap: pictures.tex, bumpScale: 3, roughness: 0.6 }), baked, { picture: true, cells: true }), N);
  // (coloured from the start: with the first colour it would want another shader)
  for (let i = 0; i < N; i++) pizzas.setColorAt(i, new THREE.Color(0));
  pizzas.name = 'pizzas';

  const half = new THREE.SphereGeometry(DOME, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2), smoke = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
  half.setAttribute('smoke', smoke);
  const domes = new THREE.InstancedMesh(half, clearGlass({ color: '#fff3e0', veil: 0.05, smoky: true }), N);
  domes.name = 'domes';
  domes.renderOrder = 1;
  const trim = mergeGeometries([
    new THREE.TorusGeometry(DOME, 0.009, 6, 40).rotateX(Math.PI / 2),
    new THREE.CylinderGeometry(0.02, 0.036, 0.016, 14).translate(0, DOME + 0.005, 0),
    new THREE.SphereGeometry(0.03, 14, 10).translate(0, DOME + 0.036, 0),
  ])!;
  const rims = new THREE.InstancedMesh(painted(trim, 'chrome', dish.lit), outdoors(new THREE.MeshStandardMaterial(), baked, { clean: true, loose: true }), N);
  rims.name = 'dome rims';

  // the toppings: pieces of them, and next to each what it is
  const count = Math.min(TOPPINGS, Math.max(1, ...products.map((p) => p.toppings.length)));
  const bits = new THREE.InstancedMesh(doughShape(0.055, 0.03).clone(), new THREE.MeshStandardMaterial({ roughness: 0.55 }), count);
  const LINE = 64, words = makeSheet(512, count * LINE), size = Array.from({ length: count }, () => 0);
  const names = new THREE.InstancedMesh(cellsOf(new THREE.PlaneGeometry(1, 1), size.map((_, i): Cell => [0, i / count, 1, 1 / count])), new THREE.MeshBasicMaterial({ map: words.tex, transparent: true, depthWrite: false }), count);
  names.material.onBeforeCompile = fromCell;
  names.material.customProgramCacheKey = () => 'cells';
  bits.name = 'toppings'; names.name = 'topping names';
  names.renderOrder = 4;
  bits.visible = names.visible = false;
  bits.userData.noCast = pizzas.userData.noGround = true;
  let written = -1;
  /** Writes out what is on one of the pizzas. */
  const write = (i: number) => {
    if (i === written) return;
    written = i;
    const { ctx, tex } = words;
    ctx.clearRect(0, 0, 512, count * LINE);
    ctx.font = '46px VT323, monospace';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    products[i].toppings.slice(0, count).forEach((t, k) => {
      const wide = ctx.measureText(t).width, room = 496 / Math.max(496, wide);
      size[k] = wide * room;
      ctx.save();
      ctx.translate(8, (k + 0.5) * LINE);
      ctx.scale(room, 1);
      ctx.strokeStyle = 'rgba(24,14,10,0.85)'; ctx.lineWidth = 9;
      ctx.strokeText(t, 0, 0);
      ctx.fillStyle = P.cream;
      ctx.fillText(t, 0, 0);
      ctx.restore();
    });
    tex.needsUpdate = true;
  };

  const group = new THREE.Group();
  group.name = 'menu stand';
  group.add(stand, lit, pizzas, domes, rims, bits, names);
  for (const m of [pizzas, domes, rims, bits, names]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; }

  const m = new THREE.Matrix4(), pose = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  return {
    group,
    /** Puts a painted pizza where it is just now, turned this far round, and its dome, lifted this far. Says where the pizza is; where there is a model of it there is no need of the painting. */
    serve(i: number, held: Held, round: number, dome: number, modelled: boolean) {
      q.setFromEuler(e.set(held.lean, 0, 0)).multiply(turnY(round));
      pose.compose(v.set(bayX(i), MIDDLE + held.up, Z + held.out), q, one);
      pizzas.setMatrixAt(i, modelled ? m.makeScale(0, 0, 0) : pose);
      m.makeTranslation(bayX(i), DISH + 0.006 + dome, Z);
      domes.setMatrixAt(i, m);
      rims.setMatrixAt(i, m);
      pizzas.instanceMatrix.needsUpdate = domes.instanceMatrix.needsUpdate = rims.instanceMatrix.needsUpdate = true;
      return pose;
    },
    /** Where a poster hangs, for something that is to be laid over it: a square of one metre is drawn out to cover it. */
    poster: (i: number) => move((i - (N - 1) / 2) * BAY, 0, 0.002).multiply(poster.at).scale(new THREE.Vector3(poster.w, poster.h, 1)),
    /** How bright the light behind a poster is, and how much of the pizza is to be seen: a secret one is under smoked glass. */
    show(i: number, light: number, pizza: number, smoked: number) {
      lit.setColorAt(i, c.setScalar(light));
      pizzas.setColorAt(i, c.setScalar(pizza));
      smoke.setX(i, smoked);
      lit.instanceColor!.needsUpdate = pizzas.instanceColor!.needsUpdate = smoke.needsUpdate = true;
    },
    /** The toppings of one pizza, `out` of it from 0 to 1, circling round it; none if `i` is negative. */
    scatter(i: number, out: number, t: number, camera: THREE.Camera) {
      bits.visible = names.visible = i >= 0 && out > 0.01;
      if (!bits.visible) return;
      write(i);
      const right = v2.set(1, 0, 0).applyQuaternion(camera.quaternion), n = Math.min(count, products[i].toppings.length);
      for (let k = 0; k < count; k++) {
        const mine = k < n ? THREE.MathUtils.smoothstep(out * (1 + n * 0.12) - k * 0.12, 0, 1) : 0, a = t * 0.45 + k * 2.4;
        const r = 0.36 * mine, y = MIDDLE + 0.35 + THREE.MathUtils.lerp(0, 0.24 - (k / Math.max(1, n - 1)) * 0.46, mine);
        v.set(bayX(i) + Math.cos(a) * r, y, Z + 0.06 + Math.sin(a) * r);
        bits.setMatrixAt(k, m.compose(v, q.setFromEuler(e.set(0.6 + k, a * 2, 0.4)), s.setScalar(mine)));
        bits.setColorAt(k, COLORS[k % COLORS.length]);
        const high = 0.085 * mine;
        v.addScaledVector(right, 0.07 + high * 4 - high * 0.125);
        names.setMatrixAt(k, m.compose(v, camera.quaternion, s.set(high * 8, high, 1)));
      }
      bits.instanceMatrix.needsUpdate = names.instanceMatrix.needsUpdate = bits.instanceColor!.needsUpdate = true;
    },
  };
}
const v2 = new THREE.Vector3(), qy = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const turnY = (a: number) => qy.setFromAxisAngle(UP, a);
