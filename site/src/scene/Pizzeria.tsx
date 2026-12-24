import { lazy, useEffect, useLayoutEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../state/store';
import { powerAt } from '../lib/power';
import { MAT } from './materials';
import { Ground } from './Ground';
import { Building } from './Building';
import { Patrons } from './zones/Patrons';
import { NEW_CORNER } from './hall/flag';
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
import { SUN_AZIMUTH } from './layout';
import { ZonePanels } from '../ui/panels/ZonePanels';

/**
 * The rebuilt diner brings its own models and loaders, the first one its own pictures: only the one that
 * is asked for is fetched, and at once, not when the scene gets to it.
 */
const inside = NEW_CORNER ? import('./NewDiner').then((m) => ({ default: m.NewDiner })) : import('./OldDiner').then((m) => ({ default: m.OldDiner }));
inside.catch(() => { /* said again to whoever draws it */ });
const Inside = lazy(() => inside);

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
      <Building />
      <Inside />
      <HoloPizza />
      <Patrons />
      <Walker />
      <Driver />
      <Cat />
      <Ufo />
      <HiddenDuck />
      <DeliveryGame />
      <Steam position={NEW_CORNER ? [-1.3, 1.089, 0.64] : [-2.2, 1.08, 0.75]} />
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
