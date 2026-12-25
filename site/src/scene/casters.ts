import * as THREE from 'three';

type Lit = THREE.Material & { isMeshStandardMaterial?: boolean; isMeshLambertMaterial?: boolean; isMeshPhongMaterial?: boolean };

/**
 * Decides, for everything in the scene, whether it casts and receives the sun's shadow.
 * Lit, solid meshes cast; anything lit receives. `userData.noCast` on an object keeps it
 * and everything under it from casting: the terrain, and whatever moves, since the shadow
 * is drawn once and kept.
 */
export function mark(o: THREE.Object3D, off = false) {
  const noCast = off || o.userData.noCast === true;
  const m = o as THREE.Mesh;
  if (m.isMesh) {
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as Lit;
    const lit = !!(mat.isMeshStandardMaterial || mat.isMeshLambertMaterial || mat.isMeshPhongMaterial);
    m.receiveShadow = lit;
    m.castShadow = lit && !noCast && !mat.transparent && mat.blending === THREE.NormalBlending;
  }
  for (const c of o.children) mark(c, noCast);
}
