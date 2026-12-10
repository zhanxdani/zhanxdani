import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useStore } from '../../state/store';
import { day } from '../daylight';
import { WIRES, wireCurve } from '../wires';
import { rng } from '../terrain';
import { traffic } from './Traffic';

/** A bird with its beak along +z: a body, a head, a beak and a tail in one small geometry. */
function birdGeometry() {
  return mergeGeometries([
    new THREE.SphereGeometry(1, 8, 6).scale(0.075, 0.085, 0.14),
    new THREE.SphereGeometry(0.052, 8, 6).translate(0, 0.07, 0.11),
    new THREE.ConeGeometry(0.018, 0.06, 5).rotateX(Math.PI / 2).translate(0, 0.065, 0.18),
    new THREE.BoxGeometry(0.07, 0.012, 0.13).rotateX(0.25).translate(0, -0.03, -0.17),
  ])!;
}
/** One wing, hinged at its root (the origin), reaching out along +x. */
function wingGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0, 0, -0.07, 0.3, 0, -0.04, 0, 0, 0.08, 0.3, 0, -0.04, 0.24, 0, 0.05], 3));
  g.computeVertexNormals();
  return g;
}

/** The span of wire the flock sits on: the one beside the lot. */
const SPAN = 1;
/** Seconds a flight takes, from the wire and back to it. */
const FLIGHT = 9;

type Bird = { perch: THREE.Vector3; yaw: number; delay: number; wide: number; high: number; out: number; ph: number };

/**
 * Birds: a row of them on the telephone wire beside the lot, which takes off when a freight
 * truck goes by (or when it has sat long enough) and comes back; and by day a few big ones
 * wheeling high over the desert. Bodies and wings are two instanced meshes, so the lot of them
 * is two draw calls. With motion reduced they stay where they are.
 */
export function Birds() {
  const mobile = useStore((s) => s.mobile);
  const reduced = useStore((s) => s.reducedMotion);
  const N = mobile ? 5 : 9, HIGH = mobile ? 2 : 3;
  const bodies = useRef<THREE.InstancedMesh>(null), wings = useRef<THREE.InstancedMesh>(null);
  const body = useMemo(() => birdGeometry(), []);
  const wing = useMemo(() => wingGeometry(), []);
  const flock = useMemo(() => {
    const rand = rng(41);
    const mid = wireCurve(SPAN, 0).getPoint(0.5);
    const birds: Bird[] = Array.from({ length: N }, (_, i) => {
      // bunched in twos and threes along two of the wires, the way they do
      const curve = wireCurve(SPAN, WIRES[i % 3 === 2 ? 0 : 2]);
      const u = 0.22 + (i / N) * 0.56 + (rand() - 0.5) * 0.05;
      const p = curve.getPoint(u), tan = curve.getTangent(u);
      return { perch: p.setY(p.y + 0.075), yaw: Math.atan2(tan.x, tan.z) + Math.PI / 2 + (rand() < 0.3 ? Math.PI : 0) + (rand() - 0.5) * 0.5, delay: rand() * 1.1, wide: 4 + rand() * 4, high: 1.6 + rand() * 2.2, out: 3 + rand() * 5, ph: rand() * 6.28 };
    });
    // the soaring ones: each on its own wide circle
    const high = Array.from({ length: HIGH }, () => ({ r: 9 + rand() * 9, y: 13 + rand() * 6, speed: 0.1 + rand() * 0.07, ph: rand() * 6.28, cx: 2 + (rand() - 0.5) * 14, cz: -12 + (rand() - 0.5) * 10 }));
    return { birds, high, mid };
  }, [N, HIGH]);
  // when the flock last took off, and when it will next do so of its own accord
  const state = useRef({ since: 1e9, next: 26 });
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), w: new THREE.Object3D(), m: new THREE.Matrix4(), p: new THREE.Vector3(), q: new THREE.Vector3() }), []);

  useFrame(({ clock }, delta) => {
    const bm = bodies.current, wm = wings.current;
    if (!bm || !wm) return;
    const dt = Math.min(delta, 0.1), t = clock.elapsedTime;
    const { o, w, m, p, q } = tmp;
    o.rotation.order = 'YXZ';
    const st = state.current;
    const lit = useStore.getState().powerT > 4;
    if (!reduced && lit) {
      st.since += dt;
      st.next -= dt;
      const scared = traffic.some((c) => c.on && c.big && Math.hypot(c.x - flock.mid.x, c.z - flock.mid.z) < 9);
      if (st.since > FLIGHT + 4 && (scared || st.next <= 0)) { st.since = 0; st.next = 38 + Math.random() * 40; }
    }
    /** Where bird `b` is `s` of the way through its flight: out over the road, round and back. */
    const flight = (b: Bird, s: number, out: THREE.Vector3) => {
      const a = s * Math.PI * 2;
      return out.set(b.perch.x + Math.sin(a) * b.wide - (1 - Math.cos(a)) * b.out * 0.5, b.perch.y + Math.sin(s * Math.PI) * b.high + Math.sin(a * 2 + b.ph) * 0.3 * Math.sin(s * Math.PI), b.perch.z - (1 - Math.cos(a)) * b.out);
    };
    const place = (i: number, flap: number, fold: number, size: number) => {
      o.scale.setScalar(size);
      o.updateMatrix();
      bm.setMatrixAt(i, o.matrix);
      for (const side of [1, -1]) {
        // a folded wing lies back along the body; an open one beats about its root
        w.position.set(side * 0.05, 0.03, 0.02);
        w.rotation.set(0, side > 0 ? fold * 1.35 : Math.PI - fold * 1.35, flap * (1 - fold));
        w.scale.setScalar(1 - fold * 0.45);
        w.updateMatrix();
        wm.setMatrixAt(i * 2 + (side > 0 ? 0 : 1), m.multiplyMatrices(o.matrix, w.matrix));
      }
    };
    flock.birds.forEach((b, i) => {
      const s = (st.since - b.delay) / FLIGHT;
      if (s > 0 && s < 1) {
        // ease away from the wire and back onto it
        const e = s * s * (3 - 2 * s);
        flight(b, e, p);
        flight(b, Math.min(1, e + 0.01), q);
        o.position.copy(p);
        o.rotation.set(0, 0, 0);
        if (q.distanceToSquared(p) > 1e-8) o.lookAt(q);
        place(i, Math.sin(t * 17 + b.ph) * 0.95, 0, 1);
      } else {
        // perched: now and then a look round, a shuffle
        const fidget = reduced ? 0 : Math.max(0, Math.sin(t * 0.37 + b.ph * 3) - 0.9) * 10;
        o.position.copy(b.perch);
        o.position.y += fidget * 0.012;
        o.rotation.set(-0.25, b.yaw + Math.sin(t * 2.1 + b.ph) * fidget * 0.4, 0);
        place(i, 0, 1, 1);
      }
    });
    // by night the soaring ones are gone
    const up = 1 - Math.min(1, day.night * 2.5);
    flock.high.forEach((h, k) => {
      const a = h.ph + (reduced ? 0 : t * h.speed);
      o.position.set(h.cx + Math.cos(a) * h.r, h.y + Math.sin(a * 0.6) * 0.8, h.cz + Math.sin(a) * h.r);
      // they bank into the turn and hardly beat their wings
      o.rotation.set(0, -a, -0.22);
      place(N + k, 0.12 + Math.sin(t * 1.3 + h.ph) * 0.06, 0, 4.2 * up);
    });
    bm.instanceMatrix.needsUpdate = true;
    wm.instanceMatrix.needsUpdate = true;
  });

  return (
    <group userData={{ noCast: true }}>
      <instancedMesh ref={bodies} args={[body, undefined, N + HIGH]} frustumCulled={false}>
        <meshStandardMaterial color="#231c1a" roughness={0.9} />
      </instancedMesh>
      <instancedMesh ref={wings} args={[wing, undefined, (N + HIGH) * 2]} frustumCulled={false}>
        <meshStandardMaterial color="#2b2320" roughness={0.9} side={THREE.DoubleSide} />
      </instancedMesh>
    </group>
  );
}
