import { lazy, useEffect, useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { play } from '../audio/sound';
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
import { Patrons } from './zones/Patrons';
import { Jukebox } from './zones/Jukebox';
import { DataLab } from './zones/DataLab';
import { NEW_CORNER } from './hall/flag';
import { TvAbout } from './zones/TvAbout';
import { DeliveryCar } from './zones/DeliveryCar';
import { Props } from './Props';
import { Walker } from './walk/Walker';
import { Driver } from './drive/Driver';
import { Cat } from '../easter/Cat';
import { Ufo } from '../easter/Ufo';
import { HiddenDuck } from '../easter/Duck';
import { DeliveryGame } from './game/DeliveryGame';
import { HoloPizza } from './ambient/HoloPizza';
import { DustDevil, FlyingScooter, Tumbleweed, Steam, PizzaRain } from './ambient/Ambient';
import { Dust } from './Atmosphere';
import { NightLife } from './ambient/NightLife';
import { CarBeams } from './zones/CarBeams';
import { Traffic } from './ambient/Traffic';
import { Birds } from './ambient/Birds';
import { Mirage } from './ambient/Mirage';
import { Daylight } from './Daylight';
import { Grounding } from './Grounding';
import { day } from './daylight';
import { SUN_AZIMUTH, Z } from './layout';
import { ZonePanels } from '../ui/panels/ZonePanels';

/** The rebuilt corner brings its own model and loaders: they are fetched only when it is asked for. */
const Hall = lazy(() => import('./hall/Hall').then((m) => ({ default: m.Hall })));

const HOT = [new THREE.Vector3(Z.menu.x, 2.9, Z.menu.z), new THREE.Vector3(Z.reactor.x, 1.25, Z.reactor.z + 0.9)];
const tmp = new THREE.Vector3();
const ENV_DARK = 0.45;
const ENV_LIT = 0.6;

/** Assembles the diorama and runs the per-frame bookkeeping (power sequence, Geiger counter). */
export function Pizzeria() {
  const camera = useThree((s) => s.camera);
  const pointer = useThree((s) => s.pointer);
  const acc = useRef(0);
  const scene = useThree((s) => s.scene);
  // a painted golden-hour panorama, used only for what the chrome, glass and enamel reflect
  const env = useTexture(MAT.env);
  // nothing in here is mounted before the last picture and model have come: this is when the lever may light up
  useEffect(() => { useStore.setState({ built: true }); }, []);
  useLayoutEffect(() => {
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.colorSpace = THREE.SRGBColorSpace;
    env.needsUpdate = true;
    scene.environment = env;
    scene.environmentRotation.set(0, SUN_AZIMUTH + Math.PI / 2, 0);
    scene.environmentIntensity = ENV_DARK;
    return () => { scene.environment = null; };
  }, [env, scene]);

  useFrame((_, dt) => {
    const s = useStore.getState();
    if (s.phase === 'entering' || s.phase === 'scene') useStore.setState({ powerT: s.powerT + Math.min(dt, 0.1) });
    // the reflections come up with the lamps: before the breaker is thrown there is only the sky to mirror
    // and they go down with the sun: at night the chrome has a dark sky to mirror, and the lamps
    scene.environmentIntensity = (ENV_DARK + (ENV_LIT - ENV_DARK) * powerAt(s.powerT, 1.6, 0.8, s.reducedMotion)) * day.env;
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
      {/* the clock, and the light it gives: first, so everything below reads this frame's hour */}
      <Daylight />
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
      <Patrons />
      {NEW_CORNER ? <Hall /> : <><Jukebox /><DataLab /></>}
      <TvAbout />
      <DeliveryCar />
      <Props />
      <Walker />
      <Driver />
      <Cat />
      <Ufo />
      <HiddenDuck />
      <DeliveryGame />
      <Steam position={[-2.2, 1.08, 0.75]} />
      <FlyingScooter />
      <Tumbleweed />
      <PizzaRain />
      <Dust />
      <NightLife />
      <CarBeams />
      <Traffic />
      <Birds />
      <Mirage />
      <DustDevil />
      <Grounding />
      <ZonePanels />
    </group>
  );
}
