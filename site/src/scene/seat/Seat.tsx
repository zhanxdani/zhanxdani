import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { notOurs } from '../../experience/park';
import { useScreen } from '../../state/screen';
import { useStore } from '../../state/store';
import { DRAG, Hoverable } from '../common';
import { Touch } from '../hall/Touch';
import { setTouch } from '../hall/light';
import { Balls } from './Balls';
import { LENS, arrive, attend, head, letGo, move, press, stepBack, turn, type Place, type Thing } from './head';
import { PLACES } from './places';

const { clamp, degToRad } = THREE.MathUtils;

/** Whether the click that is under way has met something. */
let met = false;

const KEYS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, 1], KeyW: [0, 1], ArrowDown: [0, -1], KeyS: [0, -1],
};

const caster = new THREE.Raycaster(), ndc = new THREE.Vector2(), before = new THREE.Ray(), after = new THREE.Ray();

/**
 * The head by hand: the picture is dragged, or the arrow keys turn it; the wheel or a pinch looks closer. A click on nothing
 * leans back. While something is held that can be turned, it is that which the hand turns.
 */
function useHands(on: boolean, inHand?: Thing['hand']) {
  const dom = useThree((s) => s.gl.domElement), camera = useThree((s) => s.camera);
  const hand = useRef(inHand);
  useLayoutEffect(() => { hand.current = inHand; }, [inHand]);
  useEffect(() => {
    if (!on) return;
    const through = (x: number, y: number, out: THREE.Ray) => {
      caster.setFromCamera(ndc.set((x / dom.clientWidth) * 2 - 1, 1 - (y / dom.clientHeight) * 2), camera);
      return out.copy(caster.ray);
    };
    const fingers = new Map<number, [x: number, y: number]>(), held = new Set<string>();
    let gone = 0, spread = 0;
    const down = (e: PointerEvent) => { if (!fingers.size) gone = 0; fingers.set(e.pointerId, [e.clientX, e.clientY]); spread = 0; };
    const up = (e: PointerEvent) => { fingers.delete(e.pointerId); spread = 0; };
    const drag = (e: PointerEvent) => {
      const { clientWidth: w, clientHeight: h } = dom;
      if (e.pointerType === 'mouse') { head.sway.x = (e.clientX / w) * 2 - 1; head.sway.y = (e.clientY / h) * 2 - 1; }
      const last = fingers.get(e.pointerId);
      if (!last) return;
      const dx = e.clientX - last[0], dy = e.clientY - last[1];
      gone += Math.hypot(dx, dy);
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) {
        const [a, b] = [...fingers.values()], now = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (spread) head.zoom = clamp(head.zoom + (now - spread) / 260, 0, 1);
        spread = now;
        return;
      }
      if (hand.current) return hand.current.draw(through(last[0], last[1], before), through(e.clientX, e.clientY, after));
      // what is under the finger stays under it, and a little more: once round is a long way
      const k = (degToRad(head.fov) / h) * 1.25;
      turn(dx * k, dy * k);
    };
    const wheel = (e: WheelEvent) => { head.zoom = clamp(head.zoom - e.deltaY * 0.0016, 0, 1); };
    const click = (e: MouseEvent) => {
      if (e.target === dom && !met && gone <= DRAG && useStore.getState().focus) stepBack();
      met = false;
    };
    const key = (e: KeyboardEvent) => {
      if (e.type === 'keyup') held.delete(e.code);
      else if (!(e.code in KEYS) || e.metaKey || e.ctrlKey || e.altKey || notOurs(e)) return;
      else { held.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
      head.keys.x = head.keys.y = 0;
      for (const k of held) { head.keys.x += KEYS[k][0]; head.keys.y += KEYS[k][1]; }
    };
    const drop = () => { held.clear(); head.keys.x = head.keys.y = 0; };
    const own = [['pointerdown', down], ['wheel', wheel]] as const, all = [['pointermove', drag], ['pointerup', up], ['pointercancel', up], ['click', click], ['keydown', key], ['keyup', key], ['blur', drop]] as const;
    own.forEach(([on, f]) => dom.addEventListener(on, f as EventListener, { passive: true }));
    all.forEach(([on, f]) => window.addEventListener(on, f as EventListener));
    return () => {
      own.forEach(([on, f]) => dom.removeEventListener(on, f as EventListener));
      all.forEach(([on, f]) => window.removeEventListener(on, f as EventListener));
      drop();
      head.sway.x = head.sway.y = 0;
    };
  }, [on, dom, camera]);
}

/** A dot on everything that can be pressed: as large from afar as from near, and brighter under the pointer. */
function Dots({ things }: { things: Thing[] }) {
  const ref = useRef<THREE.Points>(null);
  const { geometry, material } = useMemo(() => ({
    geometry: new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute(things.flatMap((t) => t.dot), 3))
      .setAttribute('place', new THREE.Float32BufferAttribute(things.map((_, i) => i), 1)),
    material: new THREE.ShaderMaterial({
      uniforms: { uOn: { value: -1 }, uShow: { value: 0 }, uPixel: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float place;
        uniform float uOn, uPixel;
        varying float vOn;
        void main() {
          vOn = 1.0 - step( 0.5, abs( place - uOn ) );
          gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
          gl_PointSize = uPixel * mix( 22.0, 30.0, vOn );
        }`,
      fragmentShader: /* glsl */ `
        uniform float uShow;
        varying float vOn;
        void main() {
          float r = length( gl_PointCoord - 0.5 ) * 2.0, px = fwidth( r );
          // a lit bead in a dark ring: it is to be seen on white paper as well as on a dark case
          float bead = 1.0 - smoothstep( 0.44 - px, 0.44 + px, r ), ring = 1.0 - smoothstep( 0.72, 1.0, r );
          gl_FragColor = vec4( mix( vec3( 0.05, 0.02, 0.005 ), vec3( 1.0, 0.5, 0.13 ) * ( 1.3 + 1.2 * vOn ), bead ), max( bead, 0.62 * ring ) * uShow );
        }`,
      transparent: true,
      depthWrite: false,
    }),
  }), [things]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ gl }, dt) => {
    const s = useStore.getState(), { uOn, uShow, uPixel } = material.uniforms;
    uOn.value = things.findIndex((t) => s.hovered === `thing-${t.id}`);
    uShow.value += ((s.focus ? 0 : 1) - uShow.value) * Math.min(1, dt * 7);
    uPixel.value = gl.getPixelRatio();
    ref.current!.visible = uShow.value > 0.01;
  });
  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}

/** Round what each thing under the pointer lights up, by its name in the scene. */
const ROUND = new Map([
  ['seat-datalab', new THREE.Box3(new THREE.Vector3(2.33, 0.004, -1.68), new THREE.Vector3(2.97, 0.93, -1.05))],
  ['seat-menu', new THREE.Box3(new THREE.Vector3(2, 0.01, 3.96), new THREE.Vector3(9, 0.995, 4.3))],
  ...Object.values(PLACES).flatMap((p) => p.things.map((t): [string, THREE.Box3] => {
    const box = new THREE.Box3(), one = new THREE.Box3();
    for (const [at, size] of t.boxes) box.union(one.setFromCenterAndSize(new THREE.Vector3(...at), new THREE.Vector3(...size)));
    return [`thing-${t.id}`, box];
  })),
]);

const spot = new THREE.Vector3();

/**
 * First person: from the chair in front of the lab's computer, or at the counter of the stand with the pizzas, the visitor
 * looks round with their own eyes, and everything within reach can be pressed. Takes the camera when a place is taken and
 * gives it back to experience/CameraRig.tsx.
 */
export function Seat() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const place = useStore((s) => (s.seat && s.zone ? PLACES[s.zone] : undefined));
  const focus = useStore((s) => s.focus);
  const thing = place?.things.find((t) => t.id === focus);
  const was = useRef<{ place?: Place; thing?: Thing }>({});
  const light = useRef({ on: 0, box: new THREE.Box3() });

  useHands(!!place, thing?.hand);
  useLayoutEffect(() => {
    const last = was.current;
    was.current = { place, thing };
    if (!place) return;
    if (place !== last.place) arrive(place, camera);
    if (thing || last.thing) attend(thing, place === last.place ? last.thing : undefined);
  }, [place, thing, camera]);

  useFrame(({ size }, delta) => {
    const s = useStore.getState(), dt = Math.min(delta, 0.1), l = light.current;
    const under = s.hovered && s.hovered !== `thing-${s.focus}` ? ROUND.get(s.hovered) : undefined;
    if (under) l.box.copy(under);
    l.on += ((under ? 1 : 0) - l.on) * Math.min(1, dt * 11);
    setTouch(l.box, l.on);

    if (!place) return letGo(dt, camera, useScreen.getState().upright ? LENS.tall : LENS.wide);
    move(dt, camera, size, thing);
    // the name of what is under the pointer hangs over its dot
    const { tag } = head, named = tag && place.things.find((t) => s.hovered === `thing-${t.id}`);
    if (named) {
      spot.set(...named.dot).project(camera);
      tag.style.transform = `translate(${((spot.x + 1) / 2) * size.width}px, ${((1 - spot.y) / 2) * size.height}px)`;
    }
  });

  return (
    <>
      {place?.things.map((t) => (
        <Hoverable
          key={t.id}
          hid={`thing-${t.id}`}
          seated
          onActivate={(e) => { met = true; press(t, e.ray); }}
          onPointerMove={t.over && ((e) => { if (useStore.getState().focus === t.id) t.over!(e.ray); })}
        >
          {((t === thing && t.held) || t.boxes).map(([at, size], i) => <Touch key={i} at={at} size={size} />)}
        </Hoverable>
      ))}
      {place && <Dots things={place.things} />}
      <Balls />
    </>
  );
}
