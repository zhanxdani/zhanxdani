import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Place } from './load';

/** The atom's rings: how large they are, and how an ellipse lies that is tipped toward the street (`ring_points` in scripts/hall/facade.py). */
const ORBIT = 0.8, TALL = 0.36, DEEP = 0.93;

/** Every string of bulbs has a name, and is lit by it. */
export type Row = 'border' | 'edge0' | 'edge1' | 'edge2' | 'street' | 'bill' | 'electrons';

/** A bulb hanging from its socket: the glass lights up, the socket never does. */
function bulbShape() {
  const glass = new THREE.SphereGeometry(1, 12, 9), socket = new THREE.CylinderGeometry(0.42, 0.5, 0.9, 8, 1, false).translate(0, 1.15, 0);
  const mark = (g: THREE.BufferGeometry, v: number) => g.setAttribute('socket', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(v), 1));
  return mergeGeometries([mark(glass, 0), mark(socket, 1)])!;
}

const bulbMaterial = () => new THREE.ShaderMaterial({
  vertexShader: /* glsl */ `
    attribute float socket;
    varying vec3 vLight;
    varying vec3 vFace;
    varying vec3 vEye;
    varying float vSocket;
    void main() {
      vec4 at = modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
      vFace = mat3( modelViewMatrix ) * mat3( instanceMatrix ) * normal;
      vEye = - at.xyz;
      vLight = instanceColor;
      vSocket = socket;
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vLight;
    varying vec3 vFace;
    varying vec3 vEye;
    varying float vSocket;
    void main() {
      // the filament is in the middle: toward its edge the glass is darker
      float to = clamp( dot( normalize( vFace ), normalize( vEye ) ), 0.0, 1.0 );
      gl_FragColor = vec4( mix( vLight * ( 0.4 + 0.85 * to * to ), vec3( 0.014, 0.011, 0.009 ), vSocket ), 1.0 );
    }`,
});

/**
 * Every bare bulb out here is one mesh: those round the sign, the festoons under the edge of the roof
 * and across the yard, and the three electrons of the atom. They give no light of their own: what they
 * would throw on the walls and the ground has been baked.
 */
export function makeBulbs(place: (name: string) => Place) {
  const at: THREE.Matrix4[] = [], rows = {} as Record<Row, [from: number, count: number]>, spans: THREE.BufferGeometry[] = [];
  const row = (name: Row, spots: THREE.Vector3[], size: number, turn?: THREE.Quaternion) => {
    rows[name] = [at.length, spots.length];
    for (const p of spots) at.push(new THREE.Matrix4().compose(p, turn ?? new THREE.Quaternion(), new THREE.Vector3(size, size, size)));
  };
  const point = (p: Place, x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z).applyMatrix4(p.at);
  /** A sagging wire with bulbs on it. */
  const string = (name: Row, a: THREE.Vector3, b: THREE.Vector3, count: number, sag: number, size: number) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= 2 * sag;
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    spans.push(new THREE.TubeGeometry(curve, 24, 0.007, 4, false));
    row(name, Array.from({ length: count }, (_, i) => curve.getPoint((i + 0.5) / count).add(new THREE.Vector3(0, -size * 1.35, 0))), size);
  };

  // round the sign they stick out of the board
  const border = place('bulbs'), spots: THREE.Vector3[] = [];
  for (let i = 0; i < border.spots.length; i += 2) spots.push(point(border, border.spots[i], border.spots[i + 1]));
  row('border', spots, 0.046, new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2));

  const hooks = [0, 1, 2, 3].map((i) => point(place(`hook${i}`)));
  for (let i = 0; i < 3; i++) string(`edge${i}` as Row, hooks[i], hooks[i + 1], 10, 0.26, 0.042);
  // on to the billboard, and from its other end to the pole: so nothing hangs in front of what is written on it
  const bill = place('bill'), corner = (side: number) => point(bill, side * (bill.w / 2 + 0.075), bill.h / 2 + 0.2, -0.09);
  string('bill', hooks[3], corner(-1), 13, 0.3, 0.044);
  string('street', corner(1), point(place('wire1')), 8, 0.35, 0.044);
  row('electrons', [0, 1, 2].map(() => new THREE.Vector3()), 0.058);

  const mesh = new THREE.InstancedMesh(bulbShape(), bulbMaterial(), at.length);
  at.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.setColorAt(0, new THREE.Color(0));
  mesh.name = 'bulbs';
  mesh.matrixAutoUpdate = false;
  // the electrons never leave the atom: the sphere round all of them as they are now will do, with room for that
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const wires = new THREE.Mesh(mergeGeometries(spans)!, new THREE.MeshStandardMaterial({ color: '#15110e', roughness: 0.8 }));
  wires.name = 'wires';
  wires.matrixAutoUpdate = false;

  const atom = place('atom').at, m = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  return {
    mesh, wires, rows,
    /** Lights one bulb of a row. */
    light(name: Row, i: number, color: THREE.Color, power: number) {
      const k = rows[name][0] + i, to = mesh.instanceColor!.array as Float32Array;
      to[k * 3] = color.r * power; to[k * 3 + 1] = color.g * power; to[k * 3 + 2] = color.b * power;
    },
    /** Puts one electron on its orbit, `a` radians along. */
    fly(k: number, a: number) {
      v.set(Math.cos(a) * ORBIT, Math.sin(a) * ORBIT * TALL, -Math.sin(a) * ORBIT * DEEP).applyAxisAngle(Z, (-k * Math.PI) / 3).applyMatrix4(atom);
      mesh.setMatrixAt(rows.electrons[0] + k, m.compose(v, q, s.setScalar(0.058)));
    },
    /** Call once a frame, after all of that. */
    done() { mesh.instanceColor!.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; },
  };
}
