import * as THREE from 'three';
import { ease, type Tweener } from './tween';

/**
 * Masonry that comes down. The pieces of art/scripts/masonry are laid stone by stone and never welded, so a pillar or a heap
 * can be taken apart into the very stones it was built with: nothing else has to be modelled for its fall.
 */
interface Stone { geometry: THREE.BufferGeometry; middle: THREE.Vector3; radius: number }

const quarry = new WeakMap<THREE.BufferGeometry, Stone[]>();

/** The separate stones of a geometry, each about its own middle. */
export function stonesOf(g: THREE.BufferGeometry): Stone[] {
  let out = quarry.get(g);
  if (out) return out;
  const pos = g.getAttribute('position'), index = g.index!, n = pos.count;
  const parent = Uint32Array.from({ length: n }, (_, i) => i);
  const root = (i: number) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!; return i; };
  const same = new Map<string, number>(); // corners split by a normal or a seam lie on the same spot
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`, j = same.get(k);
    if (j === undefined) same.set(k, i); else parent[root(i)] = root(j);
  }
  for (let t = 0; t < index.count; t += 3) { const a = root(index.getX(t)); parent[root(index.getX(t + 1))] = a; parent[root(index.getX(t + 2))] = root(a); }
  const faces = new Map<number, number[]>();
  for (let t = 0; t < index.count; t++) { const r = root(index.getX(t)); let f = faces.get(r); if (!f) faces.set(r, f = []); f.push(index.getX(t)); }
  out = [];
  for (const f of faces.values()) {
    const at = new Map<number, number>(), kept: number[] = [], tri = f.map((v) => { let k = at.get(v); if (k === undefined) { at.set(v, k = kept.length); kept.push(v); } return k; });
    const geometry = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const data = new Float32Array(kept.length * a.itemSize);
      kept.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) data[i * a.itemSize + c] = a.getComponent(v, c); });
      geometry.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
    }
    geometry.setIndex(tri);
    geometry.computeBoundingBox();
    const middle = geometry.boundingBox!.getCenter(new THREE.Vector3());
    geometry.translate(-middle.x, -middle.y, -middle.z);
    geometry.computeBoundingSphere();
    out.push({ geometry, middle, radius: geometry.boundingSphere!.radius });
  }
  quarry.set(g, out);
  return out;
}

const G = 9;
type Way = 'topple' | 'drop' | 'scatter';

/**
 * Plays the stones of `piece` (already loaded) inside `holder`: a pillar that gives way and leans over, a heap that comes
 * from the vault, one that is flung aside. Resolves when the last stone lies still; the stones are gone by then.
 */
export async function tumble(tw: Tweener, holder: THREE.Object3D, piece: THREE.Object3D, way: Way, lean = 0, onLand?: () => void): Promise<void> {
  const group = new THREE.Group(), stones: { m: THREE.Mesh; from: THREE.Vector3; v: THREE.Vector3; axis: THREE.Vector3; spin: number; wait: number; hit: number; rest: number }[] = [];
  group.position.copy(piece.position); group.rotation.copy(piece.rotation); group.scale.copy(piece.scale);
  const dx = Math.cos(lean), dz = Math.sin(lean);
  for (const src of piece.children) {
    if (!(src instanceof THREE.Mesh) || !src.geometry.index) continue;
    for (const s of stonesOf(src.geometry as THREE.BufferGeometry)) {
      const m = new THREE.Mesh(s.geometry, src.material as THREE.Material), h = s.middle.y;
      m.castShadow = m.receiveShadow = true; m.raycast = () => {}; m.position.copy(s.middle);
      group.add(m);
      const r = () => Math.random() - 0.5, rest = way === 'drop' ? h : Math.min(h, s.radius * 0.45);
      // the shaft shears low and all above it goes over the same way; a heap falls straight; what is cleared flies outward
      const v = way === 'topple' ? new THREE.Vector3(dx * h * 0.5 + r() * 0.5, 0, dz * h * 0.5 + r() * 0.5)
        : way === 'scatter' ? new THREE.Vector3(s.middle.x * 3 + r(), 1.6 + Math.random(), s.middle.z * 3 + r()) : new THREE.Vector3();
      const top = way === 'drop' ? h + 3.6 + Math.random() * 1.6 : h, up = v.y;
      const hit = h < 0.5 && way === 'topple' ? 0 : (up + Math.sqrt(up * up + 2 * G * Math.max(0, top - rest))) / G; // the foot of a pillar stays where it is
      const axis = way === 'topple' ? new THREE.Vector3(dz + r() * 0.5, r() * 0.6, -dx + r() * 0.5).normalize() : new THREE.Vector3(r(), r(), r()).normalize();
      stones.push({ m, from: new THREE.Vector3(s.middle.x, top, s.middle.z), v, axis, spin: hit ? 2 + Math.random() * 4 : 0, wait: way === 'topple' ? 0.12 * Math.abs(h - 1.1) : Math.random() * 0.45, hit, rest });
    }
  }
  holder.add(group);
  piece.visible = false;
  const all = Math.max(0.1, ...stones.map((s) => s.wait + s.hit)), tail = way === 'drop' ? 0.35 : 1.1, total = all + tail;
  let landed = false;
  await tw.run(total, (k) => {
    const now = k * total;
    if (!landed && now >= all * 0.8) { landed = true; onLand?.(); }
    for (const s of stones) {
      const t = Math.max(0, now - s.wait), air = Math.min(t, s.hit), after = t - air;
      const bounce = after > 0 && after < 0.26 && s.hit ? Math.sin(after / 0.26 * Math.PI) * 0.09 : 0, run = air + (1 - Math.exp(-after * 6)) * 0.14;
      s.m.position.set(s.from.x + s.v.x * run, Math.max(s.rest, s.from.y + s.v.y * air - G * air * air / 2) + bounce, s.from.z + s.v.z * run);
      s.m.quaternion.setFromAxisAngle(s.axis, way === 'drop' ? s.spin * (1 - air / Math.max(0.01, s.hit)) : s.spin * air);
      if (way !== 'drop') s.m.position.y -= Math.max(0, now - total + 0.6) / 0.6 * 0.5; // under the dust, into the heap that stays
    }
  }, ease.linear);
  group.removeFromParent();
}
