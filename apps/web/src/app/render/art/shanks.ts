/**
 * Legs under a robe. The robed figures were modelled to stand: their boots are loose shells, wide at the top and empty, and under the cloth
 * of some there is no leg at all. Standing nobody sees it; in a lunge the robe opens and out comes a bucket. Once, when the figure is loaded, the shaft
 * of each boot is taken in to the shin and tied to it alone, and whoever has no legs is given a pair. Some have not even feet: they glide. They get boots, whose toes come out under the hem at every step.
 */
import * as THREE from 'three';

/** With nothing between the boot and the hips. */
const LEGLESS = new Set('veyr obsidian_pilgrim odrana'.split(' '));
/** Boots to go with the robe: leather, its trimming, and how rough. The echo is of ice from head to foot. */
const LEATHER: Record<string, [number, number, number]> = {
  chalice_priestess: [0x3b0d10, 0x9a7434, .5], ashen_cultist: [0x2b1311, 0x4a2a1c, .72], seradyn: [0x1b1424, 0x8a6a34, .5], seradyn_herald: [0x1b1424, 0x8a6a34, .5], seradyn_echo: [0x33456b, 0x7fa0cc, .35],
  tide_oracle: [0x1a2827, 0x3f4a35, .42], cold_crystal_monk: [0x4c4d50, 0x8fa3b0, .8], lantern_mother: [0x231b16, 0x5a4524, .75], last_taper: [0x201914, 0x3a3024, .82], soot_seer: [0x17120f, 0x3a1c12, .85],
};
const V = () => new THREE.Vector3();
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Which vertices are leg, boot or breeches, and so never cloth. */
export const LIMB = new WeakMap<THREE.BufferGeometry, Uint8Array>();

/** Which piece every vertex belongs to, below the waist: a robe, the apron over it, a boot. */
export const PIECE = new WeakMap<THREE.BufferGeometry, Int32Array>();

/** From the vertices as they are written to where they are in the figure at rest: there every bone puts one in the same place. */
export function atRest(m: THREE.SkinnedMesh, figure: THREE.Object3D): THREE.Matrix4 {
  const b = Math.max(0, m.skeleton.bones.findIndex((o) => o.name === 'ThighL')); m.skeleton.bones[b]!.updateWorldMatrix(true, false);
  return new THREE.Matrix4().copy(figure.matrixWorld).invert().multiply(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(new THREE.Matrix4().multiplyMatrices(m.skeleton.bones[b]!.matrixWorld, m.skeleton.boneInverses[b]!)).multiply(m.bindMatrix);
}

/** Cuts in two every edge longer than `long` that hangs below `top`, until none is left: a robe of a few large triangles cannot bend over a knee. `at`: where a vertex is in the figure. */
function refine(g: THREE.BufferGeometry, long: number, top: number, at: (i: number, p: THREE.Vector3) => THREE.Vector3): void {
  const place: number[] = [], p = V(), was = g.getAttribute('position').count; for (let i = 0; i < was; i++) at(i, p).toArray(place, i * 3);
  let idx = Array.from(g.index!.array); const far = (a: number, b: number) => Math.min(place[a * 3 + 1]!, place[b * 3 + 1]!) > top ? 0 : Math.hypot(place[a * 3]! - place[b * 3]!, place[a * 3 + 1]! - place[b * 3 + 1]!, place[a * 3 + 2]! - place[b * 3 + 2]!);
  let large = 0; for (let t = 0; t < idx.length; t += 3) if (Math.max(far(idx[t]!, idx[t + 1]!), far(idx[t + 1]!, idx[t + 2]!), far(idx[t + 2]!, idx[t]!)) > long) large++; if (large * 60 < idx.length) return; // a few large ones in a fine mesh do no harm
  const names = Object.keys(g.attributes).filter((n) => n !== 'skinIndex' && n !== 'skinWeight'), lists = names.map((n) => { const t = g.getAttribute(n), out: number[] = []; for (let i = 0; i < t.count; i++) for (let k = 0; k < t.itemSize; k++) out.push(t.getComponent(i, k)); return out; });
  const si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), bone: number[] = [], weight: number[] = []; for (let i = 0; i < was; i++) for (let k = 0; k < 4; k++) { bone.push(si.getComponent(i, k)); weight.push(sw.getComponent(i, k)); }
  for (let turn = 0, cut = true; cut && turn < 4; turn++) {
    cut = false; const half = new Map<number, number>(), next: number[] = [], middle = (a: number, b: number): number => {
      if (far(a, b) <= long) return -1; const key = Math.min(a, b) * 1048576 + Math.max(a, b); let m = half.get(key); if (m !== undefined) return m; m = place.length / 3; half.set(key, m); cut = true;
      for (let k = 0; k < 3; k++) place.push((place[a * 3 + k]! + place[b * 3 + k]!) / 2); names.forEach((n, j) => { const size = g.getAttribute(n).itemSize, l = lists[j]!; for (let k = 0; k < size; k++) l.push((l[a * size + k]! + l[b * size + k]!) / 2); });
      const both = new Map<number, number>(); for (const v of [a, b]) for (let k = 0; k < 4; k++) both.set(bone[v * 4 + k]!, (both.get(bone[v * 4 + k]!) ?? 0) + weight[v * 4 + k]!); const most = [...both].sort((x, y) => y[1] - x[1]).slice(0, 4), all = most.reduce((s, x) => s + x[1], 0) || 1; for (let k = 0; k < 4; k++) { bone.push(most[k]?.[0] ?? 0); weight.push((most[k]?.[1] ?? 0) / all); } return m;
    };
    for (let t = 0; t < idx.length; t += 3) {
      let a = idx[t]!, b = idx[t + 1]!, c = idx[t + 2]!, x = middle(a, b), y = middle(b, c), z = middle(c, a); const n = +(x >= 0) + +(y >= 0) + +(z >= 0); if (!n) { next.push(a, b, c); continue; }
      if (n === 3) { next.push(a, x, z, x, b, y, z, y, c, x, y, z); continue; }
      while (n === 1 ? x < 0 : x >= 0) [a, b, c, x, y, z] = [b, c, a, y, z, x]; // the only one cut comes first, or the only one left whole
      if (n === 1) next.push(a, x, c, x, b, c); else next.push(y, c, z, a, b, y, a, y, z);
    }
    idx = next;
  }
  if (place.length / 3 === was) return; g.setIndex(idx); names.forEach((n, j) => { const t = g.getAttribute(n), size = t.itemSize, out = new THREE.BufferAttribute(new Float32Array(lists[j]!), size); if (n === 'normal') { for (let i = was; i < out.count; i++) { p.fromBufferAttribute(out, i).normalize(); out.setXYZ(i, p.x, p.y, p.z); } } g.setAttribute(n, out); });
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4));
}

/** `figure` in its rest pose, before anything is measured on it. */
export function fitLegs(figure: THREE.Object3D, kind: string): void {
  if (figure.userData['legs']) return; figure.userData['legs'] = true;
  figure.updateWorldMatrix(true, true);
  const place = (b: string) => { const o = figure.getObjectByName(b); return o ? figure.worldToLocal(o.getWorldPosition(V())) : null; }, hip = place('Pelvis');
  const legs = ['L', 'R'].map((s) => ({ s, thigh: place('Thigh' + s)!, knee: place('Shin' + s)!, foot: place('Foot' + s)! })); if (!hip || legs.some((l) => !l.thigh || !l.knee || !l.foot)) return;
  const tall = hip.y - legs[0]!.foot.y, meshes: THREE.SkinnedMesh[] = []; figure.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); });
  let bare = LEGLESS.has(kind), footless = true, lowest = 9;
  for (const m of meshes) {
    if (m.geometry.index && !LIMB.has(m.geometry)) refine(m.geometry, tall * .13, hip.y - tall * .05, (i, p) => figure.worldToLocal(m.localToWorld(m.getVertexPosition(i, p))));
    const g = m.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, si = g.getAttribute('skinIndex') as THREE.BufferAttribute, sw = g.getAttribute('skinWeight') as THREE.BufferAttribute, idx = g.index; if (!idx || LIMB.has(g)) continue;
    const names = m.skeleton.bones.map((b) => b.name), part = names.map((n) => /^Thigh/.test(n) ? 1 : /^Shin/.test(n) ? 2 : /^(Foot|Toes)/.test(n) ? 3 : n === 'Pelvis' ? 4 : 0), n = pos.count, limb = new Uint8Array(n); LIMB.set(g, limb);
    // the pieces it is made of, among what hangs from the hips down: what is sewn to anything else is not a boot
    const at = new Float32Array(n * 3), p = V(), a = V(), b = V(), seg = new THREE.Line3(), up = new Int32Array(n), root = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]!]!; return i; }, met = new Map<number, number>();
    for (let i = 0; i < n; i++) { figure.worldToLocal(m.localToWorld(m.getVertexPosition(i, p))).toArray(at, i * 3); up[i] = i; if (p.y > hip.y + tall * .15) continue; lowest = Math.min(lowest, p.y); const k = (Math.round(p.x * 2000) + 4096) * 67108864 + (Math.round(p.y * 2000) + 4096) * 8192 + Math.round(p.z * 2000) + 4096, j = met.get(k); if (j === undefined) met.set(k, i); else up[root(i)] = root(j); }
    for (let t = 0; t < idx.count; t += 3) { const r = root(idx.getX(t)); up[root(idx.getX(t + 1))] = r; up[root(idx.getX(t + 2))] = r; }
    const parts = new Map<number, number[]>(); for (let i = 0; i < n; i++) { const r = root(i), l = parts.get(r); if (l) l.push(i); else parts.set(r, [i]); }
    const back = atRest(m, figure).invert(); PIECE.set(g, Int32Array.from(up, (_, i) => root(i)));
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
      if (foot > all * .1 && (left === 0 || left === all)) { shod = true; footless = false; shoe(list, legs[left ? 0 : 1]!, high); } else if (near > all * .9 && shin > all * .15 && high > hip.y - tall * .2) { bare = false; for (const i of list) limb[i] = 1; }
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
  for (const m of meshes) if (footless) { const { skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, foot = m.skeleton.bones.map((b) => /^(Foot|Toes)/.test(b.name)); let n = 0; for (let i = 0; i < skinIndex!.count; i++) if (foot[skinIndex!.getX(i)] && skinWeight!.getX(i) > .5) n++; if (n > 20) footless = false; }
  if (footless && meshes[0]) meshes[0].parent!.add(boots(meshes[0], legs.map((l) => ({ ...l, toe: place('Toes' + l.s) ?? V().copy(l.foot).add(V().set(0, -.08 * tall, .14 * tall)) })), figure, kind, tall, lowest));
}

/** Pieces of leather or cloth on the legs of `like`, moved by its bones. `depth`: how far behind the cloth each vertex is drawn, 0 to 1. */
function worn(like: THREE.SkinnedMesh, figure: THREE.Object3D, name: string, color: number, roughness: number, pos: number[], bone: number[], weight: number[], index: number[], depth: (y: number) => number, colors?: number[]): THREE.SkinnedMesh {
  const g = new THREE.BufferGeometry(), n = pos.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4)); g.setIndex(index); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('clothDeep', new THREE.BufferAttribute(Uint8Array.from({ length: n * 2 }, (_, i) => i % 2 ? 255 : 255 * depth(pos[(i - i % 2) / 2 * 3 + 1]!)), 2, true)); g.computeVertexNormals(); if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); g.applyMatrix4(atRest(like, figure).invert());
  const m = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ name, color, roughness, side: THREE.DoubleSide, vertexColors: !!colors })); m.name = name; m.position.copy(like.position); m.quaternion.copy(like.quaternion); m.scale.copy(like.scale); m.castShadow = true; m.userData['limb'] = true; m.bind(like.skeleton, like.bindMatrix); g.computeBoundingBox(); g.computeBoundingSphere(); return m;
}

/** A pair of worn boots, from the calf to the tip of the toes. */
function boots(like: THREE.SkinnedMesh, legs: { s: string; knee: THREE.Vector3; foot: THREE.Vector3; toe: THREE.Vector3 }[], figure: THREE.Object3D, kind: string, tall: number, ground: number): THREE.SkinnedMesh {
  const pos: number[] = [], bone: number[] = [], weight: number[] = [], index: number[] = [], names = like.skeleton.bones.map((b) => b.name), sides = 14, p = V(), way = V(), x = V(), z = V(), colors: number[] = [], [leather, trim, rough] = LEATHER[kind] ?? [0x241b15, 0x3a2c20, .72], dye = [new THREE.Color(leather), new THREE.Color(trim).lerp(new THREE.Color(leather), .45), new THREE.Color(leather).multiplyScalar(.35)] as const, paint = (k: 0 | 1 | 2) => { colors.push(...dye[k].toArray()); };
  const ring = (first: boolean) => { if (first) return; const a = pos.length / 3 - sides * 2; for (let k = 0; k < sides; k++) { const l = (k + 1) % sides; index.push(a + k, a + l, a + k + sides, a + l, a + l + sides, a + k + sides); } };
  // along the foot, from the heel: how far, half as wide and how high, in lengths of a foot
  const sole = [[0, .001, .01], [0, .03, .1], [.02, .085, .2], [.09, .12, .3], [.22, .13, .37], [.36, .128, .35], [.5, .142, .27], [.64, .16, .205], [.76, .163, .165], [.87, .142, .14], [.95, .1, .115], [.99, .055, .085], [1, .02, .06], [1, .001, .01]] as const;
  for (const l of legs) {
    const shin = names.indexOf('Shin' + l.s), foot = names.indexOf('Foot' + l.s), toes = names.indexOf('Toes' + l.s), bind = (a: number, b: number, k: number) => { bone.push(a, b, 0, 0); weight.push(1 - k, k, 0, 0); };
    for (const [i, [h, r]] of ([[.96, .05], [.7, .052], [.45, .046], [.45, .06], [.435, .064], [.4, .058], [.3, .054], [.18, .047], [.08, .045], [0, .05]] as const).entries()) { // the shaft, turned down at the top
      p.lerpVectors(l.foot, l.knee, h); way.subVectors(l.knee, l.foot).normalize(); x.set(1, 0, 0).addScaledVector(way, -way.x).normalize(); z.crossVectors(x, way).normalize(); if (z.z < 0) z.negate();
      for (let k = 0; k < sides; k++) { const t = -k / sides * Math.PI * 2, fold = 1 + (h < .4 || h > .5 ? .05 * Math.sin(t * 2 + h * 40) : 0); pos.push(...V().copy(p).addScaledVector(x, Math.cos(t) * r * fold * tall).addScaledVector(z, Math.sin(t) * r * 1.12 * fold * tall).toArray()); bind(foot, shin, smooth(h, 0, .16)); paint(h > .43 && h < .46 ? 1 : 0); } ring(i === 0);
    }
    way.subVectors(l.toe, l.foot).setY(0); const step = Math.max(way.length(), tall * .14); way.normalize(); x.set(way.z, 0, -way.x); const long = step * 2.25, floor = Math.min(l.toe.y - step * .09, ground + tall * .008), lift = Math.max(.9, (l.foot.y - floor) / long / .3);
    for (const [i, [s, wide, high]] of sole.entries()) { const on = s * long - step * .32;
      for (let k = 0; k < sides; k++) { const t = k / sides * Math.PI * 2, c = Math.cos(t), up = Math.sin(t), y = up > 0 ? high * up ** .75 : 0; p.copy(l.foot).setY(floor).addScaledVector(way, on).addScaledVector(x, Math.sign(c) * Math.abs(c) ** .7 * wide * long * (up < 0 ? 1 - .25 * -up : 1)); p.y += (y * lift + .03 * smooth(s, .8, 1)) * long; pos.push(...p.toArray()); bind(foot, toes < 0 ? foot : toes, toes < 0 ? 0 : smooth(on / step, .7, 1.2)); paint(up < .2 ? 2 : 0); } ring(i === 0); }
  }
  const low = Math.min(...legs.map((l) => l.foot.y)); return worn(like, figure, 'Boots', 0xffffff, rough, pos, bone, weight, index, (y) => .7 * smooth(y, low, low + tall * .12), colors);
}

/** A pair of legs in dark cloth, from the hips down into the boots. */
function breeches(like: THREE.SkinnedMesh, figure: THREE.Object3D, legs: { s: string; thigh: THREE.Vector3; knee: THREE.Vector3; foot: THREE.Vector3 }[], tall: number): THREE.SkinnedMesh {
  const pos: number[] = [], bone: number[] = [], weight: number[] = [], index: number[] = [], names = like.skeleton.bones.map((b) => b.name), sides = 12, p = V(), x = V(), z = V(), way = V();
  // how far down, how wide, how deep and how far back: thigh, knee, calf, ankle
  const shape = [[0, .078, .088, -.004], [.3, .07, .078, 0], [.65, .057, .062, .002], [.9, .049, .051, .003], [1, .047, .05, .004], [1.12, .045, .049, 0], [1.35, .052, .06, -.012], [1.6, .044, .05, -.008], [1.85, .034, .04, -.002]] as const;
  for (const l of legs) {
    const first = pos.length / 3;
    for (const [d, wide, deep, off] of shape) {
      p.lerpVectors(d < 1 ? l.thigh : l.knee, d < 1 ? l.knee : l.foot, d < 1 ? d : d - 1); way.subVectors(l.foot, l.thigh).normalize(); x.set(1, 0, 0).addScaledVector(way, -way.x).normalize(); z.crossVectors(x, way).normalize(); if (z.z < 0) z.negate();
      const shin = smooth(d, .82, 1.18);
      for (let k = 0; k < sides; k++) { const t = k / sides * Math.PI * 2, fold = 1 + .035 * Math.sin(t * 3 + d * 9), c = Math.cos(t), s = Math.sin(t); pos.push(...V().copy(p).addScaledVector(x, c * wide * fold * tall).addScaledVector(z, (s * deep * fold + off) * tall).toArray());
        bone.push(names.indexOf('Thigh' + l.s), names.indexOf('Shin' + l.s), 0, 0); weight.push(1 - shin, shin, 0, 0); }
    }
    for (let r = 0; r < shape.length - 1; r++) for (let k = 0; k < sides; k++) { const a = first + r * sides + k, b = first + r * sides + (k + 1) % sides; index.push(a, b, a + sides, b, b + sides, a + sides); }
  }
  return worn(like, figure, 'Breeches', 0x2a231d, .95, pos, bone, weight, index, () => .4);
}
