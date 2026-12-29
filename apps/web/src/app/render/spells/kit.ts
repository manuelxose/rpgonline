/**
 * The bench where spells are made: motes, ribbons, marks on the ground, bodies of light and ice, and the light they cast.
 * Everything runs on the clock of the board's effects, lasts what it says and takes itself away.
 */
import * as THREE from 'three';
import { LAID, noiseVolume } from '../arrival/noise';
import { BODY, MARK, RIBBON, SPRAY } from './shaders';

export type V3 = THREE.Vector3;
export interface Live { update(dt: number): boolean; dispose(): void }
/** What the bench asks of the board's effects. */
export interface Bench { readonly group: THREE.Group; readonly eye: V3; intensity: number; add(l: Live): void; acquireLight(color: number): { light: THREE.PointLight; release: () => void } | null }

export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
export const rnd = (a = 1, b?: number) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const out = (k: number, p = 3) => 1 - (1 - clamp(k)) ** p;
/** In quickly, held, and gone at the end: how most things of a spell appear and leave. */
export const swell = (k: number, a = .12, b = .6) => smooth(0, a, k) * (1 - smooth(b, 1, k));
export const ball = (r = 1) => v3().randomDirection().multiplyScalar(r * Math.cbrt(Math.random()));
export const around = (a: number, r: number, y = 0) => v3(Math.cos(a) * r, y, Math.sin(a) * r);
export const disc = (r = 1, y = 0) => around(rnd(TAU), r * Math.sqrt(Math.random()), y);
/** A push along `dir`, opened by `spread` radians at most. */
export const spurt = (dir: V3, spread: number, fast: number, slow = fast * .4) => dir.clone().normalize().lerp(v3().randomDirection(), Math.random() * Math.min(1, spread / 1.6)).normalize().multiplyScalar(rnd(slow, fast));

const GRAIN = { mote: 0, flame: 1, smoke: 2, spark: 3, flake: 4, drop: 5, scrap: 6 } as const;
const STRIP = { energy: 0, water: 1, bolt: 2, shade: 3, thread: 4, flame: 5, script: 6, gore: 7, sound: 8 } as const;
const TRACE = { sigil: 0, scorch: 1, frost: 2, ripple: 3, rays: 4, cracks: 5, pool: 6, shock: 7, web: 8, fold: 9, slabs: 10, print: 11, feather: 12, moss: 13, cog: 14 } as const;
const SKIN = { plain: 0, hex: 1, scales: 2, rays: 3, water: 4, flame: 5, ice: 6, wind: 7, lattice: 8, void: 9, page: 10, bell: 11, solid: 12, pane: 13, bark: 14 } as const;

interface Paint { lit: number; deep?: number; gain?: number; thick?: number; heat?: number; push?: number }
export interface SprayLook extends Paint { as: keyof typeof GRAIN; fall?: number; drag?: number; swirl?: number; wander?: number; stretch?: number; pull?: number }
export interface Grain { p: V3; v?: V3; life: number; s: number; to?: number; spin?: number }
export interface Feed { count?: number; rate?: number; seconds?: number; core?: () => V3 }
export interface RibbonLook extends Paint { as: keyof typeof STRIP; w: number | ((u: number) => number); n?: number }
export interface Course { open?: (k: number) => number; tail?: (k: number) => number; fade?: (k: number) => number }
export interface MarkLook extends Paint { as: keyof typeof TRACE; points?: number; spin?: number; yaw?: number }
export interface BodyLook extends Paint { as: keyof typeof SKIN; rim?: number; edge?: number; fill?: number; soft?: number; tile?: [number, number]; wob?: number; rough?: number; twist?: number; solid?: boolean }

let air: THREE.Data3DTexture | undefined;
const DARK = 0x000000;
function material(program: { vertex: string; fragment: string }, style: number, l: Paint, more: Record<string, unknown> = {}, solid = false) {
  const own = Object.fromEntries(Object.entries({ time: 0, gain: l.gain ?? 1, thick: l.thick ?? 1, heat: l.heat ?? 0, push: l.push ?? 0, fade: 1, open: 1, seed: Math.random() * 7, style, lit: new THREE.Color(l.lit), deep: new THREE.Color(l.deep ?? DARK), ...more }).map(([k, value]) => [k, { value }]));
  return new THREE.ShaderMaterial({ ...LAID, depthWrite: solid, side: THREE.DoubleSide, forceSinglePass: true, vertexShader: program.vertex, fragmentShader: program.fragment, uniforms: { ...own, air: { value: air ??= noiseVolume() } } });
}
const quad = new THREE.PlaneGeometry(1, 1), floor = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

/** Shapes every spell may borrow; built once, never thrown away. */
export const SHAPES = {
  orb: new THREE.IcosahedronGeometry(1, 4), gem: new THREE.IcosahedronGeometry(1, 1), ball: new THREE.SphereGeometry(1, 32, 20),
  dome: new THREE.SphereGeometry(1, 40, 20, 0, TAU, 0, Math.PI / 2), pillar: new THREE.CylinderGeometry(1, 1, 1, 40, 12, true).translate(0, .5, 0), horn: new THREE.CylinderGeometry(1.35, .55, 1, 40, 14, true).translate(0, .5, 0),
  wraith: wraith(),
  box: new THREE.BoxGeometry(1, 1, 1), crystal: crystal(), page: page(), wing: wing(), bell: bell(), chip: new THREE.OctahedronGeometry(.5),
};
SHAPES.gem.computeVertexNormals(); SHAPES.chip.computeVertexNormals();
/** A six-sided needle of ice, one unit tall from its root, with a point that leans to one side. */
function crystal() {
  const g = new THREE.CylinderGeometry(.72, 1, .68, 6, 1).translate(0, .34, 0), tip = new THREE.ConeGeometry(.72, .32, 6, 1).translate(0, .84, 0), join = (a: THREE.BufferGeometry, b: THREE.BufferGeometry) => {
    const [p, q] = [a, b].map((x) => (x.index ? x.toNonIndexed() : x)) as [THREE.BufferGeometry, THREE.BufferGeometry], o = new THREE.BufferGeometry();
    for (const n of ['position', 'uv'] as const) o.setAttribute(n, new THREE.BufferAttribute(new Float32Array([...p.getAttribute(n).array, ...q.getAttribute(n).array]), n === 'uv' ? 2 : 3));
    return o;
  };
  const o = join(g, tip), p = o.getAttribute('position'), uv = o.getAttribute('uv');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setXYZ(i, p.getX(i) * .16 + (y > .9 ? .05 : 0), y, p.getZ(i) * .16); uv.setY(i, y); }
  o.computeVertexNormals();
  return o;
}
/** Something in a hood and rags that nobody is wearing: broad at the shoulders, thin from the side, torn at the hem. */
function wraith() {
  const g = new THREE.LatheGeometry([[.3, 0], [.27, .14], [.23, .34], [.2, .56], [.215, .72], [.225, .8], [.18, .87], [.135, .93], [.13, 1.02], [.115, 1.12], [.07, 1.2], [0, 1.24]].map(([x, y]) => new THREE.Vector2(x, y)), 36), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), rag = Math.max(0, 1 - y / .5), tear = Math.abs(Math.sin(a * 4.5)) ** .6 + .35 * Math.sin(a * 11), fold = 1 + .09 * Math.sin(a * 7 + y * 3) * (1 - smooth(.8, 1, y)), broad = 1 + .38 * swell(clamp((y - .5) / .5), .5, .6);
    p.setXYZ(i, p.getX(i) * fold * broad, y + rag * .16 * tear, p.getZ(i) * fold * .72 + .09 * smooth(.82, 1.1, y) - .05 * smooth(.3, .8, y));
  }
  g.computeVertexNormals();
  return g;
}
/** A leaf of parchment that curls as it flies. */
function page() {
  const g = new THREE.PlaneGeometry(.72, 1, 6, 6), p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setZ(i, .16 * Math.sin(p.getX(i) * 3.2 + p.getY(i) * 1.4));
  g.computeVertexNormals();
  return g;
}
/** One wing of a crow, its root at the origin and its tip towards +x; the other is its mirror. */
function wing() {
  const o = [0, 0, .2, .32, .07, .22, .7, .1, .06, 1, .02, -.12, .82, .02, -.2, .62, .03, -.24, .4, .03, -.26, .16, 0, -.24, 0, 0, -.2], g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(o, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(o.flatMap((_, i) => (i % 3 ? [] : [o[i]!, o[i + 2]!])), 2));
  g.setIndex([0, 1, 7, 0, 7, 8, 1, 2, 6, 1, 6, 7, 2, 3, 4, 2, 4, 5, 2, 5, 6]); g.computeVertexNormals();
  return g;
}
/** The bell of the ember monks: mouth at the origin, a little over one unit tall. */
function bell() { return new THREE.LatheGeometry([[.66, 0], [.68, .05], [.6, .14], [.5, .32], [.44, .55], [.4, .78], [.31, .92], [.15, 1], [.07, 1.02], [.07, 1.1], [0, 1.12]].map(([x, y]) => new THREE.Vector2(x, y)), 36); }

/** The shape of a figure: copies of its meshes, where it stood when they were taken and how tall it is. */
export interface Shape { parts: THREE.Mesh[]; at: V3; h: number }
/** A copy of one mesh of a figure as it is at this instant; `live`, it goes on moving with the figure it was taken from. */
export function imprint(m: THREE.Mesh, live: boolean): THREE.Mesh {
  const skin = m as THREE.SkinnedMesh;
  if (!skin.isSkinnedMesh) { const c = new THREE.Mesh(m.geometry); c.matrix.copy(m.matrixWorld); if (live) c.userData['of'] = m; return c; }
  const c = new THREE.SkinnedMesh(m.geometry); let bones = skin.skeleton;
  if (!live) { bones = bones.clone(); bones.computeBoneTexture(); bones.update(); bones.update = () => {}; c.userData['bones'] = bones; }
  c.bindMode = THREE.DetachedBindMode; c.bind(bones, skin.bindMatrix); c.matrix.copy(skin.bindMatrix);
  return c;
}

export class Kit {
  /** Spells played faster run their own clock faster: nothing in the book needs to know. */
  constructor(private bench: Bench, readonly sp = 1) {}
  private get many() { return clamp(this.bench.intensity, .35, 1.2); }

  /** Something that lasts: `step` gets how far along it is, its seconds and those since the last frame. */
  run(seconds: number, step: (k: number, t: number, dt: number) => void, end: () => void = () => {}) {
    let t = 0;
    step(0, 0, 0);
    this.bench.add({ update: (dt) => { t += dt * this.sp; step(Math.min(1, t / seconds), t, dt * this.sp); return t < seconds; }, dispose: end });
  }
  /** Later, unless the board is gone by then. */
  after(seconds: number, then: () => void) {
    if (seconds <= 0) return then();
    let t = 0;
    this.bench.add({ update: (dt) => { if ((t += dt * this.sp) < seconds) return true; then(); return false; }, dispose: () => {} });
  }

  /** `count` grains at once and `rate` a second while `seconds` last. */
  spray(l: SprayLook, grain: (i: number, k: number) => Grain, { count = 0, rate = 0, seconds = 0, core }: Feed) {
    const at = Math.round(count * this.many), flow = rate * this.many, n = Math.max(1, Math.ceil(at + flow * seconds)), geo = new THREE.InstancedBufferGeometry(), sets = (['born', 'way', 'form'] as const).map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); geo.setAttribute(name, a); return a; });
    geo.setIndex(quad.index); geo.setAttribute('position', quad.getAttribute('position')); geo.instanceCount = n;
    const mat = material(SPRAY, GRAIN[l.as], l, { drag: l.drag ?? 0, fall: l.fall ?? 0, swirl: l.swirl ?? 0, wander: l.wander ?? 0, stretch: l.stretch ?? 0, pull: l.pull ?? 0, core: core?.().clone() ?? v3() });
    mat.uniforms['push']!.value = l.push ?? .12;
    let next = 0, owed = 0, last = 0;
    const emit = (t: number, k: number) => {
      const g = grain(next, k), i = next++ % n, v = g.v;
      sets[0]!.setXYZW(i, g.p.x, g.p.y, g.p.z, t); sets[1]!.setXYZW(i, v?.x ?? 0, v?.y ?? 0, v?.z ?? 0, g.life); sets[2]!.setXYZW(i, g.s, g.to ?? g.s, g.spin ?? 0, Math.random());
      last = Math.max(last, t + g.life);
      for (const a of sets) a.needsUpdate = true;
    };
    for (let i = 0; i < at; i++) emit(0, 0);
    this.show(new THREE.Mesh(geo, mat), (t, dt) => {
      mat.uniforms['time']!.value = t;
      if (core) (mat.uniforms['core']!.value as V3).copy(core());
      if (t <= seconds) for (owed += flow * dt; owed >= 1; owed--) emit(t - Math.random() * dt, clamp(t / seconds));
      return t < Math.max(seconds, last);
    }, () => { geo.dispose(); mat.dispose(); });
  }

  /** A strip along a path that `shape` writes every frame. */
  ribbon(l: RibbonLook, seconds: number, shape: (points: V3[], k: number, t: number) => void, { open, tail, fade = (k) => 1 - smooth(.7, 1, k) }: Course = {}) {
    const n = l.n ?? 28, pts = Array.from({ length: n }, () => v3()), pos = new Float32Array(n * 6), ahead = new Float32Array(n * 6), wide = new Float32Array(n * 2), geo = new THREE.BufferGeometry(), idx: number[] = [], w = l.w;
    for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const attr = (name: string, a: Float32Array, size: number) => { const b = new THREE.BufferAttribute(a, size); geo.setAttribute(name, b); return b; };
    const moving = [attr('position', pos, 3), attr('ahead', ahead, 3)]; attr('wide', wide, 1);
    attr('side', Float32Array.from({ length: n * 2 }, (_, i) => (i % 2 ? 1 : -1)), 1); attr('along', Float32Array.from({ length: n * 2 }, (_, i) => (i >> 1) / (n - 1)), 1); geo.setIndex(idx);
    for (let i = 0; i < n; i++) wide.fill(typeof w === 'number' ? w : w(i / (n - 1)), i * 2, i * 2 + 2);
    const mat = material(RIBBON, STRIP[l.as], l, { len: 1, tail: 0 }), u = mat.uniforms, step = v3();
    this.show(new THREE.Mesh(geo, mat), (t) => {
      const k = Math.min(1, t / seconds);
      shape(pts, k, t);
      let len = 0;
      for (let i = 0; i < n; i++) {
        step.subVectors(pts[Math.min(n - 1, i + 1)]!, pts[Math.max(0, i - 1)]!);
        for (const o of [0, 3]) { pts[i]!.toArray(pos, i * 6 + o); step.toArray(ahead, i * 6 + o); }
        if (i) len += pts[i]!.distanceTo(pts[i - 1]!);
      }
      for (const a of moving) a.needsUpdate = true;
      u['time']!.value = t; u['len']!.value = len; u['open']!.value = open?.(k) ?? 1.05; u['tail']!.value = tail?.(k) ?? -.2; u['fade']!.value = fade(k);
      return k < 1;
    }, () => { geo.dispose(); mat.dispose(); });
  }

  /** What a moving thing leaves behind it for `span` seconds; it runs out by itself once `at` stops answering. */
  trail(l: RibbonLook, at: (t: number) => V3 | null, seconds: number, span = .3) {
    const past: { t: number; p: V3 }[] = [], w = l.w;
    this.ribbon({ ...l, w: (u) => (typeof w === 'number' ? w * u ** .7 : w(u)) }, seconds + span, (pts, _, t) => {
      const p = t <= seconds ? at(t) : null;
      if (p) past.push({ t, p: p.clone() });
      while (past.length > 2 && past[1]!.t < t - span) past.shift();
      pts.forEach((q, i) => { const when = t - span * (1 - i / (pts.length - 1)); let j = past.length - 1; while (j > 0 && past[j - 1]!.t > when) j--; const b = past[j]!, a = past[Math.max(0, j - 1)]!; q.lerpVectors(a.p, b.p, b.t > a.t ? clamp((when - a.t) / (b.t - a.t)) : 1); });
    }, { fade: () => 1 });
  }

  /** On the ground at `at`, reaching `r`. */
  mark(l: MarkLook, at: V3, r: number, seconds: number, { open, fade = (k) => 1 - smooth(.65, 1, k), heat }: Pick<Course, 'open' | 'fade'> & { heat?: (k: number) => number } = {}, follow?: () => V3) {
    const mat = material(MARK, TRACE[l.as], l, { points: l.points ?? 6, spin: l.spin ?? 0 }), u = mat.uniforms, mesh = new THREE.Mesh(floor, mat);
    u['push']!.value = l.push ?? .09;
    mesh.position.copy(at); mesh.position.y += .03; mesh.scale.set(r, 1, r); mesh.rotation.y = l.yaw ?? 0; mesh.renderOrder = 1;
    this.show(mesh, (t) => {
      const k = Math.min(1, t / seconds);
      if (follow) mesh.position.copy(follow()).setY(at.y + .03);
      u['time']!.value = t; u['open']!.value = open?.(k) ?? 1; u['fade']!.value = fade(k); if (heat) u['heat']!.value = heat(k);
      return k < 1;
    }, () => mat.dispose());
  }

  /** A body of light, water, ice or fire. `pose` places it every frame; the shape is only borrowed. */
  body(geo: THREE.BufferGeometry, l: BodyLook, seconds: number, pose: (o: THREE.Object3D, k: number, t: number) => void, { open, fade = (k) => 1 - smooth(.7, 1, k), end }: Pick<Course, 'open' | 'fade'> & { end?: () => void } = {}) {
    const mat = this.skin(l), u = mat.uniforms, mesh = new THREE.Mesh(geo, mat);
    this.show(mesh, (t) => {
      const k = Math.min(1, t / seconds);
      pose(mesh, k, t);
      u['time']!.value = t; u['open']!.value = open?.(k) ?? 1; u['fade']!.value = fade(k);
      return k < 1;
    }, () => { mat.dispose(); end?.(); });
  }
  /** Many of the same: `pose` places the i-th; scale zero hides it. */
  bodies(geo: THREE.BufferGeometry, l: BodyLook, count: number, seconds: number, pose: (o: THREE.Object3D, i: number, k: number, t: number) => void, { open, fade = (k) => 1 - smooth(.8, 1, k) }: Pick<Course, 'open' | 'fade'> = {}) {
    const mat = this.skin(l), u = mat.uniforms, mesh = new THREE.InstancedMesh(geo, mat, count), o = new THREE.Object3D();
    this.show(mesh, (t) => {
      const k = Math.min(1, t / seconds);
      for (let i = 0; i < count; i++) { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); pose(o, i, k, t); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); }
      mesh.instanceMatrix.needsUpdate = true; u['time']!.value = t; if (open) u['open']!.value = open(k); u['fade']!.value = fade(k);
      return k < 1;
    }, () => { mesh.dispose(); mat.dispose(); });
  }
  /** A figure in another matter: the shadow it leaves behind, or a cover that moves as it does. `pose` takes it elsewhere, feet first. */
  figure(g: Shape | null | undefined, l: BodyLook, seconds: number, { open, fade = (k) => 1 - smooth(.6, 1, k), pose }: Pick<Course, 'open' | 'fade'> & { pose?: (o: THREE.Object3D, k: number, t: number) => void } = {}) {
    if (!g) return;
    const mat = this.skin(l), u = mat.uniforms, o = new THREE.Object3D(), back = new THREE.Matrix4().makeTranslation(-g.at.x, -g.at.y, -g.at.z), foot = new THREE.Vector4(g.at.x, g.at.y, g.at.z, g.h);
    mat.defines = { FIGURE: '' }; u['foot'] = { value: foot };
    for (const part of g.parts) {
      const base = part.matrix.clone(), of = part.userData['of'] as THREE.Mesh | undefined;
      part.material = mat; part.matrixAutoUpdate = false;
      this.show(part, (t) => {
        const k = Math.min(1, t / seconds);
        o.position.copy(g.at); o.rotation.set(0, 0, 0); o.scale.setScalar(1); pose?.(o, k, t); o.updateMatrix(); foot.set(o.position.x, o.position.y, o.position.z, g.h);
        part.matrix.multiplyMatrices(o.matrix, back).multiply(of ? of.matrixWorld : base); part.matrixWorldNeedsUpdate = true;
        u['time']!.value = t; u['open']!.value = open?.(k) ?? 1; u['fade']!.value = fade(k);
        return k < 1;
      }, () => { mat.dispose(); (part.userData['bones'] as THREE.Skeleton | undefined)?.dispose(); });
    }
  }
  /** From where the board is being looked at. */
  get eye() { return this.bench.eye; }
  private skin(l: BodyLook) { return material(BODY, SKIN[l.as], l, { rim: l.rim ?? 2, edge: l.edge ?? 1, fill: l.fill ?? .2, soft: l.soft ?? 0, tile: new THREE.Vector2(...(l.tile ?? [12, 6])), wob: l.wob ?? 0, rough: l.rough ?? .8, twist: l.twist ?? 0, thick: l.thick ?? 0 }, l.solid); }

  /** The light the spell throws on stone and faces: one of the board's three, if any is free. */
  light(color: number, seconds: number, power: (k: number) => number, at: V3 | (() => V3)) {
    const slot = this.bench.intensity < .5 ? null : this.bench.acquireLight(color);
    // A step nearer to whoever watches: inside a hand or a face it would light nothing of what is seen, and a polished staff would give back more than the screen can hold.
    if (slot) this.run(seconds, (k) => { const p = slot.light.position.copy(at instanceof THREE.Vector3 ? at : at()), d = this.bench.eye.clone().sub(p).setY(0); p.addScaledVector(d, .85 / Math.max(.85, d.length())).setY(p.y + .4); slot.light.intensity = power(k) * .6; }, slot.release);
  }

  private show(mesh: THREE.Mesh, step: (t: number, dt: number) => boolean, end: () => void) {
    let t = 0;
    mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.renderOrder ||= 8; // over what is drawn on the floor, the spell's own mark included; under names and life
    step(0, 0); this.bench.group.add(mesh);
    this.bench.add({ update: (dt) => step(t += dt * this.sp, dt * this.sp), dispose: () => { mesh.removeFromParent(); end(); } });
  }
}

/** One unseen thing of each material, so that the board asks for these shaders with its own and no spell has to wait for them. */
export function primer(): THREE.Group {
  const g = new THREE.Group(), l = { lit: 0xffffff }, one = new THREE.InstancedMesh(quad, material(BODY, 0, l), 1);
  g.add(new THREE.Mesh(quad, material(SPRAY, 0, l)), new THREE.Mesh(quad, material(RIBBON, 0, l)), new THREE.Mesh(quad, material(MARK, 0, l)), new THREE.Mesh(quad, material(BODY, 0, l)), one);
  const borrowed = () => { const m = material(BODY, 0, l, { foot: new THREE.Vector4(0, 0, 0, 1) }); m.defines = { FIGURE: '' }; return m; }, flesh = quad.clone(), bone = new THREE.Bone(), body = new THREE.SkinnedMesh(flesh, borrowed());
  flesh.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(16), 4)); flesh.setAttribute('skinWeight', new THREE.Float32BufferAttribute(Array.from({ length: 16 }, (_, i) => +(i % 4 === 0)), 4)); body.add(bone); body.bind(new THREE.Skeleton([bone]));
  g.add(new THREE.Mesh(quad, borrowed()), body);
  g.visible = false; g.name = 'spell-primer';
  return g;
}
