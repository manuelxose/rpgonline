/** Things that magic makes: a needle, an anchor, roots, the jaws of the deep, a cone of light. Lofted like the creatures, so that none of them is a bare solid. */
import * as THREE from 'three';
import { rnd, SHAPES, smooth, TAU, v3, type BodyLook, type Kit, type V3 } from './kit';
import { both, join, loft, straight, thorn, type Ring } from './beasts';
import { UP } from './phrases';

/** A cord along a curve, as thick as `r` says at each part of its way. Its `v` runs from one end to the other, so `open` makes it grow. */
export function cord(pts: V3[], r: (u: number) => number, n = 30, seg = 10) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), x = v3(), t = v3();
  return loft(Array.from({ length: n }, (_, i): Ring => {
    const u = i / (n - 1); c.getTangent(u, t); x.crossVectors(t, Math.abs(t.y) > .95 ? v3(0, 0, 1) : UP).normalize();
    return { p: c.getPoint(u), x: x.clone(), z: v3().crossVectors(x, t).normalize(), w: r(u), h: r(u) };
  }), seg);
}

/** One unit long, from its eye at the origin to its point. */
export const NEEDLE = join([loft(straight([[.1, .018, .018, 0], [.16, .024, .02, 0], [.3, .02, .02, 0], [.75, .015, .015, 0], [1, .001, .001, 0]]), 10), new THREE.TorusGeometry(.036, .013, 8, 18).scale(1, 1.5, 1).translate(0, .055, 0)]);

/** One unit tall: ring, stock, shank and the two arms with their flukes, the crown at the origin. */
export const ANCHOR = join([
  loft(straight([[.02, .05, .045, 0], [.2, .042, .036, 0], [.7, .032, .028, 0], [.88, .04, .034, 0], [.93, .01, .01, 0]]), 12),
  new THREE.TorusGeometry(.085, .02, 10, 26).translate(0, 1, 0),
  new THREE.CylinderGeometry(.02, .02, .52, 10).rotateZ(Math.PI / 2).translate(0, .78, 0), ...both((m) => new THREE.SphereGeometry(.036, 10, 8).translate(m * .26, .78, 0)),
  cord([v3(-.4, .36, 0), v3(-.27, .12, 0), v3(0, .015, 0), v3(.27, .12, 0), v3(.4, .36, 0)], (u) => .022 + .03 * Math.sin(u * Math.PI), 22),
  ...both((m) => thorn([v3(m * .33, .2, 0), v3(m * .43, .34, 0), v3(m * .44, .54, 0)], .085, 6, 6)), // each fluke rakes back over its arm
]);

/** A monks' lamp: ring, cap, four bars and a foot; its flame burns at the origin. */
export const LAMP = join([
  loft(straight([[.26, .2, .2, 0], [.3, .19, .19, 0], [.42, .08, .08, 0], [.5, .03, .03, 0]]), 8), loft(straight([[-.3, .16, .16, 0], [-.26, .2, .2, 0], [-.2, .19, .19, 0], [-.19, .01, .01, 0]]), 8), new THREE.TorusGeometry(.07, .016, 8, 18).translate(0, .57, 0),
  ...[0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(.013, .013, .48, 6).translate(.16 * Math.cos(i * Math.PI / 2 + .4), .03, .16 * Math.sin(i * Math.PI / 2 + .4))),
]);

/** A root that thins from where it leaves the ground to its tip, no two of them alike: swollen where it was held back, starved elsewhere, with a knot or two. */
export function root(pts: V3[], r: number, n = 56) {
  const [a, b, c] = [rnd(TAU), rnd(TAU), rnd(.2, .7)], g = cord(pts, (u) => r * (1 - u) ** .6 * (1 + .26 * Math.sin(u * 9 + a) + .16 * Math.sin(u * 23 + b) + .55 * Math.exp(-(((u - c) / .035) ** 2))) + .004, n, 11), p = g.getAttribute('position'), o = g.getAttribute('normal');
  for (let i = 0; i < p.count; i++) { const s = i % 12 % 11, k = r * .2 * Math.sin(s * 1.9 + Math.floor(i / 12) * .35 + a); p.setXYZ(i, p.getX(i) + o.getX(i) * k, p.getY(i) + o.getY(i) * k, p.getZ(i) + o.getZ(i) * k); } // never round
  g.computeVertexNormals(); return g;
}
/** Roots that grow along their own length, hold, and draw back. */
export function roots(k: Kit, all: { pts: V3[]; r: number; wait?: number }[], sec: number, grown = .4) {
  for (const { pts, r, wait = 0 } of all) {
    const g = root(pts, r);
    k.body(g, { as: 'bark', lit: 0x6e5236, deep: 0x100a06, thick: 1, edge: .16, rim: 2.8, solid: true }, sec, () => {}, { open: (q) => { const t = q * sec - wait; return t < grown ? 1.05 * smooth(0, 1, t / grown) ** .7 : t > sec - wait - .4 ? 1.05 * (1 - smooth(sec - wait - .4, sec - wait, t)) : 1.05; }, fade: () => 1, end: () => g.dispose() });
  }
}

/** One of the two jaws of something too big to be seen whole: hinged on the ground along x, its fangs meet the other's in the plane z = 0. */
const snout = (g: THREE.BufferGeometry) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = Math.max(0, p.getY(i)), k = 1 - .38 * smooth(.3, 1, y); p.setXYZ(i, p.getX(i) * k, y * (1 + .22 * y), p.getZ(i) * (1 - .2 * smooth(.3, 1, y))); } g.computeVertexNormals(); return g; }; // it narrows towards the nose
const JAWS = snout(join([
  new THREE.SphereGeometry(1, 30, 14, 0, Math.PI, 0, Math.PI / 2),
  new THREE.SphereGeometry(.9, 24, 12, 0, Math.PI, 0, Math.PI / 2),
  cord(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return v3(-Math.cos(a) * .97, Math.sin(a) * .97, 0); }), () => .07, 40, 9), // the gum
  ...[.5, .85, 1.2].map((a, i) => thorn([v3(0, Math.cos(a) * .96, Math.sin(a) * .96), v3(0, Math.cos(a - .1) * 1.16, Math.sin(a - .1) * 1.16), v3(0, Math.cos(a - .28) * 1.34, Math.sin(a - .28) * 1.34)], .1 - i * .02, 6, 6)),
]));
/** Its fangs are outside, like a crocodile's: shut, they are what is seen of it. */
const FANGS = snout(join(Array.from({ length: 12 }, (_, i) => { const a = Math.PI * (i + .75) / 12.5, s = Math.sin(a), c = -Math.cos(a), long = .34 + .18 * (i % 2); return thorn([v3(c * .99, s * .99, .05), v3(c * 1.13, s * 1.13, -.02 - long * .5), v3(c * 1.1, s * 1.1, -.02 - long)], .066, 8, 8); })));
/** Its eyes, on the jaw turned to whoever looks, and the ridge of bone over each. */
const LOOK = [snout(join([1, -1].map((m) => new THREE.SphereGeometry(.068, 14, 10).scale(1.3, .7, .6).rotateZ(m * .5).translate(m * .46, .5, .74)))), snout(join([1, -1].map((m) => thorn([v3(m * .2, .5, .84), v3(m * .5, .66, .72), v3(m * .84, .66, .42), v3(m * 1.0, .8, .2)], .085, 8, 10))))] as const;
/** They come up open round `c`, and close: `gape` is how far apart they are, from 1 to 0. */
export function jaws(k: Kit, c: V3, yaw: number, size: number, sec: number, rise: (q: number) => number, gape: (q: number) => number, fade: (q: number) => number, open: (q: number) => number = () => 1.05) {
  if ((k.eye.x - c.x) * Math.sin(yaw) + (k.eye.z - c.z) * Math.cos(yaw) < 0) yaw += Math.PI;
  const put = (o: THREE.Object3D, i: number, q: number) => { o.rotation.order = 'YXZ'; o.rotation.set(gape(q) * 1.75, yaw + i * Math.PI, 0); o.position.copy(c).setY(c.y + rise(q)); o.scale.set(size * .9, size * 1.42, size * .84); };
  k.bodies(JAWS, { as: 'scales', lit: 0x2fb8b4, deep: 0x04161e, thick: .97, edge: 1.1, rim: 2.6, fill: .1, tile: [22, 11], gain: .42, solid: true }, 2, sec, put, { fade, open });
  k.bodies(FANGS, { as: 'solid', lit: 0xc8dcc8, deep: 0x23403c, thick: 1, edge: .5, rim: 2.4, solid: true }, 2, sec, put, { fade: (q) => fade(q) ** 5 });
  k.bodies(LOOK[0], { as: 'plain', lit: 0xb8d048, deep: 0x4a6a08, fill: .9, gain: .8 }, 1, sec, put, { fade, open }); k.bodies(LOOK[1], { as: 'scales', lit: 0x2fb8b4, deep: 0x04161e, thick: .97, edge: .8, rim: 2.6, tile: [6, 14], gain: .4, solid: true }, 1, sec, put, { fade, open });
}

/** Whoever stands under a hood, with the hood open: what is in it lies deeper than its brim. */
export const HOODED = (() => {
  const g = SHAPES.wraith.clone(), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i) - .09, side = Math.abs(p.getX(i)) / .085; if (z > 0 && y > .9 && y < 1.19) p.setZ(i, p.getZ(i) - .125 * smooth(1, .45, side) * smooth(.92, 1, y) * smooth(1.18, 1.11, y)); }
  g.computeVertexNormals(); return g;
})();
/** Light under a lantern: no edge between one side and the next. */
export const CONE = new THREE.ConeGeometry(1, 1, 56, 8, true).translate(0, .5, 0);
/** A bell that hangs from its crown at `top` and swings by `angle` about the way it faces. */
export const hang = (o: THREE.Object3D, top: V3, angle: number, size: number, yaw = 0) => { o.rotation.order = 'YXZ'; o.rotation.set(0, yaw, angle); o.scale.setScalar(size); o.position.set(0, -1.1 * size, 0).applyEuler(o.rotation).add(top); };
/** The two directions of the plane that faces whoever looks. */
export function facing(k: Kit, c: V3): [V3, V3] { const d = k.eye.clone().sub(c); if (d.lengthSq() < 1e-6) d.set(0, 1, 1); d.normalize(); const x = v3().crossVectors(UP, d); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); return [x, v3().crossVectors(d, x)]; }
/** A front of waves that opens along `dir` from `c`, broken where the air breaks it. */
export function waves(k: Kit, look: Parameters<Kit['ribbon']>[0], c: () => V3, dir: V3, sec: number, reach: (q: number) => number, spread: number, y = 0, tilt = 0, fade = (q: number) => Math.min(1, q * 8) * (1 - q) ** .8) {
  const d = dir.clone().setY(0); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize(); const side = v3(d.z, 0, -d.x);
  k.ribbon({ n: 30, ...look }, sec, (pts, q, t) => { const p = c(), r = reach(q); pts.forEach((x, i) => { const u = i / (pts.length - 1) * 2 - 1, a = u * spread; x.copy(p).addScaledVector(d, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r); x.y += y + tilt * (1 - u * u) + .014 * Math.sin(u * 5 + t * 12); }); }, { fade });
}

/** A piece of something turned on a wheel or cast in a mould: curved, as thick as its wall, its outline broken. The broken edge comes apart from the skin, so that it can glow. */
export function sherd(outline: [number, number][], bend: number, wall: number) {
  const on = (x: number, y: number, h: number) => { const r = 1 / bend + h; return v3(Math.sin(x * bend) * r, y, Math.cos(x * bend) * r - 1 / bend); }, n = outline.length, cx = outline.reduce((t, p) => t + p[0], 0) / n, cy = outline.reduce((t, p) => t + p[1], 0) / n, rings = 4;
  const mesh = (p: V3[], uv: number[]) => { const g = new THREE.BufferGeometry().setFromPoints(p).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
  const skin: V3[] = [], at: number[] = [], cut: V3[] = [];
  const tri = (h: number, ...c: [number, number][]) => { for (const [x, y] of h ? c : c.reverse()) { skin.push(on(x, y, h)); at.push(x + .5, y); } };
  outline.forEach((a, i) => { const b = outline[(i + 1) % n]!, to = (p: [number, number], k: number): [number, number] => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k];
    for (const h of [0, wall]) for (let j = 0; j < rings; j++) { const [k, l] = [j / rings, (j + 1) / rings]; tri(h, to(a, k), to(b, l), to(a, l)); if (j) tri(h, to(a, k), to(b, k), to(b, l)); }
    const [p, q, r, s] = [on(...a, 0), on(...b, 0), on(...b, wall), on(...a, wall)]; cut.push(p, q, r, p, r, s); });
  return { skin: mesh(skin, at), edge: mesh(cut, cut.map(() => .5).concat(cut.map(() => .5))) };
}
/** Of a jar, of a tile and of a pipe: no two that fall together are the same. */
export const POTTERY = [sherd([[-.3, .04], [.05, -.02], [.34, .16], [.26, .5], [.36, .78], [.02, .98], [-.2, .8], [-.36, .46]], 1.9, .07), sherd([[-.36, .1], [-.02, .02], [.3, .3], [.38, .66], [.06, .72], [-.26, .94], [-.4, .5]], 2.6, .08), sherd([[-.16, .0], [.22, .1], [.18, .52], [.34, .92], [-.06, .84], [-.24, .36]], 1.5, .09)];
/** Of the mouth of a bell: its thick lip, a moulding, and the break above them. */
export const BELL_METAL = (() => {
  const wall = sherd([[-.46, 0], [-.16, .02], [.14, 0], [.45, .01], [.4, .17], [.42, .34], [.27, .44], [.31, .6], [.1, .56], [.0, .76], [-.17, .6], [-.3, .67], [-.34, .4], [-.47, .24]], 1.7, .17);
  const [lip, band] = [sherd([[-.46, 0], [.45, 0], [.43, .13], [-.46, .14]], 1.7, .25), sherd([[-.37, .3], [.4, .3], [.35, .36], [-.36, .36]], 1.7, .21)];
  return { skin: join([wall.skin, lip.skin, lip.edge, band.skin, band.edge]), edge: wall.edge };
})();
/** A flake struck from black glass: flat, its outline a leaf broken anyhow, thin as nothing at the edge. Its light runs only along that edge (`pane`). */
export const FLAKE = (() => {
  const rim: [number, number][] = [[-.05, 0], [.12, .06], [.2, .24], [.13, .4], [.21, .6], [.1, .8], [.02, 1], [-.08, .82], [-.2, .62], [-.15, .44], [-.22, .26], [-.14, .08]], pos: number[] = [], uv: number[] = [];
  for (const m of [1, -1]) { const top = [v3(.02, .28, .055 * m), v3(-.04, .66, .045 * m)], near = (y: number) => (y < .46 ? 0 : 1);
    const add = (...v: [V3, number][]) => { for (const [p, e] of m > 0 ? v : v.reverse()) { pos.push(p.x, p.y, p.z); uv.push(e, .5); } };
    rim.forEach((a, i) => { const b = rim[(i + 1) % rim.length]!, [p, q] = [v3(...a, 0), v3(...b, 0)], [i0, i1] = [near(a[1]), near(b[1])]; add([p, 0], [q, 0], [top[i0]!, .5]); if (i0 !== i1) add([q, 0], [top[i1]!, .5], [top[i0]!, .5]); }); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
})();
/** An arm to the elbow that gropes upwards out of the ground, its fingers half shut towards +z. */
export const ARM = join([
  loft([[-.5, .085, .075], [-.2, .09, .08], [.1, .07, .062], [.26, .056, .046], [.34, .07, .042], [.46, .1, .045], [.55, .095, .038], [.58, .03, .02]].map(([y, w, h]): Ring => ({ p: v3(.03 * Math.sin(y! * 4), y!, .02 * Math.cos(y! * 3)), x: v3(1), z: v3(0, 0, 1), w: w!, h: h! })), 12),
  ...[-1.5, -.5, .5, 1.5].map((i) => thorn([v3(i * .05, .52, 0), v3(i * .075, .68, .02), v3(i * .078, .78 - Math.abs(i) * .02, .07), v3(i * .07, .8 - Math.abs(i) * .03, .17)], .034, 7, 9)), thorn([v3(.08, .36, .01), v3(.17, .44, .05), v3(.18, .55, .11), v3(.14, .62, .16)], .036, 7, 8),
]);
/** Several shapes thrown together, each with its own look at the edge. */
export function shards(k: Kit, n: number, sec: number, look: BodyLook, edge: BodyLook | undefined, place: (o: THREE.Object3D, i: number, q: number, t: number) => void, fade: (q: number) => number = () => 1) {
  POTTERY.forEach((p, j) => { const mine = Math.ceil((n - j) / POTTERY.length); if (mine < 1) return; const put = (o: THREE.Object3D, i: number, q: number, t: number) => place(o, i * POTTERY.length + j, q, t);
    k.bodies(p.skin, look, mine, sec, put, { fade }); if (edge) k.bodies(p.edge, edge, mine, sec, put, { fade }); });
}
