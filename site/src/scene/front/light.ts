import * as THREE from 'three';
import type { Work } from '../../lib/calm';
import { touched } from '../hall/light';
import { number, swap } from '../shader';
import { fromCell } from './cells';
import notes from './baked.json';

/**
 * The outside of the diner was modelled in Blender, like the hall (scripts/hall/outside.py), but it is
 * far larger than the hall and seen from further off, so it carries no painted pictures. Every corner of
 * its meshes only says what it is painted with and which lamp it belongs to. Two small pictures say the
 * rest: how deep in a corner a place lies and how near an edge, and how much light the lamps and the
 * sky give there. From these the shader mixes the paint, the chips at its edges, the dirt in its corners
 * and the dust on top. The sun and the moon move, so they are live, with their shadows.
 */

/** How bright the baked lamps are next to the scene's own lights: as in the hall. */
export const LAMPS = 1.3;
/** How much more of their light the bare ground sends back: at night the lot in front of the door is to look inviting, not only moonlit. */
const LOT = 4;

/** What shines, by the number it was given in the bake (SLOTS in outside.py). The letters of the sign have the last ones. */
export const SLOT = {
  edge: 1, porch: 2, arrow: 3, nucleus: 8, orbit: 9, reader: 12, slice: 13, steam: 15, star: 18, line: 20, lamp: 21, menu: 22, warm: 23, bill: 24,
  plate: 25, globe: 31, street: 32, pump: 33, head: 34, tail: 35, top: 36, bottom: 37, flaky: 38,
} as const;
const SLOTS = 40;

/** The light each numbered part gives off: a colour, and in w how far it is tinted by the part's own paint. */
const glow = Array.from({ length: SLOTS }, () => new THREE.Vector4());
/** Lights one numbered part. `own` = 1 multiplies the light by the part's own paint, 0 leaves it as given. */
export function setGlow(slot: number, color: THREE.Color, power: number, own = 0) {
  glow[slot].set(color.r * power, color.g * power, color.b * power, own);
}

const lamps = { value: 0 };
/** How far the lamps out here are up, from 0 to 1. */
export const setLamps = (power: number) => { lamps.value = LAMPS * power; };

/** The paints in rows of three: colour and roughness; metal, wear, rust under it, grime; dust. */
function palette() {
  const n = 64, data = new Float32Array(n * 3 * 4);
  notes.paints.forEach((p, i) => {
    data.set([...p.color, p.rough], i * 4);
    data.set([p.metal, p.wear, p.rust, p.grime], (n + i) * 4);
    data.set([p.dust, 0, 0, 0], (2 * n + i) * 4);
  });
  const t = new THREE.DataTexture(data, n, 3, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
const paints = palette();

/** The number of a paint, as the corners of the meshes carry it. */
export function paintNumber(name: string) {
  const i = notes.paints.findIndex((p) => p.name === name);
  if (i < 0) throw new Error(`front: there is no paint "${name}"`);
  return i;
}

/** Gives one paint another colour, wherever it is used. */
export function repaint(name: string, color: THREE.Color, rough: number, metal: number) {
  const i = paintNumber(name), data = paints.image.data as Float32Array;
  data.set([color.r, color.g, color.b, rough], i * 4);
  data[(paints.image.width + i) * 4] = metal;
  paints.needsUpdate = true;
}

/** How many cells of noise the picture is wide, and how often it is laid along a metre: broad clouds, the scuffs of years, and what the rain ran down in. */
const CELLS = 16, WIDE = 256, CLOUD = 7 / CELLS, SCUFF = 38 / CELLS, FALL = 0.62;
/** Which of its smaller copies has one dot to a metre, if it is laid that often. */
const lod = (often: number) => number(Math.log2(often * WIDE));

const cloudy = new Uint8Array(WIDE * WIDE), noise = new THREE.DataTexture(cloudy, WIDE, WIDE, THREE.RedFormat);
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
noise.magFilter = THREE.LinearFilter;
noise.minFilter = THREE.LinearMipmapLinearFilter;
noise.generateMipmaps = true;
/** Clouds that close up at the edges of the picture: five octaves of gradient noise. */
export function* clouds(): Work {
  const N = WIDE;
  let a = 77;
  const rand = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const sum = new Float32Array(N * N);
  let gain = 1, all = 0;
  for (let cells = CELLS; cells <= N; cells *= 2, gain *= 0.5) {
    const step = N / cells, gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells);
    for (let i = 0; i < gx.length; i++) { const t = rand() * Math.PI * 2; gx[i] = Math.cos(t); gy[i] = Math.sin(t); }
    for (let y = 0; y < N; y++) {
      if (y % 64 === 0) yield;
      const v = (y + 0.5) / step, j = Math.floor(v), fy = v - j, ey = fy * fy * fy * (fy * (fy * 6 - 15) + 10), j1 = (j + 1) % cells;
      for (let x = 0; x < N; x++) {
        const u = (x + 0.5) / step, i = Math.floor(u), fx = u - i, ex = fx * fx * fx * (fx * (fx * 6 - 15) + 10), i1 = (i + 1) % cells;
        const p = j * cells + i, q = j * cells + i1, r = j1 * cells + i, s = j1 * cells + i1;
        const top = (gx[p] * fx + gy[p] * fy) * (1 - ex) + (gx[q] * (fx - 1) + gy[q] * fy) * ex;
        const low = (gx[r] * fx + gy[r] * (fy - 1)) * (1 - ex) + (gx[s] * (fx - 1) + gy[s] * (fy - 1)) * ex;
        sum[y * N + x] += gain * (top * (1 - ey) + low * ey);
      }
    }
    all += gain;
  }
  for (let i = 0; i < sum.length; i++) cloudy[i] = Math.max(0, Math.min(255, Math.round((0.5 + (sum[i] / all) * 0.95) * 255)));
  noise.needsUpdate = true;
}

/** The pictures the bake left, once they have come. */
export type Baked = { light: THREE.Texture; mask: THREE.Texture };

type Options = {
  /** It moves, or there are several of it: its paint is laid on in its own frame, not in the world's. */
  loose?: boolean;
  /** For what can drive off: the light of the lamps where it is now, and in w how far it is from where it was baked. */
  away?: { value: THREE.Vector4 };
  /** It was not in the bake: it has the light of the place where it is put, but neither the dirt nor the chips. */
  clean?: boolean;
  /** Lettering: a sheet that says how much of a pixel is covered, and a colour on every corner. */
  ink?: THREE.Texture;
  /** The faces of lit letters: how far each point is from the rim, as light. */
  face?: THREE.Texture;
  /** It has a picture of its own in place of the paints. */
  picture?: boolean;
  /** A mesh with many copies, and a sheet with a picture for each: see cells.ts. */
  cells?: boolean;
  /** It has lamps of its own, which are not always on when the others are. */
  lamps?: { value: number };
};

const VERTEX_HEAD = /* glsl */ `
attribute vec2 baked;
varying vec2 vBaked;
#ifdef INK
  attribute vec3 tint;
  attribute vec2 written;
  varying vec3 vTint;
  varying vec2 vWritten;
#endif
#ifdef PAINTED
  attribute vec2 part;
  uniform sampler2D tPaints;
  uniform vec4 uGlow[ ${SLOTS} ];
  varying vec4 vPaint;
  varying vec4 vAge;
  varying float vDust;
  varying vec4 vGlow;
  varying vec3 vOwn;
  varying vec3 vOwnNormal;
  #ifndef LOOSE
    uniform vec3 uLow, uHigh;
    varying float vTouch;
  #endif
#endif
#ifdef FACE
  attribute vec2 written;
  varying vec2 vWritten;
#endif
`;

const VERTEX_MAIN = /* glsl */ `
vBaked = baked;
#ifdef INK
  vTint = tint;
  vWritten = written;
#endif
#ifdef FACE
  vWritten = written;
#endif
#ifdef PAINTED
  {
    int coat = int( part.x * 64.0 + 0.5 );
    vPaint = texelFetch( tPaints, ivec2( coat, 0 ), 0 );
    vAge = texelFetch( tPaints, ivec2( coat, 1 ), 0 );
    vDust = texelFetch( tPaints, ivec2( coat, 2 ), 0 ).r;
    vGlow = uGlow[ int( part.y * 64.0 + 0.5 ) ];
    #ifdef LOOSE
      // a packed mesh is measured in units of its own: the noise is to be as coarse on it as on everything else
      mat4 stands = modelMatrix;
      #ifdef USE_INSTANCING
        stands = modelMatrix * instanceMatrix;
      #endif
      vOwn = position * length( stands[ 0 ].xyz );
      #ifdef USE_INSTANCING
        vOwn += float( gl_InstanceID ) * 1.37;
      #endif
      vOwnNormal = normal;
    #else
      vOwn = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
      vTouch = step( 5.5, dot( step( uLow, vOwn ) + step( vOwn, uHigh ), vec3( 1.0 ) ) );
      vOwnNormal = mat3( modelMatrix ) * normal;
    #endif
  }
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec2 vBaked;
uniform sampler2D tLight;
uniform float uLampsNow;
#ifdef AWAY
  uniform vec4 uAway;
#endif
#ifdef INK
  uniform sampler2D tInk;
  varying vec3 vTint;
  varying vec2 vWritten;
#endif
#ifdef PAINTED
  uniform sampler2D tMask;
  uniform sampler2D tNoise;
  varying vec4 vPaint;
  varying vec4 vAge;
  varying float vDust;
  varying vec4 vGlow;
  varying vec3 vOwn;
  varying vec3 vOwnNormal;
  float outRough, outMetal, outDirt;
  #ifndef LOOSE
    varying float vTouch;
    uniform vec3 uTouch;
  #endif
#endif
#ifdef FACE
  uniform sampler2D tFace;
  varying vec2 vWritten;
#endif
// the light of the lamps as white paint would send it back; how much of the sky is seen; how open the place is close by
vec3 outLamps;
float outSky, outOpen = 1.0;

// of the sky that a face could see from where it looks, the share it does
float skyShare( const in float up ) {
  return clamp( outSky / max( up, 0.14 ), 0.0, 1.0 );
}
`;

const LIGHT = /* glsl */ `{
  vec4 here = texture2D( tLight, vBaked );
  outLamps = here.rgb * ${number(notes.lamps)};
  outSky = here.a * here.a;
  #ifdef AWAY
    outLamps = mix( outLamps, uAway.rgb, uAway.w );
  #endif
  outLamps *= uLampsNow;
}`;

const PAINT = /* glsl */ `{
  #ifdef CLEAN
    vec2 mask = vec2( 1.0, 0.0 );
  #else
    vec2 mask = texture2D( tMask, vBaked ).ra;
  #endif
  outOpen = mask.x;
  // the noise is laid on from the side the face looks to most
  vec3 side = abs( vOwnNormal ), du = dFdx( vOwn ), dv = dFdy( vOwn );
  vec2 at = vOwn.xy, au = du.xy, av = dv.xy;
  if ( side.y >= side.x && side.y >= side.z ) { at = vOwn.xz; au = du.xz; av = dv.xz; }
  else if ( side.x >= side.z ) { at = vOwn.zy; au = du.zy; av = dv.zy; }
  // how coarse it has to be from here is worked out once for all three looks at it
  float grain = 0.5 * log2( max( max( dot( au, au ), dot( av, av ) ), 1e-10 ) );
  float cloud = textureLod( tNoise, at * ${number(CLOUD)}, grain + ${lod(CLOUD)} ).r;
  float scuff = textureLod( tNoise, at * ${number(SCUFF)} + 0.37, grain + ${lod(SCUFF)} ).r;
  // (a coat of lacquer is even: clouds in it would look like clouds in the sky it mirrors)
  float dull = smoothstep( 0.12, 0.5, vPaint.a );
  vec3 coat = vPaint.rgb * ( 1.0 + ( cloud - 0.5 ) * ( 0.05 + 0.15 * dull ) );
  // (what is polished is polished everywhere)
  outRough = vPaint.a + ( cloud - 0.5 ) * ( 0.02 + 0.5 * vPaint.a * vPaint.a );
  outMetal = vAge.x;
  // what the rain has washed down the walls: a few long streaks, and none on metal
  float level = normalize( vOwnNormal ).y;
  float run = smoothstep( 0.54, 0.82, textureLod( tNoise, at * vec2( ${number(FALL)}, 0.07 ), grain + ${lod(FALL)} ).r ) * ( 1.0 - smoothstep( 0.15, 0.5, abs( level ) ) ) * ( 1.0 - vAge.x );
  float dirt = clamp( ( 1.0 - smoothstep( 0.25, 0.95, mask.x ) ) + 0.34 * run, 0.0, 1.0 ) * vAge.w;
  outDirt = dirt;
  coat = mix( coat, coat * 0.16 + vec3( 0.010, 0.007, 0.004 ), dirt );
  outRough += 0.3 * dirt;
  float lies = smoothstep( 0.75, 1.0, level ) * smoothstep( 0.35, 0.75, cloud ) * vDust * ( 0.25 + 0.75 * dull );
  coat = mix( coat, vec3( 0.42, 0.35, 0.27 ), lies );
  outRough += 0.5 * lies;
  // the paint has come off at the edges, and here and there where something hit it
  float rim = smoothstep( 0.2, 0.9, mask.y );
  float chip = smoothstep( 0.03, 0.10, 0.21 * rim * rim + ( scuff - 0.74 ) * 0.55 ) * vAge.y;
  coat = mix( coat, vAge.z > 0.5 ? vec3( 0.195, 0.061, 0.019 ) : vec3( 0.262, 0.235, 0.202 ), chip );
  outRough = mix( outRough, 0.4, chip );
  outMetal = mix( outMetal, 0.6, chip * step( vAge.x, 0.5 ) );
  diffuseColor.rgb = coat;
}`;

const SHINE = /* glsl */ `{
  // a lit tube or bulb is a little darker toward its edges, or it would look flat
  float lens = 0.4 + 0.7 * saturate( dot( normal, normalize( vViewPosition ) ) );
  #ifdef FACE
    // behind the face of a letter run tubes: it is brightest over them
    lens = vWritten.x < 0.0 ? 0.5 : 0.35 + 0.95 * texture2D( tFace, vWritten ).r;
  #endif
  totalEmissiveRadiance += vGlow.rgb * mix( vec3( 1.0 ), vPaint.rgb, vGlow.w ) * ( lens * ( 1.0 - 0.6 * outDirt ) );
  #ifndef LOOSE
    // the thing under the pointer in first person
    totalEmissiveRadiance += vTouch * uTouch * diffuseColor.rgb;
  #endif
}`;

/** What the sky, the ground and the lamps give, in place of three.js's own: it does not know what stands in the way. */
const AROUND = /* glsl */ `
  float up = 0.5, share = 1.0;
  vec3 irradiance = vec3( 0.0 );
  #if ( NUM_HEMI_LIGHTS > 0 )
    up = 0.5 + 0.5 * dot( geometryNormal, hemisphereLights[ 0 ].direction );
    share = skyShare( up );
    // what faces down is lit from the ground, as far as there is nothing close under it
    irradiance = hemisphereLights[ 0 ].skyColor * ( up * share ) + hemisphereLights[ 0 ].groundColor * ( ( 1.0 - up ) * mix( outOpen, share, smoothstep( 0.05, 0.5, up ) ) );
  #endif
  irradiance += ambientLightColor * share + PI * outLamps;
`;

const REFLECTED = /* glsl */ `
#if defined( USE_ENVMAP )
  iblIrradiance += getIBLIrradiance( geometryNormal ) * share;
  {
    // under the roof there is less to mirror; a polished thing still finds something bright somewhere
    float seen = computeSpecularOcclusion( dotNVms, mix( share, 1.0, 0.2 ), material.roughness ) * mix( outOpen, 1.0, 0.35 );
    radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * seen;
  }
#endif
#ifdef PAINTED
  {
    // polished metal is known by what it mirrors: the ground, which is dark, and over it the lamps, which are not
    vec3 thrown = inverseTransformDirection( reflect( - geometryViewDir, geometryNormal ), viewMatrix );
    float polish = outMetal * ( 1.0 - outRough );
    radiance *= mix( 1.0, mix( 0.3, 1.2, smoothstep( -0.12, 0.05, thrown.y ) ), polish );
    radiance += outLamps * mix( 1.0, 0.15 + 2.3 * smoothstep( 0.0, 0.28, thrown.y ) * ( 1.0 - smoothstep( 0.5, 0.95, thrown.y ) ), polish );
  }
#else
  radiance += outLamps;
#endif
`;

/** Gives a standard material the light that falls on the outside of the diner, and unless told otherwise its paints. */
export function outdoors(m: THREE.MeshStandardMaterial, baked: Baked, o: Options = {}) {
  const painted = !o.ink && !o.picture;
  m.defines = { ...m.defines };
  if (painted) m.defines.PAINTED = '';
  if (o.loose) m.defines.LOOSE = '';
  if (o.clean) m.defines.CLEAN = '';
  if (o.away) m.defines.AWAY = '';
  if (o.ink) m.defines.INK = '';
  if (o.face) m.defines.FACE = '';
  // faces nobody can see were left out of the meshes, so the sun has to be stopped by the backs of the others
  m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      tLight: { value: baked.light }, tMask: { value: baked.mask }, tNoise: { value: noise }, tPaints: { value: paints },
      uLampsNow: o.lamps ?? lamps, uGlow: { value: glow }, uAway: o.away ?? { value: new THREE.Vector4() }, ...touched, tInk: { value: o.ink ?? null }, tFace: { value: o.face ?? null },
    });
    s.vertexShader = swap(s.vertexShader, '#include <common>', `#include <common>\n${VERTEX_HEAD}`);
    s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>\n${VERTEX_MAIN}`);
    if (o.cells) fromCell(s);

    let f = s.fragmentShader;
    f = swap(f, '#include <common>', `#include <common>\n${FRAGMENT_HEAD}`);
    f = swap(f, '#include <color_fragment>', `${o.picture ? '#include <color_fragment>\n' : ''}${LIGHT}\n${painted ? PAINT : ''}${o.ink ? 'diffuseColor = vec4( vTint, texture2D( tInk, vWritten ).r );\nif ( diffuseColor.a < 0.004 ) discard;' : ''}`);
    if (painted) {
      f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( outRough, 0.05, 1.0 );');
      f = swap(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = outMetal;');
      f = swap(f, '#include <emissivemap_fragment>', SHINE);
    }

    // the lamps are in the picture; of the lights that have a shadow every face takes its own share, of the fill only what the sky's share is
    let begin = THREE.ShaderChunk.lights_fragment_begin;
    begin = swap(begin, '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
    // (before AROUND goes in, which has a line like it)
    begin = swap(begin, '#if ( NUM_HEMI_LIGHTS > 0 )', '#if 0');
    begin = swap(begin, '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap[ i ]');
    begin = swap(begin, 'IncidentLight directLight;', `IncidentLight directLight;\n${AROUND}`);
    begin = swap(begin, 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n#if ( UNROLLED_LOOP_INDEX >= NUM_DIR_LIGHT_SHADOWS )\ndirectLight.color *= share * outOpen;\n#endif');
    begin = swap(begin, 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', '');
    f = swap(f, '#include <lights_fragment_begin>', begin);
    f = swap(f, '#include <lights_fragment_maps>', REFLECTED);
    // an edge that is seen from the side may throw back far more of the sun than one pixel can show
    f = swap(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( 3.0 ) );');
    s.fragmentShader = f;
  };
  const key = `front ${Object.keys(m.defines).join()} ${!!o.cells}`;
  m.customProgramCacheKey = () => key;
  return m;
}

/**
 * The light of the lamps on open ground, for the lot itself: what is on the ground's picture is added to
 * the sun's and the sky's. Hand the result to a lit material's `onBeforeCompile`, after whatever it has already.
 */
export const lampLit = (before?: (s: THREE.WebGLProgramParametersWithUniforms) => void) => (s: THREE.WebGLProgramParametersWithUniforms) => {
  before?.(s);
  Object.assign(s.uniforms, { tGround: ground, uLampsNow: lamps });
  s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nvarying vec2 vLot;');
  const [x, z, wide] = notes.lot;
  s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>\nvLot = ( ( modelMatrix * vec4( position, 1.0 ) ).xz - vec2( ${number(x)}, ${number(z)} ) ) / ${number(wide)} + 0.5;`);
  s.fragmentShader = swap(s.fragmentShader, '#include <common>', '#include <common>\nvarying vec2 vLot;\nuniform sampler2D tGround;\nuniform float uLampsNow;');
  s.fragmentShader = swap(s.fragmentShader, '#include <lights_fragment_end>', `#include <lights_fragment_end>
  {
    // past the rim of the picture there is no lamp
    vec2 rim = 1.0 - smoothstep( vec2( 0.44 ), vec2( 0.5 ), abs( vLot - 0.5 ) );
    // in the dark the eye hardly tells red dirt from grey: under a lamp it looks amber
    vec3 dirt = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), 0.75 );
    reflectedLight.indirectDiffuse += dirt * texture2D( tGround, vLot ).rgb * ( ${number(notes.ground * LOT)} * uLampsNow * rim.x * rim.y );
  }`);
};
/** The lamps' light on the lot: black until it has come. */
export const ground = { value: new THREE.DataTexture(new Uint8Array(4), 1, 1) as THREE.Texture };
ground.value.needsUpdate = true;
