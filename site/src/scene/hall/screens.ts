import * as THREE from 'three';
import { dataScience } from '../../content';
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
