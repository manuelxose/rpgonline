/** Turns of phrase the spells share: how power gathers, how things travel, how they burst. What each spell says with them is in the book. */
import * as THREE from 'three';
import { around, ball, clamp, disc, Kit, out, rnd, SHAPES, smooth, spurt, swell, TAU, v3, type Shape, type BodyLook, type Course, type RibbonLook, type V3 } from './kit';

/** Where a spell happens. `to` is the ground it falls on; `chest`, the height a shot arrives at; `r`, how far its area reaches (0: one figure). */
export interface Stage {
  /** Where the power gathers: the weapon, the hand, or the mouth of whatever has no hands. */
  hand: () => V3;
  /** Another part of the caster's body, by the name of its bone; the hand if they have no such thing. */
  part?: (bone: string) => V3;
  from: V3; to: V3; chest: V3; r: number;
  /** Where whoever it falls on is at this instant, dragged or thrown as they may be: `to` is where they stood. */
  body?: () => V3;
  /** A part of their body, by the name of its bone. */
  limb?: (bone: string) => V3;
  /** The figure of the caster or of whoever it falls on, for a shadow or a skin of them. */
  shape?: (who: 'from' | 'to', live?: boolean) => Shape | null;
  /** What the caster had on the board and gives up for this: seals, a servant, an anchor. */
  spent?: V3[];
  /** The caster and those of their side within reach. */
  near?: () => V3[];
  /** What it has brought to light: the traps nobody knew of. */
  found?: V3[];
  /** Those of the other side within reach. */
  foes?: () => V3[];
  /** Which of its targets this is, from 0. */
  nth?: number;
  /** Where whoever it falls on goes next because of it. */
  goes?: V3;
  /** It went past whoever it was meant for: `to` is the bare floor beside them, and nothing closes on it. */
  miss?: boolean;
}
/** Seconds from the spell of a passage taking someone until they stand at the other end. */
export const PASSAGE = .26;
export interface Spell {
  hue: number;
  /** Bone it is born from when it is not the weapon in hand, and how far from it. */
  source?: [bone: string, x?: number, y?: number, z?: number];
  /** Seconds between leaving the hand and landing, for the distance it covers. Absent: at once. */
  air?: (metres: number) => number;
  /** While the gesture winds up, for as long as that lasts. */
  charge?: (k: Kit, s: Stage, seconds: number) => void;
  /** From the instant it is let go until it lands. */
  fly?: (k: Kit, s: Stage, seconds: number) => void;
  land?: (k: Kit, s: Stage) => void;
  /** What falls a turn later first shows on the ground, as its warning is given. */
  warn?: (k: Kit, s: Stage) => void;
  /** On each figure an area spell catches, when its own dice have settled. */
  touch?: (k: Kit, at: V3, s: Stage) => void;
  /** It takes the figure from one place to another: whoever moves is gone when it lands and stands at the other end `PASSAGE` seconds later. */
  passage?: boolean;
  /** How hard the ground takes it. */
  quake?: number;
}
export const UP = v3(0, 1, 0);
export const above = (p: V3, y: number) => p.clone().setY(p.y + y);
/** Seconds of flight at `speed` metres a second, never so short that it is not seen. */
export const at = (speed: number, least = .16) => (d: number) => Math.max(least, d / speed);

/** From a to b, bowed upwards by `arc` and sideways by `sway`. */
export function way(a: V3, b: V3, arc = 0, sway = 0) {
  const o = a.clone(), side = v3(b.z - a.z, 0, a.x - b.x).normalize();
  return (k: number) => o.clone().lerp(b, k).addScaledVector(UP, Math.sin(k * Math.PI) * arc).addScaledVector(side, Math.sin(k * Math.PI) * sway);
}
/** Along the ground, a little above it. */
export const crawl = (s: Stage, y = .05) => { const a = above(s.from, y), b = above(s.to, y); return (k: number) => a.clone().lerp(b, k); };
export const aim = (o: THREE.Object3D, dir: V3) => o.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
const heading = (w: (k: number) => V3, k: number) => w(Math.min(1, k + .02)).sub(w(Math.max(0, k - .02)));

// ------------------------------------------------------------------ gathering
/** Motes drawn in to the hand. */
export const draw = (k: Kit, s: Stage, sec: number, lit: number, deep: number, n = 60, r = .55, size = .07) =>
  k.spray({ as: 'mote', lit, deep, pull: 1.7, swirl: 3.2 }, () => ({ p: s.hand().add(ball(r)), life: rnd(.25, .5), s: size, to: size * .4 }), { rate: n, seconds: Math.max(.05, sec - .2), core: s.hand });
/** What grows in the hand until it is let go. */
export const kernel = (k: Kit, s: Stage, sec: number, look: BodyLook, r: number, geo: THREE.BufferGeometry = SHAPES.orb) =>
  k.body(geo, look, sec, (o, q, t) => { o.position.copy(s.hand()); o.rotation.set(t * 2.1, t * 3.3, 0); o.scale.setScalar(Math.max(.001, r * out(q, 2) * (1 + .06 * Math.sin(t * 34)))); }, { fade: () => 1 });
/** The glare round what shines too much to be looked at: a halo without a rim. */
export const halo = (k: Kit, p: () => V3, sec: number, size: number, lit: number, deep: number, gain = .3) => k.spray({ as: 'mote', lit, deep, gain }, (_, q) => ({ p: p(), life: .12, s: size * (.3 + .7 * q) }), { rate: 34, seconds: sec });
export const glow = (k: Kit, s: Stage, sec: number, color: number, power = 3) => k.light(color, sec, (q) => power * q * q, s.hand);

// ------------------------------------------------------------------ flying
export function comet(k: Kit, w: (q: number) => V3, sec: number, look: BodyLook, r: number, geo: THREE.BufferGeometry = SHAPES.orb, spin = 7) {
  k.body(geo, look, sec, (o, q, t) => { o.position.copy(w(q)); o.rotation.set(t * spin, t * spin * 1.4, 0); o.scale.setScalar(r); }, { fade: () => 1 });
}
/** A lance, a needle, a shard: it points where it goes. */
export function lance(k: Kit, w: (q: number) => V3, sec: number, look: BodyLook, thick: number, long: number, geo: THREE.BufferGeometry = SHAPES.crystal, spin = 0) {
  k.body(geo, look, sec, (o, q, t) => { const d = heading(w, q).normalize(); aim(o, d); if (spin) o.rotateY(t * spin); o.scale.set(thick, long, thick); o.position.copy(w(q)).addScaledVector(d, -long * .5); }, { fade: () => 1 });
}
export const tail = (k: Kit, w: (q: number) => V3, sec: number, look: RibbonLook, span = .28) => k.trail(look, (t) => w(clamp(t / sec)), sec, span);
/** A thinner trail that winds about the way. */
export const twine = (k: Kit, w: (q: number) => V3, sec: number, look: RibbonLook, r: number, phase: number, turns = 3, span = .3) => k.trail(look, (t) => { const q = clamp(t / sec), a = phase + q * TAU * turns, d = heading(w, q).normalize(), x = v3().crossVectors(d, UP).normalize(), y = v3().crossVectors(x, d); return w(q).addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r); }, sec, span);
export const carried = (k: Kit, w: (q: number) => V3, sec: number, color: number, power = 3) => { let at = 0; k.light(color, sec, (q) => { at = q; return power * (.35 + .65 * q); }, () => above(w(at), .3)); };
/** For whoever wants nothing that travels: a thread of its colour from the hand to where it goes, that comes and fades. */
export function thread(k: Kit, s: Stage, sec: number, hue: number) {
  const a = s.hand(), w = way(a, s.chest, a.distanceTo(s.chest) * .06), deep = new THREE.Color(hue).multiplyScalar(.35).getHex();
  k.ribbon({ as: 'energy', lit: hue, deep, w: (u) => .05 + .05 * u, gain: .9 }, sec + .2, (pts) => pts.forEach((p, i) => p.copy(w(i / (pts.length - 1)))));
}
/** A whip of light or water from the hand: it reaches the mark at the end of its flight and then lets go from the hand. */
export const whip = (k: Kit, s: Stage, sec: number, look: Parameters<Kit['ribbon']>[0], bow: number, stay = .32) => {
  const from = s.hand(), w = way(from, s.chest, .16, bow), all = sec + stay;
  k.ribbon({ n: 40, ...look }, all, (pts, _, t) => {
    const reach = out(t / sec, 2), gone = s.hand().sub(from); // the hand goes on with its gesture, and what is near it goes along
    pts.forEach((p, i) => { const u = i / (pts.length - 1); p.copy(w(u * reach)).addScaledVector(UP, Math.sin(u * 9 - t * 26) * .11 * u * (1 - u) * 4 * (1.2 - reach)).addScaledVector(gone, (1 - u) ** 2); });
  }, { tail: (q) => (q * all < sec ? -.2 : ((q * all - sec) / stay) * 1.25 - .2), fade: () => 1 });
};
/** Grains shed along the way. */
export const shed = (k: Kit, w: (q: number) => V3, sec: number, look: Parameters<Kit['spray']>[0], rate: number, g: { life: number; s: number; to?: number; v?: number; up?: number }) =>
  k.spray(look, (_, q) => ({ p: w(q).add(ball(.04)), v: ball(g.v ?? .25).add(v3(0, g.up ?? 0, 0)), life: rnd(g.life * .6, g.life), s: g.s * rnd(.7, 1.2), to: g.to ?? g.s * .3, spin: rnd(-6, 6) }), { rate, seconds: sec });

// ------------------------------------------------------------------ bursting
export const sparks = (k: Kit, p: V3, lit: number, n: number, fast = 4, life = .45, fall = 5) =>
  k.spray({ as: 'spark', lit, stretch: .55, drag: 2.4, fall }, () => ({ p, v: v3().randomDirection().setY(rnd(-.2, 1)).normalize().multiplyScalar(rnd(fast * .35, fast)), life: rnd(life * .5, life), s: rnd(.022, .042) }), { count: n });
export const motes = (k: Kit, p: V3, lit: number, deep: number, n: number, r = .4, rise = .7, life = 1.1, size = .06) =>
  k.spray({ as: 'mote', lit, deep, wander: .35, drag: .6 }, () => ({ p: p.clone().add(disc(r, rnd(.5))), v: v3(0, rnd(rise * .4, rise), 0), life: rnd(life * .5, life), s: size * rnd(.6, 1.3), to: size * .3 }), { count: n });
export const flames = (k: Kit, p: V3, n: number, r: number, size: number, life = .6, rise = 1.2, lit = 0xff8a26, deep = 0xb01c04, gain = 1) =>
  k.spray({ as: 'flame', lit, deep, gain, drag: 2.6, fall: -rise, wander: .2 }, () => { const d = disc(r); return { p: p.clone().add(d.clone().multiplyScalar(.35)), v: d.multiplyScalar(2.4).setY(rnd(.2, 1.1) * (r + .3)), life: rnd(life * .55, life), s: size * rnd(.6, 1), to: size * rnd(1, 1.5) }; }, { count: n });
/** A fire that stays alight; given a function, it goes wherever that goes. */
export const blaze = (k: Kit, p: V3 | (() => V3), r: number, h: number, sec: number, rate: number, size = .3, lit = 0xff8a26, deep = 0xb01c04) =>
  k.spray({ as: 'flame', lit, deep, wander: .18 }, (_, q) => ({ p: (typeof p === 'function' ? p() : p.clone()).add(disc(r)), v: v3(0, h * rnd(.8, 1.4), 0), life: rnd(.3, .6), s: size * (1 - q * .5), to: size * .35 }), { rate, seconds: sec, count: rate * .08 });
/** A jet of fire out of a crack, `h` metres high, for as long as it has breath. */
export const geyser = (k: Kit, p: V3, r: number, h: number, sec: number, lit = 0xff7a1e, deep = 0x9a1802) => {
  k.spray({ as: 'flame', lit, deep, wander: .1, drag: 1.2 }, (_, q) => { const up = (1 - .55 * q) * rnd(.7, 1.15); return { p: p.clone().add(disc(r * .5, .02)), v: v3(rnd(-r, r), h * 3.4 * up, rnd(-r, r)), life: rnd(.26, .42), s: r * rnd(1.1, 1.7), to: r * rnd(2, 3) }; }, { rate: 74, seconds: sec, count: 7 });
  k.spray({ as: 'spark', lit, stretch: .4, fall: 7 }, () => ({ p, v: spurt(v3(0, 1, 0), .35, h * 2.6), life: rnd(.3, .7), s: rnd(.02, .035) }), { rate: 26, seconds: sec });
};
export const smoke = (k: Kit, p: V3, n: number, r: number, size: number, life = 1.3, o: { lit?: number; deep?: number; thick?: number; rise?: number; out?: number; heat?: number } = {}) =>
  k.spray({ as: 'smoke', lit: o.lit ?? 0x5a524c, deep: o.deep ?? 0x15110f, thick: o.thick ?? .5, heat: o.heat ?? 0, drag: 2.2, fall: -(o.rise ?? .5), wander: .25 }, () => { const d = disc(r); return { p: p.clone().add(d), v: d.clone().multiplyScalar(o.out ?? 1.2).setY(rnd(.1, .5)), life: rnd(life * .6, life), s: size * rnd(.5, .8), to: size * rnd(1.2, 1.8) }; }, { count: n });
export const embers = (k: Kit, p: V3, n: number, r: number, lit = 0xffa03c, deep = 0xc02a06, rise = 1.5, life = 1.3) =>
  k.spray({ as: 'mote', lit, deep, drag: .9, wander: .9, fall: -.3 }, () => ({ p: p.clone().add(disc(r)), v: ball(1.1).setY(rnd(rise * .3, rise)), life: rnd(life * .4, life), s: rnd(.025, .05), to: .012 }), { count: n });
export const splash = (k: Kit, p: V3, n: number, fast: number, lit: number, deep: number, size = .07, r = .1) =>
  k.spray({ as: 'drop', lit, deep, fall: 8, drag: .4, stretch: .12 }, () => { const d = disc(1); return { p: p.clone().add(disc(r)), v: d.multiplyScalar(fast * .55).setY(rnd(fast * .35, fast)), life: rnd(.35, .75), s: size * rnd(.5, 1.3), to: size * .5 }; }, { count: n });
export const scraps = (k: Kit, p: V3, n: number, r: number, lit: number, deep: number, o: { up?: number; life?: number; size?: number; swirl?: number; heat?: number; core?: V3 } = {}) =>
  k.spray({ as: 'scrap', lit, deep, heat: o.heat ?? 1, drag: 1.2, fall: .35, wander: .7, swirl: o.swirl ?? 0 }, () => ({ p: p.clone().add(disc(r, rnd(.2))), v: v3(rnd(-.4, .4), rnd(.2, o.up ?? 1.4), rnd(-.4, .4)), life: rnd(.6, o.life ?? 1.6), s: (o.size ?? .055) * rnd(.5, 1.3), spin: rnd(-4, 4) }), { count: n, core: () => o.core ?? p });
export const flakes = (k: Kit, p: V3, n: number, fast: number, lit = 0xcdf2ff, deep = 0x4d94c8, size = .07, fall = 4) =>
  k.spray({ as: 'flake', lit, deep, fall, drag: 1.6 }, () => ({ p, v: v3().randomDirection().multiplyScalar(rnd(fast * .3, fast)).add(v3(0, fast * .25, 0)), life: rnd(.4, .9), s: size * rnd(.5, 1.3), spin: rnd(-9, 9) }), { count: n });
/** Solid pieces thrown from a point; they fall and lie on the ground until they dwindle. */
export function debris(k: Kit, p: V3, floor: number, n: number, fast: number, look: BodyLook, size: [number, number, number], dir?: V3, life = 1.1, geo: THREE.BufferGeometry = SHAPES.chip) {
  const bits = Array.from({ length: n }, () => ({ p: p.clone(), v: (dir ? spurt(dir, .9, fast) : v3().randomDirection().multiplyScalar(rnd(fast * .35, fast))).add(v3(0, fast * .3, 0)), r: v3().randomDirection().multiplyScalar(9), a: v3().randomDirection().multiplyScalar(Math.PI), s: rnd(.5, 1.3) }));
  let then = 0;
  k.bodies(geo, look, n, life, (o, i, q, t) => {
    const b = bits[i]!, dt = t - then; if (i === n - 1) then = t;
    b.v.y -= 7.5 * dt; b.p.addScaledVector(b.v, dt); b.a.addScaledVector(b.r, dt);
    if (b.p.y < floor + .02) { b.p.y = floor + .02; b.v.y *= -.3; b.v.x *= .55; b.v.z *= .55; b.r.multiplyScalar(.6); }
    o.position.copy(b.p); o.rotation.set(b.a.x, b.a.y, b.a.z); o.scale.set(size[0], size[1], size[2]).multiplyScalar(b.s * (1 - smooth(.7, 1, q)) + .0001);
  });
}
/** Crystals that break out of the ground. `spot` says where each stands, how it leans, how tall and when. */
export function grow(k: Kit, look: BodyLook, n: number, sec: number, spot: (i: number) => { p: V3; lean: V3; h: number; w: number; wait: number }, geo: THREE.BufferGeometry = SHAPES.crystal) {
  const all = Array.from({ length: n }, (_, i) => ({ ...spot(i), yaw: rnd(TAU) }));
  k.bodies(geo, { solid: true, thick: .86, push: 0, ...look }, n, sec, (o, i, q, t) => {
    const c = all[i]!, g = clamp((t - c.wait) / .2), up = g < 1 ? 1 + 1.7 * (g - 1) ** 3 + .7 * (g - 1) ** 2 : 1, h = up * (1 - smooth(.78, 1, q));
    aim(o, c.lean); o.rotateY(c.yaw); o.position.copy(c.p); o.scale.set(c.w * Math.min(1, h + .15), Math.max(.0001, c.h * h), c.w * Math.min(1, h + .15)); if (g <= 0) o.scale.setScalar(.0001);
  }, { fade: () => 1 });
}
/** Lightning: the path is broken anew every few hundredths of a second. */
export function lightning(k: Kit, a: () => V3, b: () => V3, sec: number, o: { lit?: number; deep?: number; w?: number; jag?: number; n?: number; every?: number; fade?: (q: number) => number } = {}) {
  const n = o.n ?? 20, off = Array.from({ length: n }, () => v3());
  let next = -1;
  const roll = (from: number, to: number, size: number) => { if (to - from < 2) return; const m = (from + to) >> 1; off[m]!.addVectors(off[from]!, off[to]!).multiplyScalar(.5).add(v3().randomDirection().multiplyScalar(size * rnd(.4, 1))); roll(from, m, size * .55); roll(m, to, size * .55); };
  k.ribbon({ as: 'bolt', lit: o.lit ?? 0x9fdcff, deep: o.deep ?? 0x2a5cff, w: o.w ?? .1, n }, sec, (pts, _, t) => {
    const p = a(), q = b();
    if (t >= next) { next = t + (o.every ?? .05); off[0]!.set(0, 0, 0); off[n - 1]!.set(0, 0, 0); roll(0, n - 1, (o.jag ?? .22) * Math.max(.3, p.distanceTo(q)) * .5); }
    pts.forEach((x, i) => x.lerpVectors(p, q, i / (n - 1)).add(off[i]!));
  }, { fade: o.fade ?? ((q) => (1 - q * q) * (.65 + .35 * Math.sin(q * 90))) });
}
/** A strip that goes round a body or a circle on the ground, climbing if it is told to. */
export const hoop = (k: Kit, look: RibbonLook, c: () => V3, sec: number, o: { r: (q: number, u: number) => number; y: (q: number, u: number) => number; turns?: number; spin?: number; phase?: number }, course: Course = {}) =>
  k.ribbon({ n: 40, ...look }, sec, (pts, q, t) => { const p = c(); pts.forEach((x, i) => { const u = i / (pts.length - 1), a = (o.phase ?? 0) + u * TAU * (o.turns ?? 1) + t * (o.spin ?? 0); x.copy(p).add(around(a, o.r(q, u), o.y(q, u))); }); }, course);
/** Light that comes down, or goes up, in a shaft. */
export const shaft = (k: Kit, p: V3, r: number, h: number, sec: number, lit: number, deep: number, o: { gain?: number; as?: BodyLook['as']; open?: (q: number) => number; widen?: (q: number) => number } = {}) =>
  k.body(SHAPES.pillar, { as: o.as ?? 'rays', lit, deep, soft: 1.6, fill: .4, gain: (o.gain ?? .8) * .5 }, sec, (m, q) => { const w = r * (o.widen?.(q) ?? 1); m.position.copy(p); m.scale.set(w, h, w); }, { open: o.open, fade: (q) => swell(q, .15, .5) });
export const shock = (k: Kit, p: V3, r: number, sec: number, lit: number, deep: number, gain = 1) => k.mark({ as: 'shock', lit, deep, gain, points: r }, p, r, sec, { open: (q) => out(q, 2) * .95, fade: (q) => (1 - q) ** 1.2 });

/** An explosion of fire over `r` metres of ground. */
export function blast(k: Kit, p: V3, r: number, lit = 0xff8a26, deep = 0xb01c04, scorch = 3, gain = 1) {
  const c = above(p, .25);
  k.light(lit, .7, (q) => 26 * gain * (1 - q) ** 2, above(p, .9));
  k.body(SHAPES.orb, { as: 'flame', lit, deep, wob: .35, rough: 1.3, gain: 1.1 * gain }, .34, (o, q) => { o.position.copy(c); o.scale.setScalar(r * (.25 + .55 * out(q))); }, { fade: (q) => (1 - q) ** .8 });
  flames(k, c, Math.round(26 * r), r, .42 * r ** .5, .75, 1.4, lit, deep, gain);
  smoke(k, above(p, .3), Math.round(11 * r), r * .7, .55, 1.5, { heat: .9 });
  sparks(k, c, 0xffc070, Math.round(20 * r), 5.5);
  embers(k, c, Math.round(16 * r), r * .7, lit, deep, 2);
  shock(k, p, r * 1.25, .42, lit, deep);
  k.mark({ as: 'scorch', lit, deep }, p, r * .95, scorch, { open: (q) => out(q * 14), heat: (q) => (1 - q) ** 2.2 * 1.2 });
}
/** Water breaking over `r` metres of ground. */
export function breaker(k: Kit, p: V3, r: number, lit = 0x35e0d0, deep = 0x062c38) {
  k.mark({ as: 'ripple', lit, deep, thick: .8 }, p, r * 1.15, 1.5, { open: (q) => out(q, 2.4), fade: (q) => 1 - smooth(.35, 1, q) });
  splash(k, above(p, .1), Math.round(34 * r), 3.4, lit, deep, .085, r * .4);
  smoke(k, above(p, .15), Math.round(9 * r), r * .5, .4, .8, { lit: 0xc8f4f2, deep: 0x4a9aa4, thick: .28, rise: .2, out: 1.8 });
  k.light(lit, .5, (q) => 9 * (1 - q), above(p, .7));
}
/** Ice left where something froze. */
export const rime = (k: Kit, p: V3, r: number, sec = 2.6, lit = 0x9be6ff, deep = 0x2c6f9e) => k.mark({ as: 'frost', lit, deep, thick: .85 }, p, r, sec, { open: (q) => out(q * 6, 2) * 1.1 });
export const breath = (k: Kit, p: V3, n: number, r: number, size = .35) => smoke(k, p, n, r, size, 1.2, { lit: 0xd6f0fa, deep: 0x5f97b4, thick: .22, rise: -.05, out: 1 });
