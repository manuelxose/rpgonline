/** A stave bucket full of water (blaze.ts): it waits on the bank, or hangs at the side of whoever carries it. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let made: { g: THREE.BufferGeometry; m: THREE.Material[] } | undefined;
const tinted = (g: THREE.BufferGeometry, shade: (i: number) => readonly [number, number, number]) => {
  const n = g.getAttribute('position').count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set(shade(i), i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};

export function pail(): THREE.Mesh {
  if (!made) {
    const wood: THREE.BufferGeometry[] = [], iron: THREE.BufferGeometry[] = [], N = 14, H = 0.3, foot = 0.115, rim = 0.155;
    for (let i = 0; i < N; i++) {
      const w = (2 * Math.PI * rim) / N, g = new THREE.BoxGeometry(w * 0.96, H + ((i * 7) % 3) * 0.006, 0.018), p = g.getAttribute('position'), k = 0.72 + ((i * 5) % 7) * 0.07;
      for (let v = 0; v < p.count; v++) if (p.getY(v) < 0) p.setX(v, p.getX(v) * (foot / rim)); // narrower at the foot
      g.rotateX(Math.atan((rim - foot) / H)).translate(0, H / 2, (rim + foot) / 2).rotateY((i / N) * Math.PI * 2); g.computeVertexNormals();
      wood.push(tinted(g, () => [0.21 * k, 0.125 * k, 0.066 * k]));
    }
    wood.push(tinted(new THREE.CircleGeometry(foot, N).rotateX(-Math.PI / 2).translate(0, 0.03, 0), () => [0.06, 0.04, 0.02]));
    for (const y of [0.07, 0.235]) { const r = foot + (rim - foot) * (y / H) + 0.012; iron.push(tinted(new THREE.CylinderGeometry(r + 0.002, r - 0.002, 0.026, 28, 1, true).translate(0, y, 0), () => [0.1, 0.095, 0.09])); }
    iron.push(tinted(new THREE.TorusGeometry(rim, 0.007, 6, 18, Math.PI).translate(0, H - 0.01, 0), () => [0.1, 0.095, 0.09]));
    const water = tinted(new THREE.CircleGeometry(rim - 0.016, 20).rotateX(-Math.PI / 2).translate(0, H - 0.045, 0), () => [0.06, 0.1, 0.12]);
    const mat = (roughness: number, metalness: number) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
    made = { g: mergeGeometries([mergeGeometries(wood)!, mergeGeometries(iron)!, water], true)!, m: [mat(0.85, 0), mat(0.5, 0.7), mat(0.06, 0.1)] };
  }
  const mesh = new THREE.Mesh(made.g, made.m);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.raycast = () => {}; mesh.name = 'pail';
  return mesh;
}
