import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { P } from '../../lib/palette';
import { useStore } from '../../state/store';
import { play } from '../../audio/sound';
import { BEAM } from '../fx';
import { NEW_CORNER } from '../hall/flag';
import { Z } from '../layout';

/**
 * Where it hovers, how large it is, how far it leans toward the visitor, and where its beam comes from: over the
 * canopy, or over the boxes at the end of the rebuilt stand, whose canopy is where it used to be.
 */
const AT = NEW_CORNER ? { x: 7.4, y: 1.7, z: 3.4, size: 0.5, lean: 1.0, beam: 1.243 } : { x: Z.menu.x, y: 3.7, z: Z.menu.z - 0.1, size: 1, lean: 0, beam: 2.82 };

/** Sparks strewn over a disc, brighter round the edge. */
function strewn() {
  const at: number[] = [], color: number[] = [];
  const g = new THREE.Color(P.lampHot), y = new THREE.Color(P.lamp), r = new THREE.Color(P.tomato);
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * Math.PI * 2, far = i < 48 ? 0.62 : Math.sqrt(Math.random()) * 0.6;
    at.push(Math.cos(a) * far, (Math.random() - 0.5) * 0.04 + (far > 0.55 ? 0.03 : 0), Math.sin(a) * far);
    (far > 0.55 ? y : Math.random() < 0.18 ? r : g).toArray(color, color.length);
  }
  return { at, color };
}

/** Sparks that make out a pizza: a raised crust, a slice of pepperoni on every piece, and the cuts between the pieces left dark. */
function sliced() {
  const at: number[] = [], color: number[] = [], PIECES = 8, WIDE = Math.PI * 2 / PIECES;
  const crust = new THREE.Color('#ff9a35'), burnt = new THREE.Color('#c2551a'), cheese = new THREE.Color('#ffd27a'), red = new THREE.Color('#ff2f16');
  const put = (x: number, y: number, z: number, c: THREE.Color) => { at.push(x, y, z); c.toArray(color, color.length); };
  /** How far a spot is from the nearest cut. */
  const cut = (a: number, r: number) => { const w = a - Math.round(a / WIDE) * WIDE; return Math.abs(Math.sin(w)) * r; };
  const spots = Array.from({ length: PIECES }, (_, i) => { const a = (i + 0.5) * WIDE, r = i % 2 ? 0.3 : 0.39; return [Math.cos(a) * r, Math.sin(a) * r]; });
  for (let i = 0; i < 300; i++) {
    const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 2, r = 0.57 + Math.cos(b) * 0.045;
    if (cut(a, r) > 0.018) put(Math.cos(a) * r, 0.03 + Math.sin(b) * 0.045, Math.sin(a) * r, Math.random() < 0.25 ? burnt : crust);
  }
  for (const [x, z] of spots) for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.085 * Math.sqrt(Math.random());
    put(x + Math.cos(a) * r, 0.022, z + Math.sin(a) * r, red);
  }
  for (let i = 0; i < 520; i++) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.52, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (cut(a, r) > 0.016 && spots.every(([u, v]) => Math.hypot(x - u, z - v) > 0.1)) put(x, Math.random() * 0.012, z, cheese);
  }
  return { at, color };
}

/** Round sparks that cover some of what is behind them: by day, light that is only added to a bright desert has no colour left. */
const spark = (size: number) => new THREE.ShaderMaterial({
  uniforms: { uSize: { value: size }, uOn: { value: 0 }, uTall: { value: 1 } }, transparent: true, depthWrite: false, premultipliedAlpha: true,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: /* glsl */ `
    attribute vec3 color; uniform float uSize, uTall; varying vec3 vColor;
    void main() {
      vec4 at = modelViewMatrix * vec4( position, 1.0 );
      vColor = color; gl_Position = projectionMatrix * at;
      gl_PointSize = max( 1.6, uSize * uTall * projectionMatrix[ 1 ][ 1 ] * 0.5 / - at.z );
    }`,
  fragmentShader: /* glsl */ `
    uniform float uOn; varying vec3 vColor;
    void main() {
      float r = length( gl_PointCoord - 0.5 ) * 2.0, a = ( 1.0 - smoothstep( 0.35, 1.0, r ) ) * uOn;
      gl_FragColor = vec4( vColor * a * 1.5, a * 0.8 );
    }`,
});

/** A pizza made of warm sparks, like filament glow, hovering over the kiosk. Click: it scatters and reassembles. */
export function HoloPizza() {
  const disc = useRef<THREE.Group>(null), pts = useRef<THREE.Points>(null);
  const burst = useRef(0);
  const reduced = useStore((s) => s.reducedMotion);
  const { home, vel, pos, colors } = useMemo(() => {
    const { at, color } = NEW_CORNER ? sliced() : strewn();
    return { home: new Float32Array(at), vel: new Float32Array(at.length), pos: new Float32Array(at), colors: new Float32Array(color) };
  }, []);
  const round = useMemo(() => (NEW_CORNER ? spark(0.034 * AT.size) : undefined), []);
  const beam = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: BEAM.vertex, fragmentShader: BEAM.fragment, uniforms: { uColor: { value: new THREE.Color(P.lamp) }, uPower: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  }), []);
  useEffect(() => () => { round?.dispose(); beam.dispose(); }, [round, beam]);

  useFrame(({ clock, gl }, dt) => {
    const t = clock.elapsedTime;
    const p = pts.current;
    if (!p || !disc.current) return;
    p.rotation.y = t * (reduced ? 0.15 : 0.5);
    disc.current.position.y = AT.y + Math.sin(t * 0.8) * 0.06 * AT.size;
    const arr = p.geometry.attributes.position.array as Float32Array;
    const k = Math.min(1, dt * 3);
    for (let i = 0; i < arr.length; i++) {
      if (burst.current > 0) {
        arr[i] += vel[i] * dt;
        vel[i] *= 0.96;
      } else {
        arr[i] += (home[i] - arr[i]) * k;
      }
    }
    burst.current = Math.max(0, burst.current - dt);
    p.geometry.attributes.position.needsUpdate = true;
    const on = useStore.getState().powerT > 3 ? 1 : 0;
    beam.uniforms.uPower.value = on * 0.45;
    if (round) { round.uniforms.uOn.value = on; round.uniforms.uTall.value = gl.domElement.height; } else (p.material as THREE.PointsMaterial).opacity = 0.9 * on;
  });

  const scatter = () => {
    for (let i = 0; i * 3 < vel.length; i++) {
      vel[i * 3] = (Math.random() - 0.5) * 3;
      vel[i * 3 + 1] = Math.random() * 2;
      vel[i * 3 + 2] = (Math.random() - 0.5) * 3;
    }
    burst.current = 1.0;
    play('ding');
  };

  return (
    <group position={[AT.x, 0, AT.z]}>
      <group ref={disc} rotation-x={AT.lean}>
        <points
          ref={pts}
          scale={AT.size}
          material={round}
          onClick={(e) => { e.stopPropagation(); scatter(); }}
          onPointerOver={() => (document.body.style.cursor = 'pointer')}
          onPointerOut={() => (document.body.style.cursor = '')}
        >
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[pos, 3]} />
            <bufferAttribute attach="attributes-color" args={[colors, 3]} />
          </bufferGeometry>
          {!round && <pointsMaterial size={0.045} vertexColors transparent opacity={0} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />}
        </points>
      </group>
      {/* the projector's beam, wide at the top and gone before it gets there */}
      <mesh position={[0, (AT.y + AT.beam) / 2, 0]} rotation={[Math.PI, 0, 0]} material={beam}><coneGeometry args={[0.62 * AT.size, AT.y - AT.beam, 32, 1, true]} /></mesh>
    </group>
  );
}
