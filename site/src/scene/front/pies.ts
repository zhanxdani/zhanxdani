import * as THREE from 'three';
import { play } from '../../audio/sound';
import { HOUSE_PIZZA, products } from '../../content';
import { fetchParts } from '../ktx';
import { LOW, RADIUS, SLICES, WAY, bayX, counter, rewrite } from '../seat/counter';
import { number, swap } from '../shader';
import { outdoors, type Baked } from './light';

/**
 * The pizzas as models. From the street a painting laid over a round of dough will do (kiosk.ts); whoever
 * comes up to the counter gets the thing itself, in eight slices that come apart. They were modelled and
 * baked in Blender (scripts/pizza) and are fetched only once somebody is on the way here. One picture of
 * each says what colour it is, another which way every spot of it faces and how it shines, so that the
 * lamp over it plays on the cheese as the pizza turns.
 */

/** Those there are models of, each named like the painting it was made after. A product with a painting of its own keeps that. */
const MODELLED = ['house', 'fit-fresh', 'jpass', 'kyrgyzreos', 'lefiria', 'mobile-jarvis', 'pult', 'the-path', 'tourricon'];
const modelOf = (url = HOUSE_PIZZA) => MODELLED.find((name) => url === `/art/pizza-${name}.webp`);

/** The copper lamp over each bay: how high it hangs, and how far from the street. The light on the dish is what it gives at this distance, squared. */
const LAMP = { y: 2.34, z: 3.48, off: 1.35 };
/** Of the light the bake found on the dish, the share that is taken to come straight from the lamp. */
const STRAIGHT = 0.72;
/** How the picture lies on a pizza, and where in it the inside of a slice is painted, from the foot of the dough to its top: as in scripts/pizza/pack.py. */
const REACH = 1.04, CUT = [0.7, 0.955, 0.99, 0.995], DEEP = 0.075, TALL = 0.28;
/** How far the world inside a pizza reaches (scripts/world/ground.py): from there on it is crust. */
const EDGE = 0.86;
/** The colour of melted cheese. What is made of it has a 2 for `own`. */
const CHEESE = [0.95, 0.63, 0.2];

/** From one slice to the next. */
const STEP = (Math.PI * 2) / SLICES;

const AROUND = 'irradiance += ambientLightColor * share + PI * outLamps;';

/** The light and the paint of a pizza. All of them share one shader, which is built with the rest of the scene, before there is any pizza to draw. */
function dough(baked: Baked, lamp: THREE.Vector3, blank: THREE.Texture) {
  const own = { tFace: { value: blank }, uOpen: { value: new THREE.Vector2() }, uLamp: { value: lamp }, uWarm: { value: 1 }, uBite: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() } };
  const m = outdoors(new THREE.MeshStandardMaterial({ map: blank, side: THREE.DoubleSide }), baked, { picture: true });
  const lit = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => {
    lit.call(m, s, gl);
    Object.assign(s.uniforms, own);
    s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nattribute float own, slice;\nuniform vec2 uOpen;\nvarying float vOwn;\nvarying vec3 vAt;');
    s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      {
        // to let out what is inside, the slices part and the middle goes down
        float to = ( slice + 0.5 ) * ${number(STEP)};
        transformed.xz += uOpen.x * vec2( cos( to ), - sin( to ) );
        transformed.y *= 1.0 - 0.75 * uOpen.y * clamp( ( ${number(EDGE)} - length( position.xz ) ) / 0.06, 0.0, 1.0 );
      }`);
    s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', '#include <uv_vertex>\nvOwn = own;\nvAt = position;');
    let f = s.fragmentShader;
    f = swap(f, '#include <common>', /* glsl */ `#include <common>
      varying float vOwn;
      varying vec3 vAt;
      uniform sampler2D tFace;
      uniform vec3 uLamp, uBite, uEye;
      uniform float uWarm;
      uniform mat3 normalMatrix;
      // how far behind the edge of the bite a place is: that is a bow, with a notch for every tooth
      float behind( vec3 at ) {
        float across = dot( at.xz, vec2( - uBite.y, uBite.x ) );
        return dot( at.xz, uBite.xy ) - uBite.z + 1.7 * across * across - 0.02 * abs( sin( across * 36.0 ) );
      }`);
    f = swap(f, '#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( uBite.z > 0.0 && behind( vAt ) < 0.0 ) discard;');
    f = swap(f, '#include <roughnessmap_fragment>', /* glsl */ `vec3 facing = texture2D( tFace, vMapUv ).rgb, bitten = vAt;
      float roughnessFactor = mix( facing.b, 0.85, min( vOwn, 1.0 ) );
      bool melted = vOwn > 1.5, inside = ! gl_FrontFacing && ! melted;
      if ( melted ) { diffuseColor.rgb = vec3( ${CHEESE.map(number).join(', ')} ); roughnessFactor = 0.32; }
      if ( inside ) {
        // through a bite one sees into the shell of the slice. What belongs there is its inside, right where the line of sight goes into what is left
        vec3 before = uEye;
        for ( int i = 0; i < 12; i ++ ) {
          vec3 half_ = 0.5 * ( before + bitten );
          if ( behind( half_ ) < 0.0 ) before = half_; else bitten = half_;
        }
        float far = length( bitten.xz );
        diffuseColor.rgb = textureLod( map, bitten.y < mix( ${number(DEEP)}, ${number(TALL)}, step( 0.83, far ) )
          ? vec2( ${number(CUT[0])} + ${number(CUT[2] - CUT[0])} * min( far, 1.0 ), ${number(CUT[3])} - ${number((CUT[3] - CUT[1]) / TALL)} * max( bitten.y, 0.0 ) )
          : 0.5 + bitten.xz * ${number(0.5 / REACH)}, 0.0 ).rgb;
        roughnessFactor = 0.9;
      }
      diffuseColor.rgb *= uWarm;`);
    f = swap(f, '#include <normal_fragment_maps>', /* glsl */ `{
      vec2 lean = facing.rg * 2.0 - 1.0, over = vec2( - uBite.y, uBite.x );
      vec3 above = vec3( lean.x, sqrt( max( 0.03, 1.0 - dot( lean, lean ) ) ), lean.y );
      if ( inside ) { over = - uBite.xy - 3.4 * dot( bitten.xz, over ) * over; above = vec3( over.x, 0.3, over.y ); }
      normal = melted ? normalize( vNormal ) : normalize( mix( normalize( normalMatrix * above ), normal, inside ? 0.0 : vOwn ) );
    }`);
    f = swap(f, AROUND, /* glsl */ `irradiance += ambientLightColor * share + PI * outLamps * ${number(1 - STRAIGHT)};
      {
        vec3 to = ( viewMatrix * vec4( uLamp, 1.0 ) ).xyz - geometryPosition;
        float off = dot( to, to );
        directLight.visible = true;
        directLight.direction = to / sqrt( off );
        directLight.color = outLamps * ( PI * ${number(STRAIGHT)} * min( ${number(LAMP.off)} / off, 2.4 ) );
        RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'front pizza';
  return Object.assign(m, { own });
}

/** Eight slices as one mesh: its corners, the corners of its faces, and where in that list each slice begins. */
function whole(scene: THREE.Object3D, lit: number[]) {
  scene.updateMatrixWorld(true);
  const slices = Array.from({ length: SLICES }, (_, k) => {
    const m = scene.getObjectByName(`slice${k}`) as THREE.Mesh | undefined;
    if (!m) throw new Error(`pizza: the model has no slice ${k}`);
    return m;
  });
  const n = slices.reduce((sum, m) => sum + m.geometry.attributes.position.count, 0), faces = slices.reduce((sum, m) => sum + m.geometry.index!.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), own = new Float32Array(n), which = new Float32Array(n), baked = new Float32Array(n * 2);
  const index = new Uint16Array(faces), from = [0], v = new THREE.Vector3();
  let first = 0, next = 0;
  for (const [slice, { geometry: g, matrixWorld }] of slices.entries()) {
    const { position, normal, uv: at, _own: solid } = g.attributes as Record<string, THREE.BufferAttribute>, list = g.index!;
    for (let i = 0; i < position.count; i++) {
      const k = first + i;
      // packing gave each slice a scale of its own
      v.fromBufferAttribute(position, i).applyMatrix4(matrixWorld).toArray(pos, k * 3);
      v.fromBufferAttribute(normal, i).normalize().toArray(nor, k * 3);
      uv[k * 2] = at.getX(i); uv[k * 2 + 1] = at.getY(i);
      own[k] = solid.getX(i);
      which[k] = slice;
      baked[k * 2] = lit[0]; baked[k * 2 + 1] = lit[1];
    }
    for (let i = 0; i < list.count; i++) index[next + i] = first + list.getX(i);
    first += position.count;
    next += list.count;
    from.push(next);
    g.dispose();
  }
  const attributes = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 3), uv: new THREE.BufferAttribute(uv, 2), own: new THREE.BufferAttribute(own, 1), slice: new THREE.BufferAttribute(which, 1), baked: new THREE.BufferAttribute(baked, 2) };
  /** A mesh on these corners with a list of faces of its own. */
  const shape = (list: Uint16Array) => {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(attributes)) g.setAttribute(name, a);
    return g.setIndex(new THREE.BufferAttribute(list, 1));
  };
  return { shape, index, from };
}
type Whole = ReturnType<typeof whole> & { map: THREE.Texture; face: THREE.Texture };

/** The way from the middle of a pizza to the middle of a slice's crust. */
const way = (slice: number, out: THREE.Vector3) => out.set(Math.cos((slice + 0.5) * STEP), 0, -Math.sin((slice + 0.5) * STEP));

/** Strings of cheese between a slice and the ones it is drawn away from: how far from the middle each begins and ends, on which side, how thick it is, and how far it can be drawn before it tears. */
const STRINGS: [from: number, to: number, side: 0 | 1, thick: number, tears: number][] = [
  [0.26, 0.3, 0, 0.9, 0.42], [0.4, 0.37, 0, 0.6, 0.3], [0.5, 0.55, 0, 1.3, 0.62], [0.61, 0.6, 0, 0.7, 0.46], [0.73, 0.7, 0, 1, 0.36],
  [0.3, 0.27, 1, 0.7, 0.33], [0.41, 0.46, 1, 1.2, 0.56], [0.52, 0.5, 1, 0.6, 0.4], [0.62, 0.66, 1, 1.1, 0.66], [0.74, 0.72, 1, 0.8, 0.3],
];
const RINGS = 11, SIDES = 5;

function makeStrings(m: THREE.Material, lit: number[]) {
  const n = STRINGS.length * RINGS * SIDES, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), index: number[] = [];
  for (let s = 0; s < STRINGS.length; s++) for (let r = 0; r < RINGS; r++) for (let k = 0; k < SIDES; k++) {
    const i = (s * RINGS + r) * SIDES + k, j = (s * RINGS + r) * SIDES + ((k + 1) % SIDES);
    if (r + 1 < RINGS) index.push(i, j, i + SIDES, j, j + SIDES, i + SIDES);
  }
  const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), facing = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', at);
  g.setAttribute('normal', facing);
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('own', new THREE.BufferAttribute(new Float32Array(n).fill(2), 1));
  g.setAttribute('baked', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => lit[i % 2]), 2));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'strings of cheese';
  mesh.frustumCulled = false;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = new THREE.Vector3();
  return {
    mesh,
    /** Draws them for a slice that has come this far out of the pizza, if the slices beside it are still there. */
    draw(slice: number, by: THREE.Vector3, gone: number) {
      const far = by.length(), x = -by.z / (far || 1), z = by.x / (far || 1);
      STRINGS.forEach(([from, to, side, much, tears], s) => {
        const angle = (slice + side) * STEP, beside = (slice + (side ? 1 : SLICES - 1)) % SLICES;
        const left = gone & (1 << beside) ? 0 : Math.max(0, 1 - far / tears);
        a.set(Math.cos(angle) * from, 0.085, -Math.sin(angle) * from);
        b.set(Math.cos(angle) * to, 0.085, -Math.sin(angle) * to).add(by);
        for (let r = 0; r < RINGS; r++) {
          // wide where it hangs on, thin where it is drawn out
          const u = r / (RINGS - 1), thick = much * Math.sqrt(left) * (0.02 + 0.065 * Math.abs(2 * u - 1) ** 3);
          p.lerpVectors(a, b, u);
          p.y -= 4 * u * (1 - u) * Math.min(0.12, far * 0.4);
          for (let k = 0; k < SIDES; k++) {
            const turn = (k / SIDES) * Math.PI * 2, i = ((s * RINGS + r) * SIDES + k) * 3;
            // across the way it is drawn: up, and to the side
            nor[i] = x * Math.cos(turn);
            nor[i + 1] = Math.sin(turn);
            nor[i + 2] = z * Math.cos(turn);
            for (let c = 0; c < 3; c++) pos[i + c] = p.getComponent(c) + nor[i + c] * thick;
          }
        }
      });
      at.needsUpdate = facing.needsUpdate = true;
    },
  };
}

/** Where a slice is held to be bitten, as the eyes see it: where its tip is, the way from there to its crust, and which side is up. */
const MOUTH = { tip: new THREE.Vector3(0, -0.095, -0.38), along: new THREE.Vector3(0, 0.55, -0.835).normalize(), up: new THREE.Vector3(0, 0.835, 0.55).normalize() };
/** How much of the slice is gone after each bite, as a share of the pizza's radius. */
const BITES = [0.36, 0.6, 0.83];

export function makePies(gl: THREE.WebGLRenderer, lit: number[], baked: Baked) {
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 160, 255]), 1, 1);
  blank.needsUpdate = true;
  const group = new THREE.Group();
  group.name = 'pizzas to be had';
  group.userData.noGround = true;

  const pies = products.map((p, i) => {
    const material = dough(baked, new THREE.Vector3(bayX(i), LAMP.y, LAMP.z), blank), mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    mesh.name = `pie-${p.id}`;
    mesh.visible = mesh.matrixAutoUpdate = false;
    group.add(mesh);
    return { mesh, material, made: null as Whole | null, slice: null as THREE.BufferGeometry | null, list: null as THREE.BufferAttribute | null, gone: 0 };
  });

  // the slice on its way to the mouth, and the cheese that will not let go of it
  const bitten = dough(baked, new THREE.Vector3(), blank), slice = new THREE.Mesh(new THREE.BufferGeometry(), bitten), strings = makeStrings(bitten, lit);
  slice.name = 'a slice';
  for (const m of [slice, strings.mesh]) { m.visible = m.matrixAutoUpdate = false; m.userData.noCast = true; group.add(m); }

  const asked = new Set<number>(), kept = new Map<string, Whole>();
  /** Fetches the models, the one in front of the visitor first, or `only` that one. Whichever cannot be had stays the painting it was. */
  const load = (near: number, only = false) => {
    const order = products.map((_, i) => i).filter((i) => !asked.has(i) && (!only || i === near)).sort((a, b) => Math.abs(a - near) - Math.abs(b - near));
    if (!order.length) return;
    for (const i of order) asked.add(i);
    void fetchParts(gl, '/pizza/', async ({ model, ktx }) => {
      for (const i of order) {
        const name = modelOf(products[i].pizza), pie = pies[i];
        if (!name) { counter.flat[i] = true; continue; }
        try {
          let made = kept.get(name);
          if (!made) {
            const [gltf, map, face] = await Promise.all([model(name), ktx(name), ktx(`${name}-face`)]);
            made = { ...whole(gltf.scene, lit), map, face };
            kept.set(name, made);
            for (const t of [map, face]) gl.initTexture(t);
          }
          pie.made = made;
          pie.material.map = made.map;
          pie.material.own.tFace.value = made.face;
          pie.mesh.geometry = made.shape(made.index.slice());
          pie.list = pie.mesh.geometry.index!.setUsage(THREE.DynamicDrawUsage) as THREE.BufferAttribute;
          pie.slice = made.shape(made.index);
          pie.mesh.visible = counter.sliced[i] = true;
        } catch { counter.flat[i] = true; /* the painting will do */ }
        rewrite();
      }
    }).catch(() => { for (const i of order) counter.flat[i] = !counter.sliced[i]; });
  };

  const lies = new THREE.Matrix4(), by = new THREE.Vector3(), here = new THREE.Vector3(), there = new THREE.Vector3(), size = new THREE.Vector3();
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), m0 = new THREE.Matrix4(), m1 = new THREE.Matrix4(), side = new THREE.Vector3(), dir = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const { smoothstep } = THREE.MathUtils;
  let bites = 0;

  return {
    group,
    load,
    /** Puts a pizza where it is just now, `share` of its full size, and with only those of its slices that are left: `apart` is how far they are from one another, and `sunk` how far its middle has gone down. */
    place(i: number, pose: THREE.Matrix4, share: number, warm: number, apart: number, sunk: number) {
      const pie = pies[i], { mesh, made, list } = pie;
      if (!made || !list) return;
      mesh.matrix.multiplyMatrices(pose, lies.makeScale(RADIUS * share, RADIUS * share, RADIUS * share).setPosition(0, -LOW, 0));
      mesh.matrixWorldNeedsUpdate = true;
      pie.material.own.uWarm.value = warm;
      pie.material.own.uOpen.value.set(apart, sunk);
      if (pie.gone === counter.gone[i]) return;
      pie.gone = counter.gone[i];
      let n = 0;
      for (let k = 0; k < SLICES; k++) {
        if (pie.gone & (1 << k)) continue;
        const some = made.index.subarray(made.from[k], made.from[k + 1]);
        list.array.set(some, n);
        n += some.length;
      }
      list.needsUpdate = true;
      mesh.geometry.setDrawRange(0, n);
      mesh.visible = n > 0;
    },
    /** Moves the slice that was taken on by a frame: out of its pizza and up to the mouth of whoever looks through the camera. */
    carry(camera: THREE.Camera, still: boolean) {
      const bite = counter.bite, pie = bite && pies[bite.of], t = bite ? (performance.now() - bite.at) / 1000 : 0;
      const on = !!bite && !!pie?.made && !still && t < WAY.gone;
      slice.visible = on;
      strings.mesh.visible = on && t < WAY.out + 0.15;
      if (!on || !pie?.made || !pie.slice) { counter.bite = null; return; }
      const { made } = pie, from = made.from[bite.slice];
      slice.geometry = pie.slice;
      slice.geometry.setDrawRange(from, made.from[bite.slice + 1] - from);
      bitten.map = made.map;
      bitten.own.tFace.value = made.face;
      bitten.own.uLamp.value = pie.material.own.uLamp.value;
      way(bite.slice, dir);

      // it is drawn out, and up a little
      const out = smoothstep(t, 0.03, WAY.out);
      by.copy(dir).multiplyScalar(0.62 * out).addScaledVector(UP, 0.14 * out);
      m0.makeTranslation(by).premultiply(pie.mesh.matrix);
      if (strings.mesh.visible) {
        strings.draw(bite.slice, by, counter.gone[bite.of] & ~(1 << bite.slice));
        strings.mesh.matrix.copy(pie.mesh.matrix);
        strings.mesh.matrixWorldNeedsUpdate = true;
      }
      m0.decompose(here, q0, size);

      // then it goes up to the mouth, and closer with every bite
      const had = WAY.bites.filter((at) => t >= at).length, nod = Math.max(...WAY.bites.map((at) => Math.exp(-(((t - at) / 0.08) ** 2))));
      if (had > bites) play('pop', 0.62 + 0.06 * had);
      bites = had;
      bitten.own.uBite.value.set(dir.x, dir.z, had ? BITES[had - 1] : 0);
      const { tip, along, up } = MOUTH, down = Math.max(0, t - WAY.bites[2] - 0.2);
      m1.makeBasis(dir, UP, side.crossVectors(dir, UP)).transpose().premultiply(m0.makeBasis(along, up, side.crossVectors(along, up)));
      q1.setFromRotationMatrix(m1.premultiply(m0.extractRotation(camera.matrixWorld)));
      there.copy(tip).addScaledVector(along, -(had ? BITES[had - 1] : 0) * RADIUS * 0.7 - 0.025 * nod);
      there.y -= 2.6 * down * down;
      there.applyMatrix4(camera.matrixWorld);
      const k = smoothstep(t, WAY.out - 0.12, WAY.up);
      here.lerp(there, k);
      slice.matrix.compose(here, q0.slerp(q1, k), size);
      slice.matrixWorldNeedsUpdate = true;
      bitten.own.uEye.value.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(m1.copy(slice.matrix).invert());
    },
  };
}
