import * as THREE from 'three';
import { dataScience, fuelRods, person, sceneText } from '../../content';
import { P } from '../../lib/palette';
import { makeCrtMaterial, textCanvas } from '../CrtMaterial';
import { LOG } from '../zones/labLog';

/** How often the terminal and the oscilloscope are drawn again, in seconds. */
export const EVERY = 0.08;

/** A canvas for one of the model's screens: its pictures are laid out from the top down. */
function screen(w: number, h: number, lines: number) {
  const c = textCanvas(w, h);
  c.tex.flipY = false;
  return { ...c, mat: makeCrtMaterial({ color: P.phosphorAmber, map: c.tex, lines }) };
}

/** The Data Lab's terminal: a log that keeps typing itself. */
export function makeTerminal() {
  const { draw, mat } = screen(640, 400, 100);
  return {
    mat,
    draw(t: number) {
      const n = Math.floor(t * 1.2) % (LOG.length + 4);
      const lines = LOG.slice(Math.max(0, n - 9), n + 1);
      draw(lines.length ? lines : ['> _'], P.phosphorAmber, 36);
    },
  };
}

/** The oscilloscope: a trace that is drawn afresh when the zone opens. `shown` runs from 0 to 1. */
export function makeScope() {
  const S = 256;
  const { ctx, tex, mat } = screen(S, S, 80);
  return {
    mat,
    draw(t: number, shown: number, lively: boolean, reduced: boolean) {
      ctx.clearRect(0, 0, S, S);
      ctx.strokeStyle = 'rgba(255,179,71,0.25)'; ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= 8; i++) { ctx.moveTo(i * 32, 0); ctx.lineTo(i * 32, S); ctx.moveTo(0, i * 32); ctx.lineTo(S, i * 32); }
      ctx.stroke();
      const amp = lively ? 1 : 0.5;
      ctx.strokeStyle = P.phosphorAmber; ctx.lineWidth = 3; ctx.shadowColor = P.phosphorAmber; ctx.shadowBlur = 8;
      ctx.beginPath();
      for (let i = 0; i <= 128 * shown; i++) {
        const y = S / 2 - Math.sin(i / 7 + t * (reduced ? 0.5 : 2)) * 40 * amp - Math.sin(i / 2.3 + t * 3) * 12 * amp;
        if (i) ctx.lineTo(i * 2, y); else ctx.moveTo(i * 2, y);
      }
      ctx.stroke();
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
    `  ${person.languages.join(' · ')}`,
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
  void document.fonts?.load('40px Righteous').then(() => { drawn = -1; });
  return {
    tex,
    draw(lit: number) {
      if (lit === drawn) return;
      drawn = lit;
      paint(lit);
    },
  };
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
