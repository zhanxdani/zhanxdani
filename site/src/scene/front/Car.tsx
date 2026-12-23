import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { play } from '../../audio/sound';
import { useStore } from '../../state/store';
import { Hoverable } from '../common';
import { AtTheWheel } from '../drive/AtTheWheel';
import { HOME, atHome, car } from '../drive/drive';
import { Touch } from '../hall/Touch';
import { blob } from '../walk/Walker';
import { walker } from '../walk/walk';
import { repaint } from './light';
import type { FrontParts } from './load';

const RED = new THREE.Color('#b3201a'), GOLD = new THREE.Color('#d9a326');

/**
 * The delivery car. The pizza box on its bonnet pops open to show a contact pass; in walk mode it can be
 * driven (scene/drive), and this draws it wherever the driving has left it.
 */
export function Car({ front }: { front: FrontParts }) {
  const active = useStore((s) => s.zone === 'delivery');
  const driving = useStore((s) => s.driving);
  const gold = useStore((s) => s.goldCar);
  const mobile = useStore((s) => s.mobile);
  const setZone = useStore((s) => s.setZone);
  const root = useRef<THREE.Group>(null), shade = useRef<THREE.Mesh>(null);
  const off = useRef(false), since = useRef(0), light = useMemo(() => new THREE.Color(), []);
  const soft = useMemo(() => (mobile ? blob() : null), [mobile]);
  const { convertible } = front;

  // house red; or, for a regular with five secrets on the card, gold
  useEffect(() => { if (gold) repaint('carpaint', GOLD, 0.24, 0.85); else repaint('carpaint', RED, 0.22, 0); }, [gold]);

  useFrame((_, dt) => {
    const g = root.current;
    if (g) {
      g.position.set(car.x, car.y + car.lift, car.z);
      g.rotation.set(car.roll, car.heading, car.pitch, 'YZX');
      convertible.roll(car.spin, car.steer);
      // what was baked on it is the light of its parking spot: as it drives off, that of wherever it is takes over
      const gone = Math.max(Math.hypot(car.x - HOME.x, car.z - HOME.z) / 2.5, Math.abs(car.heading - HOME.heading) / 0.7);
      front.lightAt(car.x, car.z, light).multiplyScalar(0.8);
      convertible.away.value.set(light.r, light.g, light.b, THREE.MathUtils.smoothstep(gone, 0, 1));
      // on a phone the sun's shadow is drawn once: away from its spot the car gets a painted one
      const out = mobile && (driving || !atHome());
      if (out !== off.current) { off.current = out; g.userData.noCast = out; walker.remark = true; }
      if (shade.current) {
        shade.current.visible = out;
        shade.current.position.set(car.x, car.y + 0.03, car.z);
        shade.current.rotation.set(-Math.PI / 2, 0, car.heading);
      }
    }
    since.current = active ? since.current + dt : 0;
    const lid = active ? Math.min(1, since.current / 0.8) : 0, rise = THREE.MathUtils.clamp((since.current - 0.6) / 0.8, 0, 1);
    convertible.open(1 - (1 - lid) ** 3, 1 - (1 - rise) ** 3, active);
  });

  return (
    <>
      <group ref={root} position={[HOME.x, 0, HOME.z]} rotation={[0, HOME.heading, 0]}>
        <Hoverable hid="delivery" glow={0.14} onActivate={() => { play('whoosh', 1.4); setZone('delivery'); }} disabled={active || driving}>
          <primitive object={convertible.group} />
          <Touch at={[0, 0.6, 0]} size={[4.5, 0.75, 1.75]} />
          <Touch at={[0.2, 1.12, 0]} size={[1.5, 0.6, 1.5]} />
          {driving && <AtTheWheel />}
        </Hoverable>
      </group>
      {soft && (
        <mesh ref={shade} visible={false} renderOrder={2}>
          <planeGeometry args={[5.6, 2.6]} />
          <meshBasicMaterial map={soft} color="#2a120a" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
    </>
  );
}
