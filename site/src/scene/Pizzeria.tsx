import { lazy, useEffect, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { powerAt } from '../lib/power';
import { MAT } from './materials';
import { Ground } from './Ground';
import { Patrons } from './zones/Patrons';
import { Walker } from './walk/Walker';
import { Driver } from './drive/Driver';
import { Cat } from '../easter/Cat';
import { Ufo } from '../easter/Ufo';
import { HiddenDuck } from '../easter/Duck';
import { DeliveryGame } from './game/DeliveryGame';
import { HoloPizza } from './ambient/HoloPizza';
import { DustDevil, FlyingScooter, Tumbleweed, Steam, PizzaRain } from './ambient/Ambient';
import { Dust, LightCones } from './Atmosphere';
import { NightLife } from './ambient/NightLife';
import { CarBeams } from './zones/CarBeams';
import { Traffic } from './ambient/Traffic';
import { Birds } from './ambient/Birds';
import { Mirage } from './ambient/Mirage';
import { Daylight } from './Daylight';
import { Grounding } from './Grounding';
import { day } from './daylight';
import { SUN_AZIMUTH } from './layout';
import { ZonePanels } from '../ui/panels/ZonePanels';

/** The building brings its own models and loaders. They are fetched at once, not when the scene gets to them. */
const building = import('./Building').then((m) => ({ default: m.Building }));
building.catch(() => { /* said again to whoever draws it */ });
const Building = lazy(() => building);

/** The haze under the four pendants: three over the counter, one over the dining floor. */
const PENDANT_CONES = [
  ...[-2.5, -1.0, 0.5].map((x) => ({ apex: [x, 2.5, 0.9] as [number, number, number], height: 1.44, radius: 0.82 })),
  { apex: [2.75, 2.6, -0.35] as [number, number, number], height: 2.62, radius: 1.2 },
];

const ENV_DARK = 0.45;
const ENV_LIT = 0.6;

/** Assembles the diorama and lets the power come up. */
export function Pizzeria() {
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
  });

  return (
    <group>
      {/* the clock, and the light it gives: first, so everything below reads this frame's hour */}
      <Daylight />
      <Ground />
      <LightCones cones={PENDANT_CONES} offset={1.9} strength={0.2} />
      <Building />
      <HoloPizza />
      <Patrons />
      <Walker />
      <Driver />
      <Cat />
      <Ufo />
      <HiddenDuck />
      <DeliveryGame />
      <Steam position={[-1.3, 1.089, 0.64]} />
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
