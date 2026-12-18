import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Marks a mesh whose own transform is animated, so bake() leaves it alone. */
export const live = (m: THREE.Mesh) => { m.userData['live'] = true; return m; };

/** A copy of the mesh's geometry moved by `matrix`, reduced to position/normal/uv and indexed, so any two can be merged. */
export function mergeable(m: THREE.Mesh, matrix: THREE.Matrix4) {
  const g = m.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes['normal']) g.computeVertexNormals();
  if (!g.attributes['uv']) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes['position'].count * 2), 2));
  if (!g.index) g.setIndex([...Array(g.attributes['position'].count).keys()]);
  g.clearGroups();
  g.applyMatrix4(matrix);
  if (matrix.determinant() < 0) { // mirrored part: restore winding
    const idx = g.index!;
    for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); }
  }
  return g;
}

/**
 * Merges the rigid meshes under each joint that share a material into one mesh,
 * cutting ~200 draw calls per figure to a few dozen. The joint hierarchy stays intact.
 */
export function bake(root: THREE.Object3D) {
  const groups: THREE.Object3D[] = [];
  root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) groups.push(o); });
  for (const parent of groups) {
    const buckets = new Map<THREE.Material, THREE.Mesh[]>();
    for (const c of parent.children) {
      const m = c as THREE.Mesh;
      if (!m.isMesh || m.userData['live'] || m.children.length || Array.isArray(m.material)) continue;
      const list = buckets.get(m.material as THREE.Material) ?? [];
      list.push(m);
      buckets.set(m.material as THREE.Material, list);
    }
    for (const [mat, list] of buckets) {
      if (list.length < 2) continue;
      const parts = list.map((m) => { m.updateMatrix(); return mergeable(m, m.matrix); });
      const merged = mergeGeometries(parts, false);
      parts.forEach((p) => p.dispose());
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = list.some((m) => m.castShadow);
      mesh.receiveShadow = true;
      mesh.userData['baked'] = true;
      for (const m of list) parent.remove(m);
      parent.add(mesh);
    }
  }
}

