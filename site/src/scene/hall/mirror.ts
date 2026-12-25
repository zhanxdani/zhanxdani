import * as THREE from 'three';
import { asked, built, caughtUp } from '../card';

/**
 * The room as polished things mirror it, blurred for every degree of polish. There are two photographs
 * of it, one by the lamps and one by the sky alone, and they go into one texture, so that a surface
 * looks once and not twice: the lamps keep their colours, the sky only its brightness, in the fourth channel.
 */
export async function photograph(gl: THREE.WebGLRenderer, film: THREE.PMREMGenerator, lamps: THREE.Texture, sky: THREE.Texture) {
  const a = film.fromEquirectangular(lamps);
  await caughtUp(gl);
  const b = film.fromEquirectangular(sky);
  await caughtUp(gl);
  const both = new THREE.WebGLCubeRenderTarget(a.width, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false });
  const levels = a.texture.mipmaps!.length;
  for (let n = 0; n < levels; n++) (both.texture.mipmaps as unknown[]).push({ width: a.width >> n, height: a.width >> n });

  const level = { value: 0 };
  const print = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    uniforms: { tLamps: { value: a.texture }, tSky: { value: b.texture }, uLevel: level },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      uniform samplerCube tLamps;
      uniform samplerCube tSky;
      uniform float uLevel;
      void main() { gl_FragColor = vec4( textureLod( tLamps, vDir, uLevel ).rgb, dot( textureLod( tSky, vDir, uLevel ).rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ); }`,
    side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  }));
  const eye = new THREE.CubeCamera(0.1, 10, both);
  await built(gl, await asked(gl, () => {
    gl.setRenderTarget(both);
    gl.compile(print, eye.children[0] as THREE.PerspectiveCamera);
    gl.setRenderTarget(null);
  }));
  for (let n = 0; n < levels; n++) {
    level.value = eye.activeMipmapLevel = n;
    both.viewport.set(0, 0, a.width >> n, a.width >> n);
    eye.update(gl, print as unknown as THREE.Scene);
  }
  both.viewport.set(0, 0, a.width, a.width);

  for (const x of [a, b, print.geometry, print.material]) x.dispose();
  return both.texture;
}
