/**
 * Legs under a robe. The robed figures were modelled to stand: their boots are loose shells, wide at the top and empty, and under the cloth
 * of some there is no leg at all. Standing nobody sees it; in a lunge the robe opens and out comes a bucket. Once, when the figure is loaded, the shaft
 * of each boot is taken in to the shin and tied to it alone, and whoever has no legs is given a pair.
 */
import * as THREE from 'three';

/** With nothing between the boot and the hips. */
const LEGLESS = new Set('veyr obsidian_pilgrim odrana'.split(' '));
const V = () => new THREE.Vector3();
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Which vertices are leg, boot or breeches, and so never cloth. */
export const LIMB = new WeakMap<THREE.BufferGeometry, Uint8Array>();

/** From the vertices as they are written to where they are in the figure at rest: there every bone puts one in the same place. */
export function atRest(m: THREE.SkinnedMesh, figure: THREE.Object3D): THREE.Matrix4 {
  const b = Math.max(0, m.skeleton.bones.findIndex((o) => o.name === 'ThighL')); m.skeleton.bones[b]!.updateWorldMatrix(true, false);
  return new THREE.Matrix4().copy(figure.matrixWorld).invert().multiply(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(new THREE.Matrix4().multiplyMatrices(m.skeleton.bones[b]!.matrixWorld, m.skeleton.boneInverses[b]!)).multiply(m.bindMatrix);
}

/** `figure` in its rest pose, before anything is measured on it. */
export function fitLegs(figure: THREE.Object3D, kind: string): void {
  if (figure.userData['legs']) return; figure.userData['legs'] = true;
  figure.updateWorldMatrix(true, true);
  const place = (b: string) => { const o = figure.getObjectByName(b); return o ? figure.worldToLocal(o.getWorldPosition(V())) : null; }, hip = place('Pelvis');
  const legs = ['L', 'R'].map((s) => ({ s, thigh: place('Thigh' + s)!, knee: place('Shin' + s)!, foot: place('Foot' + s)! })); if (!hip || legs.some((l) => !l.thigh || !l.knee || !l.foot)) return;
  const tall = hip.y - legs[0]!.foot.y, meshes: THREE.SkinnedMesh[] = []; figure.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
  let bare = LEGLESS.has(kind);
  for (const m of meshes) {
    const g = m.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, si = g.getAttribute('skinIndex') as THREE.BufferAttribute, sw = g.getAttribute('skinWeight') as THREE.BufferAttribute, idx = g.index; if (!idx || LIMB.has(g)) continue;
    const names = m.skeleton.bones.map((b) => b.name), part = names.map((n) => /^Thigh/.test(n) ? 1 : /^Shin/.test(n) ? 2 : /^(Foot|Toes)/.test(n) ? 3 : n === 'Pelvis' ? 4 : 0), n = pos.count, limb = new Uint8Array(n); LIMB.set(g, limb);
    // the pieces it is made of, among what hangs from the hips down: what is sewn to anything else is not a boot
    const at = new Float32Array(n * 3), p = V(), a = V(), b = V(), seg = new THREE.Line3(), up = new Int32Array(n), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, met = new Map<number, number>();
    for (let i = 0; i < n; i++) { figure.worldToLocal(m.localToWorld(m.getVertexPosition(i, p))).toArray(at, i * 3); up[i] = i; if (p.y > hip.y + tall * .15) continue; const k = (Math.round(p.x * 2000) + 4096) * 67108864 + (Math.round(p.y * 2000) + 4096) * 8192 + Math.round(p.z * 2000) + 4096, j = met.get(k); if (j === undefined) met.set(k, i); else up[root(i)] = root(j); }
    for (let t = 0; t < idx.count; t += 3) { const r = root(idx.getX(t)); up[root(idx.getX(t + 1))] = r; up[root(idx.getX(t + 2))] = r; }
    const parts = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = root(i), l = parts.get(r); if (l) l.push(i); else parts.set(r, [i]); }
    const back = atRest(m, figure).invert();
    let shod = false; for (const list of parts.values()) {
      if (list.length < 8 && /^Hand/.test(names[si.getX(list[0]!)]!)) { for (const i of list) pos.setXYZ(i, pos.getX(list[0]!), pos.getY(list[0]!), pos.getZ(list[0]!)); pos.needsUpdate = true; } // a crumb left over from the sleeve, in the air by the wrist
      if (list.length < 200) continue; let low = 9, high = -9, near = 0, left = 0, foot = 0, shin = 0;
      for (const i of list) {
        p.fromArray(at, i * 3); low = Math.min(low, p.y); high = Math.max(high, p.y); const l = legs[p.x < hip.x === legs[0]!.thigh.x < hip.x ? 0 : 1]!; if (l === legs[0]) left++;
        const d = Math.min(seg.set(l.thigh, l.knee).closestPointToPoint(p, true, a).distanceTo(p), seg.set(l.knee, l.foot).closestPointToPoint(p, true, b).distanceTo(p)); if (d < tall * .16) near++;
        for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k), of = part[si.getComponent(i, k)]; if (of === 3) foot += w; else if (of === 2) shin += w; }
      }
      const all = list.length; if (left && left < all && all > 800 && high < hip.y - tall * .25 && low < tall * .08) { // a petticoat, as wide as the robe over it: taken in towards its upper edge, which would show through
        for (const i of list) { p.fromArray(at, i * 3); const k = 1 - .15 * smooth(p.y, low, high); p.set(hip.x + (p.x - hip.x) * k, p.y, hip.z + (p.z - hip.z) * k).applyMatrix4(back); pos.setXYZ(i, p.x, p.y, p.z); } pos.needsUpdate = true; continue;
      }
      if (low > legs[0]!.knee.y - tall * .1 || near < all * .6 || high > hip.y + tall * .15) continue;
      if (foot > all * .1 && (left === 0 || left === all)) { shod = true; shoe(list, legs[left ? 0 : 1]!, high); } else if (near > all * .9 && shin > all * .15 && high > hip.y - tall * .2) { bare = false; for (const i of list) limb[i] = 1; }
    }
    if (!shod && names.includes('Skirt')) for (let i = 0; i < n; i++) { // nobody will ever see a leg: the robe is a bell that hangs from the hips, not two sleeves drawn by the shins
      let skirt = 0; for (let k = 0; k < 4; k++) if (names[si.getComponent(i, k)] === 'Skirt') skirt += sw.getComponent(i, k); if (skirt < .1) continue;
      for (let k = 0; k < 4; k++) if ([2, 3].includes(part[si.getComponent(i, k)]!)) si.setComponent(i, k, names.indexOf('Skirt')); si.needsUpdate = true;
    }
    function shoe(list: number[], l: (typeof legs)[number], high: number) {
      const bone = names.indexOf('Shin' + l.s), axis = V().subVectors(l.knee, l.foot), long = axis.length(); axis.divideScalar(long); const top = (high - l.foot.y) / long, end = Math.min(top, .8), slim = tall * .052;
      for (const i of list) {
        limb[i] = 1; p.fromArray(at, i * 3); const h = a.subVectors(p, l.foot).dot(axis) / long, of = smooth(h, .1, .3); if (of <= 0) continue;
        a.copy(l.foot).addScaledVector(axis, h * long); b.subVectors(p, a); const r = b.length(), tight = Math.min(r, slim + Math.max(0, r - slim) * .22);
        const h1 = h < .3 ? h : .3 + (h - .3) * (end - .3) / Math.max(.01, top - .3); p.copy(l.foot).addScaledVector(axis, h1 * long).addScaledVector(b, r > 1e-5 ? 1 + (tight / r - 1) * of : 1).applyMatrix4(back); pos.setXYZ(i, p.x, p.y, p.z);
        let w = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === bone) w += sw.getComponent(i, k);
        const s = Math.max(w, of); let rest = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) !== bone && part[si.getComponent(i, k)] === 3) rest += sw.getComponent(i, k);
        const keep = rest > 1e-4 ? (1 - s) / rest : 0; let put = false;
        for (let k = 0; k < 4; k++) { const mine = si.getComponent(i, k) === bone, foot = part[si.getComponent(i, k)] === 3; if (mine || !foot) { si.setComponent(i, k, bone); sw.setComponent(i, k, put ? 0 : keep ? s : 1); put = true; } else sw.setComponent(i, k, sw.getComponent(i, k) * keep); }
        if (!put) { si.setComponent(i, 3, bone); sw.setComponent(i, 3, keep ? s : 1); }
      }
      pos.needsUpdate = si.needsUpdate = sw.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
    }
  }
  if (bare && meshes[0]) meshes[0].parent!.add(breeches(meshes[0], figure, legs, tall));
}

/** A pair of legs in dark cloth, from the hips down into the boots. */
function breeches(like: THREE.SkinnedMesh, figure: THREE.Object3D, legs: { s: string; thigh: THREE.Vector3; knee: THREE.Vector3; foot: THREE.Vector3 }[], tall: number): THREE.SkinnedMesh {
  const pos: number[] = [], nor: number[] = [], bone: number[] = [], weight: number[] = [], index: number[] = [], names = like.skeleton.bones.map((b) => b.name), sides = 12, p = V(), x = V(), z = V(), way = V();
  // how far down, how wide, how deep and how far back: thigh, knee, calf, ankle
  const shape = [[0, .088, .1, -.004], [.3, .08, .092, 0], [.65, .064, .072, .004], [.9, .054, .058, .008], [1, .052, .058, .01], [1.12, .049, .054, .002], [1.35, .052, .06, -.012], [1.6, .044, .05, -.008], [1.85, .034, .04, -.002]] as const;
  for (const l of legs) {
    const first = pos.length / 3;
    for (const [d, wide, deep, off] of shape) {
      p.lerpVectors(d < 1 ? l.thigh : l.knee, d < 1 ? l.knee : l.foot, d < 1 ? d : d - 1); way.subVectors(l.foot, l.thigh).normalize(); x.set(1, 0, 0).addScaledVector(way, -way.x).normalize(); z.crossVectors(x, way).normalize(); if (z.z < 0) z.negate();
      const shin = smooth(d, .82, 1.18);
      for (let k = 0; k < sides; k++) { const t = k / sides * Math.PI * 2, fold = 1 + .035 * Math.sin(t * 3 + d * 9), c = Math.cos(t), s = Math.sin(t); pos.push(...V().copy(p).addScaledVector(x, c * wide * fold * tall).addScaledVector(z, (s * deep * fold + off) * tall).toArray()); nor.push(...V().addScaledVector(x, c / wide).addScaledVector(z, s / deep).normalize().toArray());
        bone.push(names.indexOf('Thigh' + l.s), names.indexOf('Shin' + l.s), 0, 0); weight.push(1 - shin, shin, 0, 0); }
    }
    for (let r = 0; r < shape.length - 1; r++) for (let k = 0; k < sides; k++) { const a = first + r * sides + k, b = first + r * sides + (k + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4)); g.setIndex(index); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  g.applyMatrix4(atRest(like, figure).invert());
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ name: 'Breeches', color: 0x2a231d, roughness: .95, side: THREE.DoubleSide })); m.name = 'Breeches'; m.position.copy(like.position); m.quaternion.copy(like.quaternion); m.scale.copy(like.scale); m.castShadow = true; m.userData['limb'] = true; m.bind(like.skeleton, like.bindMatrix); g.computeBoundingBox(); g.computeBoundingSphere(); return m;
}
