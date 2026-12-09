import { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { textPlate } from '../../lib/textures';
import { products, sceneText } from '../../content';
import { useStore, allPizzasViewed } from '../../state/store';
import { Hoverable, Lamp, Label, chrome } from '../common';
import { Z } from '../layout';
import { play } from '../../audio/sound';

const toppingColors = ['#d9453a', '#5cff7a', '#e3b23c', '#39e1d4', '#f1e6c8'];

export function Pizza({ radius = 0.26, toppings = 6, seed = 1 }: { radius?: number; toppings?: number; seed?: number }) {
  const pts = useMemo(() => Array.from({ length: toppings }).map((_, i) => {
    const a = i * 2.39996 + seed; const r = radius * 0.72 * Math.sqrt((i + 0.5) / toppings);
    return [Math.cos(a) * r, Math.sin(a) * r, toppingColors[(i + seed) % toppingColors.length]] as [number, number, string];
  }), [toppings, radius, seed]);
  return (
    <group>
      <mesh><cylinderGeometry args={[radius, radius * 0.96, 0.05, 24]} /><meshStandardMaterial color="#e2b571" roughness={0.9} /></mesh>
      <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[radius * 0.86, radius * 0.86, 0.02, 24]} /><meshStandardMaterial color={P.tomato} roughness={0.7} /></mesh>
      <mesh position={[0, 0.045, 0]}><cylinderGeometry args={[radius * 0.8, radius * 0.8, 0.015, 24]} /><meshStandardMaterial color="#f3dc9a" roughness={0.6} /></mesh>
      {pts.map(([x, z, c], i) => (
        <mesh key={i} position={[x, 0.065, z]}><cylinderGeometry args={[radius * 0.13, radius * 0.13, 0.02, 10]} /><meshStandardMaterial color={c} roughness={0.5} emissive={c === P.reactor ? c : '#000'} emissiveIntensity={c === P.reactor ? 1.2 : 0} /></mesh>
      ))}
    </group>
  );
}

function Cloche({ product, index, x, locked }: { product: (typeof products)[number]; index: number; x: number; locked: boolean }) {
  const dome = useRef<THREE.Group>(null);
  const pizza = useRef<THREE.Group>(null);
  const tops = useRef<THREE.Group>(null);
  const selected = useStore((s) => s.selectedPizza === product.id);
  const zoneActive = useStore((s) => s.zone === 'menu');
  const reduced = useStore((s) => s.reducedMotion);
  const viewPizza = useStore((s) => s.viewPizza);
  const label = useMemo(() => textPlate(locked ? sceneText.classified : product.name, { bg: locked ? '#1a1a1a' : '#f1e6c8', fg: locked ? P.hazard : '#2a1a0c', font: 'bold 48px Righteous, sans-serif', w: 512, h: 96 }), [locked, product.name]);

  useFrame(({ clock }, dt) => {
    const k = Math.min(1, dt * 4);
    const t = clock.elapsedTime;
    if (dome.current) dome.current.position.y += ((selected ? 0.75 : 0) - dome.current.position.y) * k;
    if (pizza.current) {
      pizza.current.position.y += ((selected ? 0.35 : 0) - pizza.current.position.y) * k;
      pizza.current.rotation.y += selected && !reduced ? dt * 1.4 : 0;
    }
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
          {unlocked ? <Pizza seed={index + 1} toppings={5 + index} /> : (
            <mesh position={[0, 0.05, 0]}><cylinderGeometry args={[0.26, 0.26, 0.08, 24]} /><meshStandardMaterial color="#111" roughness={0.9} /></mesh>
          )}
        </group>
        <group ref={dome}>
          <mesh position={[0, 0.03, 0]}>
            <sphereGeometry args={[0.37, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshPhysicalMaterial color="#cfe9ff" transmission={0.0} transparent opacity={locked ? 0.55 : 0.28} roughness={0.08} metalness={0.1} clearcoat={1} side={THREE.DoubleSide} />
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
      {/* name plate on the front of the counter */}
      <mesh position={[0, -0.35, 0.42]} rotation={[-0.2, 0, 0]}><planeGeometry args={[0.6, 0.11]} /><meshStandardMaterial map={label} /></mesh>
      {locked && <Lamp position={[0, 0.5, 0.2]} color={P.hazard} offset={3} intensity={0} size={0.025} light={false} />}
    </group>
  );
}

/** The outdoor vending display: each product is an "atomic pizza" under a glass cloche. */
export function MenuKiosk() {
  const viewed = useStore((s) => s.viewedPizzas);
  const regular = products.filter((p) => !p.secret);
  const unlocked = allPizzasViewed(viewed, regular.map((p) => p.id));
  const body = useMemo(() => textPlate('ATOMIC MENU', { bg: P.tomato, fg: P.cream, font: 'bold 70px Righteous, sans-serif', w: 1024, h: 128 }), []);
  const spacing = 0.72;
  const n = products.length;
  return (
    <group position={[Z.menu.x, 0, Z.menu.z]}>
      {/* counter body */}
      <mesh castShadow position={[0, 0.5, 0]}><boxGeometry args={[n * spacing + 0.5, 1.0, 0.95]} /><meshStandardMaterial color={P.mint} roughness={0.7} /></mesh>
      <mesh position={[0, 1.0, 0]}><boxGeometry args={[n * spacing + 0.6, 0.05, 1.05]} /><meshStandardMaterial {...chrome} /></mesh>
      <mesh position={[0, 0.5, 0.48]}><boxGeometry args={[n * spacing + 0.5, 0.25, 0.02]} /><meshStandardMaterial {...chrome} /></mesh>
      {/* glass canopy on chrome posts */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (n * spacing / 2 + 0.15), 1.6, -0.4]}><cylinderGeometry args={[0.03, 0.03, 1.2, 8]} /><meshStandardMaterial {...chrome} /></mesh>
      ))}
      <mesh position={[0, 2.2, -0.1]} rotation={[0.2, 0, 0]}><boxGeometry args={[n * spacing + 0.8, 0.04, 1.3]} /><meshStandardMaterial color={P.tomato} roughness={0.7} /></mesh>
      <mesh position={[0, 2.42, 0.4]} rotation={[0.2, 0, 0]}><planeGeometry args={[2.6, 0.32]} /><meshStandardMaterial map={body} side={THREE.DoubleSide} /></mesh>
      <Lamp position={[-1.2, 2.1, 0.3]} offset={2.9} intensity={1.1} distance={3.5} size={0.04} />
      <Lamp position={[1.2, 2.1, 0.3]} offset={3.1} intensity={1.1} distance={3.5} size={0.04} />
      {products.map((p, i) => (
        <Cloche key={p.id} product={p} index={i} x={(i - (n - 1) / 2) * spacing} locked={!!p.secret && !unlocked} />
      ))}
    </group>
  );
}
