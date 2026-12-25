import * as THREE from 'three';
import { spent } from '../card';
import { swap } from '../shader';

/** Where on a sheet of many pictures one of them is: its corner and its size, in shares of the sheet, from the top down. */
export type Cell = [x: number, y: number, w: number, h: number];

/**
 * Many pictures on one canvas, side by side in rows. A picture is drawn when it has come; one that does
 * not come stays dark, and nobody waits for it for ever.
 */
export function makeSheet(width: number, height: number, ground = '#1d1613') {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, width, height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  let x = 0, y = 0, row = 0;
  /** How many pictures are still on their way, and whether more are to be asked for. */
  let open = 0, full = false;
  const lean = () => { if (full && !open) spent(tex); };
  return {
    tex, ctx,
    /** No further picture will be asked for: once those that were have come, and the graphics card has the sheet, the page need not keep it. */
    filled() { full = true; lean(); },
    /** Sets a rectangle aside, and says where it is. */
    room(w: number, h: number) {
      if (x + w > width) { x = 0; y += row; row = 0; }
      const at = { x, y, w, h, cell: [x / width, y / height, w / width, h / height] as Cell };
      x += w;
      row = Math.max(row, h);
      return at;
    },
    /**
     * Draws a picture from an address into a rectangle, filling it as `object-fit: cover` would. `trim` is the
     * share of its edge that is left out. The house's own pictures are kept in a small size too
     * (scripts/hall/pack.py small): that one will do.
     */
    picture(url: string, at: { x: number; y: number; w: number; h: number }, trim = 0) {
      const img = new Image(), small = url.replace(/^\/art\/([\w-]+\.webp)$/, '/art/small/$1');
      open++;
      /** It is on the sheet, or will never be. */
      const over = () => { open--; lean(); };
      img.onload = () => {
        const k = Math.max(at.w / img.naturalWidth, at.h / img.naturalHeight) / (1 - trim), w = at.w / k, h = at.h / k;
        ctx.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, at.x, at.y, at.w, at.h);
        tex.needsUpdate = true;
        over();
      };
      const done = new Promise<void>((ok) => {
        img.addEventListener('load', () => ok());
        img.onerror = () => { if (img.src.endsWith(url)) { ok(); over(); } else img.src = url; };
        window.setTimeout(ok, 6000);
      });
      img.src = small;
      return done;
    },
  };
}

/** Gives the copies of an instanced mesh their own pictures. */
export function cellsOf(shape: THREE.BufferGeometry, cells: Cell[]) {
  shape.setAttribute('cell', new THREE.InstancedBufferAttribute(new Float32Array(cells.flat()), 4));
  return shape;
}

/** Makes a material of three.js look its picture up in the copy's own cell. The shape is laid out as three.js does it, from the bottom up. */
export const fromCell = (s: { vertexShader: string }) => {
  s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 cell;');
  s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = cell.xy + vec2( uv.x, 1.0 - uv.y ) * cell.zw;');
};
