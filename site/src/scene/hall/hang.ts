import * as THREE from 'three';

/**
 * All that moves in a set of furniture is one mesh, so that it can be drawn at once. Each of its
 * corners knows by number which hook it hangs on, and the site turns the hooks: this is what
 * three.js does for the bones of a figure, except that nothing here bends.
 */
export function hang(mesh: THREE.Mesh, hooks: THREE.Object3D[]) {
  const g = mesh.geometry, which = g.getAttribute('_b'), n = which.count;
  const bone = new Uint8Array(n * 4), weight = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) { bone[i * 4] = Math.round(which.getX(i) * 32); weight[i * 4] = 255; }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(bone, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
  g.deleteAttribute('_b');

  const hung = new THREE.SkinnedMesh(g, mesh.material);
  hung.name = mesh.name;
  mesh.matrix.decompose(hung.position, hung.quaternion, hung.scale);
  mesh.parent!.add(hung);
  mesh.removeFromParent();
  hung.updateMatrixWorld(true);
  hung.bind(new THREE.Skeleton(hooks as THREE.Bone[]), hung.matrixWorld);
  // it is all over the room: there is no telling from its size at rest whether it is in the picture
  hung.frustumCulled = false;
  return hung;
}
