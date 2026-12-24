import * as THREE from 'three';
import { products } from '../../content';
import { saving } from '../../lib/capability';
import { day } from '../daylight';
import { fetchParts } from '../ktx';
import { LOW, RADIUS, counter, rewrite } from '../seat/counter';
import { number, swap } from '../shader';
import { ACTS, type Act, type Stage } from './acts';
import notes from './worlds.json';

/**
 * What is inside the pizzas. Whoever has one in hand at the counter can look into it: its middle sinks and a small
 * world comes up inside the crust, made of what the product is about. They were modelled in Blender and their light was
 * baked there, once by day and once by night (scripts/world); what goes on in them is in acts.ts. A world is one mesh with
 * two pictures, and is fetched only once its pizza has been taken in hand.
 */

type Notes = { moves: string[]; pivots: Record<string, number[]>; marks: Record<string, number[]>; route: number[][] };
const WORLDS = notes as unknown as Record<string, Notes | undefined>;
/** Whether there is a world for a product: one that came from the operator console has none. */
const worldOf = (id: string) => (WORLDS[id] && ACTS[id] ? id : null);

/** How bright a world is by day and by night, next to the pizza it comes out of. */
const BRIGHT = new THREE.Vector2(1, 1);
/** Of the time that it takes a world to come up, the share that one thing in it takes. */
const SPAN = 0.42;
/** How many of its parts can move by themselves, and how many of those throw a soft shade on the rest. */
const MOVES = 8, SHADES = 5;
/** The number that water has among the things that move. */
const WET = 15;

/**
 * Along the edge of a thing a pixel's middle can lie just outside of it, and with it the place that it looks up in the
 * picture: there another thing has its colours, and white dots ran along the lamp. `centroid` stays inside.
 */
const inside = (chunk: string) => swap(chunk, 'varying vec2 vMapUv;', 'centroid varying vec2 vMapUv;');

/** The light of a world is in its pictures. All of them share one shader, which is built with the rest of the scene. */
function paint(blank: THREE.Texture) {
  const own = {
    tNight: { value: blank },
    uNight: { value: 0 },
    uBright: { value: BRIGHT },
    /** From the places in the file to those in the world. */
    uLies: { value: new THREE.Matrix4() },
    uMoves: { value: Array.from({ length: MOVES }, () => new THREE.Matrix4()) },
    uShades: { value: Array.from({ length: SHADES }, () => new THREE.Vector4(0, 0, 1, 0)) },
    uGrow: { value: 0 },
    uTime: { value: 0 },
    /** What stands on a spot is lifted off it: where, how far round it, and how high. */
    uHop: { value: new THREE.Vector4(9, 9, 0, 0) },
    /** A fire: where it is, how far its light goes, and how much more of it there is just now. */
    uFire: { value: new THREE.Vector4(9, 9, 1, 0) },
  };
  const m = new THREE.MeshBasicMaterial({ map: blank, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, own);
    s.vertexShader = swap(s.vertexShader, '#include <uv_pars_vertex>', inside(THREE.ShaderChunk.uv_pars_vertex));
    s.fragmentShader = swap(s.fragmentShader, '#include <uv_pars_fragment>', inside(THREE.ShaderChunk.uv_pars_fragment));
    s.vertexShader = swap(s.vertexShader, '#include <common>', /* glsl */ `#include <common>
      attribute vec4 root;
      attribute float move;
      uniform mat4 uLies, uMoves[ ${MOVES} ];
      uniform float uGrow, uTime;
      uniform vec4 uHop;
      varying vec3 vAt;
      varying float vWet;`);
    s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      {
        vec3 p = ( uLies * vec4( position, 1.0 ) ).xyz, foot = root.xyz * 2.0 - 1.0;
        int part = int( move * 16.0 );
        vWet = part == ${WET} ? 1.0 : 0.0;
        // the ground comes straight up, everything else out of one spot
        if ( foot.y < 0.063 ) foot.xz = p.xz;
        if ( part > 0 && part <= ${MOVES} ) {
          mat4 by = uMoves[ part - 1 ];
          p = ( by * vec4( p, 1.0 ) ).xyz;
          foot = ( by * vec4( foot, 1.0 ) ).xyz;
        }
        p.y += vWet * 0.0011 * sin( p.x * 60.0 + uTime * 2.0 ) * cos( p.z * 52.0 - uTime * 1.6 );
        p.y += uHop.w * step( distance( foot.xz, uHop.xy ), uHop.z );
        // each in its turn, and a little too far at first
        float k = clamp( ( uGrow * ${number(1 + SPAN)} - root.w ) / ${number(SPAN)}, 0.0, 1.0 ) - 1.0;
        k = 1.0 + 2.2 * k * k * k + 1.2 * k * k;
        transformed = mix( foot, p, k );
        vAt = transformed;
      }`);
    s.fragmentShader = swap(s.fragmentShader, '#include <common>', /* glsl */ `#include <common>
      uniform sampler2D tNight;
      uniform vec2 uBright;
      uniform float uNight, uTime;
      uniform vec4 uShades[ ${SHADES} ], uFire;
      varying vec3 vAt;
      varying float vWet;`);
    s.fragmentShader = swap(s.fragmentShader, '#include <map_fragment>', /* glsl */ `{
      vec3 dark = texture2D( tNight, vMapUv ).rgb * uBright.y;
      dark *= 1.0 + uFire.w * smoothstep( uFire.z, 0.0, distance( vAt.xz, uFire.xy ) );
      vec3 look = mix( texture2D( map, vMapUv ).rgb * uBright.x, dark, uNight );
      for ( int i = 0; i < ${SHADES}; i ++ ) look *= 1.0 - uShades[ i ].w * smoothstep( uShades[ i ].z, uShades[ i ].z * 0.2, distance( vAt.xz, uShades[ i ].xy ) );
      // the sun on the water: short dashes that come and go, no two rows alike
      if ( vWet > 0.5 ) {
        vec2 at = vAt.xz * vec2( 46.0, 118.0 );
        at.x += 7.3 * sin( floor( at.y ) * 2.4 );
        vec2 cell = floor( at ), in1 = fract( at ) - 0.5;
        float own = fract( sin( dot( cell, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        float lit = smoothstep( 0.62, 1.0, sin( uTime * ( 0.9 + 1.4 * own ) + own * 40.0 ) ) * step( 0.42, own );
        look *= 1.0 + 1.3 * lit * smoothstep( 0.5, 0.1, length( in1 * vec2( 1.0, 1.5 ) ) );
      }
      diffuseColor.rgb = look;
    }`);
  };
  m.customProgramCacheKey = () => 'front world';
  return Object.assign(m, { own });
}

type Shape = { geometry: THREE.BufferGeometry; lies: THREE.Matrix4 };
type World = { id: string; act: Act; mesh: THREE.Mesh; material: ReturnType<typeof paint>; shape: Shape | null; asked: Set<string>; stage: Stage; step: number };

/** What an act gets to work with. */
function makeStage(id: string, own: ReturnType<typeof paint>['own']): Stage {
  const { moves, pivots, marks, route } = WORLDS[id]!;
  const vec = (v?: number[]) => new THREE.Vector3(...((v ?? [0, 0, 0]).slice(0, 3) as [number, number, number]));
  const at = Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, vec(v)]));
  const home = Object.fromEntries(Object.entries(pivots).map(([k, v]) => [k, { at: vec(v), turn: v[3] ?? 0 }]));
  const m = new THREE.Matrix4(), e = new THREE.Euler(), back = new THREE.Vector3(), big = new THREE.Vector3();
  return {
    time: 0, dt: 0, step: 0, since: 0, grown: 0, still: false, marks: at, route: route.map(vec),
    put(part, to, turn, pitch = 0, roll = 0, size = 1) {
      const i = moves.indexOf(part);
      if (i < 0) return;
      const from = home[part], by = own.uMoves.value[i];
      by.makeRotationFromEuler(e.set(pitch, turn, roll, 'YXZ')).scale(big.setScalar(size)).setPosition(to);
      if (from) by.multiply(m.makeRotationY(-from.turn)).multiply(m.makeTranslation(back.copy(from.at).negate()));
    },
    home: (part) => home[part] ?? { at: back.set(0, 0, 0).clone(), turn: 0 },
    shade(i, x, z, r, much) { own.uShades.value[i]?.set(x, z, r, much); },
    hop(x, z, up, r = 0.012) { own.uHop.value.set(x, z, r, up); },
    fire(x, z, r, much) { own.uFire.value.set(x, z, r, much); },
  };
}

/** Milliseconds until what did not come may be asked for once more. */
const AGAIN = 8000;
/** Fetches a thing the first time it is wanted. One that got lost is not kept. */
function once<T>(kept: Map<string, Promise<T>>, name: string, get: () => Promise<T>) {
  let it = kept.get(name);
  if (!it) {
    kept.set(name, it = get());
    it.catch(() => kept.delete(name));
  }
  return it;
}

export function makeWorlds(gl: THREE.WebGLRenderer) {
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  blank.needsUpdate = true;
  const group = new THREE.Group();
  group.name = 'little worlds';
  const shapes = new Map<string, Promise<Shape>>(), pictures = new Map<string, Promise<THREE.Texture>>();

  const worlds = products.map((p, i): World | null => {
    const id = worldOf(p.id);
    counter.worlds[i] = id ? 'far' : 'none';
    if (!id) return null;
    const material = paint(blank), mesh = new THREE.Mesh(new THREE.BufferGeometry(), material), act = ACTS[id]!();
    mesh.name = `world-${p.id}`;
    mesh.visible = mesh.matrixAutoUpdate = mesh.frustumCulled = false;
    mesh.userData.noCast = mesh.userData.noGround = true;
    counter.leads[i] = act.next;
    group.add(mesh);
    return { id, act, mesh, material, shape: null, asked: new Set(), stage: makeStage(id, material.own), step: 0 };
  });

  // light comes up between the slices as they part
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.7, 0.62), toneMapped: false }));
  glow.name = 'light in a pizza';
  glow.visible = glow.matrixAutoUpdate = false;
  glow.userData.noCast = glow.userData.noGround = true;
  group.add(glow);

  const picture = (id: string, kind: 'day' | 'night') => {
    const name = `${id}-${kind}`;
    return once(pictures, name, () => fetchParts(gl, '/world/', ({ ktx }) => ktx(name)).then((t) => { gl.initTexture(t); return t; }));
  };
  const shape = (id: string) => once(shapes, id, () => fetchParts(gl, '/world/', ({ model }) => model(id)).then(({ scene }) => {
    scene.updateMatrixWorld(true);
    const m = scene.getObjectByProperty('isMesh', true as never) as THREE.Mesh, g = m.geometry;
    for (const name of ['root', 'move']) { g.setAttribute(name, g.getAttribute(`_${name}`)); g.deleteAttribute(`_${name}`); }
    return { geometry: g, lies: m.matrixWorld.clone() };
  }));

  /** Hangs one of its two pictures in a world. Until the other has come too, this one does for both. */
  const hang = async (w: World, kind: 'day' | 'night') => {
    if (w.asked.has(kind)) return;
    w.asked.add(kind);
    const t = await picture(w.id, kind).catch((lost) => { window.setTimeout(() => w.asked.delete(kind), AGAIN); throw lost; }), { material } = w;
    if (kind === 'day') material.map = t; else material.own.tNight.value = t;
    if (material.map === blank) material.map = t;
    if (material.own.tNight.value === blank) material.own.tNight.value = t;
  };

  return {
    group,
    /** Fetches the world of a pizza: its shape, and what it looks like at this time of day. */
    load(i: number) {
      const w = worlds[i];
      if (!w || counter.worlds[i] !== 'far') return;
      counter.worlds[i] = 'coming';
      Promise.all([shape(w.id), hang(w, day.night > 0.5 ? 'night' : 'day')]).then(([made]) => {
        w.shape = made;
        w.mesh.geometry = made.geometry;
        w.material.own.uLies.value = made.lies;
        counter.worlds[i] = 'here';
      }).catch(() => {
        counter.worlds[i] = 'none';
        rewrite();
        window.setTimeout(() => { counter.worlds[i] = 'far'; rewrite(); }, AGAIN);
      });
    },
    /** Shows as much of a world as has come up by now, inside the pizza that lies like this. `lit` is how much light comes up between its slices. Says where smoke rises in it, if it does. */
    show(i: number, pose: THREE.Matrix4, grown: number, lit: number, dt: number, still: boolean): THREE.Vector3 | null {
      const w = worlds[i];
      if (!w) return null;
      const { mesh, material: { own }, stage, act } = w, on = grown > 0 && !!w.shape;
      if (mesh.visible !== on) mesh.visible = on;
      if (lit > 0) {
        glow.visible = true;
        glow.matrix.multiplyMatrices(pose, scaled.makeScale(RADIUS, RADIUS, RADIUS).setPosition(0, RADIUS * 0.06 - LOW, 0));
        glow.matrixWorldNeedsUpdate = true;
        glow.material.color.setRGB(3.2 * lit, 1.7 * lit, 0.62 * lit);
      }
      if (!on) { stage.since = stage.step = 0; return null; }
      mesh.matrix.multiplyMatrices(pose, scaled.makeScale(RADIUS, RADIUS, RADIUS).setPosition(0, -LOW, 0));
      mesh.matrixWorldNeedsUpdate = true;
      own.uGrow.value = grown;
      own.uNight.value = day.night;
      // the other picture is wanted once the light changes; who has data to spare gets it ahead of that
      if (grown === 1 && (!saving() || (day.night > 0.02 && day.night < 0.98))) { void hang(w, 'day').catch(() => undefined); void hang(w, 'night').catch(() => undefined); }
      const step = counter.world?.of === i ? counter.world.step : stage.step;
      stage.since = step === stage.step ? stage.since + dt : 0;
      stage.step = step;
      stage.dt = dt;
      stage.grown = grown;
      stage.still = still;
      if (!still) stage.time += dt;
      own.uTime.value = stage.time;
      act.run(stage);
      return grown === 1 && stage.marks.smoke ? chimney.copy(stage.marks.smoke).applyMatrix4(mesh.matrix) : null;
    },
    /** To be called before the first of a frame's worlds is shown. */
    dim() { glow.visible = false; },
  };
}
const scaled = new THREE.Matrix4(), chimney = new THREE.Vector3();
