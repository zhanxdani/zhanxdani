import * as THREE from 'three';
import { dataScience, fuelRods, person, sceneText } from '../../content';
import { LETTERS, t as tr } from '../../lang';
import { P } from '../../lib/palette';
import { makeCrtMaterial, textCanvas } from '../CrtMaterial';

/** How often the oscilloscope is drawn again, in seconds. */
export const EVERY = 0.08;

/** A canvas for one of the model's screens: its pictures are laid out from the top down. */
function screen(w: number, h: number, lines: number) {
  const c = textCanvas(w, h);
  c.tex.flipY = false;
  return { ...c, mat: makeCrtMaterial({ color: P.phosphorAmber, map: c.tex, lines }) };
}

/**
 * The oscilloscope. Its trace is the rain itself: a peak for every event, one after another. It is drawn afresh when
 * the zone opens (`shown` runs from 0 to 1), and a number can stand under it.
 */
export function makeScope() {
  const S = 384, BASE = S * 0.62, HIGH = S * 0.4, WIDE = 11;
  const { ctx, tex, mat } = screen(S, S, 80);
  const { series } = dataScience, most = Math.max(...series) || 1;
  const rain = (x: number) => { const i = Math.floor(x), k = (x - i - 0.5) / 0.2; return (series[((i % series.length) + series.length) % series.length] / most) * Math.exp(-k * k); };
  return {
    mat,
    draw(t: number, shown: number, reduced: boolean, number: string) {
      ctx.clearRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(255,179,71,0.25)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) { ctx.moveTo((i * S) / 8, 0); ctx.lineTo((i * S) / 8, S); ctx.moveTo(0, (i * S) / 8); ctx.lineTo(S, (i * S) / 8); }
      ctx.stroke();
      ctx.strokeStyle = ctx.fillStyle = P.phosphorAmber; ctx.lineWidth = 4; ctx.shadowColor = P.phosphorAmber; ctx.shadowBlur = 10;
      ctx.beginPath();
      for (let i = 0; i <= 220 * shown; i++) {
        const x = i / 220, hum = reduced ? 0 : Math.sin(i / 2.3 + t * 9) * 1.6, y = BASE - rain(x * WIDE + t * (reduced ? 0.15 : 0.8)) * HIGH + hum;
        if (i) ctx.lineTo(x * S, y); else ctx.moveTo(x * S, y);
      }
      ctx.stroke();
      if (number) {
        ctx.font = `${S * 0.2}px VT323, monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(number, S / 2, S * 0.85, S * 0.6);
      }
      ctx.shadowBlur = 0;
      tex.needsUpdate = true;
    },
  };
}

/** The television: a station card while nobody is looking, and whose diner this is once it has been switched on. */
export function makeTelevision() {
  const W = 512, H = 400;
  const { ctx, tex, draw, mat } = screen(W, H, 110);
  const card = new Image();
  let drawn = '';
  card.onload = () => { drawn = ''; };
  card.src = '/art/testcard.webp';
  const story = [
    `  ${person.name.toUpperCase()}`,
    `  ${person.title}`,
    '',
    ...person.path.map((p, i) => `  ${i === person.path.length - 1 ? '└' : '├'}─ ${p}`),
    '',
    `  ${person.location}`,
    `  ${person.languages.join(', ')}`,
  ];
  return {
    mat,
    /** `lines` of the story are on the screen so far; none of it is the station card. The picture is only drawn again when it changes. */
    draw(lines: number) {
      const shown = Math.min(story.length, Math.floor(lines)), now = shown ? `${shown} ${Math.floor(performance.now() / 500) % 2}` : 'card';
      if (now === drawn) return;
      drawn = now;
      if (shown) return draw(story.slice(0, shown), P.phosphorAmber, 30);
      ctx.clearRect(0, 0, W, H);
      if (card.naturalWidth) ctx.drawImage(card, 0, 0, W, H);
      tex.needsUpdate = true;
    },
  };
}

/**
 * What is written in the kitchen: over the shelves the names of the fuel rods, each with a lamp that lights when
 * its rod goes down, and the warning on the boiler. One canvas for both: see TEXTS in scripts/hall/reactor.py.
 */
export function makeNotices() {
  const W = 1024, H = 592, STRIP = H / 8;
  const { ctx, tex } = textCanvas(W, H);
  tex.flipY = false;
  tex.anisotropy = 8;
  // from across the room a line of it is thinner than a pixel, and it is seldom drawn again
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  let drawn = -1;
  /** Text at most so wide: a longer one is set smaller. `wide` makes up for a place where the canvas is squeezed. */
  const write = (text: string, x: number, y: number, size: number, room: number, wide = 1) => {
    ctx.font = `${size}px Righteous, sans-serif`;
    const k = Math.min(1, room / (ctx.measureText(text).width * wide));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k * wide, k);
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };
  const paint = (lit: number) => {
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.fillStyle = P.hazard;
    write(sceneText.criticalLamp, W / 2, STRIP / 2, 46, W - 60, 1.15);
    ctx.fillStyle = P.cream;
    write(sceneText.fuelBoard, W / 2, STRIP + 58, 60, W - 260);
    for (const s of [-1, 1]) ctx.fillRect(W / 2 + s * (W / 2 - 84) - 50, STRIP + 53, 100, 7);
    const rows = Math.ceil(fuelRods.length / 2), step = (H - STRIP - 126) / rows;
    ctx.textAlign = 'left';
    fuelRods.forEach((r, i) => {
      const x = 48 + Math.floor(i / rows) * (W / 2 - 14), y = STRIP + 112 + ((i % rows) + 0.5) * step;
      ctx.fillStyle = P.cream;
      write(r.name, x + 46, y + 2, Math.min(44, step * 0.52), W / 2 - 118);
      const on = i < lit;
      if (on) {
        const halo = ctx.createRadialGradient(x, y, 8, x, y, 44);
        halo.addColorStop(0, 'rgba(255,140,30,0.55)');
        halo.addColorStop(1, 'rgba(255,140,30,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x - 46, y - 46, 92, 92);
      }
      ctx.beginPath();
      ctx.arc(x, y, 17, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffa030' : '#4a2c12';
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#8d8579';
      ctx.stroke();
    });
    tex.needsUpdate = true;
  };
  // the lettering may still be on its way
  void document.fonts?.load('40px Righteous', LETTERS).then(() => { drawn = -1; });
  return {
    tex,
    draw(lit: number) {
      if (lit === drawn) return;
      drawn = lit;
      paint(lit);
    },
  };
}

/** The faces of the oven's three gauges, side by side: the bake knows the same scales (`dial` in scripts/hall/maps.py). */
export function makeDials() {
  const S = 320, INK = '#2a1a0c', GREEN = '#4f9a63', AMBER = '#dba63a', RED = '#c23a2f';
  const faces: [string, [number, number, string][]][] = [
    [tr('CORE', 'ЯДРО'), [[0, 0.6, GREEN], [0.6, 0.8, AMBER], [0.8, 1, RED]]],
    [tr('TEMP', 'ЖАР'), [[0, 0.35, AMBER], [0.35, 0.78, GREEN], [0.78, 1, RED]]],
    [tr('CRUST', 'КОРКА'), [[0, 0.3, '#e9d9ae'], [0.3, 0.7, AMBER], [0.7, 1, '#4a2a18']]],
  ];
  const { ctx, tex } = textCanvas(S * faces.length, S);
  tex.flipY = false;
  tex.anisotropy = 4;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  /** The scale runs from the lower left to the lower right. */
  const at = (reading: number) => ((-90 - 126 + 252 * reading) * Math.PI) / 180;
  const paint = () => {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    faces.forEach(([label, zones], i) => {
      ctx.save();
      ctx.translate((i + 0.5) * S, S / 2);
      // enamel, gone a little brown under the rim
      const old = ctx.createRadialGradient(0, 0, S * 0.3, 0, 0, S * 0.5);
      old.addColorStop(0, '#e6dabd');
      old.addColorStop(0.75, '#dccda9');
      old.addColorStop(1, '#a88f66');
      ctx.fillStyle = old;
      ctx.fillRect(-S / 2, -S / 2, S, S);
      ctx.lineWidth = S * 0.062;
      for (const [from, to, colour] of zones) {
        ctx.strokeStyle = colour;
        ctx.beginPath();
        ctx.arc(0, 0, S * 0.4, at(from), at(to));
        ctx.stroke();
      }
      ctx.strokeStyle = ctx.fillStyle = INK;
      ctx.font = `${S * 0.074}px Righteous, sans-serif`;
      for (let k = 0; k <= 20; k++) {
        const long = k % 5 === 0, x = Math.cos(at(k / 20)), y = Math.sin(at(k / 20));
        ctx.lineWidth = S * (long ? 0.016 : 0.008);
        ctx.beginPath();
        ctx.moveTo(x * S * (long ? 0.32 : 0.345), y * S * (long ? 0.32 : 0.345));
        ctx.lineTo(x * S * 0.37, y * S * 0.37);
        ctx.stroke();
        if (long) ctx.fillText(String(k * 5), x * S * 0.255, y * S * 0.255);
      }
      ctx.fillStyle = '#a2281d';
      ctx.font = `${S * 0.125}px Righteous, sans-serif`;
      ctx.fillText(label, 0, S * 0.29);
      ctx.restore();
    });
    tex.needsUpdate = true;
  };
  paint();
  // the lettering may still be on its way
  void document.fonts?.load('40px Righteous', LETTERS).then(paint);
  return tex;
}

/** Metres of paper between two readings, and how much of its width the line may use. */
export const CHART = { step: 0.052, low: 0.13, wide: 0.72 };

/**
 * The chart recorder's readings, from the Data Lab's content: a small picture for the shader that
 * inks the paper (see `chart` in light.ts), and the same curve in numbers for the pen that draws it.
 */
export function makeReadings() {
  const series = dataScience.series, n = series.length;
  const most = Math.max(...series) || 1;
  const bytes = Uint8Array.from(series, (v) => Math.round((Math.max(0, v) / most) * 255));
  const tex = new THREE.DataTexture(bytes, n, 1, THREE.RedFormat);
  // rows of any length: the reader otherwise expects them in fours
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return {
    tex,
    /** Where across the paper the line is, 0..1, `x` readings along it. */
    at(x: number) {
      const i = Math.floor(x), k = x - i, s = k * k * (3 - 2 * k);
      const a = bytes[((i % n) + n) % n] / 255, b = bytes[(((i + 1) % n) + n) % n] / 255;
      return CHART.low + (a + (b - a) * s) * CHART.wide;
    },
  };
}
