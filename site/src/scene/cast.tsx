import { useLayoutEffect, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { atOnce, inTurn, type Work } from '../lib/calm';
import { useStore } from '../state/store';
import { lightAll } from './hall/live';
import { swap } from './shader';

/** What a surface can be woven of or worked like, by its number in the shader. */
const WEAVES = ['plain', 'cloth', 'fur', 'bone', 'peel', 'hammer', 'quilt'] as const;
export type Weave = (typeof WEAVES)[number];

/** Boxes lose their sharp edges: a unit cube puffed up to a ball, and pulled apart again to the size of the box. */
function rounded(w: number, h: number, d: number) {
  const least = Math.min(w, h, d), r = least * 0.42, n = least > 0.1 ? 5 : 3, half = 0.5 / n;
  const g = new THREE.BoxGeometry(1, 1, 1, n, n, n), pos = g.attributes.position, nor = g.attributes.normal;
  const v = new THREE.Vector3(), way = new THREE.Vector3(), inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    way.set(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z));
    v.addScaledVector(way, -half).normalize();
    nor.setXYZ(i, v.x, v.y, v.z);
    pos.setXYZ(i, way.x * inner.x + v.x * r, way.y * inner.y + v.y * r, way.z * inner.z + v.z * r);
  }
  return g;
}

/** How rough a surface looks: under a clear lacquer it is the lacquer that counts. */
const gloss = (m: THREE.MeshStandardMaterial) => ((m as THREE.MeshPhysicalMaterial).clearcoat ? Math.min(m.roughness, (m as THREE.MeshPhysicalMaterial).clearcoatRoughness + 0.05) : m.roughness);

type Far = (x: number, y: number, z: number) => number;
/** How far a point is from a primitive, in that primitive's own frame; null for what is too flat to shade anything. */
function distance(g: THREE.BufferGeometry): Far | null {
  const p = (g as unknown as { parameters?: Record<string, number> }).parameters ?? {};
  const outside = (a: number, b: number) => Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
  switch (g.type) {
    case 'SphereGeometry': return (x, y, z) => Math.hypot(x, y, z) - p.radius;
    case 'CapsuleGeometry': return (x, y, z) => Math.hypot(x, y - THREE.MathUtils.clamp(y, -p.height / 2, p.height / 2), z) - p.radius;
    case 'TorusGeometry': return (x, y, z) => Math.hypot(Math.hypot(x, y) - p.radius, z) - p.tube;
    case 'BoxGeometry': return (x, y, z) => outside(Math.max(Math.abs(x) - p.width / 2, Math.abs(z) - p.depth / 2), Math.abs(y) - p.height / 2);
    case 'ConeGeometry': return (x, y, z) => outside(Math.hypot(x, z) - p.radius * (0.5 - y / p.height), Math.abs(y) - p.height / 2);
    case 'CylinderGeometry': return (x, y, z) => outside(Math.hypot(x, z) - THREE.MathUtils.lerp(p.radiusBottom, p.radiusTop, y / p.height + 0.5), Math.abs(y) - p.height / 2);
    default: return null;
  }
}

/** How far from a surface it is asked what else is near, and how much each answer counts. */
const REACH: [number, number][] = [[0.02, 0.3], [0.055, 0.4], [0.14, 0.3]];
const lum = (c: THREE.Color) => c.r * 0.21 + c.g * 0.72 + c.b * 0.07;

/** Everything that moves together, as one shape: where it is, its colour, and its finish (rough, metal, how much it shines by itself, weave). */
function* pour(parts: THREE.Mesh[], joint: THREE.Object3D): Work<THREE.BufferGeometry> {
  const home = joint.matrixWorld.clone().invert(), corner = new THREE.Vector3(), nor = new THREE.Vector3(), at = new THREE.Vector3(), size = new THREE.Vector3();
  const pieces = parts.map((m) => {
    const lies = home.clone().multiply(m.matrixWorld), p = (m.geometry as THREE.BoxGeometry).parameters;
    const s = size.setFromMatrixScale(lies);
    return {
      lies, turn: new THREE.Matrix3().getNormalMatrix(lies), back: lies.clone().invert(), small: Math.min(s.x, s.y, s.z), far: distance(m.geometry),
      shape: m.geometry.type === 'BoxGeometry' ? rounded(p.width, p.height, p.depth) : m.geometry, look: m.material as THREE.MeshStandardMaterial,
    };
  });
  const position: number[] = [], normal: number[] = [], color: number[] = [], finish: number[] = [], index: number[] = [];
  for (const { lies, turn, shape, look } of pieces) {
    yield;
    const from = position.length / 3, pos = shape.attributes.position, face = shape.attributes.normal;
    const glow = (look.emissiveIntensity * lum(look.emissive)) / Math.max(lum(look.color), 0.02), weave = Math.max(0, WEAVES.indexOf(look.userData.weave));
    for (let i = 0; i < pos.count; i++) {
      corner.fromBufferAttribute(pos, i).applyMatrix4(lies);
      nor.fromBufferAttribute(face, i).applyNormalMatrix(turn);
      let open = 1;
      for (const [h, much] of REACH) {
        let near = h;
        for (const q of pieces) if (q.far) { at.copy(corner).addScaledVector(nor, h).applyMatrix4(q.back); near = Math.min(near, q.far(at.x, at.y, at.z) * q.small); }
        open -= much * Math.min(1, (h - near) / h);
      }
      const shade = glow > 0.2 ? 1 : 0.3 + 0.7 * Math.max(0, open);
      position.push(corner.x, corner.y, corner.z);
      normal.push(nor.x, nor.y, nor.z);
      color.push(look.color.r * shade, look.color.g * shade, look.color.b * shade);
      finish.push(gloss(look), look.metalness, glow, weave);
    }
    const order = shape.index;
    for (let i = 0; i < (order ? order.count : pos.count); i++) index.push(from + (order ? order.getX(i) : i));
    if (shape.type === 'BoxGeometry') shape.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('finish', new THREE.Float32BufferAttribute(finish, 4));
  g.setIndex(index);
  return g;
}

const NOISE = /* glsl */ `
varying vec3 vAt;
varying vec4 vFinish;
float castHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float castNoise( vec3 x ) {
  vec3 i = floor( x ), f = fract( x );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( castHash( i ), castHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( castHash( i + vec3( 0, 1, 0 ) ), castHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
    mix( mix( castHash( i + vec3( 0, 0, 1 ) ), castHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( castHash( i + vec3( 0, 1, 1 ) ), castHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}`;

/** The weave: how the surface rises and falls, in metres, and where it is lighter or darker. */
const WEAVE = /* glsl */ `{
  float high = 0.0, tone = 0.0, fuzz = 0.0, near = 1.0 - smoothstep( 0.0015, 0.009, length( fwidth( vAt ) ) );
  int weave = int( vFinish.w + 0.5 );
  if ( weave == 1 ) {
    // cloth falls in folds, and has a thread that shows from close by
    high = 0.011 * castNoise( vAt * vec3( 11.0, 5.0, 11.0 ) ) + 0.0035 * castNoise( vAt * vec3( 34.0, 15.0, 34.0 ) );
    tone = near * 0.35 * ( castNoise( vAt * vec3( 420.0, 260.0, 420.0 ) ) - 0.5 );
    fuzz = 0.5;
  } else if ( weave == 2 ) {
    float hair = castNoise( vAt * vec3( 105.0, 24.0, 105.0 ) ), tuft = castNoise( vAt * vec3( 40.0, 13.0, 40.0 ) + 5.0 );
    high = near * 0.004 * hair + 0.007 * tuft;
    tone = near * 0.6 * ( hair - 0.5 ) + 0.3 * ( tuft - 0.5 );
    fuzz = 0.9;
  } else if ( weave == 3 ) {
    tone = 0.22 * ( castNoise( vAt * 26.0 ) - 0.6 ) - 0.25 * smoothstep( 0.72, 0.9, castNoise( vAt * vec3( 60.0, 22.0, 60.0 ) + 7.0 ) );
  } else if ( weave == 4 ) {
    tone = - 0.7 * smoothstep( 0.84, 0.9, castNoise( vAt * vec3( 38.0, 19.0, 38.0 ) ) ) - 0.14 * castNoise( vAt * vec3( 90.0, 5.0, 90.0 ) );
  } else if ( weave == 5 ) {
    high = 0.0022 * castNoise( vAt * 55.0 );
  } else if ( weave == 6 ) {
    // padded squares, sewn through
    vec3 way = abs( cross( dFdx( vAt ), dFdy( vAt ) ) );
    vec2 pad = abs( fract( ( way.x > max( way.y, way.z ) ? vAt.zy : way.y > way.z ? vAt.xz : vAt.xy ) * 15.0 ) - 0.5 ) * 2.0;
    float seam = max( pad.x, pad.y );
    high = 0.012 * sqrt( max( 0.0, 1.0 - seam * seam ) ) + 0.003 * castNoise( vAt * 48.0 );
    tone = - 0.45 * smoothstep( 0.86, 1.0, seam );
  }
  if ( high > 0.0 ) {
    vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition ), rx = cross( py, normal ), ry = cross( normal, px );
    float det = dot( px, rx );
    vec3 bent = abs( det ) * normal - sign( det ) * ( dFdx( high ) * rx + dFdy( high ) * ry );
    // (at its very edge a surface may have no such direction)
    if ( dot( bent, bent ) > 0.0 ) normal = normalize( bent );
  }
  float edge = 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) );
  diffuseColor.rgb *= max( 0.0, 1.0 + tone ) * ( 1.0 + fuzz * edge * edge * edge );
}`;

/** The one material of a figure: what differs from place to place is written in the shape. */
function finish() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = swap(s.vertexShader, '#include <common>', '#include <common>\nattribute vec4 finish;\nvarying vec3 vAt;\nvarying vec4 vFinish;');
    s.vertexShader = swap(s.vertexShader, '#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;\nvFinish = finish;');
    s.fragmentShader = swap(s.fragmentShader, '#include <common>', `#include <common>${NOISE}`);
    s.fragmentShader = swap(s.fragmentShader, '#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nroughnessFactor *= vFinish.x;\nmetalnessFactor *= vFinish.y;');
    s.fragmentShader = swap(s.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${WEAVE}`);
    s.fragmentShader = swap(s.fragmentShader, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFinish.z;');
  };
  m.customProgramCacheKey = () => 'cast';
  return m;
}

/**
 * Figures are written down as many small primitives, each in a colour of its own: easy to read, and dear to draw.
 * Here whatever moves together (a group with `userData={{ joint: true }}`, and the rest) is poured into one piece,
 * with its colours, its gloss and its weave written into the corners. On the way boxes get soft edges, and what is
 * tucked in under something else is darkened. The parts stay where they are, unseen, so that a pointer still finds
 * them. A part with a picture on it, or one to look through, is left as it is, and so is one that has a life of its
 * own (`userData={{ apart: true }}`). `look` has to change whenever the parts do; `lamps` lets the light of the hall
 * fall on it.
 */
export function Cast({ children, look = '', lamps = true }: { children: ReactNode; look?: string; lamps?: boolean }) {
  const root = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    const g = root.current!, joints = new Map<THREE.Object3D, THREE.Mesh[]>(), material = finish(), made: THREE.Mesh[] = [];
    let gone = false;
    g.updateWorldMatrix(true, true);
    g.traverse((o) => {
      const m = o as THREE.Mesh, mat = m.material as THREE.MeshStandardMaterial;
      if (!m.isMesh || !mat.isMeshStandardMaterial || mat.map || mat.transparent || m.userData.apart) return;
      let joint: THREE.Object3D = m.parent!;
      while (joint !== g && !joint.userData.joint) joint = joint.parent!;
      joints.set(joint, [...(joints.get(joint) ?? []), m]);
    });
    const work = function* (): Work {
      for (const [joint, parts] of joints) {
        const one = new THREE.Mesh(yield* pour(parts, joint), material);
        if (gone) { one.geometry.dispose(); return; }
        one.name = 'cast';
        one.receiveShadow = true;
        one.raycast = () => {};
        parts.forEach((m) => { m.visible = false; });
        joint.add(one);
        made.push(one);
      }
      if (lamps) lightAll(g);
    };
    // as long as the scene has not been drawn there is time
    if (useStore.getState().built) atOnce(work()); else inTurn(work());
    return () => { gone = true; made.forEach((m) => { m.removeFromParent(); m.geometry.dispose(); }); material.dispose(); };
  }, [look, lamps]);
  return <group ref={root}>{children}</group>;
}
