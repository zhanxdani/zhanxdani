import * as THREE from 'three';
import { person } from '../../content';
import { t } from '../../lang';
import { P } from '../../lib/palette';
import { textPlate } from '../../lib/textures';
import { clearGlass } from './glass';
import { outdoors, paintNumber, type Baked } from './light';
import type { Place } from './load';

type Loose = { shape: THREE.BufferGeometry; lies: THREE.Matrix4; stands: THREE.Matrix4 };

/** Half the way between the axles, half the track, and how high the hubs are. */
const AXLE = 1.38, TRACK = 0.7, HUB = 0.33;
/** The carton on the bonnet: its middle, and the paints of the cardboard and of what is in it. */
const CARTON = { x: 1.32, y: 0.955, paints: ['kraft', 'stone2', 'mustard', 'red'].map(paintNumber) };

/**
 * The light was baked with the carton shut, so it is dark in there. Whatever looks toward the middle of it
 * is only seen once the lid is up: it takes the light of the place where the lid lay. The bonnet under it looks
 * that way too, and is left alone.
 */
function daylightInside(shape: THREE.BufferGeometry, lies: THREE.Matrix4, middle: THREE.Vector3, [u, v]: number[]) {
  const at = shape.getAttribute('position'), looks = shape.getAttribute('normal'), baked = shape.getAttribute('baked'), part = shape.getAttribute('part');
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    if (!CARTON.paints.includes(Math.round(part.getX(i) * 64))) continue;
    p.fromBufferAttribute(at, i).applyMatrix4(lies).sub(middle);
    if (Math.abs(p.x) > 0.256 || Math.abs(p.z) > 0.256 || Math.abs(p.y) > 0.06) continue;
    n.fromBufferAttribute(looks, i).transformDirection(lies);
    if (n.dot(p) < 0) baked.setXY(i, u, v);
  }
}

/** What is not touched by the pointer: these meshes are large, and a few boxes stand in for them. */
const untouched = () => {};

/** The convertible, in its own frame: its nose along x, the ground at 0. */
export function makeCar(loose: (name: string) => Loose, place: (name: string) => Place, baked: Baked, lettering: { shape: THREE.BufferGeometry; ink: (o: { away: { value: THREE.Vector4 } }) => THREE.Material }) {
  const away = { value: new THREE.Vector4() };
  const paint = () => outdoors(new THREE.MeshStandardMaterial(), baked, { loose: true, away });
  const body = loose('car'), glass = loose('car_glass'), lid = loose('car_lid'), wheel = loose('car_wheel');
  const own = body.stands.clone().invert(), hung = own.clone().multiply(lid.stands), top = place('lid').lit;
  daylightInside(body.shape, body.lies, new THREE.Vector3(CARTON.x, 0.97, 0), top);
  daylightInside(lid.shape, hung.clone().multiply(lid.lies), new THREE.Vector3(CARTON.x, 0.97, 0), top);
  const mesh = (name: string, shape: THREE.BufferGeometry, material: THREE.Material, lies: THREE.Matrix4) => {
    const m = new THREE.Mesh(shape, material);
    m.name = name;
    m.matrixAutoUpdate = false;
    m.matrix.copy(lies);
    m.raycast = untouched;
    return m;
  };
  const skin = mesh('car', body.shape, paint(), body.lies);
  const pane = mesh('windscreen', glass.shape, clearGlass({ color: '#cfe9e2', veil: 0.1 }), glass.lies);
  pane.renderOrder = 2;

  // the lid turns on its edge toward the windscreen; what is written on it was laid out where the car is parked
  const hinge = new THREE.Group();
  hinge.applyMatrix4(hung);
  hinge.add(mesh('lid', lid.shape, skin.material as THREE.Material, lid.lies), mesh('lid lettering', lettering.shape, lettering.ink({ away }), lid.stands.clone().invert()));

  const wheels = new THREE.InstancedMesh(wheel.shape, paint(), 4);
  wheels.name = 'wheels';
  wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  wheels.raycast = untouched;
  wheels.frustumCulled = false;

  const pass = new THREE.PlaneGeometry(0.44, 0.2475), n = pass.attributes.position.count;
  pass.setAttribute('baked', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => top[i % 2])), 2));
  const print = textPlate(`${t('ACCESS PASS', 'ПРОПУСК')}\n${person.name}\n${person.title}`, { bg: P.cream, fg: '#2a1a0c', font: 'bold 34px VT323, monospace', w: 512, h: 288, border: P.teal });
  const card = new THREE.Mesh(pass, outdoors(new THREE.MeshStandardMaterial({ map: print, side: THREE.DoubleSide, roughness: 0.8 }), baked, { picture: true, away }));
  card.name = 'access pass';
  card.raycast = untouched;
  card.visible = false;

  const group = new THREE.Group();
  group.name = 'convertible';
  group.add(skin, pane, hinge, wheels, card);

  const m = new THREE.Matrix4(), turn = new THREE.Matrix4(), half = new THREE.Matrix4().makeRotationY(Math.PI), last = new THREE.Vector2(NaN, NaN);
  return {
    group, away,
    /** Turns the wheels: `spin` is how far they have rolled, `steer` how far the front pair is turned. */
    roll(spin: number, steer: number) {
      if (last.x === spin && last.y === steer) return;
      last.set(spin, steer);
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([front, side], i) => {
        m.makeTranslation(front * AXLE, HUB, side * TRACK);
        if (front > 0) m.multiply(turn.makeRotationY(steer));
        m.multiply(turn.makeRotationZ(-spin));
        if (side < 0) m.multiply(half);
        wheels.setMatrixAt(i, m.multiply(wheel.lies));
      });
      wheels.instanceMatrix.needsUpdate = true;
    },
    /** Opens the carton on the bonnet, from 0 to 1, and lets the card rise out of it. */
    open(lidUp: number, cardUp: number, shown: boolean) {
      hinge.rotation.z = lidUp * 2.0;
      card.visible = shown;
      card.position.set(CARTON.x, CARTON.y + 0.1 + cardUp * 0.55, 0);
      card.rotation.set(0, Math.PI / 2, 0);
      card.rotateX(-0.3 + cardUp * 0.1);
    },
  };
}
