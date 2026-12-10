import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { textPlate } from '../../lib/textures';
import { products, sceneText } from '../../content';
import { useStore, allPizzasViewed } from '../../state/store';
import { Hoverable, Lamp, Label, LightPool, chrome } from '../common';
import { powerAt } from '../../lib/power';
import { TiledBox, useMat } from '../materials';
import { Z } from '../layout';
import { play } from '../../audio/sound';

const toppingColors = ['#d9453a', '#e3b23c', '#5fa893', '#f4e7c5', '#b8893f'];

const setupPizza = (t: THREE.Texture | THREE.Texture[]) => {
  for (const x of Array.isArray(t) ? t : [t]) {
    x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8;
    // crop a hair inside the crust so the dark corners of the artwork never show on the rim
    x.center.set(0.5, 0.5); x.repeat.set(0.975, 0.975);
  }
};
export const pizzaArt = (id: string) => `/art/pizza-${id}.webp`;

/** A pizza: a crust disc with a painted top. `art` is a square top-down painting of a whole pizza. */
export function Pizza({ radius = 0.26, art = pizzaArt('house') }: { radius?: number; art?: string }) {
  const top = useTexture(art, setupPizza);
  return (
    <group>
      <mesh><cylinderGeometry args={[radius, radius * 0.95, 0.05, 32]} /><meshStandardMaterial color="#c98a45" roughness={0.9} /></mesh>
      <mesh position={[0, 0.0262, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius * 0.995, 40]} />
        <meshStandardMaterial map={top} roughness={0.8} emissive="#ffffff" emissiveMap={top} emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
}

function Cloche({ product, index, x, locked }: { product: (typeof products)[number]; index: number; x: number; locked: boolean }) {
  const dome = useRef<THREE.Group>(null);
  const pizza = useRef<THREE.Group>(null);
  const spin = useRef<THREE.Group>(null);
  const tops = useRef<THREE.Group>(null);
  const selected = useStore((s) => s.selectedPizza === product.id);
  const zoneActive = useStore((s) => s.zone === 'menu');
  const reduced = useStore((s) => s.reducedMotion);
  const viewPizza = useStore((s) => s.viewPizza);
  const label = useMemo(() => textPlate(locked ? sceneText.classified : product.name, { bg: locked ? '#1a1a1a' : '#f4e7c5', fg: locked ? P.hazard : '#2a1a0c', font: 'bold 48px Righteous, sans-serif', w: 512, h: 96 }), [locked, product.name]);
  const poster = useTexture(product.art, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; });
  const backlight = useRef<THREE.MeshBasicMaterial>(null);

  useFrame(({ clock }, dt) => {
    const k = Math.min(1, dt * 4);
    const t = clock.elapsedTime;
    if (backlight.current) {
      // the lightbox: dim until the power is on, brightest for the pizza being tasted
      const p = powerAt(useStore.getState().powerT, 3 + index * 0.18, 0.7, reduced);
      const target = locked ? 0.07 : p * (selected ? 1.25 : 0.82);
      const c = backlight.current.color;
      c.setScalar(c.r + (target - c.r) * k);
    }
    if (dome.current) dome.current.position.y += ((selected ? 0.75 : 0) - dome.current.position.y) * k;
    if (pizza.current) pizza.current.position.y += ((selected ? 0.35 : 0) - pizza.current.position.y) * k;
    if (spin.current && selected && !reduced) spin.current.rotation.y += dt * 1.4;
    if (tops.current) {
      tops.current.children.forEach((c, i) => {
        const target = selected ? 0.42 + i * 0.001 : 1.6 + i * 0.3;
        c.position.y += (target - c.position.y) * Math.min(1, dt * (selected ? 2.2 + i * 0.5 : 10));
        c.rotation.y = t * 0.6 + i;
        c.visible = selected || c.position.y < 1.5;
      });
    }
  });

  const unlocked = !locked;
  return (
    <group position={[x, 1.02, 0]}>
      <Hoverable
        hid={`pizza-${product.id}`}
        disabled={!zoneActive || locked}
        onActivate={() => { play('pop', 1 + index * 0.05); viewPizza(product.id); }}
      >
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.34, 0.36, 0.04, 24]} /><meshStandardMaterial {...chrome} /></mesh>
        <group ref={pizza} position={[0, 0.06, 0]}>
          {unlocked ? (
            <>
              {/* shown on a tilted stand, the way a display pizza is, so its top faces the street */}
              <mesh position={[0, 0.05, -0.04]}><cylinderGeometry args={[0.025, 0.04, 0.12, 10]} /><meshStandardMaterial {...chrome} /></mesh>
              <group position={[0, 0.115, 0]} rotation={[0.5, 0, 0]}><group ref={spin}><Pizza art={pizzaArt(product.id)} /></group></group>
            </>
          ) : (
            <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.26, 0.26, 0.08, 24]} /><meshStandardMaterial color="#111" roughness={0.9} /></mesh>
          )}
        </group>
        <group ref={dome}>
          <mesh position={[0, 0.03, 0]}>
            <sphereGeometry args={[0.37, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#ffeed8" transmission={0.0} transparent opacity={locked ? 0.5 : 0.15} roughness={0.08} metalness={0.1} clearcoat={1} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.42, 0]}><sphereGeometry args={[0.05, 10, 10]} /><meshStandardMaterial {...chrome} /></mesh>
          {locked && (
            <mesh position={[0, 0.2, 0.37]} rotation={[0.3, 0, 0]}><planeGeometry args={[0.5, 0.1]} /><meshStandardMaterial map={label} side={THREE.DoubleSide} /></mesh>
          )}
        </group>
      </Hoverable>
      {/* toppings that rain onto the pizza when selected */}
      <group ref={tops}>
        {product.toppings.map((tp, i) => (
          <group key={tp} position={[Math.cos(i * 2.1) * 0.12, 1.6 + i * 0.3, Math.sin(i * 2.1) * 0.12]}>
            <mesh><boxGeometry args={[0.1, 0.03, 0.1]} /><meshStandardMaterial color={toppingColors[i % toppingColors.length]} /></mesh>
            <Label font="vt323" size={0.09} color={P.cream} position={[0, 0.06, 0]}>{tp}</Label>
          </group>
        ))}
      </group>
      {/* backlit poster above the cloche: the product's key art */}
      <group position={[0, 0.84, -0.46]}>
        <mesh position={[0, 0, -0.03]}><boxGeometry args={[0.68, 0.53, 0.06]} /><meshStandardMaterial color={P.brass} metalness={0.85} roughness={0.35} /></mesh>
        <mesh position={[0, 0, 0.006]}><planeGeometry args={[0.62, 0.465]} /><meshBasicMaterial ref={backlight} map={poster} color="#000000" toneMapped={false} /></mesh>
        {locked && <mesh position={[0, 0, 0.012]} rotation={[0, 0, -0.12]}><planeGeometry args={[0.5, 0.1]} /><meshBasicMaterial map={label} toneMapped={false} /></mesh>}
      </group>
      {/* name plate on the front of the counter */}
      <mesh position={[0, -0.35, 0.42]} rotation={[-0.2, 0, 0]}><planeGeometry args={[0.6, 0.11]} /><meshStandardMaterial map={label} /></mesh>
      {locked && <Lamp position={[0, 0.5, 0.2]} color={P.hazard} offset={3} intensity={0} size={0.025} light={false} />}
    </group>
  );
}

/** The outdoor vending display: each product is an "atomic pizza" under a glass cloche. */
useTexture.preload([...products.map((p) => p.art), ...products.map((p) => pizzaArt(p.id)), pizzaArt('house')]);

export function MenuKiosk() {
  const viewed = useStore((s) => s.viewedPizzas);
  const regular = products.filter((p) => !p.secret);
  const unlocked = allPizzasViewed(viewed, regular.map((p) => p.id));
  const body = useMemo(() => textPlate('ATOMIC MENU', { bg: P.tomato, fg: P.cream, font: 'bold 70px Righteous, sans-serif', w: 1024, h: 128 }), []);
  const signMat = useRef<THREE.MeshBasicMaterial>(null);
  const reduced = useStore((s) => s.reducedMotion);
  useFrame(() => {
    // the fascia is a lightbox too: dark until the breaker is thrown
    if (signMat.current) signMat.current.color.setScalar(0.22 + 0.78 * powerAt(useStore.getState().powerT, 2.8, 0.7, reduced));
  });
  const panels = useMat('mint');
  const awning = useMat('roof');
  const rail = useMat('walnut', 3, 1);
  const spacing = 0.72;
  const n = products.length;
  return (
    <group position={[Z.menu.x, 0, Z.menu.z]}>
      {/* counter body */}
      <TiledBox castShadow position={[0, 0.5, 0]} size={[n * spacing + 0.5, 1.0, 0.95]} tile={1}><meshStandardMaterial map={panels} bumpMap={panels} bumpScale={0.6} roughness={0.5} metalness={0.1} /></TiledBox>
      <mesh position={[0, 1.0, 0]}><boxGeometry args={[n * spacing + 0.6, 0.05, 1.05]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0.5, 0.48]}><boxGeometry args={[n * spacing + 0.5, 0.25, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
      {/* awning on chrome posts, lifted toward the street so the lightboxes stay in view */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (n * spacing / 2 + 0.15), 1.86, -0.4]}><cylinderGeometry args={[0.03, 0.03, 1.72, 8]} /><meshStandardMaterial {...chrome} /></mesh>
      ))}
      <TiledBox position={[0, 2.76, -0.05]} rotation={[-0.14, 0, 0]} size={[n * spacing + 0.8, 0.05, 1.4]} tile={[0.9, 1.4]}><meshStandardMaterial map={awning} bumpMap={awning} bumpScale={0.8} roughness={0.55} metalness={0.15} /></TiledBox>
      <mesh position={[0, 2.78, 0.66]}><boxGeometry args={[n * spacing + 0.8, 0.34, 0.04]} /><meshStandardMaterial color={P.tomato} roughness={0.7} /></mesh>
      <mesh position={[0, 2.78, 0.685]}><planeGeometry args={[2.6, 0.3]} /><meshBasicMaterial ref={signMat} map={body} toneMapped={false} /></mesh>
      {/* rail behind the cloches that carries the lightboxes */}
      <mesh position={[0, 1.86, -0.5]}><boxGeometry args={[n * spacing + 0.3, 0.6, 0.03]} /><meshStandardMaterial map={rail} color="#8a6a58" roughness={0.7} /></mesh>
      <Lamp position={[-1.2, 2.58, 0.3]} offset={2.9} intensity={1.2} distance={4.5} size={0.045} />
      <Lamp position={[1.2, 2.58, 0.3]} offset={3.1} intensity={1.2} distance={4.5} size={0.045} />
      <LightPool position={[0, 0.03, 1.4]} size={[6.5, 4]} strength={0.42} offset={3} />
      {products.map((p, i) => (
        <Cloche key={p.id} product={p} index={i} x={(i - (n - 1) / 2) * spacing} locked={!!p.secret && !unlocked} />
      ))}
    </group>
  );
}
