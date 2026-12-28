/** Creatures that magic takes the shape of: the serpent of Silvia's ink, its jaws, and Runa's crows. Lofted from sections, so nothing in them is a bare solid. */
import * as THREE from 'three';
import { around, clamp, Kit, rnd, SHAPES, smooth, TAU, v3, type BodyLook, type V3 } from './kit';
import { aim, UP } from './phrases';

export interface Ring { p: V3; x: V3; z: V3; w: number; h: number }
/** A skin over rings: `seg` points round each, closed at both ends by whatever width they are given. */
export function loft(rings: Ring[], seg = 14): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  rings.forEach((r, i) => { for (let s = 0; s <= seg; s++) { const a = s / seg * TAU, q = r.p.clone().addScaledVector(r.x, Math.cos(a) * r.w).addScaledVector(r.z, Math.sin(a) * r.h); pos.push(q.x, q.y, q.z); uv.push(s / seg, i / (rings.length - 1)); } });
  for (let i = 0; i < rings.length - 1; i++) for (let s = 0; s < seg; s++) { const o = i * (seg + 1) + s; idx.push(o, o + seg + 1, o + 1, o + 1, o + seg + 1, o + seg + 2); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const X = v3(1, 0, 0), Z = v3(0, 0, 1);
export const straight = (rows: [y: number, w: number, h: number, z: number][]) => rows.map(([y, w, h, z]): Ring => ({ p: v3(0, y, z), x: X, z: Z, w, h }));
/** A horn, a fang or a barb along a curve, thinning to its point. */
export function thorn(pts: V3[], r: number, seg = 7, n = 9) {
  const c = new THREE.CatmullRomCurve3(pts);
  return loft(Array.from({ length: n }, (_, i): Ring => { const u = i / (n - 1), t = c.getTangent(u), x = v3().crossVectors(t, Math.abs(t.y) > .9 ? Z : UP).normalize(); return { p: c.getPoint(u), x, z: v3().crossVectors(x, t), w: r * (1 - u) ** .8 + .002, h: r * (1 - u) ** .8 + .002 }; }), seg);
}
export function join(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((p) => (p.index ? p.toNonIndexed() : p)), g = new THREE.BufferGeometry();
  for (const [n, size] of [['position', 3], ['normal', 3], ['uv', 2]] as const) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(flat.flatMap((p) => [...p.getAttribute(n).array])), size));
  return g;
}
export const both = (f: (m: number) => THREE.BufferGeometry) => [f(1), f(-1)];
/** Fangs along a jaw: `z` is where they root and `d` which way they point. */
const teeth = (z: number, d: number, from: number, to: number, wide: (y: number) => number) => both((m) => join([0, 1, 2, 3, 4].map((i) => { const y = from + (to - from) * i / 4, l = (i === 3 || i === 4 ? .15 : .085) * (i % 2 ? .85 : 1); return thorn([v3(m * wide(y), y, z), v3(m * wide(y) * .97, y + .012, z + d * l * .5), v3(m * wide(y) * .86, y - .012, z + d * l)], .02, 5, 4); })));
/** Head of the dragon, its neck at the origin, looking along +y with its brow towards +z. */
const SKULL = join([
  loft(straight([[-.32, .2, .2, -.03], [-.12, .25, .24, 0], [.08, .3, .26, .03], [.24, .29, .23, .06], [.36, .23, .17, .05], [.52, .175, .115, .025], [.72, .155, .095, .02], [.86, .165, .105, .035], [.96, .12, .08, .025], [1.02, .02, .02, .01]]), 18),
  ...both((m) => thorn([v3(m * .16, .1, .22), v3(m * .27, -.12, .36), v3(m * .33, -.42, .42), v3(m * .27, -.72, .6)], .062)), // horns, swept back
  ...both((m) => thorn([v3(m * .27, .02, .02), v3(m * .44, -.12, .06), v3(m * .56, -.36, .02)], .05)), ...both((m) => thorn([v3(m * .25, .0, -.12), v3(m * .38, -.16, -.12), v3(m * .44, -.36, -.2)], .04)), // cheek fins
  ...both((m) => thorn([v3(m * .12, .3, .2), v3(m * .2, .22, .28), v3(m * .22, .08, .33)], .045)), // brows
  ...teeth(-.03, -1, .48, .93, (y) => .165 - (y - .48) * .08),
]);
const JAW = join([loft(straight([[-.1, .2, .1, -.05], [.12, .2, .085, -.03], [.4, .15, .06, -.02], [.66, .12, .05, -.01], [.8, .1, .045, .0], [.87, .02, .02, .01]]), 14), ...teeth(.03, 1, .36, .8, (y) => .14 - (y - .36) * .08), thorn([v3(0, .7, -.05), v3(0, .62, -.16), v3(0, .46, -.24)], .035)]);
const EYE = new THREE.SphereGeometry(.04, 10, 8);

/** The head as three meshes of one skin: `gape` opens the jaw (0..1), `place` puts it in the world. */
export function maw(k: Kit, look: BodyLook, sec: number, size: number, place: (o: THREE.Object3D, q: number, t: number) => void, gape: (q: number) => number, eye: number, fade = (q: number) => 1 - smooth(.8, 1, q)) {
  const root = new THREE.Object3D(), hinge = new THREE.Object3D(); root.add(hinge); hinge.position.set(0, .04, -.13);
  const put = (from: THREE.Object3D) => (o: THREE.Object3D) => { from.updateWorldMatrix(true, false); from.matrixWorld.decompose(o.position, o.quaternion, o.scale); };
  k.body(SKULL, look, sec, (o, q, t) => { root.scale.setScalar(size); place(root, q, t); hinge.rotation.x = -gape(q) * .95; put(root)(o); }, { fade });
  k.body(JAW, look, sec, put(hinge), { fade });
  for (const m of [1, -1]) k.body(EYE, { as: 'plain', lit: eye, deep: eye, fill: 3, gain: 1.4 }, sec, (o) => { root.updateWorldMatrix(true, false); o.position.set(m * .205, .3, .15).applyMatrix4(root.matrixWorld); o.scale.setScalar(root.scale.x); }, { fade });
}

/** A long body that swims along `path` (0..1 of its way at every instant for its head; behind it, where it has been). `ends` says how far its head has come. */
export function serpent(k: Kit, look: BodyLook, sec: number, r: number, long: number, path: (q: number) => V3, fade = (q: number) => 1 - smooth(.8, 1, q), rings = 46, seg = 12, ends = (q: number) => q) {
  const first = Array.from({ length: rings }, (): Ring => ({ p: v3(), x: v3(1), z: v3(0, 0, 1), w: 1, h: 1 })), geo = loft(first, seg), pos = geo.getAttribute('position') as THREE.BufferAttribute, nor = geo.getAttribute('normal') as THREE.BufferAttribute;
  const t = v3(), x = v3(), z = v3(), n = v3(), prev = v3(1, 0, 0);
  k.body(geo, look, sec, (_, q, time) => {
    prev.set(1, 0, 0);
    for (let i = 0; i < rings; i++) {
      const u = i / (rings - 1), here = ends(q) - long * (1 - u), p = path(here); // ring 0 is the tip of the tail
      t.subVectors(path(here + .012), path(here - .012)); if (t.lengthSq() < 1e-10) t.set(0, 1, 0); t.normalize();
      x.copy(prev).addScaledVector(t, -prev.dot(t)); if (x.lengthSq() < 1e-6) x.set(0, 0, 1); x.normalize(); prev.copy(x); z.crossVectors(x, t);
      const w = r * Math.min(1, u * 3.2) ** .8 * (1 - .28 * smooth(.8, 1, u)) * (1 + .07 * Math.sin(u * 40 - time * 14));
      for (let s = 0; s <= seg; s++) { const a = s / seg * TAU, o = i * (seg + 1) + s; n.copy(x).multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a)); nor.setXYZ(o, n.x, n.y, n.z); pos.setXYZ(o, p.x + n.x * w, p.y + n.y * w, p.z + n.z * w); }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }, { fade, end: () => geo.dispose() });
}

const BIRD = loft(straight([[-.62, .1, .008, 0], [-.3, .07, .02, 0], [-.18, .07, .055, 0], [.05, .1, .09, 0], [.24, .075, .075, .01], [.34, .062, .062, .03], [.42, .04, .045, .03], [.5, .018, .022, .015], [.6, .003, .004, 0]]), 8);
/** A flock: `fly` says where the i-th is at every instant; it looks where it goes and beats its wings. */
export function flock(k: Kit, n: number, sec: number, size: number, fly: (i: number, q: number) => V3, lit = 0x20242f, deep = 0x040507) {
  const look: BodyLook = { as: 'solid', lit, deep, thick: 1, edge: .55, rim: 2.5, solid: true }, own = Array.from({ length: n }, () => ({ beat: rnd(17, 24), at: rnd(TAU), s: size * rnd(.75, 1.2) })), d = v3(), side = v3(), up = v3(), m = new THREE.Matrix4();
  const pose = (o: THREE.Object3D, i: number, q: number) => { const p = fly(i, q); d.subVectors(fly(i, q + .01), fly(i, q - .01)); if (d.lengthSq() < 1e-10) d.set(0, 0, 1); d.normalize(); side.crossVectors(d, UP).normalize(); up.crossVectors(side, d); o.quaternion.setFromRotationMatrix(m.makeBasis(side, d, up)); o.position.copy(p); o.scale.setScalar(own[i]!.s * smooth(0, .08, q)); };
  k.bodies(BIRD, look, n, sec, (o, i, q) => pose(o, i, q));
  k.bodies(SHAPES.wing, look, n * 2, sec, (o, j, q, t) => {
    const i = j >> 1, w = own[i]!, beat = Math.sin(t * w.beat + w.at); pose(o, i, q);
    o.rotateX(Math.PI / 2); // the wing lies in its own floor plane: its length to the side, its trailing edge behind
    if (j % 2) o.scale.x *= -1;
    o.rotateZ((j % 2 ? -1 : 1) * (beat * .75 + .12));
  });
}
/** Round a point at height `y`, `turns` times, closing or opening. */
export const spiral = (c: V3, r0: number, r1: number, y0: number, y1: number, turns: number, phase = 0) => (q: number) => { const k = clamp(q, -.6, 1.4); return c.clone().add(around(phase + k * TAU * turns, r0 + (r1 - r0) * k, y0 + (y1 - y0) * k)); };
export { aim };
