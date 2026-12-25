import * as THREE from 'three';
import type { Work } from '../../lib/calm';
import { SLOT, outdoors, paintNumber, type Baked } from './light';
import type { Place } from './load';

/** Lettering is drawn this many pixels to the em, and its outline followed; the picture of the light behind its faces is coarser. */
const EM = 230, PAD = 36, FACE = 0.25;
/** How far a letter stands off the board, how wide its metal rim is and how deep in it the lit face lies, in metres. */
const DEEP = 0.1, RIM = 0.0125, SUNK = 0.014;
/** Between the two rows and round them there is this much of the board: where the middle of each is, and how high it may be. */
const ROWS = { one: [{ y: 0, high: 1.1 }], two: [{ y: 0.5, high: 0.76 }, { y: -0.41, high: 0.94 }] };

type Loop = THREE.Vector2[];
type Drawn = { width: number; loops: Loop[]; canvas: HTMLCanvasElement; w: number; h: number; base: number };

const letterSpaced = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, gap: number) => {
  if (!gap) return ctx.fillText(text, x, y);
  for (const c of text) { ctx.fillText(c, x, y); x += ctx.measureText(c).width + gap * EM; }
};

/** Follows the edge of whatever is painted: every step goes from one side of a pixel to another, with the paint on its left. */
function* follow(px: Uint8ClampedArray, w: number, h: number): Work<Loop[]> {
  const next = new Map<number, number>();
  const on = (i: number) => px[i * 4 + 3] >= 128;
  for (let y = 0; y < h - 1; y++) {
    if (y % 40 === 39) yield;
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      const c = (on(i) ? 1 : 0) | (on(i + 1) ? 2 : 0) | (on(i + w + 1) ? 4 : 0) | (on(i + w) ? 8 : 0);
      if (c === 0 || c === 15) continue;
      const top = i * 2, left = i * 2 + 1, right = i * 2 + 3, low = (i + w) * 2;
      if (c === 1 || c === 5) next.set(left, top);
      if (c === 4 || c === 5) next.set(right, low);
      if (c === 2 || c === 10) next.set(top, right);
      if (c === 8 || c === 10) next.set(low, left);
      if (c === 14) next.set(top, left); else if (c === 13) next.set(right, top); else if (c === 11) next.set(low, right); else if (c === 7) next.set(left, low);
      else if (c === 3) next.set(left, right); else if (c === 12) next.set(right, left); else if (c === 6) next.set(top, low); else if (c === 9) next.set(low, top);
    }
  }
  /** Where on its side of the pixel the edge really runs. */
  const point = (id: number) => {
    const i = id >> 1, x = i % w, y = (i - x) / w, down = id & 1, a = px[i * 4 + 3], b = px[(i + (down ? w : 1)) * 4 + 3], k = (127.5 - a) / (b - a);
    return new THREE.Vector2(x + 0.5 + (down ? 0 : k), y + 0.5 + (down ? k : 0));
  };
  const loops: Loop[] = [];
  while (next.size) {
    yield;
    const first = next.keys().next().value as number, loop: Loop = [];
    for (let id: number | undefined = first; id !== undefined && next.has(id);) {
      loop.push(point(id));
      const to: number = next.get(id)!;
      next.delete(id);
      id = to;
    }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

/** Leaves out of a loop what lies within `slack` of a straight line between its neighbours. */
function simpler(loop: Loop, slack: number): Loop {
  const n = loop.length, keep = new Uint8Array(n);
  /** The point farthest from another: that one is a corner, or as good as one. */
  const farthest = (p: THREE.Vector2) => loop.reduce((best, q, i) => (q.distanceToSquared(p) > loop[best].distanceToSquared(p) ? i : best), 0);
  // begin at a corner too: wherever the drawing was first met may be the middle of a side
  const start = farthest(loop.reduce((c, q) => c.add(q), new THREE.Vector2()).divideScalar(n));
  loop = [...loop.slice(start), ...loop.slice(0, start)];
  const far = farthest(loop[0]);
  keep[0] = keep[far] = 1;
  const todo: [number, number][] = [[0, far], [far, n]];
  while (todo.length) {
    const [a, b] = todo.pop()!, p = loop[a], q = loop[b % n], dx = q.x - p.x, dy = q.y - p.y, long = Math.hypot(dx, dy) || 1;
    let worst = slack, at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((loop[i].x - p.x) * dy - (loop[i].y - p.y) * dx) / long;
      if (d > worst) { worst = d; at = i; }
    }
    if (at >= 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return loop.filter((_, i) => keep[i]);
}

/** The drawing takes a pixel or so off every sharp corner: there two long sides are led on to where they meet. */
function sharper(loop: Loop): Loop {
  const n = loop.length, side = (i: number) => loop[i % n].distanceTo(loop[(i + 1) % n]);
  let longest = 0;
  for (let i = 1; i < n; i++) if (side(i) > side(longest)) longest = i;
  const l = [...loop.slice(longest + 1), ...loop.slice(0, longest + 1)], out: Loop = [];
  for (let i = 0; i < n; i++) {
    const a = l[(i + n - 1) % n], b = l[i], c = l[(i + 1) % n], d = l[(i + 2) % n], u = b.clone().sub(a), v = d.clone().sub(c), turn = u.cross(v);
    if (i < n - 1 && b.distanceTo(c) < 3 && u.length() > 7 && v.length() > 7 && Math.abs(turn) > 0.35 * u.length() * v.length()) {
      const k = c.clone().sub(b).cross(v) / turn;
      if (k > 0 && k * u.length() < 5) { out.push(b.clone().addScaledVector(u, k)); i++; continue; }
    }
    out.push(b);
  }
  return out;
}

/** Draws a text and traces it: in ems, from its left end and its baseline up. */
function* trace(text: string, gap: number): Work<Drawn> {
  const canvas = document.createElement('canvas');
  let ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = `${EM}px Righteous, sans-serif`;
  ctx.font = font;
  const width = [...text].length ? (gap ? [...text].reduce((s, c) => s + ctx.measureText(c).width + gap * EM, -gap * EM) : ctx.measureText(text).width) : 0;
  const w = (canvas.width = Math.ceil(width) + PAD * 2), h = (canvas.height = Math.ceil(EM * 1.35) + PAD), base = Math.round(EM * 0.95) + PAD / 2;
  ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.font = font;
  ctx.fillStyle = '#fff';
  letterSpaced(ctx, text, PAD, base, gap);
  const loops: Loop[] = [];
  for (const l of yield* follow(ctx.getImageData(0, 0, w, h).data, w, h)) {
    yield;
    loops.push(sharper(simpler(l, 0.32)).map((p) => p.set((p.x - PAD) / EM, (base - p.y) / EM)));
  }
  return { width: width / EM, loops: loops.filter((l) => l.length > 2), canvas, w, h, base };
}

/** Everything the letters are made of, corner by corner. */
class Heap {
  position: number[] = [];
  normal: number[] = [];
  part: number[] = [];
  written: number[] = [];
  index: number[] = [];
  add(x: number, y: number, z: number, nx: number, ny: number, nz: number, paint: number, slot: number, u = -1, v = -1) {
    this.position.push(x, y, z);
    this.normal.push(nx, ny, nz);
    this.part.push(paint / 64, slot / 64);
    this.written.push(u, v);
    return this.position.length / 3 - 1;
  }
}

type Look = { x: number; y: number; size: number; slot: number; face: number; side: number; rim: number; uv: (x: number, y: number) => [number, number] };

/** One text as sheet metal: walls, a rim that catches the light, and sunk in it a face that is lit from behind. */
function build(heap: Heap, loops: Loop[], o: Look) {
  const inner = loops.map((loop) => {
    const n = loop.length, at = loop.map((p) => new THREE.Vector2(o.x + p.x * o.size, o.y + p.y * o.size));
    /** For every edge, the way that leads into the paint. */
    const into = at.map((p, i) => { const q = at[(i + 1) % n], l = p.distanceTo(q) || 1; return new THREE.Vector2(-(q.y - p.y) / l, (q.x - p.x) / l); });
    const mid = into.map((b, i) => { const a = into[(i + n - 1) % n]; return a.clone().add(b).normalize(); });
    const round = into.map((b, i) => into[(i + n - 1) % n].dot(b) > 0.78);
    const drawn = at.map((p, i) => p.clone().addScaledVector(mid[i], RIM / Math.max(0.42, mid[i].dot(into[i]))));
    const walls = DEEP - SUNK;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, a = at[i], b = at[j], c = drawn[i], d = drawn[j];
      const na = round[i] ? mid[i] : into[i], nb = round[j] ? mid[j] : into[i];
      const quad = (p: number, q: number, r: number, s: number) => heap.index.push(p, q, r, p, r, s);
      quad(
        heap.add(a.x, a.y, 0, -na.x, -na.y, 0, o.side, 0), heap.add(b.x, b.y, 0, -nb.x, -nb.y, 0, o.side, 0),
        heap.add(b.x, b.y, DEEP - 0.003, -nb.x, -nb.y, 0, o.side, 0), heap.add(a.x, a.y, DEEP - 0.003, -na.x, -na.y, 0, o.side, 0),
      );
      // the rim leans outward at its outer edge and inward at its inner one, as a bead would
      const lean = (m: THREE.Vector2, k: number): [number, number, number] => { const l = Math.hypot(k, 1); return [m.x * k / l, m.y * k / l, 1 / l]; };
      quad(
        heap.add(a.x, a.y, DEEP - 0.003, ...lean(na, -1.1), o.rim, 0), heap.add(b.x, b.y, DEEP - 0.003, ...lean(nb, -1.1), o.rim, 0),
        heap.add(d.x, d.y, DEEP, ...lean(nb, 0.5), o.rim, 0), heap.add(c.x, c.y, DEEP, ...lean(na, 0.5), o.rim, 0),
      );
      quad(
        heap.add(c.x, c.y, walls, na.x, na.y, 0, o.rim, 0), heap.add(c.x, c.y, DEEP, na.x, na.y, 0, o.rim, 0),
        heap.add(d.x, d.y, DEEP, nb.x, nb.y, 0, o.rim, 0), heap.add(d.x, d.y, walls, nb.x, nb.y, 0, o.rim, 0),
      );
    }
    // where a side is shorter than the rim is wide it has turned round by now: for the face it is left out
    return drawn.filter((p, i) => { const j = (i + 1) % n; return drawn[j].clone().sub(p).dot(at[j].clone().sub(at[i])) > 0; });
  }).filter((l) => l.length > 2);
  // a loop that runs the other way round is a hole in the one it lies in
  const holes = inner.filter((l) => THREE.ShapeUtils.area(l) < 0);
  for (const outer of inner.filter((l) => THREE.ShapeUtils.area(l) > 0)) {
    const mine = holes.filter((l) => THREE.ShapeUtils.area(outer) > -THREE.ShapeUtils.area(l) && contains(outer, l[0]));
    const all = [...outer, ...mine.flat()], first = heap.position.length / 3;
    for (const p of all) heap.add(p.x, p.y, DEEP - SUNK, 0, 0, 1, o.face, o.slot, ...o.uv((p.x - o.x) / o.size, (p.y - o.y) / o.size));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outer, mine)) heap.index.push(first + a, first + b, first + c);
  }
}

function contains(loop: Loop, p: THREE.Vector2) {
  let inside = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const a = loop[i], b = loop[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/**
 * The letters of the sign. The name comes from the operator console, so they cannot have been modelled: the
 * text is drawn, its outline followed, and boxes of sheet metal are built on it with a lit face in each.
 * The last letter of the first row is by itself: it has a loose contact.
 */
export function* makeLetters(place: Place, [top, bottom]: [string, string], baked: Baked): Work<{ mesh: THREE.Mesh; tap: { at: THREE.Vector3; size: [number, number, number] } }> {
  const GAP = [0, 0.09], rows = bottom ? ROWS.two : ROWS.one;
  const heap = new Heap();
  const red = paintNumber('red'), chrome = paintNumber('chrome'), cream = paintNumber('cream');
  const texts = [
    { text: top.slice(0, -1), row: 0, slot: SLOT.top, face: paintNumber('opal'), side: red, rim: chrome },
    { text: top.slice(-1), row: 0, slot: SLOT.flaky, face: paintNumber('opal'), side: red, rim: chrome },
    { text: bottom, row: 1, slot: SLOT.bottom, face: paintNumber('neonred'), side: cream, rim: cream },
  ].filter((p) => p.text), pieces: ((typeof texts)[number] & { drawn: Drawn })[] = [];
  for (const p of texts) pieces.push({ ...p, drawn: yield* trace(p.text, GAP[p.row]) });

  // the light behind the faces: each text softened, one under the other on one sheet
  const sheet = document.createElement('canvas');
  sheet.width = Math.ceil(Math.max(...pieces.map((p) => p.drawn.w)) * FACE);
  sheet.height = pieces.reduce((s, p) => s + Math.ceil(p.drawn.h * FACE), 0);
  const ctx = sheet.getContext('2d')!;
  ctx.fillRect(0, 0, sheet.width, sheet.height);
  const tex = new THREE.CanvasTexture(sheet);
  tex.format = THREE.RedFormat;
  tex.flipY = false;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  let flaky = new THREE.Box2();
  for (const [row, { y, high }] of rows.entries()) {
    const mine = pieces.filter((p) => p.row === row), long = mine.reduce((s, p) => s + p.drawn.width, 0);
    const ink = new THREE.Box2();
    for (const p of mine) for (const l of p.drawn.loops) for (const q of l) ink.expandByPoint(q);
    if (ink.isEmpty()) continue;
    // as large as the board allows: a longer name is set smaller, not cut off
    const size = Math.min(high / (ink.max.y - ink.min.y), place.w / long);
    let x = (-long / 2) * size;
    for (const p of mine) {
      yield;
      const above = pieces.slice(0, pieces.indexOf(p)).reduce((s, q) => s + Math.ceil(q.drawn.h * FACE), 0);
      ctx.save();
      // only the shadow of the text lands on the sheet: that is the one way every browser knows to soften it
      ctx.shadowColor = '#fff';
      ctx.shadowBlur = EM * FACE * 0.1;
      ctx.shadowOffsetX = sheet.width * 2;
      ctx.beginPath();
      ctx.rect(0, above, sheet.width, Math.ceil(p.drawn.h * FACE));
      ctx.clip();
      ctx.drawImage(p.drawn.canvas, -sheet.width * 2, above, p.drawn.w * FACE, p.drawn.h * FACE);
      ctx.restore();
      const uv = (ex: number, ey: number): [number, number] => [((ex * EM + PAD) * FACE) / sheet.width, (above + (p.drawn.base - ey * EM) * FACE) / sheet.height];
      const low = y - ((ink.min.y + ink.max.y) / 2) * size;
      build(heap, p.drawn.loops, { x, y: low, size, slot: p.slot, face: p.face, side: p.side, rim: p.rim, uv });
      if (p.slot === SLOT.flaky) flaky = new THREE.Box2(new THREE.Vector2(x, low + ink.min.y * size), new THREE.Vector2(x + p.drawn.width * size, low + ink.max.y * size));
      x += p.drawn.width * size;
    }
  }

  const g = new THREE.BufferGeometry(), n = heap.position.length / 3, lit = new Float32Array(n * 2), [u, v, ux, vx, uy, vy] = place.lit;
  for (let i = 0; i < n; i++) {
    const x = heap.position[i * 3], y = heap.position[i * 3 + 1];
    lit[i * 2] = u + x * ux + y * uy;
    lit[i * 2 + 1] = v + x * vx + y * vy;
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(heap.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(heap.normal, 3));
  g.setAttribute('part', new THREE.Float32BufferAttribute(heap.part, 2));
  g.setAttribute('written', new THREE.Float32BufferAttribute(heap.written, 2));
  g.setAttribute('baked', new THREE.BufferAttribute(lit, 2));
  g.setIndex(heap.index);
  const mesh = new THREE.Mesh(g, outdoors(new THREE.MeshStandardMaterial(), baked, { clean: true, face: tex }));
  mesh.name = 'letters';
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(place.at);
  /** Where the loose letter is, for whoever wants to give it a tap. */
  const tap = { at: new THREE.Vector3((flaky.min.x + flaky.max.x) / 2, (flaky.min.y + flaky.max.y) / 2, DEEP / 2).applyMatrix4(place.at), size: [flaky.max.x - flaky.min.x, flaky.max.y - flaky.min.y, DEEP + 0.06] as [number, number, number] };
  return { mesh, tap };
}
