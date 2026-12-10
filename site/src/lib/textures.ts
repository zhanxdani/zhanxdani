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

/** Soft blotches of a second colour over a base: faded paint, dust, grime. */
export function wornPaint(base: string, blotch: string, amount = 0.35, seed = 'paint') {
  return make(`${seed}-${base}-${blotch}-${amount}`, 256, (ctx, r) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.globalAlpha = 0.08;
    for (let i = 0; i < 160 * amount * 3; i++) {
      ctx.fillStyle = blotch;
      const x = r() * 256, y = r() * 256, rad = 6 + r() * 36;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, blotch);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    ctx.globalAlpha = 0.05;
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = r() > 0.5 ? '#000' : '#fff';
      ctx.fillRect(r() * 256, r() * 256, 1.5, 1.5);
    }
  });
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

/** Cracked asphalt for the ground disc. */
export function asphalt() {
  return make('asphalt', 512, (ctx, r) => {
    ctx.fillStyle = '#3a3230';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) {
      ctx.fillStyle = r() > 0.5 ? '#4a403b' : '#2a2320';
      ctx.fillRect(r() * 512, r() * 512, 2, 2);
    }
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = '#1a1412';
      ctx.lineWidth = 1 + r() * 2.5;
      let x = r() * 512, y = r() * 512;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 8 + r() * 10; k++) {
        x += (r() - 0.5) * 60;
        y += (r() - 0.5) * 60;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = '#5a4a3a';
      const x = r() * 512, y = r() * 512, rad = 20 + r() * 60;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, '#6a5a48');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // faded road centre line
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#d9c36b';
    for (let i = 0; i < 6; i++) ctx.fillRect(236, i * 90 + 10, 40, 50);
  }, 2);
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
  opts: { bg?: string; fg?: string; font?: string; w?: number; h?: number; border?: string; align?: CanvasTextAlign } = {},
) {
  const { bg = '#f1e6c8', fg = '#2a1a0c', font = 'bold 52px Righteous, sans-serif', w = 512, h = 128, border, align = 'center' } = opts;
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
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  const lines = text.split('\n');
  const lh = h / (lines.length + 0.4);
  lines.forEach((l, i) => ctx.fillText(l, align === 'center' ? w / 2 : 24, lh * (i + 0.7) + (h - lh * lines.length) / 2 - lh * 0.2));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}
