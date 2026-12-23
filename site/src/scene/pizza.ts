import * as THREE from 'three';

/**
 * The shapes of a pizza and of its dough. The paintings in public/art show a whole pizza from above,
 * rim and all: they are laid straight down over a body that has that rim, so one mesh with one picture
 * is enough. All sizes are shares of the radius.
 */

type Outline = [share: number, high: number][];

/** From the middle of the top over the puffed rim down to the middle of the underside. */
const CRUST: Outline = [[0, 0.098], [0.3, 0.1], [0.6, 0.096], [0.745, 0.1], [0.785, 0.118], [0.83, 0.172], [0.87, 0.205], [0.91, 0.212], [0.95, 0.19], [0.982, 0.14], [1, 0.08], [0.99, 0.03], [0.95, 0], [0, 0]];
/** The same for dough: soft all round, and as thick in the middle as at the edge. */
const DOUGH: Outline = [[0, 0.5], [0.4, 0.5], [0.72, 0.485], [0.86, 0.44], [0.95, 0.32], [0.99, 0.15], [1, 0], [0.985, -0.18], [0.94, -0.36], [0.84, -0.48], [0, -0.5]];

/** A lump here and a dent there: the same ones every time. */
const wave = (a: number, seed: number) => Math.sin(a * 3 + seed) * 0.42 + Math.sin(a * 7 + seed * 2.3) * 0.33 + Math.sin(a * 13 + seed * 4.1) * 0.25;

function turned(outline: Outline, radius: number, high: number, low: number, rough: number, seed: number) {
  const N = 44, pos: number[] = [], uv: number[] = [], index: number[] = [];
  const edge = outline.findIndex(([share]) => share === 1);
  outline.forEach(([share, h], k) => {
    // past its widest point the body turns back in under the picture: there the rim's own paint is laid once more, mirrored
    const laid = k <= edge ? share * 0.985 : Math.max(0.985 - (outline[edge][1] - h) * (k + 1 < outline.length ? 0.9 : 0.6), 0.86);
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2, rim = THREE.MathUtils.smoothstep(share, 0.74, 0.9);
      const r = share * radius * (1 + wave(a, seed) * 0.016 * rim), up = h * (1 + wave(a, seed + 5) * rough * rim);
      pos.push(Math.cos(a) * r, low + up * high, Math.sin(a) * r);
      uv.push(0.5 + Math.cos(a) * laid * 0.5, 0.5 - Math.sin(a) * laid * 0.5);
    }
  });
  for (let k = 0; k + 1 < outline.length; k++) {
    for (let i = 0; i < N; i++) {
      const a = k * (N + 1) + i, b = a + N + 1;
      if (outline[k][0] > 0) index.push(a, a + 1, b);
      if (outline[k + 1][0] > 0) index.push(a + 1, b + 1, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // where the ring closes, both ends must agree about which way they face
  const n = g.attributes.normal;
  outline.forEach((_, k) => {
    const a = k * (N + 1), b = a + N, v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z);
    n.setXYZ(b, v.x, v.y, v.z);
  });
  return g;
}

const made = new Map<string, THREE.BufferGeometry>();
const once = (key: string, make: () => THREE.BufferGeometry) => {
  let g = made.get(key);
  if (!g) made.set(key, (g = make()));
  return g;
};

/** A baked pizza, lying from -0.025 up, as the flat one did. */
export const pizzaShape = (radius: number) => once(`pizza ${radius}`, () => turned(CRUST, radius, radius, -0.025, 0.2, 1.7));
/** Dough of this thickness, its middle at 0. */
export const doughShape = (radius: number, thick: number) => once(`dough ${radius} ${thick}`, () => turned(DOUGH, radius, thick, 0, 0.12, 0.6));
