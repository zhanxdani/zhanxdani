import * as THREE from 'three';
import notes from './baked.json';
import { day } from '../daylight';
import { CHART } from './screens';

/**
 * The hall's light was worked out once, in Blender (scripts/hall), and painted onto its walls and
 * furniture. It comes in three pictures, put together here on every frame: what the ceiling lamps
 * give, what the corner's own lamps and screens give, and what comes in from the sky. So the breaker
 * and the hour still change the room, for the price of three texture reads and not one lamp. The sun
 * and the moon are not in the pictures: they move, so they stay live, with their shadows.
 */

/** How bright the baked lamps are next to the scene's own lights. */
const LAMPS = 1.3;
const OWN = 1.6;
/** How much of the sky's light the room takes in: the lot in front of it is sunlit and throws a good deal inside. */
const SKY = 1.6;

/** What shines, by the number each part was given in the bake: see GLOW in scripts/hall/bake.py. */
export const SLOT = { lab: 1, jukebox: 2, arch: 3, window: 4, keys: 5, tape: 9, desk: 21, strip: 22, ruby: 23, pendant: 24 } as const;
export const TAPE_LAMPS = 12;

/** The light each numbered part gives off: a colour, and in w how far it is tinted by the part's own paint. */
const glow = Array.from({ length: 32 }, () => new THREE.Vector4());

const shared = {
  uLamps: { value: 0 },
  uOwn: { value: new THREE.Vector3() },
  uSky: { value: new THREE.Vector3() },
  uGlow: { value: glow },
  /** Seconds, for what wanders by itself: the colours in the jukebox's arch. */
  uTime: { value: 0 },
  /** The room as polished things mirror it: by its lamps, and in the fourth channel by the sky alone. */
  tRoom: { value: null as THREE.Texture | null },
  /** Its coarsest level: what a wholly rough surface reads. */
  uBlur: { value: 0 },
};

const c = new THREE.Color();

/** Sets how much of each light there is this frame. Both powers run from 0 to 1; `time` stands still for those who asked for less motion. */
export function setHall(lamps: number, own: number, time: number) {
  shared.uTime.value = time;
  shared.uLamps.value = LAMPS * lamps;
  const [r, g, b] = notes['own-hue'];
  shared.uOwn.value.set(r, g, b).multiplyScalar(OWN * own);
  // the room is open to the lot: what comes in is half sky and half the ground it lit
  c.copy(day.sky).lerp(day.ground, 0.5).multiplyScalar(day.hemi * SKY);
  shared.uSky.value.set(c.r, c.g, c.b);
}

/** Lights one numbered part. `own` = 1 multiplies the light by the part's own paint, 0 leaves it as given, 2 is the jukebox's tube. */
export function setGlow(slot: number, color: THREE.Color, power: number, own = 0) {
  glow[slot].set(color.r * power, color.g * power, color.b * power, own);
}

/** Takes the photograph of the room (see mirror.ts). */
export function setMirror(room: THREE.Texture) {
  shared.tRoom.value = room;
  shared.uBlur.value = (room.mipmaps?.length ?? 1) - 1;
}

/** The three pictures of light a group of meshes shares, and how bright a full white is in each. */
export type Lit = { lamps: THREE.Texture; own: THREE.Texture; sky: THREE.Texture; top: THREE.Vector3 };
export const topOf = (group: 'room' | 'props') => new THREE.Vector3(notes[`lamps-${group}`], notes[`own-${group}`], notes[`sky-${group}`]);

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

/** Swaps one piece of a shader, and says so when three.js has changed and the piece is no longer there. */
function swap(src: string, from: string, to: string) {
  if (!src.includes(from)) throw new Error(`hall light: this three.js has no "${from.slice(0, 60)}"`);
  return src.replace(from, () => to);
}

const number = (x: number) => x.toFixed(4);

const VERTEX_HEAD = /* glsl */ `
attribute vec2 baked;
varying vec2 vBaked;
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
#ifdef PAINTED
  vPaint = paint * paint;
  vFinish = finish;
#endif
#ifdef GLOWS
  vGlow = uGlow[ int( part * 32.0 + 0.5 ) ];
#endif
`;

/** The room seen in a polished surface. Shared with the window pane, which has no other light on it. */
const MIRROR = /* glsl */ `
uniform float uLamps;
uniform vec3 uSky;
uniform float uBlur;
uniform samplerCube tRoom;

// the room as a box, and the point it was photographed from
const vec3 ROOM_MIN = vec3( -4.1, 0.0, -2.6 );
const vec3 ROOM_MAX = vec3( 4.1, 3.3, 2.9 );
const vec3 ROOM_EYE = vec3( 1.7, 1.55, 0.1 );

vec3 hallMirror( const in vec3 from, in vec3 dir, const in float mip, const in float byLamps, const in float bySky ) {
  // the edge of a thing against the wall may come out a hair behind the wall: from there it would see something else
  vec3 pos = clamp( from, ROOM_MIN + 0.002, ROOM_MAX - 0.002 );
  // the photograph was taken from one place: aim at the point of the walls that is seen from here
  vec3 far = max( ( ROOM_MAX - pos ) / dir, ( ROOM_MIN - pos ) / dir );
  dir = pos + dir * min( min( far.x, far.y ), far.z ) - ROOM_EYE;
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
uniform sampler2D tLamps;
uniform sampler2D tOwn;
uniform sampler2D tSky;
uniform vec3 uTop;
uniform vec3 uOwn;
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
      mix( clamp( bakedLamps * ${number(1 / notes['probe-lamps-mean'])}, 0.0, 1.0 ), 1.0, 0.25 ),
      mix( clamp( bakedSky * ${number(1 / notes['probe-sky-mean'])}, 0.0, 1.0 ), 1.0, 0.15 ) ), seen, dull );
  }
  radiance += seen${dim};
}`;

const TILES = /* glsl */ `{
  vec2 tile = floor( vMapUv * 4.0 );
  diffuseColor.rgb *= 0.94 + 0.12 * fract( sin( dot( tile, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
}`;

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
      sheet *= 1.0 - 0.75 * smoothstep( 0.0033, 0.0022, length( hole ) );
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
    Object.assign(s.uniforms, shared, o.chart, { tLamps: { value: lit.lamps }, tOwn: { value: lit.own }, tSky: { value: lit.sky }, uTop: { value: lit.top } });
    s.vertexShader = swap(s.vertexShader, '#include <common>', `#include <common>\n${VERTEX_HEAD}`);
    s.vertexShader = swap(s.vertexShader, '#include <uv_vertex>', `#include <uv_vertex>\n${VERTEX_MAIN}`);

    let f = s.fragmentShader;
    f = swap(f, '#include <common>', `#include <common>\n${FRAGMENT_HEAD}${o.chart ? PAPER.head : ''}`);
    if (o.painted) {
      f = swap(f, '#include <color_fragment>', 'diffuseColor.rgb = vPaint;');
      f = swap(f, '#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;');
      f = swap(f, '#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;');
    }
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
      if ( vGlow.w > 1.5 ) shine = lens * tube( ( ( vec4( - vViewPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz );
      totalEmissiveRadiance += vGlow.rgb * shine;`);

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
    s.fragmentShader = f;
  };
  const key = `hall ${Object.keys(o).join()}`;
  m.customProgramCacheKey = () => key;
  return m;
}

/** The pane in the back window: the desert shows through it, with the room faintly on top. */
export function makePane() {
  return new THREE.ShaderMaterial({
    uniforms: shared,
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
