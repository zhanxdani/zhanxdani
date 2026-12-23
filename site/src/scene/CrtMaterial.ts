import * as THREE from 'three';

/**
 * One reusable CRT shader for every screen in the scene: slight barrel
 * curvature, scanlines, phosphor tint, soft vignette and a gentle flicker.
 * Pass a canvas texture as `map` for text, or leave it out for a static glow.
 */
export function makeCrtMaterial(opts: { color?: string; map?: THREE.Texture | null; lines?: number } = {}) {
  const { color = '#7dff8e', map = null, lines = 140 } = opts;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(color) },
      uMap: { value: map },
      uHasMap: { value: map ? 1 : 0 },
      uPower: { value: 1 },
      uLines: { value: lines },
      uGlitch: { value: 0 },
      /** The white line an old set opens with: how wide and how high it is by now. */
      uLine: { value: new THREE.Vector2() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform sampler2D uMap; uniform float uHasMap;
      uniform float uPower; uniform float uLines; uniform float uGlitch; uniform vec2 uLine;
      varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main() {
        vec2 uv = vUv * 2.0 - 1.0;
        uv *= 1.0 + 0.06 * dot(uv, uv);          // barrel curvature
        uv = uv * 0.5 + 0.5;
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.01, 0.012, 0.015, 1.0); return; }
        // glitch: horizontal tearing
        float tear = step(0.985, hash(vec2(floor(uv.y * 40.0), floor(uTime * 12.0)))) * uGlitch;
        uv.x += tear * 0.08 * (hash(vec2(uTime, uv.y)) - 0.5);
        vec3 base = vec3(0.0);
        if (uHasMap > 0.5) {
          vec4 t = texture2D(uMap, uv);
          base = t.rgb * t.a;
        } else {
          float g = 0.18 + 0.05 * sin(uv.y * 8.0 + uTime * 0.7);
          base = uColor * g;
        }
        float scan = 0.82 + 0.18 * sin(uv.y * uLines * 3.14159 * 2.0);
        float flick = 0.95 + 0.05 * sin(uTime * 17.0) * sin(uTime * 3.3);
        vec2 c = uv - 0.5;
        float vig = 1.0 - dot(c, c) * 1.1;
        vec3 col = (base + uColor * 0.06) * scan * flick * vig;
        col += uGlitch * hash(uv * 400.0 + uTime) * 0.15;
        col *= uPower;
        vec2 off = abs(vUv - 0.5) * 2.0;
        col = mix(col, vec3(1.0), step(off.x, uLine.x) * step(off.y, uLine.y) * step(0.001, uLine.x));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/** Draws lines of text onto a canvas texture for a CRT screen. */
export function textCanvas(w = 512, h = 384) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const draw = (lines: string[], color = '#7dff8e', size = 30, cursor = true) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = color;
    ctx.font = `${size}px VT323, monospace`;
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, 22, 18 + i * (size * 1.05)));
    if (cursor && Math.floor(performance.now() / 500) % 2 === 0) {
      const last = lines.length - 1;
      const tw = ctx.measureText(lines[last] ?? '').width;
      ctx.fillRect(22 + tw + 4, 18 + last * size * 1.05 + 2, size * 0.5, size * 0.9);
    }
    tex.needsUpdate = true;
  };
  return { tex, draw, ctx, canvas: c };
}
