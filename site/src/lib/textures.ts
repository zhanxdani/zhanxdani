import * as THREE from 'three';
import type { Work } from './calm';

const cache = new Map<string, THREE.CanvasTexture>();

/** Words on a plate, for signs and labels. */
export function textPlate(
  text: string,
  { bg = '#f1e6c8', fg = '#2a1a0c', font = 'bold 52px Righteous, sans-serif', w = 512, h = 128, border }: { bg?: string; fg?: string; font?: string; w?: number; h?: number; border?: string } = {},
) {
  const key = `text-${text}-${bg}-${fg}-${font}-${w}-${h}-${border}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
  }
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = text.split('\n');
  const lh = h / (lines.length + 0.4);
  lines.forEach((l, i) => ctx.fillText(l, w / 2, lh * (i + 0.7) + (h - lh * lines.length) / 2 - lh * 0.2));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** How many metres the tyre-track mask spans, centred on the lot. */
export const TRACKS_SPAN = 32;

/**
 * Tyre tracks pressed into the dirt of the lot, as a mask: white where the dirt is darker.
 * Each run is a curve in lot metres (x, z); a car leaves two treads 1.4 m apart along it.
 */
export const tireTracks = new THREE.CanvasTexture(document.createElement('canvas'));
tireTracks.wrapS = tireTracks.wrapT = THREE.RepeatWrapping;
tireTracks.colorSpace = THREE.SRGBColorSpace;
tireTracks.anisotropy = 4;
/** Drives over it, one car after the other. */
export function* drawTracks(): Work {
  const c = tireTracks.image as HTMLCanvasElement, S = 1024 / TRACKS_SPAN;
  // (the same tracks on every visit)
  let s = 48538;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  c.width = c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 1024, 1024);
  type V = [number, number];
  const runs: { p: [V, V, V, V]; k: number }[] = [
    // in from the driveway, across the front of the diner and out past the lamp pole
    { p: [[-13.6, -2.2], [-8.5, 2.5], [-5, 10.2], [4.5, 10.4]], k: 1 },
    { p: [[4.5, 10.4], [9, 10.5], [11.6, 9.2], [12.6, 5.6]], k: 0.8 },
    // somebody turned round and went back the way they came
    { p: [[-13.4, -0.6], [-9.5, 3.2], [-9.2, 9.4], [-12.6, 11]], k: 0.7 },
    // the delivery car's own way in
    { p: [[-12.8, -3.2], [-10.2, 0.8], [-9.4, 4.6], [-6.6, 6.3]], k: 0.9 },
    // a wide pass along the street side
    { p: [[-11.5, 9], [-4, 13.6], [5, 13.4], [11.2, 8.6]], k: 0.55 },
  ];
  const bez = (p: [V, V, V, V], t: number): V => {
    const u = 1 - t;
    return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]) as V;
  };
  for (const run of runs) {
    yield;
    const n = 520;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const [x, z] = bez(run.p, t), [x2, z2] = bez(run.p, Math.min(1, t + 0.002));
      const a = Math.atan2(z2 - z, x2 - x);
      // tracks fade in and out, and the tread skips where the ground was hard
      const fade = Math.min(1, t * 9, (1 - t) * 9);
      for (const side of [-0.7, 0.7]) {
        if (r() < 0.14) continue;
        const px = (x - Math.sin(a) * side) * S + 512, pz = (z + Math.cos(a) * side) * S + 512;
        ctx.save();
        ctx.translate(px, pz);
        ctx.rotate(a);
        const k = (0.35 + r() * 0.5) * fade * run.k;
        // a soft shoulder under a firmer tread: no blur filter, which is slow on a canvas
        ctx.fillStyle = `rgba(255,255,255,${k * 0.35})`;
        ctx.fillRect(-1.6, -0.17 * S, 3.2, 0.34 * S);
        ctx.fillStyle = `rgba(255,255,255,${k * 0.65})`;
        ctx.fillRect(-1.6, -0.1 * S, 3.2, 0.2 * S);
        ctx.restore();
      }
    }
  }
  tireTracks.needsUpdate = true;
}
