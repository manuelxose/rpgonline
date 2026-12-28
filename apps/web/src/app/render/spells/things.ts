/** Things that magic makes: a needle, an anchor, roots, the jaws of the deep, a cone of light. Lofted like the creatures, so that none of them is a bare solid. */
import * as THREE from 'three';
import { smooth, v3, type Kit, type V3 } from './kit';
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

/** A root that thins from where it leaves the ground to its tip, with its knots. */
export const root = (pts: V3[], r: number, n = 48) => cord(pts, (u) => r * (1 - u) ** .65 * (1 + .14 * Math.sin(u * 15) + .07 * Math.sin(u * 34)) + .004, n);
/** Roots that grow along their own length, hold, and draw back. */
export function roots(k: Kit, all: { pts: V3[]; r: number; wait?: number }[], sec: number, grown = .4) {
  for (const { pts, r, wait = 0 } of all) {
    const g = root(pts, r);
    k.body(g, { as: 'bark', lit: 0x9a764a, deep: 0x1a1109, thick: 1, edge: .3, rim: 2.4, solid: true }, sec, () => {}, { open: (q) => { const t = q * sec - wait; return t < grown ? 1.05 * smooth(0, 1, t / grown) ** .7 : t > sec - wait - .4 ? 1.05 * (1 - smooth(sec - wait - .4, sec - wait, t)) : 1.05; }, fade: () => 1, end: () => g.dispose() });
  }
}

/** One of the two jaws of something too big to be seen whole: hinged on the ground along x, its fangs meet the other's in the plane z = 0. */
const JAWS = join([
  new THREE.SphereGeometry(1, 30, 14, 0, Math.PI, 0, Math.PI / 2),
  new THREE.SphereGeometry(.9, 24, 12, 0, Math.PI, 0, Math.PI / 2),
  cord(Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return v3(-Math.cos(a) * .95, Math.sin(a) * .95, 0); }), () => .062, 40, 9), // the gum
  ...Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (i + .8) / 12.2, s = Math.sin(a), long = .3 + .16 * (i % 2) * s; return thorn([v3(-Math.cos(a) * .94, s * .94, -.02), v3(-Math.cos(a) * .9, s * .9, -.02 - long * .55), v3(-Math.cos(a) * .78, s * .78, -.02 - long)], .058, 7, 6); }),
  ...[.5, .85, 1.2].map((a, i) => thorn([v3(0, Math.cos(a) * .96, Math.sin(a) * .96), v3(0, Math.cos(a - .1) * 1.16, Math.sin(a - .1) * 1.16), v3(0, Math.cos(a - .28) * 1.34, Math.sin(a - .28) * 1.34)], .1 - i * .02, 6, 6)),
]);
/** They come up open round `c`, and close: `gape` is how far apart they are, from 1 to 0. */
export function jaws(k: Kit, c: V3, yaw: number, size: number, sec: number, rise: (q: number) => number, gape: (q: number) => number, fade: (q: number) => number) {
  k.bodies(JAWS, { as: 'scales', lit: 0x2fb8b4, deep: 0x04161e, thick: .97, edge: 1.1, rim: 2.6, fill: .1, tile: [22, 11], gain: .42, solid: true }, 2, sec, (o, i, q) => {
    o.rotation.order = 'YXZ'; o.rotation.set(gape(q) * 1.75, yaw + i * Math.PI, 0); o.position.copy(c).setY(c.y + rise(q)); o.scale.set(size * .82, size * 1.3, size * .92);
  }, { fade });
}

/** Light under a lantern: no edge between one side and the next. */
export const CONE = new THREE.ConeGeometry(1, 1, 56, 8, true).translate(0, .5, 0);
/** A bell that hangs from its crown at `top` and swings by `angle` about the way it faces. */
export const hang = (o: THREE.Object3D, top: V3, angle: number, size: number, yaw = 0) => { o.rotation.order = 'YXZ'; o.rotation.set(0, yaw, angle); o.scale.setScalar(size); o.position.set(0, -1.1 * size, 0).applyEuler(o.rotation).add(top); };
/** The two directions of the plane that faces whoever looks. */
export function facing(k: Kit, c: V3): [V3, V3] { const d = k.eye.clone().sub(c); if (d.lengthSq() < 1e-6) d.set(0, 1, 1); d.normalize(); const x = v3().crossVectors(UP, d); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); return [x, v3().crossVectors(d, x)]; }
/** A front of waves that opens along `dir` from `c`, broken where the air breaks it. */
export function waves(k: Kit, look: Parameters<Kit['ribbon']>[0], c: () => V3, dir: V3, sec: number, reach: (q: number) => number, spread: number, y = 0, tilt = 0) {
  const d = dir.clone().setY(0); if (d.lengthSq() < 1e-6) d.set(0, 0, 1); d.normalize(); const side = v3(d.z, 0, -d.x);
  k.ribbon({ n: 30, ...look }, sec, (pts, q, t) => { const p = c(), r = reach(q); pts.forEach((x, i) => { const u = i / (pts.length - 1) * 2 - 1, a = u * spread; x.copy(p).addScaledVector(d, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r); x.y += y + tilt * (1 - u * u) + .014 * Math.sin(u * 5 + t * 12); }); }, { fade: (q) => Math.min(1, q * 8) * (1 - q) ** .8 });
}

