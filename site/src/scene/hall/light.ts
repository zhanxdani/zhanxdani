import * as THREE from 'three';
import notes from './baked.json';
import { P } from '../../lib/palette';
import { alarm, day } from '../daylight';
import { number, swap } from '../shader';
import { lampPower } from './live';
import { CHART } from './screens';

/**
 * The hall's light was worked out once, in Blender (scripts/hall), and painted onto its walls and
 * furniture. It comes in a few pictures, put together here on every frame: what the ceiling lamps
 * give, what the lab's own lamps and screens give or the core of the oven, and what comes in from the
 * sky. So the breaker, the oven and the hour still change the room, for the price of three texture
 * reads and not one lamp. The sun and the moon are not in the pictures: they move, so
 * they stay live, with their shadows.
 */

/** How bright the baked lamps are next to the scene's own lights. */
const LAMPS = 1.3;
const OWN = 1.6;
const CORE = 1.6;
/** How much of the sky's light the room takes in: the lot in front of it is sunlit and throws a good deal inside. */
const SKY = 1.6;
/** How much brighter the lamps of the room burn than the scene's own light asks for: it is to be the warmest place in the picture, above all at night. */
const WARM = 1.25;

/**
 * What shines, by the number each part was given in the bake: see `glow` and `touch` in scripts/hall/bake.py.
 * The lab's furniture has the first 32 numbers, the kitchen's the next.
 */
export const SLOT = {
  lab: 1, jukebox: 2, arch: 3, window: 4, keys: 5, tape: 9, desk: 21, strip: 22, ruby: 23, pendant: 24,
  reactor: 33, chef: 34, tv: 35, core: 36, warning: 37, jewels: 38, pendants: 42, brain: 45, eyes: 46, tip: 47, sconce: 48, shelf: 49, voice: 50, chest: 59, electrons: 62,
} as const;
export const TAPE_LAMPS = 12, JEWELS = 4, VOICE = 9, CHEST = 3;

/** The light each numbered part gives off: a colour, and in w how far it is tinted by the part's own paint. */
const glow = Array.from({ length: 64 }, () => new THREE.Vector4());

const shared = {
  uLamps: { value: new THREE.Vector3() },
  uSky: { value: new THREE.Vector3() },
  /** Seconds, for what wanders by itself: the colours in the jukebox's arch. */
  uTime: { value: 0 },
  /** The thing that is pointed at in first person: the box it stands in, and the light it gets for that. */
  uLow: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3() }, uTouch: { value: new THREE.Vector3() },
  /** How the mug on the lab's bench has been moved from where it was modelled, in its mesh's own measure. */
  uMug: { value: new THREE.Matrix4() },
};
/** The colour and the strength of the lab's own lamps, and of the oven's core. */
const own = { value: new THREE.Vector3() }, core = { value: new THREE.Vector3() };

const c = new THREE.Color();
/** What an alarm leaves of a lamp's light. */
const RED = new THREE.Vector3(1, 0.09, 0.05);
const HOT = new THREE.Color('#ffd9a6');
/** The bulbs of the ceiling lamps, as bright things look: near white, and red while there is an alarm. */
export const bulb = HOT.clone();

/** Sets how much of each light there is this frame. Both powers run from 0 to 1; `time` stands still for those who asked for less motion. */
export function setHall(lamps: number, lab: number, time: number) {
  shared.uTime.value = time;
  lampPower.value.set(1, 1, 1).lerp(RED, alarm.value);
  bulb.setRGB(HOT.r * lampPower.value.x, HOT.g * lampPower.value.y, HOT.b * lampPower.value.z);
  lampPower.value.multiplyScalar(WARM * lamps);
  shared.uLamps.value.copy(lampPower.value).multiplyScalar(LAMPS);
  own.value.fromArray(notes['own-hue']).multiplyScalar(OWN * lab);
  // the room is open to the lot: what comes in is half sky and half the ground it lit
  c.copy(day.sky).lerp(day.ground, 0.5).multiplyScalar(day.hemi * SKY);
  shared.uSky.value.set(c.r, c.g, c.b);
}

/** How strongly the core of the oven burns: 1 as it was baked, and more while something is in there with it. */
export function setCore(power: number) {
  core.value.fromArray(notes['core-hue']).multiplyScalar(CORE * power);
}

/** Lights one numbered part. `own` = 1 multiplies the light by the part's own paint, 0 leaves it as given, 2 is the jukebox's tube, 3 a cut stone lit from inside. */
export function setGlow(slot: number, color: THREE.Color, power: number, own = 0) {
  glow[slot].set(color.r * power, color.g * power, color.b * power, own);
}

const LAMP = new THREE.Color(P.lamp);
/** The same three for the furniture outside (front/light.ts). */
export const touched = { uLow: shared.uLow, uHigh: shared.uHigh, uTouch: shared.uTouch };

/** Turns a lamp on whatever of the furniture stands in a box. The furniture is a few large meshes: this is how one thing of it can be told from the rest. */
export function setTouch(box: THREE.Box3, power: number) {
  shared.uLow.value.copy(box.min);
  shared.uHigh.value.copy(box.max);
  shared.uTouch.value.set(LAMP.r, LAMP.g, LAMP.b).multiplyScalar(0.5 * power);
}

/** The box the mug stands in on the bench: see `mug` in scripts/hall/lab.py. */
const MUG = [[3.372, 0.801, -1.049], [3.488, 0.9, -0.943]].map((p) => `vec3( ${p.map(number).join(', ')} )`);
/** Moves the mug: `by` says how, in the room, and `mesh` is where the mesh it belongs to stands. */
export const setMug = (by: THREE.Matrix4, mesh: THREE.Matrix4) => { shared.uMug.value.copy(mesh).invert().multiply(by).multiply(mesh); };

/** The room as polished things mirror it (see mirror.ts), and the place it was photographed from: see PROBES in scripts/hall/bake.py. */
export const PLACES = { lab: [1.7, 1.55, 0.1], kitchen: [-0.95, 1.62, 0.05] } as const;
export type Mirror = ReturnType<typeof makeMirror>;
export function makeMirror(place: keyof typeof PLACES) {
  return {
    /** Empty until the photograph is taken. */
    tRoom: { value: null as THREE.Texture | null },
    uEye: { value: new THREE.Vector3(...PLACES[place]) },
    /** Its coarsest level: what a wholly rough surface reads. */
    uBlur: { value: 0 },
    /** How much light falls on a wall there, by the lamps and by the sky. */
    uThere: { value: new THREE.Vector2(notes[`probe-${place}-lamps-mean`], notes[`probe-${place}-sky-mean`]) },
  };
}

type Group = 'room' | 'props' | 'kitchen';
/** The pictures of light a group of meshes shares, how bright a full white is in each, what they mirror and what in them shines. */
export type Lit = ReturnType<typeof makeLit>;
export function makeLit(group: Group, mirror: Mirror, [lamps, near, sky]: THREE.Texture[]) {
  // the kitchen has the core of its oven where the lab has its own lamps
  const by = group === 'kitchen' ? 'core' : 'own', at = notes as unknown as Record<string, number>;
  return {
    ...mirror,
    tLamps: { value: lamps }, tOwn: { value: near }, tSky: { value: sky },
    uOwn: by === 'core' ? core : own,
    uTop: { value: new THREE.Vector3(at[`lamps-${group}`], at[`${by}-${group}`], at[`sky-${group}`]) },
    uGlow: { value: group === 'kitchen' ? glow.slice(32) : glow.slice(0, 32) },
  };
}

type Options = {
  /** The mesh carries a paint on every corner instead of a picture. */
  painted?: boolean;
  /** Parts of the mesh shine, by number. */
  glows?: boolean;
  /** Pressed tin: the normal map also holds how deep each hollow is, and the baked light is turned with it. */
  tin?: boolean;
  /** Every tile of the floor is a little lighter or darker than the next. */
  tiles?: boolean;
  /** The recorder's paper: ruled, moving, and inked as far as the pen. */
  chart?: { tSeries: { value: THREE.Texture }; uRun: { value: number }; uPen: { value: number }; uPaper: { value: THREE.Vector2 } };
};

const VERTEX_HEAD = /* glsl */ `
attribute vec2 baked;
varying vec2 vBaked;
uniform vec3 uLow;
uniform vec3 uHigh;
uniform mat4 uMug;
varying float vTouch;
#ifdef PAINTED
  attribute vec3 paint;
  attribute vec2 finish;
  varying vec3 vPaint;
  varying vec2 vFinish;
#endif
#ifdef GLOWS
  attribute float part;
  uniform vec4 uGlow[ 32 ];
  varying vec4 vGlow;
#endif
`;

const VERTEX_MAIN = /* glsl */ `
vBaked = baked;
vec3 stands = ( modelMatrix * vec4( position, 1.0 ) ).xyz;
vTouch = step( 5.5, dot( step( uLow, stands ) + step( stands, uHigh ), vec3( 1.0 ) ) );
#ifdef PAINTED
  vPaint = paint * paint;
  vFinish = finish;
#endif
#ifdef GLOWS
  vGlow = uGlow[ int( part * 32.0 + 0.5 ) ];
#endif
`;

/** The room seen in a polished surface. Shared with the glass, which has no other light on it. */
const MIRROR = /* glsl */ `
uniform vec3 uLamps;
uniform vec3 uSky;
uniform float uBlur;
uniform samplerCube tRoom;
uniform vec3 uEye;

// the room as a box
const vec3 ROOM_MIN = vec3( -4.1, 0.0, -2.6 );
const vec3 ROOM_MAX = vec3( 4.1, 3.3, 2.9 );

vec3 hallMirror( const in vec3 from, in vec3 dir, const in float mip, const in float byLamps, const in float bySky ) {
  // the edge of a thing against the wall may come out a hair behind the wall: from there it would see something else
  vec3 pos = clamp( from, ROOM_MIN + 0.002, ROOM_MAX - 0.002 );
  // the photograph was taken from one place: aim at the point of the walls that is seen from here
  vec3 far = max( ( ROOM_MAX - pos ) / dir, ( ROOM_MIN - pos ) / dir );
  dir = pos + dir * min( min( far.x, far.y ), far.z ) - uEye;
  vec4 room = textureLod( tRoom, dir, mip );
  return room.rgb * ( ${number(notes['probe-lamps'])} * uLamps * byLamps ) + room.a * uSky * ( ${number(notes['probe-sky'])} * RECIPROCAL_PI * bySky );
}
`;

/**
 * The tube round the jukebox. Colours wander through it and bubbles rise, as they did in the real ones.
 * It is worked out from where the tube stands: see `live_arch` in scripts/hall/juke.py.
 */
const TUBE = /* glsl */ `
#ifdef GLOWS
  uniform float uTime;
  float bubbles( const in vec2 at, const in float cell, const in float speed, const in float seed ) {
    float q = at.y / cell - uTime * speed, n = floor( q );
    vec3 r = fract( sin( vec3( n, n + 71.3, n + 139.7 ) * 12.9898 + seed ) * 43758.5453 );
    float size = 0.0016 + 0.0034 * r.x;
    return smoothstep( size, size * 0.35, length( vec2( at.x - ( r.y - 0.5 ) * 0.042, ( q - n - 0.5 - ( r.z - 0.5 ) * 0.5 ) * cell ) ) );
  }
  vec3 tube( const in vec3 pos ) {
    vec2 p = vec2( pos.x - 1.8214, pos.y - 1.14 );
    // x across the tube, y along it from the shoulder: up over the top, down to the shoe
    vec2 at = p.y > 0.0 ? vec2( length( p ) - 0.37, 0.5812 - 0.37 * abs( atan( p.x, p.y ) ) ) : vec2( abs( p.x ) - 0.37, p.y );
    float side = p.x > 0.0 ? 3.1 : 0.0;
    float wave = 0.5 + 0.5 * sin( at.y * 7.0 - uTime * 0.7 );
    vec3 c = mix( vec3( 1.0, 0.42, 0.045 ), vec3( 0.95, 0.055, 0.03 ), wave * wave );
    float b = bubbles( at, 0.03, 1.6, side ) + bubbles( at + vec2( 0.0, 0.013 ), 0.021, 1.35, side + 1.7 );
    return c * ( 1.0 - 0.25 * smoothstep( 0.0, 0.034, abs( at.x ) ) ) + vec3( 1.0, 0.66, 0.3 ) * min( b, 1.0 ) * 0.8;
  }
#endif
`;

const FRAGMENT_HEAD = /* glsl */ `
varying vec2 vBaked;
varying float vTouch;
uniform vec3 uTouch;
uniform sampler2D tLamps;
uniform sampler2D tOwn;
uniform sampler2D tSky;
uniform vec3 uTop;
uniform vec3 uOwn;
uniform vec2 uThere;
#ifdef PAINTED
  varying vec3 vPaint;
  varying vec2 vFinish;
#endif
#ifdef GLOWS
  varying vec4 vGlow;
#endif
${MIRROR}
${TUBE}
float bakedLamps, bakedSky;

vec3 bakedLight() {
  vec3 a = texture2D( tLamps, vBaked ).rgb * uTop.x;
  float b = texture2D( tOwn, vBaked ).r;
  float s = texture2D( tSky, vBaked ).r;
  b *= b * uTop.y;
  s *= s * uTop.z;
  bakedLamps = dot( a, vec3( 0.35, 0.5, 0.15 ) ) + b;
  bakedSky = s;
  return PI * ( a * uLamps + b * uOwn ) + s * uSky;
}
`;

const RADIANCE = (dim: string) => /* glsl */ `{
  // a dull surface mirrors the room as one blur, much like the light that falls on it: only polished ones look it up
  float dull = smoothstep( 0.55, 0.75, material.roughness );
  vec3 seen = irradiance * RECIPROCAL_PI;
  if ( dull < 1.0 ) {
    vec3 mirrored = normalize( mix( reflect( - geometryViewDir, geometryNormal ), geometryNormal, pow4( material.roughness ) ) );
    // where less light arrives than in the middle of the room, less is mirrored too: under the bench there is nothing to see
    seen = mix( hallMirror(
      ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz,
      transformDirectionByInverseViewMatrix( mirrored, viewMatrix ),
      uBlur * material.roughness * ( 2.0 - material.roughness ),
      mix( clamp( bakedLamps / uThere.x, 0.0, 1.0 ), 1.0, 0.25 ),
      mix( clamp( bakedSky / uThere.y, 0.0, 1.0 ), 1.0, 0.15 ) ), seen, dull );
  }
  radiance += seen${dim};
}`;

const TILES = /* glsl */ `{
  vec2 tile = floor( vMapUv * 4.0 );
  diffuseColor.rgb *= 0.94 + 0.12 * fract( sin( dot( tile, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
}`;

/**
 * The lab's bench is looked at from half a metre away once somebody sits down at it, and the furniture's
 * picture is far too coarse for that: from close by its wood keeps the tones of the picture, and gets a grain
 * worked out here. It is known by where it stands: see `bench` in scripts/hall/lab.py.
 */
const WALNUT = {
  head: /* glsl */ `
    float fibre( const in vec2 p ) {
      vec2 i = floor( p ), f = fract( p );
      f *= f * ( 3.0 - 2.0 * f );
      vec4 h = fract( sin( vec4( 0.0, 127.1, 311.7, 438.8 ) + dot( i, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
      return mix( mix( h.x, h.y, f.x ), mix( h.z, h.w, f.x ), f.y );
    }`,
  main: /* glsl */ `
    #include <map_fragment>
    {
      vec3 at = ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
      float px = length( fwidth( at.xz ) ), near = 1.0 - smoothstep( 0.0016, 0.005, px );
      if ( near > 0.0 && abs( at.y - 0.8 ) < 0.002 && at.x > 2.9 && dot( normalize( vNormal ), viewMatrix[ 1 ].xyz ) > 0.9 ) {
        // long waves in the growth rings, fine lines along them, and pores
        float bend = at.x + 0.02 * fibre( at.zx * vec2( 2.3, 5.0 ) ) + 0.004 * fibre( at.zx * vec2( 9.0, 14.0 ) );
        float rings = fibre( vec2( at.z * 1.7, bend * 62.0 ) );
        float lines = fibre( vec2( at.z * 9.0, bend * 330.0 ) );
        float pores = smoothstep( 0.74, 0.9, fibre( vec2( at.z * 42.0, bend * 640.0 ) ) ) * ( 1.0 - smoothstep( 0.0007, 0.0016, px ) );
        vec3 wood = textureLod( map, vMapUv, 3.0 ).rgb * ( 0.66 + 0.42 * rings + 0.24 * lines ) * ( 1.0 - 0.45 * pores );
        diffuseColor.rgb = mix( diffuseColor.rgb, wood, near );
      }
    }`,
};

const TIN = {
  color: /* glsl */ `
    vec4 tin = texture2D( normalMap, vNormalMapUv );
    diffuseColor.rgb *= 1.0 - 0.4 * tin.b;`,
  normal: /* glsl */ `
    vec2 lean = ( tin.xy * 2.0 - 1.0 ) * normalScale;
    normal = normalize( tbn * vec3( lean, sqrt( max( 0.0, 1.0 - dot( lean, lean ) ) ) ) );`,
  // the bake saw a flat ceiling: let each slope catch more or less of the light from the counter's lamps
  light: /* glsl */ `{
      vec3 lamp = normalize( ( viewMatrix * vec4( 0.4, 1.9, 0.2, 1.0 ) ).xyz - geometryPosition );
      irradiance *= clamp( ( dot( normal, lamp ) + 0.12 ) / ( dot( nonPerturbedNormal, lamp ) + 0.12 ), 0.35, 1.9 );
    }`,
};

const PAPER = {
  head: /* glsl */ `
    uniform sampler2D tSeries;
    uniform float uRun;
    uniform float uPen;
    uniform vec2 uPaper;
    float reading( const in int i ) {
      int n = textureSize( tSeries, 0 ).x;
      return texelFetch( tSeries, ivec2( ( i % n + n ) % n, 0 ), 0 ).r;
    }
    // how much of a pixel a line covers: \`d\` metres from its middle, \`w\` metres to each side
    float ink( const in float d, const in float w ) {
      float px = fwidth( d );
      return clamp( ( w - abs( d ) ) / px + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * w / px );
    }`,
  // x across the strip and s along it, in metres from the slot the paper comes out of
  main: /* glsl */ `{
      float x = vUv.x * uPaper.x, s = vUv.y * uPaper.y;
      float across = x / uPaper.x, along = uRun - s;
      vec3 sheet = vec3( 0.6, 0.53, 0.4 );
      float edge = min( x, uPaper.x - x );
      float ruled = max( ink( ( fract( along / 0.03 + 0.5 ) - 0.5 ) * 0.03, 0.0005 ), ink( ( fract( ( across - 0.07 ) / 0.1075 + 0.5 ) - 0.5 ) * 0.1075 * uPaper.x, 0.0005 ) );
      sheet = mix( sheet, vec3( 0.3, 0.19, 0.1 ), 0.4 * ruled * step( 0.017, edge ) );
      // holes for the drive wheels down both sides
      vec2 hole = vec2( edge - 0.0085, ( fract( along / 0.015 ) - 0.5 ) * 0.015 );
      sheet *= 0.25 + 0.75 * smoothstep( 0.0022, 0.0033, length( hole ) );
      float at = along / ${number(CHART.step)}, i = floor( at ), k = at - i;
      float a = reading( int( i ) ), b = reading( int( i ) + 1 );
      float line = ( ${number(CHART.low)} + mix( a, b, k * k * ( 3.0 - 2.0 * k ) ) * ${number(CHART.wide)} ) * uPaper.x;
      float slope = ( b - a ) * 6.0 * k * ( 1.0 - k ) * ${number(CHART.wide / CHART.step)} * uPaper.x;
      sheet = mix( sheet, vec3( 0.5, 0.018, 0.012 ), ink( ( x - line ) / sqrt( 1.0 + slope * slope ), 0.0022 ) * step( uPen, s ) );
      diffuseColor.rgb = sheet;
    }`,
};

/** Gives a standard material the hall's baked light in place of the scene's lamps and sky. */
export function lightByBake(m: THREE.MeshStandardMaterial, lit: Lit, o: Options = {}) {
  m.defines = { ...m.defines };
  if (o.painted) m.defines.PAINTED = '';
  if (o.glows) m.defines.GLOWS = '';
  if (o.chart) m.defines.USE_UV = '';
  // the scene's own panorama is of the open desert: in here it is the room that is mirrored
  m.envMapIntensity = 0;
  // faces nobody can see were left out of the meshes, so the sun has to be stopped by the backs of the others
  m.shadowSide = THREE.DoubleSide;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, lit, o.chart);
    s.vertexShader = swap(s.vertexShader, '#include <common>', `#include <common>\n${VERTEX_HEAD}`);
    s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>\n${VERTEX_MAIN}`);
    s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', `#include <begin_vertex>
      if ( all( greaterThan( stands, ${MUG[0]} ) ) && all( lessThan( stands, ${MUG[1]} ) ) ) transformed = ( uMug * vec4( transformed, 1.0 ) ).xyz;`);

    let f = s.fragmentShader;
    f = swap(f, '#include <common>', `#include <common>\n${FRAGMENT_HEAD}${o.chart ? PAPER.head : ''}${o.glows ? WALNUT.head : ''}`);
    if (o.painted) {
      f = swap(f, '#include <color_fragment>', 'diffuseColor.rgb = clamp( vPaint, 0.0, 1.0 );');
      // a groove thinner than a pixel would glint in a row of dots
      f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = min( vFinish.x + 3.0 * fwidth( vPaint.g ), 1.0 );');
      f = swap(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
    }
    if (o.glows) f = swap(f, '#include <map_fragment>', WALNUT.main);
    if (o.tiles) f = swap(f, '#include <color_fragment>', TILES);
    if (o.chart) f = swap(f, '#include <color_fragment>', PAPER.main);
    if (o.tin) {
      f = swap(f, '#include <color_fragment>', TIN.color);
      f = swap(f, '#include <normal_fragment_maps>', TIN.normal);
    }
    if (o.glows) f = swap(f, '#include <emissivemap_fragment>', /* glsl */ `
      // a lit tube or bulb is a little darker toward its edges, or it would look flat
      float lens = 0.4 + 0.7 * saturate( dot( normal, normalize( vViewPosition ) ) );
      vec3 shine = mix( vec3( lens ), diffuseColor.rgb, min( vGlow.w, 1.0 ) );
      if ( vGlow.w > 2.5 ) {
        // every facet sends the light somewhere else: each has a brightness of its own, and one or two flash
        vec3 facet = ( vec4( normalize( cross( dFdx( vViewPosition ), dFdy( vViewPosition ) ) ), 0.0 ) * viewMatrix ).xyz;
        float k = 0.5 + 0.5 * sin( dot( facet, vec3( 9.1, 5.3, 7.7 ) ) + 1.3 );
        shine = vec3( 0.38 + 0.73 * k * k ) + 0.5 * smoothstep( 0.9, 1.0, k );
      } else if ( vGlow.w > 1.5 ) shine = lens * tube( ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz );
      totalEmissiveRadiance += vGlow.rgb * shine;`);

    f = swap(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\ntotalEmissiveRadiance += vTouch * uTouch * diffuseColor.rgb;');

    // the lamps, the sky's bounce and the fill are in the pictures; of the live lights only the one with a shadow counts
    let begin = THREE.ShaderChunk.lights_fragment_begin;
    begin = swap(begin, '#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '#if 0');
    begin = swap(begin, 'for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ )', 'for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ )');
    // and whatever has its back to it needs no look at the shadows
    begin = swap(begin, '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap[ i ]');
    begin = swap(begin, '#if ( NUM_HEMI_LIGHTS > 0 )', '#if 0');
    begin = swap(begin, 'vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );', `vec3 irradiance = bakedLight();${o.tin ? TIN.light : ''}`);
    f = swap(f, '#include <lights_fragment_begin>', begin);
    // the furniture's third picture also knows how deep in a corner each point is
    f = swap(f, '#include <lights_fragment_maps>', RADIANCE(m.roughnessMap ? ' * texelRoughness.r' : ''));
    // an edge that is seen from the side may throw back far more of the sun than one pixel can show
    f = swap(f, '#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( 3.0 ) );');
    s.fragmentShader = f;
  };
  const key = `hall ${Object.keys(o).join()}`;
  m.customProgramCacheKey = () => key;
  return m;
}

/** What is written on the black boards of the kitchen: paint, lit as brightly as the wall there is, and lamps that shine by themselves. */
export function makeNotice(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: map } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform vec3 uLamps;
      uniform vec3 uSky;
      varying vec2 vUv;
      void main() {
        vec4 t = texture2D( uMap, vUv );
        // of all that is on the boards only the lamps have next to no blue in them
        float lamp = ( 1.0 - smoothstep( 0.08, 0.16, t.b / max( t.r, 0.01 ) ) ) * step( 0.125, vUv.y );
        gl_FragColor = vec4( t.rgb * ( uLamps * vec3( 0.62, 0.42, 0.25 ) + uSky * 0.14 + lamp * 1.6 * uLamps ), t.a );
      }`,
    transparent: true,
    depthWrite: false,
  });
}

/** Glass: what is behind it shows through, with the room faintly on top. The panes in the windows, and the jar over the cook's head. */
export function makeGlass(mirror: Mirror) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, ...mirror },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNor;
      void main() {
        vec4 p = modelMatrix * vec4( position, 1.0 );
        vPos = p.xyz;
        vNor = mat3( modelMatrix ) * normal;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vPos;
      varying vec3 vNor;
      #include <common>
      ${MIRROR}
      void main() {
        vec3 see = normalize( vPos - cameraPosition ), n = normalize( vNor );
        if ( dot( see, n ) > 0.0 ) n = - n;
        float f = 0.04 + 0.96 * pow( 1.0 - max( 0.0, dot( - see, n ) ), 5.0 );
        // the room was photographed from close under a lamp: from the window its glare would be several times too large
        vec3 room = min( hallMirror( vPos, reflect( see, n ), 0.6, 1.0, 1.0 ), vec3( 1.0, 0.75, 0.45 ) );
        // both faces of the glass send some back
        gl_FragColor = vec4( room * min( 1.0, 2.0 * f ) + uSky * 0.004, min( 1.0, f + 0.05 ) );
      }`,
    transparent: true,
    premultipliedAlpha: true,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    depthWrite: false,
  });
}
