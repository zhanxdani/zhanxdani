import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { P } from '../lib/palette';
import { useStore } from '../state/store';
import { MAT, useMat } from './materials';
import { APRON, LOT_R, ROAD, WORLD_R, fbm, groundY, isPaved, rng, roadPoint } from './terrain';

const UP = new THREE.Vector3(0, 1, 0);

/** Fills an instanced mesh from a list of matrices, once. */
function useInstances(matrices: THREE.Matrix4[]) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = ref.current;
    if (!im) return;
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
  }, [matrices]);
  return ref;
}

const place = (x: number, y: number, z: number, s: number | [number, number, number], ry = 0, rx = 0, rz = 0) => {
  const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
};

/**
 * The desert floor: one ring of sand from under the lot's rim out past the painted sky.
 * Its heights come from `groundY`, so drifts lap over the lot and dunes build with distance.
 */
function Sand() {
  const sand = useMat('sand', 1, 1);
  const geo = useMemo(() => {
    const NR = 38, NA = 132, r0 = 13.2;
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
    const n = new THREE.Vector3();
    for (let i = 0; i <= NR; i++) {
      // rings packed tight at the lot's rim, where the sand's edge has to read
      const r = r0 + (WORLD_R - r0) * Math.pow(i / NR, 1.6);
      for (let j = 0; j <= NA; j++) {
        const a = (j / NA) * Math.PI * 2;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        const y = groundY(x, z);
        pos.push(x, y, z);
        uv.push(x / 4.65, z / 4.65);
        const e = 0.35;
        n.set(groundY(x - e, z) - groundY(x + e, z), 2 * e, groundY(x, z - e) - groundY(x, z + e)).normalize();
        nor.push(n.x, n.y, n.z);
        // crests catch a little more light than the hollows, and the sand is patchy
        const shade = 0.8 + 0.16 * Math.min(1, Math.max(0, y / 1.6)) + 0.14 * fbm(x / 6 + 70, z / 6 + 70);
        col.push(shade, shade * 0.97, shade * 0.94);
      }
    }
    for (let i = 0; i < NR; i++) {
      for (let j = 0; j < NA; j++) {
        const a = i * (NA + 1) + j, b = a + NA + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }, []);
  return (
    <mesh geometry={geo} userData={{ noCast: true }}>
      <meshStandardMaterial map={sand} color="#b08268" vertexColors roughness={1} />
    </mesh>
  );
}

/** The two-lane blacktop and the dirt driveway that joins the lot to it. */
function Highway() {
  const length = Math.hypot(ROAD.z0 - ROAD.z1, (ROAD.z0 - ROAD.z1) * (ROAD.dx / -ROAD.dz));
  const road = useMat('road', 1, Math.round(length / (ROAD.half * 2)), false);
  const dirt = useMat('sand', APRON.length / 4.65, APRON.width / 4.65);
  const [cx, cz] = roadPoint((ROAD.z0 + ROAD.z1) / 2);
  return (
    <group>
      <mesh position={[cx, 0, cz]} rotation={[-Math.PI / 2, 0, Math.atan2(-ROAD.dx, -ROAD.dz)]}>
        <planeGeometry args={[ROAD.half * 2, length]} />
        <meshStandardMaterial map={road} bumpMap={road} bumpScale={1.2} color="#a39288" roughness={0.92} />
      </mesh>
      <mesh position={[APRON.x, 0.004, APRON.z]} rotation={[-Math.PI / 2, 0, APRON.rot]}>
        <planeGeometry args={[APRON.length, APRON.width]} />
        <meshStandardMaterial map={dirt} bumpMap={dirt} bumpScale={0.9} color="#a07864" roughness={1} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
    </group>
  );
}

/** A flat-topped sandstone butte: stacked, lumpy tiers with the strata running level around it. */
function butte(cx: number, cz: number, radius: number, height: number, seed: number) {
  const rand = rng(seed);
  const sides = 11;
  const lump = Array.from({ length: sides }, () => 0.78 + rand() * 0.44);
  // a talus skirt, a cliff, a ledge, a second cliff, then the cap
  const tiers: [number, number][] = [[0, 1.5], [0.2, 1.02], [0.52, 0.94], [0.56, 0.74], [0.93, 0.66], [1, 0.6]];
  const base = groundY(cx, cz) - 0.6;
  const ring = (k: number, j: number) => {
    const [h, f] = tiers[k];
    const a = ((j % sides) / sides) * Math.PI * 2;
    const r = radius * f * (lump[j % sides] * 0.75 + 0.25 + (rand() - 0.5) * 0.04);
    return new THREE.Vector3(cx + Math.cos(a) * r, base + h * (height + 0.6), cz + Math.sin(a) * r);
  };
  const rings = tiers.map((_, k) => Array.from({ length: sides + 1 }, (_, j) => (j === sides ? null : ring(k, j))));
  rings.forEach((r) => { r[sides] = r[0]; });
  const pos: number[] = [], uv: number[] = [];
  const tile = 7;
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, u0: number, u1: number) => {
    for (const [p, u] of [[a, u0], [b, u1], [c, u0], [c, u0], [b, u1], [d, u1]] as [THREE.Vector3, number][]) {
      pos.push(p.x, p.y, p.z);
      uv.push(u, p.y / tile);
    }
  };
  for (let k = 0; k < tiers.length - 1; k++) {
    for (let j = 0; j < sides; j++) {
      const u0 = (j / sides) * Math.round((radius * 6.3) / tile), u1 = ((j + 1) / sides) * Math.round((radius * 6.3) / tile);
      quad(rings[k][j + 1]!, rings[k][j]!, rings[k + 1][j + 1]!, rings[k + 1][j]!, u1, u0);
    }
  }
  const top = rings[tiers.length - 1];
  const mid = new THREE.Vector3(cx, base + height + 0.6, cz);
  for (let j = 0; j < sides; j++) {
    for (const p of [mid, top[j + 1]!, top[j]!]) { pos.push(p.x, p.y, p.z); uv.push(p.x / tile, p.z / tile); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Where the big rock stands that carries the radio mast. */
const MAST_ROCK = { x: 27, z: -27, r: 7, h: 6.2 };

/** The buttes on the skyline. Far enough into the haze that the low sun flattens them into warm silhouettes. */
function Buttes() {
  const strata = useMat('strata', 1, 1);
  const geo = useMemo(() => mergeGeometries([
    butte(-32, -23, 8.5, 7.6, 11),
    butte(-22.5, -41, 3.2, 10.5, 23),
    butte(-27.5, -44, 2.2, 7, 31),
    butte(MAST_ROCK.x, MAST_ROCK.z, MAST_ROCK.r, MAST_ROCK.h, 47),
    butte(9, -47, 5, 4.2, 59),
  ])!, []);
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial map={strata} bumpMap={strata} bumpScale={2} color="#b58574" roughness={1} flatShading />
    </mesh>
  );
}

/** Boulders strewn over the sand: one lumpy rock, instanced. */
function Rocks() {
  const strata = useMat('strata', 1, 1);
  const geo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // the same push for every copy of a shared corner, so the faces stay joined
      const k = 0.72 + 0.5 * fbm(v.x * 1.7 + 3, v.y * 1.7 + v.z * 2.3 + 8);
      p.setXYZ(i, v.x * k, v.y * k * 0.72, v.z * k);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const matrices = useMemo(() => {
    const rand = rng(7);
    const out: THREE.Matrix4[] = [];
    while (out.length < 26) {
      const a = rand() * Math.PI * 2, r = LOT_R + 1 + Math.pow(rand(), 1.4) * 26;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const s = 0.22 + Math.pow(rand(), 2.2) * 1.3;
      const ry = rand() * 6.3, tilt = (rand() - 0.5) * 0.5;
      // keep the street side to pebbles: nothing tall between the visitor and the diner
      if (isPaved(x, z, s) || (z > 6 && s > 0.5)) continue;
      out.push(place(x, groundY(x, z) + s * 0.18, z, [s, s * (0.7 + rand() * 0.5), s], ry, tilt));
    }
    return out;
  }, []);
  const ref = useInstances(matrices);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, matrices.length]}>
      <meshStandardMaterial map={strata} bumpMap={strata} bumpScale={1.5} color="#a87868" roughness={1} flatShading />
    </instancedMesh>
  );
}

/**
 * Sagebrush: two crossed cards per bush, instanced. Each card is built twice, once per
 * facing, with every normal pointing straight up, so a bush takes the same light from
 * all round and does not flash as the camera turns.
 */
function Scrub() {
  const tex = useTexture(MAT.scrub);
  useLayoutEffect(() => { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true; }, [tex]);
  const geo = useMemo(() => {
    const cards = [0, 1, 2, 3].map((q) => {
      const g = new THREE.PlaneGeometry(1, 1);
      g.translate(0, 0.5, 0);
      g.rotateY((q * Math.PI) / 2 + 0.4);
      return g;
    });
    const g = mergeGeometries(cards)!;
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, UP.x, UP.y, UP.z);
    return g;
  }, []);
  const matrices = useMemo(() => {
    const rand = rng(19);
    const out: THREE.Matrix4[] = [];
    while (out.length < 84) {
      const a = rand() * Math.PI * 2, r = LOT_R + 0.9 + Math.pow(rand(), 1.3) * 34;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      // bushes grow in clumps: thin them out where the noise runs low
      if (isPaved(x, z, 0.3) || fbm(x / 7 + 20, z / 7 + 20) < 0.36 + rand() * 0.2) continue;
      const s = 0.55 + rand() * 0.95;
      out.push(place(x, groundY(x, z) - 0.06, z, [s * (0.9 + rand() * 0.5), s, s], rand() * 6.3));
    }
    return out;
  }, []);
  const ref = useInstances(matrices);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, matrices.length]}>
      <meshStandardMaterial map={tex} alphaTest={0.5} color="#74775c" roughness={1} />
    </instancedMesh>
  );
}

const POLE_H = 7.2;
const POLE_Z = [26, 12, -2, -16, -30, -44, -58];

/** The telephone line that follows the highway to the horizon: instanced poles and three sagging wires. */
function PoleLine() {
  const wood = useMat('pole', 2, 6);
  const poles = useMemo(() => {
    const rand = rng(5);
    return POLE_Z.map((z) => {
      const [x, pz] = roadPoint(z, ROAD.half + 2.1);
      return { x, z: pz, y: groundY(x, pz) - 0.3, lean: (rand() - 0.5) * 0.07, yaw: Math.atan2(-ROAD.dx, -ROAD.dz) + (rand() - 0.5) * 0.12 };
    });
  }, []);
  /** A point given in a pole's own frame (across the road, up the pole), in the world. */
  const at = (p: (typeof poles)[number], across: number, up: number) =>
    new THREE.Vector3(across, up - POLE_H / 2, 0).applyEuler(new THREE.Euler(0, p.yaw, p.lean)).add(new THREE.Vector3(p.x, p.y + POLE_H / 2, p.z));
  const posts = useMemo(() => poles.map((p) => place(p.x, p.y + POLE_H / 2, p.z, 1, p.yaw, 0, p.lean)), [poles]);
  const arms = useMemo(() => poles.map((p) => { const c = at(p, 0, POLE_H - 0.55); return place(c.x, c.y, c.z, 1, p.yaw, 0, p.lean); }), [poles]);
  const wires = useMemo(() => {
    const pts: number[] = [];
    for (let i = 0; i < poles.length - 1; i++) {
      for (const side of [-0.95, 0, 0.95]) {
        const a = at(poles[i], side, POLE_H - 0.48), b = at(poles[i + 1], side, POLE_H - 0.48);
        const mid = a.clone().lerp(b, 0.5); mid.y -= 1.1;
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(10);
        for (let k = 0; k < curve.length - 1; k++) pts.push(curve[k].x, curve[k].y, curve[k].z, curve[k + 1].x, curve[k + 1].y, curve[k + 1].z);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [poles]);
  const postRef = useInstances(posts);
  const armRef = useInstances(arms);
  return (
    <group>
      <instancedMesh ref={postRef} args={[undefined, undefined, posts.length]}>
        <cylinderGeometry args={[0.1, 0.15, POLE_H, 8]} />
        <meshStandardMaterial map={wood} bumpMap={wood} bumpScale={1.5} color="#8f7f78" roughness={0.95} />
      </instancedMesh>
      <instancedMesh ref={armRef} args={[undefined, undefined, arms.length]}>
        <boxGeometry args={[2.2, 0.12, 0.12]} />
        <meshStandardMaterial color="#3d2b20" roughness={1} />
      </instancedMesh>
      <lineSegments geometry={wires}>
        <lineBasicMaterial color="#160d0c" transparent opacity={0.85} />
      </lineSegments>
    </group>
  );
}

/** A lattice radio mast on the far rock, with a red aircraft beacon that breathes rather than blinks. */
function RadioMast() {
  const beacon = useRef<THREE.MeshBasicMaterial>(null);
  const reduced = useStore((s) => s.reducedMotion);
  const red = useMemo(() => new THREE.Color(P.red), []);
  const h = 6.5;
  const base = groundY(MAST_ROCK.x, MAST_ROCK.z) + MAST_ROCK.h - 0.1;
  useFrame(({ clock }) => {
    // one slow swell every three seconds; steady when motion is reduced
    const k = reduced ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.1));
    if (beacon.current) beacon.current.color.copy(red).multiplyScalar(0.6 + 2.6 * k);
  });
  return (
    <group position={[MAST_ROCK.x - 1, base, MAST_ROCK.z + 0.5]}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.07, 0.42, h, 3, 7, true]} />
        <meshBasicMaterial color="#1b1110" wireframe />
      </mesh>
      <mesh position={[0, h + 0.12, 0]}>
        <sphereGeometry args={[0.13, 10, 8]} />
        <meshBasicMaterial ref={beacon} color={P.red} toneMapped={false} fog={false} />
      </mesh>
    </group>
  );
}

/** Everything beyond the lot: sand, highway, rock, scrub, the telephone line and the mast. */
export function Desert() {
  return (
    <group>
      <Sand />
      <Highway />
      <Buttes />
      <Rocks />
      <Scrub />
      <PoleLine />
      <RadioMast />
    </group>
  );
}
