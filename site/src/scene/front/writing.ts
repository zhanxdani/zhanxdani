import * as THREE from 'three';
import { P } from '../../lib/palette';
import { person, products, sceneText, zones } from '../../content';
import { t as tr } from '../../lang';
import { halves } from '../signLines';
import { spent } from '../card';
import notes from './baked.json';
import { SIGN_SCALE } from './kiosk';
import { outdoors, type Baked } from './light';
import type { Place } from './load';

type Style = {
  size: number;
  ink: string;
  font?: 'Righteous' | 'VT323';
  /** Where its middle goes, in metres from the middle of the place. */
  x?: number;
  y?: number;
  /** The widest it may be: a longer text is set smaller. */
  room?: number;
  /** Space between the letters, in ems. */
  gap?: number;
  /** Pixels to the metre: as many as one can come near enough to see. */
  sharp?: number;
  /** Turned in its own plane, in radians. */
  turn?: number;
  /** What it is called, if it is to be hidden and shown. */
  tag?: string;
  /** How far off the surface it lies. */
  lift?: number;
};

type Item = {
  place: Place;
  /** Its left, lower, right and upper edge about its middle, and where that is. */
  box: [number, number, number, number];
  mid: [number, number];
  ink: THREE.Color;
  sharp: number;
  turn: number;
  tag?: string;
  lift: number;
  /** Draws it in white, a pixel being a pixel, from the upper left corner; without one it is solid all over. */
  draw?: (ctx: CanvasRenderingContext2D, sharp: number) => void;
};

const LIFT = 0.0012, PAD = 4;

/**
 * Everything that is written out here, on one sheet of one channel, and laid on the boards and plates as one
 * mesh: the ink is a colour on the corners. The words come from the operator console, so they are drawn
 * when the scene is built.
 */
class Pen {
  private items: Item[] = [];
  private ctx = document.createElement('canvas').getContext('2d')!;

  write(place: Place, text: string, s: Style) {
    const { font = 'Righteous', gap = 0, sharp = 320, x = 0, y = 0, room = place.w || Infinity, turn = 0, lift = LIFT } = s;
    if (!text.trim()) return;
    const face = `100px ${font}, sans-serif`, c = this.ctx;
    c.font = face;
    const chars = gap ? [...text] : [text];
    const wide = chars.reduce((sum, t) => sum + c.measureText(t).width + gap * 100, -gap * 100) / 100;
    const m = c.measureText(text), cap = c.measureText('H').actualBoundingBoxAscent / 100;
    const size = Math.min(s.size, room / wide), up = m.actualBoundingBoxAscent / 100, down = m.actualBoundingBoxDescent / 100;
    this.items.push({
      place, mid: [x, y], ink: new THREE.Color(s.ink), sharp, turn, tag: s.tag, lift,
      box: [(-wide / 2) * size, (-cap / 2 - down) * size, (wide / 2) * size, (up - cap / 2) * size],
      draw: (to, k) => {
        to.font = face.replace('100px', `${size * k}px`);
        let at = 0;
        for (const t of chars) { to.fillText(t, at, up * size * k); at += to.measureText(t).width + gap * size * k; }
      },
    });
  }

  /** A figure of its own, `w` by `h` metres, drawn with a metre being `k` pixels, from its middle. */
  figure(place: Place, w: number, h: number, s: Omit<Style, 'size'>, draw: (ctx: CanvasRenderingContext2D, k: number) => void) {
    const { sharp = 320, x = 0, y = 0, turn = 0, lift = LIFT } = s;
    this.items.push({ place, box: [-w / 2, -h / 2, w / 2, h / 2], mid: [x, y], ink: new THREE.Color(s.ink), sharp, turn, tag: s.tag, lift, draw: (to, k) => { to.translate((w / 2) * k, (h / 2) * k); draw(to, k); } });
  }

  /** A bar or a card of one colour. */
  solid(place: Place, w: number, h: number, s: Omit<Style, 'size'>) {
    const { x = 0, y = 0, turn = 0, lift = LIFT } = s;
    this.items.push({ place, box: [-w / 2, -h / 2, w / 2, h / 2], mid: [x, y], ink: new THREE.Color(s.ink), sharp: 0, turn, tag: s.tag, lift });
  }

  /** Puts all of it on one sheet, a little coarser if it would not fit, and hands out what was written on the front and on the carton. */
  done(split: (p: Place) => boolean) {
    const W = 2048, H = 1024;
    type Spot = { x: number; y: number; w: number; h: number };
    const spots = new Map<Item, Spot>();
    const list = this.items.filter((i) => i.draw);
    let k = 1;
    for (; ; k *= 0.93) {
      const size = (i: Item) => ({ w: Math.ceil((i.box[2] - i.box[0]) * i.sharp * k) + PAD * 2, h: Math.ceil((i.box[3] - i.box[1]) * i.sharp * k) + PAD * 2 });
      let x = 16, y = 0, row = 16;
      for (const i of [...list].sort((a, b) => size(b).h - size(a).h)) {
        const { w, h } = size(i);
        if (x + w > W) { x = 0; y += row; row = 0; }
        row = Math.max(row, h);
        spots.set(i, { x, y, w, h });
        x += w;
      }
      if (y + row <= H || k < 0.2) break;
    }
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d')!;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = ctx.strokeStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    // the corner the solid ones are cut from
    ctx.fillRect(0, 0, 16, 16);
    for (const [i, s] of spots) {
      ctx.save();
      ctx.beginPath(); ctx.rect(s.x, s.y, s.w, s.h); ctx.clip();
      ctx.translate(s.x + PAD, s.y + PAD);
      i.draw!(ctx, i.sharp * k);
      ctx.restore();
    }
    // (nothing is written on it after this: eight megabytes of canvas for a picture that is two on the card)
    const sheet = spent(new THREE.CanvasTexture(c));
    sheet.format = THREE.RedFormat;
    sheet.flipY = false;
    sheet.anisotropy = 8;

    const tags = new Map<string, { at: THREE.BufferAttribute; first: number; uv: number[] }[]>();
    const lay = (items: Item[]) => {
      const pos: number[] = [], nor: number[] = [], lit: number[] = [], uv: number[] = [], ink: number[] = [], index: number[] = [];
      const v = new THREE.Vector3(), n = new THREE.Vector3();
      const mine: [string, number, number[]][] = [];
      for (const i of items) {
        const s = spots.get(i), first = pos.length / 3, [u0, v0, ux, vx, uy, vy] = i.place.lit;
        const edge = s ? PAD / (i.sharp * k) : 0, [l, b, r, t] = i.box, at: number[] = [];
        n.set(0, 0, 1).transformDirection(i.place.at);
        for (const [a, e] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const px = a ? r + edge : l - edge, py = e ? t + edge : b - edge;
          const x = i.mid[0] + px * Math.cos(i.turn) - py * Math.sin(i.turn), y = i.mid[1] + px * Math.sin(i.turn) + py * Math.cos(i.turn);
          v.set(x, y, i.lift).applyMatrix4(i.place.at);
          pos.push(v.x, v.y, v.z);
          nor.push(n.x, n.y, n.z);
          lit.push(u0 + x * ux + y * uy, v0 + x * vx + y * vy);
          ink.push(i.ink.r, i.ink.g, i.ink.b);
          // the sheet is a whole number of pixels, the text on it is not: go by the text
          if (s) at.push((s.x + (a ? (r - l + 2 * edge) * i.sharp * k : 0)) / W, (s.y + (e ? 0 : (t - b + 2 * edge) * i.sharp * k)) / H);
          else at.push(8 / W, 8 / H);
        }
        uv.push(...at);
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
        if (i.tag) mine.push([i.tag, first, at]);
      }
      const g = new THREE.BufferGeometry(), written = new THREE.Float32BufferAttribute(uv, 2);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('baked', new THREE.Float32BufferAttribute(lit, 2));
      g.setAttribute('tint', new THREE.Float32BufferAttribute(ink, 3));
      g.setAttribute('written', written);
      g.setIndex(index);
      for (const [tag, first, at] of mine) tags.set(tag, [...(tags.get(tag) ?? []), { at: written, first, uv: at }]);
      return g;
    };
    /** Hides or shows whatever carries this name: what is hidden is laid on a black spot of the sheet. */
    const show = (tag: string, on: boolean) => {
      for (const { at, first, uv } of tags.get(tag) ?? []) {
        for (let i = 0; i < 4; i++) at.setXY(first + i, on ? uv[i * 2] : (W - 4) / W, on ? uv[i * 2 + 1] : (H - 4) / H);
        at.needsUpdate = true;
      }
    };
    return { sheet, front: lay(this.items.filter((i) => !split(i.place))), lid: lay(this.items.filter((i) => split(i.place))), show };
  }
}

/** The atom, as it is stencilled on everything the house owns. */
const atom = (r: number) => (ctx: CanvasRenderingContext2D, k: number) => {
  ctx.lineWidth = r * 0.13 * k;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(0, 0, r * 0.93 * k, r * 0.36 * k, (i * Math.PI) / 3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17 * k, 0, Math.PI * 2); ctx.fill();
};
/** A line round a board, `d` metres in from its edge. */
const frame = (w: number, h: number, r: number, thick: number) => (ctx: CanvasRenderingContext2D, k: number) => {
  const x = (w / 2 - thick) * k, y = (h / 2 - thick) * k, q = r * k;
  ctx.lineWidth = thick * k;
  ctx.beginPath();
  ctx.moveTo(-x + q, -y); ctx.arcTo(x, -y, x, y, q); ctx.arcTo(x, y, -x, y, q); ctx.arcTo(-x, y, -x, -y, q); ctx.arcTo(-x, -y, x, -y, q);
  ctx.closePath(); ctx.stroke();
};

const DARK = '#2a1a0c', PLATES = [P.cream, DARK, '#0f2a24', DARK, DARK, P.cream];

/** The name a hidden product goes by until it is found. */
export const CLASSIFIED = 'classified', FOUND = 'found';

export function makeWriting(place: (name: string) => Place, baked: Baked) {
  const pen = new Pen();
  pen.write(place('reader'), person.tagline, { size: 0.205, ink: DARK, sharp: 290 });
  const menu = place('menu');
  pen.write({ ...menu, at: menu.at.clone().scale(new THREE.Vector3().setScalar(SIGN_SCALE)) }, tr('ATOMIC MENU', 'АТОМНОЕ МЕНЮ'), { size: 0.235, ink: '#8f1c12', gap: 0.12, sharp: 360 });
  zones.forEach((z, i) => pen.write(place(`plate${i}`), z.label.toUpperCase(), { size: 0.165, ink: PLATES[i], sharp: 420 }));

  // the billboard: Atomo says it on the blank right-hand side of the painting, clear of the pizza
  const bill = place('bill'), [l1, l2] = person.slogan.split('. ').map((s, i, a) => (i < a.length - 1 ? `${s}.` : s)), X = 1.3, room = 1.85;
  pen.write(bill, `${sceneText.billboardChef} ${tr('says:', 'говорит:')}`, { font: 'VT323', size: 0.16, ink: '#6b4a2b', x: X, y: 1.05, room });
  const first = halves(l1);
  [...first, ...halves(l2 ?? '')].forEach((t, i) => pen.write(bill, t, { size: 0.285, ink: i < first.length ? '#b52a1c' : '#1f4d4a', x: X, y: 0.73 - i * 0.305, room, sharp: 260 }));
  pen.solid(bill, 1.55, 0.012, { ink: '#6b4a2b', x: X, y: -0.42 });
  tr(['From idea and design', 'to code, AI and data.', 'One engineer.', 'Zero agents in between.'], ['От идеи и дизайна', 'до кода, ИИ и данных.', 'Один инженер.', 'Ноль посредников.']).forEach((t, i) => pen.write(bill, t, { font: 'VT323', size: 0.15, ink: '#4a3524', x: X, y: [-0.58, -0.74, -0.97, -1.13][i], room }));

  const road = place('road'), lines = sceneText.roadSign.split('\n');
  pen.figure(road, 1.72, 0.84, { ink: '#f1e6c8', sharp: 170 }, frame(1.72, 0.84, 0.06, 0.018));
  lines.forEach((t, i) => pen.write(road, t, { size: Math.min(0.24, 0.6 / lines.length), ink: '#f1e6c8', y: ((lines.length - 1) / 2 - i) * 0.31, room: 1.52, sharp: 200 }));

  const shield = place('shield');
  pen.write(shield, 'ROUTE', { size: 0.13, ink: DARK, y: 0.235, gap: 0.06, sharp: 330 });
  pen.solid(shield, 0.68, 0.014, { ink: DARK, y: 0.148 });
  pen.write(shield, '66', { size: 0.46, ink: DARK, y: -0.075, sharp: 330 });

  for (const side of ['open0', 'open1']) {
    const board = place(side);
    pen.write(board, tr('OPEN', 'ОТКРЫТО'), { size: 0.215, ink: P.tomato, y: 0.1, room: 0.5, sharp: 420 });
    for (const y of [0.225, -0.025]) pen.solid(board, 0.46, 0.012, { ink: P.tomato, y });
    pen.figure(board, 0.26, 0.26, { ink: '#1f5d5b', y: -0.17, sharp: 420 }, atom(0.12));
  }
  const crate = place('stencil0');
  pen.write(crate, tr('ATOMIC', 'АТОМНЫЕ'), { size: 0.12, ink: '#5a2516', y: 0.085, gap: 0.03, sharp: 380 });
  pen.write(crate, tr('TOMATOES', 'ТОМАТЫ'), { size: 0.12, ink: '#5a2516', y: -0.07, gap: 0.03, sharp: 380 });
  pen.figure(place('stencil1'), 0.26, 0.26, { ink: '#5a2516', sharp: 340 }, atom(0.115));

  const pump = place('pump');
  pen.write(pump, tr('TOMATO', 'ТОМАТНЫЙ'), { size: 0.07, ink: '#8f1c12', y: 0.27, room: 0.28, sharp: 560 });
  pen.figure(pump, 0.26, 0.26, { ink: '#8f1c12', y: 0.085, sharp: 460 }, atom(0.12));
  pen.write(pump, '95', { size: 0.17, ink: DARK, y: -0.14, sharp: 460 });
  pen.write(pump, tr('SAUCE', 'СОУС'), { font: 'VT323', size: 0.09, ink: DARK, y: -0.285, gap: 0.08, sharp: 560 });

  // one card to every pizza, and over what nobody is to know about yet a strip of tape
  const at = (name: string, i: number): Place => { const p = place(name); return { ...p, at: new THREE.Matrix4().makeTranslation((i - (products.length - 1) / 2) * notes.bay, 0, 0).multiply(p.at) }; };
  products.forEach((p, i) => {
    const clip = at('clip', i), name = { size: 0.066, y: 0, room: 0.5, sharp: 700 };
    pen.solid(clip, 0.54, 0.09, { ink: '#e9dcbc', lift: 0.0008 });
    pen.write(clip, p.name, { ...name, ink: DARK, tag: p.secret ? FOUND : undefined, lift: 0.0016 });
    if (!p.secret) return;
    const picture = at('poster', i);
    pen.solid(clip, 0.54, 0.09, { ink: '#16120f', tag: CLASSIFIED, lift: 0.0012 });
    pen.write(clip, sceneText.classified, { ...name, ink: P.hazard, tag: CLASSIFIED, lift: 0.0016 });
    pen.solid(picture, 0.6, 0.12, { ink: P.hazard, tag: CLASSIFIED, turn: 0.12, lift: 0.006 });
    pen.write(picture, sceneText.classified, { size: 0.085, room: 0.52, ink: '#16120f', tag: CLASSIFIED, turn: 0.12, sharp: 460, lift: 0.008 });
  });

  const lid = place('lid');
  pen.figure(lid, 0.44, 0.44, { ink: P.tomato, sharp: 330 }, frame(0.44, 0.44, 0.03, 0.007));
  pen.figure(lid, 0.2, 0.2, { ink: P.tomato, y: 0.085, sharp: 460 }, atom(0.095));
  pen.write(lid, "ZHANTONIO'S", { size: 0.062, ink: P.tomato, y: -0.07, room: 0.38, sharp: 640 });
  pen.write(lid, tr('ATOMIC DELIVERY', 'АТОМНАЯ ДОСТАВКА'), { size: 0.045, ink: P.tomato, y: -0.145, room: 0.38, sharp: 640 });

  const { sheet, front, lid: onLid, show } = pen.done((p) => p === lid);
  const ink = (o: { away?: { value: THREE.Vector4 } } = {}) => outdoors(new THREE.MeshStandardMaterial({ roughness: 0.7, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), baked, { ink: sheet, ...o });
  const mesh = new THREE.Mesh(front, ink());
  mesh.name = 'writing';
  mesh.matrixAutoUpdate = false;
  return { mesh, lid: onLid, ink, show };
}
