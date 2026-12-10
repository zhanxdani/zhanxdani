import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
import { P } from '../lib/palette';
import { powerAt } from '../lib/power';
import { MAT } from './materials';
import { Ground } from './Ground';
import { Building } from './Building';
import { AtomSign } from './AtomSign';
import { MarqueeSign } from './MarqueeSign';
import { Billboard } from './Billboard';
import { Signpost } from './Signpost';
import { MenuKiosk } from './zones/MenuKiosk';
import { ReactorOven } from './zones/ReactorOven';
import { RobotChef } from './zones/RobotChef';
import { DataLab } from './zones/DataLab';
import { TvAbout } from './zones/TvAbout';
import { DeliveryScooter } from './zones/DeliveryScooter';
import { HoloPizza } from './ambient/HoloPizza';
import { FlyingScooter, Tumbleweed, Steam, PizzaRain } from './ambient/Ambient';
import { Dust } from './Atmosphere';
import { Z } from './layout';
import { ZonePanels } from '../ui/panels/ZonePanels';

const HOT = [new THREE.Vector3(Z.menu.x, 2.9, Z.menu.z), new THREE.Vector3(Z.reactor.x, 1.25, Z.reactor.z + 0.9)];
const tmp = new THREE.Vector3();
const ENV_DARK = 0.12;
const ENV_LIT = 0.5;

/** Assembles the diorama and runs the per-frame bookkeeping (power sequence, Geiger counter). */
export function Pizzeria() {
  const camera = useThree((s) => s.camera);
  const pointer = useThree((s) => s.pointer);
  const acc = useRef(0);
  const scene = useThree((s) => s.scene);
  // a painted dusk panorama, used only for what the chrome, glass and enamel reflect
  const env = useTexture(MAT.env);
  useLayoutEffect(() => {
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.colorSpace = THREE.SRGBColorSpace;
    env.needsUpdate = true;
    scene.environment = env;
    scene.environmentRotation.set(0, Math.PI / 2, 0);
    scene.environmentIntensity = ENV_DARK;
    return () => { scene.environment = null; };
  }, [env, scene]);

  useFrame((_, dt) => {
    const s = useStore.getState();
    if (s.phase === 'entering' || s.phase === 'scene') useStore.setState({ powerT: s.powerT + Math.min(dt, 0.1) });
    // the reflections come up with the lamps: before the breaker is thrown there is only dusk to mirror
    scene.environmentIntensity = ENV_DARK + (ENV_LIT - ENV_DARK) * powerAt(s.powerT, 1.6, 0.8, s.reducedMotion);
    // Geiger: faster clicks the closer the cursor is to the reactor core or the holo pizza
    let rate = 0;
    for (const h of HOT) {
      tmp.copy(h).project(camera);
      if (tmp.z > 1) continue;
      const d = Math.hypot(tmp.x - pointer.x, (tmp.y - pointer.y) * 0.7);
      rate = Math.max(rate, 1 - Math.min(1, d / 0.45));
    }
    if (rate !== s.geiger) useStore.setState({ geiger: rate });
    acc.current += dt * (0.4 + rate * 14);
    if (acc.current > 1 && s.phase === 'scene') { acc.current = Math.random() * 0.5; if (rate > 0.05 || Math.random() < 0.08) play('geiger', 0.9 + Math.random() * 0.4); }
  });

  return (
    <group>
      {/* dusk: a warm afterglow from behind the diner, a faint violet fill from the street side */}
      <ambientLight intensity={0.36} color="#ffd2a6" />
      <hemisphereLight intensity={0.68} color="#c58a8e" groundColor="#5b3420" />
      <directionalLight position={[-10, 5, -14]} intensity={1.5} color="#ff9a5a" />
      <directionalLight position={[6, 9, 12]} intensity={0.4} color="#a99ad8" />
      <fog attach="fog" args={[P.dusk, 30, 64]} />
      <Ground />
      <Building />
      <AtomSign />
      <MarqueeSign />
      <Billboard />
      <Signpost />
      <MenuKiosk />
      <HoloPizza />
      <ReactorOven />
      <RobotChef />
      <DataLab />
      <TvAbout />
      <DeliveryScooter />
      <Steam position={[-2.2, 1.08, 0.75]} />
      <FlyingScooter />
      <Tumbleweed />
      <PizzaRain />
      <Dust />
      <ContactShadows position={[0, 0.02, 0]} opacity={0.55} scale={30} blur={2.2} far={6} frames={1} color="#1a0c08" />
      <ZonePanels />
    </group>
  );
}
