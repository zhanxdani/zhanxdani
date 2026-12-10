import * as THREE from 'three';

/** Deterministic pseudo-random generator so textures look the same on every load. */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const cache = new Map<string, THREE.CanvasTexture>();

function make(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, r: () => number) => void, repeat = 1) {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  draw(ctx, rng(key.length * 7919 + size));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  cache.set(key, t);
  return t;
}

/** Rusty metal: brown-orange streaks and pitting. */
export function rust(base = '#8a4b2a', seed = 'rust') {
  return make(`${seed}-${base}`, 256, (ctx, r) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    const tones = ['#5a2d14', '#b4602e', '#3b1d0c', '#c97a3a', '#6e3a1c'];
    for (let i = 0; i < 400; i++) {
      ctx.globalAlpha = 0.15 + r() * 0.25;
      ctx.fillStyle = tones[Math.floor(r() * tones.length)];
      const x = r() * 256, y = r() * 256;
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + r() * 14, 2 + r() * 6, r() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 40; i++) {
      ctx.strokeStyle = '#3b1d0c';
      ctx.lineWidth = 1 + r() * 2;
      const x = r() * 256;
      ctx.beginPath();
      ctx.moveTo(x, r() * 40);
      ctx.lineTo(x + (r() - 0.5) * 10, 120 + r() * 136);
      ctx.stroke();
    }
  });
}

/** Yellow/black hazard stripes. */
export function hazard() {
  return make('hazard', 128, (ctx) => {
    ctx.fillStyle = '#ffcc00';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#151515';
    for (let i = -2; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 32, 0);
      ctx.lineTo(i * 32 + 16, 0);
      ctx.lineTo(i * 32 + 16 + 128, 128);
      ctx.lineTo(i * 32 + 128, 128);
      ctx.closePath();
      ctx.fill();
    }
  }, 4);
}

/** A radiation trefoil on a yellow disc (the symbol itself is public domain). */
export function trefoil() {
  return make('trefoil', 256, (ctx) => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.fillStyle = '#ffcc00';
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#151515';
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(128, 128, 96, a - Math.PI / 6, a + Math.PI / 6);
      ctx.arc(128, 128, 30, a + Math.PI / 6, a - Math.PI / 6, true);
      ctx.closePath();
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(128, 128, 16, 0, Math.PI * 2);
    ctx.fill();
  });
}

/** Simple text-on-plate texture for signs and labels. */
export function textPlate(
  text: string,
  opts: {
    bg?: string; fg?: string; font?: string; w?: number; h?: number; border?: string; align?: CanvasTextAlign;
    /** A neutral picture of a worn, rusted plate; multiplied over the paint so the sign looks its age. */
    wear?: CanvasImageSource;
  } = {},
) {
  const { bg = '#f1e6c8', fg = '#2a1a0c', font = 'bold 52px Righteous, sans-serif', w = 512, h = 128, border, align = 'center', wear } = opts;
  const key = `text-${text}-${bg}-${fg}-${font}-${w}-${h}-${border}-${wear ? 'worn' : ''}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  const age = (alpha: number) => {
    if (!wear) return;
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.globalAlpha = alpha;
    ctx.drawImage(wear, 0, 0, w, h);
    ctx.restore();
  };
  age(0.9);
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
  }
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const lines = text.split('\n');
  const lh = h / (lines.length + 0.4);
  lines.forEach((l, i) => ctx.fillText(l, align === 'center' ? w / 2 : 24, lh * (i + 0.7) + (h - lh * lines.length) / 2 - lh * 0.2));
  // a lighter second pass, so the lettering is chipped and rusted along with the paint
  age(0.4);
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
export function tireTracks() {
  return make('tracks', 1024, (ctx, r) => {
    const S = 1024 / TRACKS_SPAN;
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
  });
}

/** A US-highway shield, cut out: white enamel, black edge and numerals, transparent around it. */
export function highwayShield(top: string, number: string) {
  const key = `shield-${top}-${number}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(38, 44);
    ctx.quadraticCurveTo(84, 60, 128, 26);
    ctx.quadraticCurveTo(172, 60, 218, 44);
    ctx.bezierCurveTo(250, 120, 226, 204, 128, 238);
    ctx.bezierCurveTo(30, 204, 6, 120, 38, 44);
    ctx.closePath();
  };
  path();
  ctx.fillStyle = '#f2ecdd';
  ctx.fill();
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#1d1a18';
  ctx.stroke();
  ctx.fillStyle = '#1d1a18';
  ctx.fillRect(40, 92, 176, 7);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px Righteous, sans-serif';
  ctx.fillText(top, 128, 72);
  ctx.font = 'bold 104px Righteous, sans-serif';
  ctx.fillText(number, 128, 160);
  // sun-baked enamel: a few rust freckles
  const r = rng(66);
  ctx.save();
  path();
  ctx.clip();
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(${130 + r() * 50}, ${60 + r() * 30}, 30, ${0.08 + r() * 0.22})`;
    const x = r() * 256, y = r() * 256, s = 1 + r() * 5;
    ctx.fillRect(x, y, s, s * (1 + r() * 3));
  }
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** The face of a solar panel: dark cells between silver busbars. */
export function solarCells() {
  return make('solar', 256, (ctx) => {
    ctx.fillStyle = '#c8ccd0';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const g = ctx.createLinearGradient(x * 64, y * 64, x * 64 + 64, y * 64 + 64);
        g.addColorStop(0, '#16263f');
        g.addColorStop(1, '#0d1626');
        ctx.fillStyle = g;
        ctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
        ctx.fillStyle = 'rgba(200, 210, 220, 0.35)';
        ctx.fillRect(x * 64 + 21, y * 64 + 3, 1.5, 58);
        ctx.fillRect(x * 64 + 42, y * 64 + 3, 1.5, 58);
      }
    }
  });
}
