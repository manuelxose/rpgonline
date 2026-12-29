/**
 * A clip of the shared library on a figure of other proportions. The rotations alone would leave its soles in the air or in the slab and its
 * second hand beside the haft: hands and feet are placed again where the author put them, measured in this body's own arms and legs.
 *   feet    the sole turns on the same ball or heel, over this figure's own ankle, and a planted foot stays planted;
 *   hands   the same place seen from the shoulder, in arm lengths; a second hand that held the haft still holds it;
 *   string  the arrow's nock follows the fingers that draw it.
 */
import * as THREE from 'three';
import { arrival } from './stride';

const SIDES = ['L', 'R'] as const, BONES = ['Pelvis', 'Spine', 'Chest', ...SIDES.flatMap((s) => ['Clavicle', 'Arm', 'Forearm', 'Hand', 'Weapon', 'Thigh', 'Shin', 'Foot', 'Toes'].map((b) => b + s))];
const TREE: Record<string, string> = { Spine: 'Pelvis', Chest: 'Spine', ...Object.fromEntries(SIDES.flatMap((s) => [['Clavicle', 'Chest'], ['Arm', 'Clavicle'], ['Forearm', 'Arm'], ['Hand', 'Forearm'], ['Weapon', 'Hand'], ['Thigh', 'Pelvis'], ['Shin', 'Thigh'], ['Foot', 'Shin'], ['Toes', 'Foot']].map(([b, p]) => [b + s, p + s.repeat(p === 'Chest' || p === 'Pelvis' ? 0 : 1)]))) };
/** The library's sole, from the ankle: what it turns on (art/scripts/clip_motion.py). */
const BALL = .105, HEEL = -.045;

/** What a skeleton measures: the place of each bone in its parent, and the height of its ankles. */
export interface Body { off: Record<string, THREE.Vector3>; ankle: number; arm: number; leg: number }
export function bodyOf(scene: THREE.Object3D): Body {
  scene.updateMatrixWorld(true);
  const off: Body['off'] = {};
  for (const b of BONES) { const o = scene.getObjectByName(b); if (o) off[b] = o.position.clone(); else if (!b.startsWith('Toes')) throw Error(`Incomplete rig: no ${b}`); }
  const long = (...b: string[]) => b.reduce((n, x) => n + off[x]!.length(), 0);
  return { off, ankle: scene.getObjectByName('Pelvis')!.parent!.worldToLocal(scene.getObjectByName('FootR')!.getWorldPosition(new THREE.Vector3())).y, arm: long('ForearmR', 'HandR'), leg: long('ShinR', 'FootR') };
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The exporter also writes the library skeleton's own bone offsets and scales: played as they are, every hero would get its limb lengths. */
const SHARED = /\.quaternion$|^Nock\.position$|^Arrow\.scale$|^Pelvis\.position$/;

/** What a body that is not a hero's does its own way. */
export interface Bearing {
  /** How much further forward than the author's it carries its back at each moment, in radians; its hands still go where the blow goes. */
  lean?: (t: number) => number;
  /** 0 bends the knees as the author did, 1 not at all: a long skirt follows the thighs, and in a deep stance it would swing out like a bell. */
  tall?: number;
  /** How much lower and flatter the feet go over the ground, 0 to 1: for a hem that lies on it. */
  hem?: number;
  /** Ground it gives before the blow, at each moment: the lunge is still the author's, from farther back. */
  give?: (t: number) => Ground;
  /** What it does on top, at each moment, to put the blow where the body it is meant for stands. */
  aim?: (t: number) => Aim;
}
/** How far back of the author's place the hips and each foot are, and how high a foot is over it on its way there, in metres. */
export interface Ground { hips: number; L: number; R: number; upL: number; upR: number }
/** `down`: how far the arms and what they hold turn down about the shoulders, in radians; `turn`: how far to the figure's left; `both`: the left one too when it holds nothing of the
 * right's; `in`: how much shorter than the author's the way from the shoulder to the hand; `sink`: how much lower the hips, in metres;
 * `long`: what sticks out of the fist, which stops at the floor. */
export interface Aim { down: number; turn: number; both: boolean; in: number; sink: number; long: number }
/** `only`: these moments instead of the whole clip, to try a bearing out. */
export function refit(clip: THREE.AnimationClip, from: Body, to: Body, { lean, tall = 0, hem = 0, give, aim }: Bearing = {}, only?: number[]): THREE.AnimationClip {
  const tracks = clip.tracks.filter((t) => SHARED.test(t.name)), by = new Map(tracks.map((t) => [t.name, t]));
  const times = Float32Array.from(only ?? [...new Set(tracks.flatMap((t) => [...t.times].map((x) => Math.round(x * 1e4) / 1e4)))].sort((a, b) => a - b)), n = times.length;
  const read = new Map(tracks.map((t) => [t.name, (t as unknown as { createInterpolant(): { evaluate(t: number): Float32Array } }).createInterpolant()]));
  const q = Object.fromEntries(BONES.map((b) => [b, new THREE.Quaternion()])), g = Object.fromEntries(BONES.map((b) => [b, new THREE.Quaternion()])), p = Object.fromEntries(BONES.map((b) => [b, new THREE.Vector3()]));
  const k = to.leg / from.leg, ka = to.arm / from.arm, near = 1 - tall * .55, out: Record<string, Float32Array> = { 'Pelvis.position': new Float32Array(n * 3) };
  const moved = SIDES.flatMap((s) => ['Arm', 'Forearm', 'Hand', 'Thigh', 'Shin', 'Foot'].map((b) => b + s)); for (const b of moved) out[b] = new Float32Array(n * 4);
  const neck = new THREE.Quaternion(), back = lean ? ['Spine', 'Chest', 'Neck'] : []; for (const b of back) out[b] = new Float32Array(n * 4);
  const drawn = by.get('Arrow.scale'), nock = by.has('Nock.position') && drawn ? (out['Nock.position'] = new Float32Array(n * 3)) : null;
  const v = () => new THREE.Vector3(), a = v(), b = v(), c = v(), d = v(), hip = v(), S = v(), T = v(), P = v(), old = v(), was = v(), palm = v(), haft = v(), G = new THREE.Quaternion(), H = new THREE.Quaternion(), U = new THREE.Quaternion(), F = new THREE.Quaternion(), D = new THREE.Quaternion();
  const last = new Map<string, THREE.Quaternion>();
  const put = (bone: string, i: number, r: THREE.Quaternion) => { const l = last.get(bone); if (l && l.dot(r) < 0) r.set(-r.x, -r.y, -r.z, -r.w); (l ?? last.set(bone, new THREE.Quaternion()).get(bone)!).copy(r); r.toArray(out[bone]!, i * 4); return r; };
  /** Bends a limb of this body from `S` to `T`, its joint on the side the author folded it to (`kneeOrElbow`, from the reference hip or shoulder). */
  const limb = (up: string, low: string, end: string, i: number, parent: THREE.Quaternion, mid: THREE.Vector3, dir: THREE.Vector3) => {
    const la = to.off[low]!.length(), lb = to.off[end]!.length(); d.subVectors(T, S); const far = Math.min(la + lb - .0015, Math.max(Math.abs(la - lb) + .004, d.length())); d.normalize();
    const x = (la * la - lb * lb + far * far) / (2 * far), y = Math.sqrt(Math.max(0, la * la - x * x));
    c.copy(mid).addScaledVector(dir, -mid.dot(dir)); if (c.lengthSq() < 1e-6) c.set(0, 0, up.startsWith('Thigh') ? 1 : -1); // how it folds, carried over from the direction of the reference limb to that of this one
    c.applyQuaternion(U.setFromUnitVectors(dir, d)).normalize();
    a.copy(d).multiplyScalar(x).addScaledVector(c, y); b.copy(d).multiplyScalar(far).sub(a);
    U.setFromUnitVectors(v().copy(to.off[low]!).applyQuaternion(g[up]!).normalize(), v().copy(a).normalize()).multiply(g[up]!);
    F.setFromUnitVectors(v().copy(to.off[end]!).applyQuaternion(g[low]!).normalize(), v().copy(b).normalize()).multiply(g[low]!);
    P.copy(S).add(a).add(b);
    put(up, i, H.copy(parent).invert().multiply(U)); put(low, i, H.copy(U).invert().multiply(F)); put(end, i, H.copy(F).invert().multiply(g[end]!));
  };
  for (let i = 0; i < n; i++) {
    const t = times[i]!;
    for (const bone of BONES) { const r = read.get(bone + '.quaternion'); if (r) q[bone]!.fromArray(r.evaluate(t) as unknown as number[]).normalize(); else q[bone]!.identity(); }
    p['Pelvis']!.fromArray((read.get('Pelvis.position')?.evaluate(t) ?? from.off['Pelvis']!.toArray()) as unknown as number[]); g['Pelvis']!.copy(q['Pelvis']!);
    for (const bone of BONES.slice(1)) { const up = TREE[bone]!; if (!from.off[bone]) continue; g[bone]!.copy(g[up]!).multiply(q[bone]!); p[bone]!.copy(from.off[bone]!).applyQuaternion(g[up]!).add(p[up]!); }
    if (lean) {
      const e = lean(t); for (const b of ['Spine', 'Chest']) g[b]!.copy(g[TREE[b]!]!).multiply(put(b, i, q[b]!.multiply(H.setFromAxisAngle(X, e / 2)))); put('Neck', i, neck.fromArray((read.get('Neck.quaternion')?.evaluate(t) ?? [0, 0, 0, 1]) as unknown as number[]).premultiply(H.setFromAxisAngle(X, -e * .7)));
      for (const s of SIDES) g['Clavicle' + s]!.copy(g['Chest']!).multiply(q['Clavicle' + s]!);
    }
    // the hips ride over the ankles in proportion to the legs
    const y = (p['Pelvis']!.y + from.off['ThighR']!.y - from.ankle) * k + to.ankle - to.off['ThighR']!.y;
    hip.set(to.off['Pelvis']!.x + (p['Pelvis']!.x - from.off['Pelvis']!.x) * k * near, y + (to.off['Pelvis']!.y - y) * tall, to.off['Pelvis']!.z + (p['Pelvis']!.z - from.off['Pelvis']!.z) * k * near); const ground = give?.(t), aims = aim?.(t); if (ground) hip.z -= ground.hips; if (aims) hip.y -= aims.sink;
    const soles = SIDES.map((s) => {
      const foot = 'Foot' + s, yaw = Math.atan2(a.set(0, 0, 1).applyQuaternion(g[foot]!).x, a.z), on = Math.asin(Math.max(-1, Math.min(1, -a.y))) >= 0 ? BALL : HEEL, wide = to.off['Thigh' + s]!.x - from.off['Thigh' + s]!.x * k;
      G.setFromAxisAngle(Y, yaw); if (hem) g[foot]!.slerp(G, hem); a.set(0, -from.ankle, on).applyQuaternion(g[foot]!).add(p[foot]!); b.set(-wide / k, 0, on).applyQuaternion(G); // the point of the sole that carries, and its ankle were the foot flat
      T.set((a.x - b.x) * k, a.y * k, (a.z - b.z) * k).add(b.set(0, 0, on * k).applyQuaternion(G)).sub(b.set(0, -to.ankle, on * k).applyQuaternion(g[foot]!)); T.x *= near; T.z *= near; if (hem) T.y -= Math.max(0, T.y - to.ankle) * hem; T.x += to.off['Pelvis']!.x; T.z += to.off['Pelvis']!.z; if (ground) { T.z -= ground[s]; T.y += ground[`up${s}`]; }
      if (ground) { // legs that open wider than the author's carry the hips lower, or the feet would hang in the air
        S.copy(to.off['Thigh' + s]!).applyQuaternion(g['Pelvis']!); const reach = (to.off['Shin' + s]!.length() + to.off[foot]!.length()) * .992, wide = Math.hypot(hip.x + S.x - T.x, hip.z + S.z - T.z);
        hip.y = Math.min(hip.y, T.y + Math.sqrt(Math.max(0, reach * reach - wide * wide)) - S.y);
      }
      return T.clone();
    });
    hip.toArray(out['Pelvis.position']!, i * 3);
    for (const [j, s] of SIDES.entries()) {
      const foot = 'Foot' + s; T.copy(soles[j]!); S.copy(to.off['Thigh' + s]!).applyQuaternion(g['Pelvis']!).add(hip); old.copy(p['Thigh' + s]!);
      limb('Thigh' + s, 'Shin' + s, foot, i, g['Pelvis']!, v().subVectors(p['Shin' + s]!, old), v().subVectors(p[foot]!, old).normalize());
    }
    const chest = v().copy(to.off['Spine']!).applyQuaternion(g['Pelvis']!).add(hip).add(b.copy(to.off['Chest']!).applyQuaternion(g['Spine']!));
    haft.copy(Y).applyQuaternion(g['WeaponR']!); was.copy(p['WeaponR']!);
    a.subVectors(p['WeaponL']!, was); const along = a.dot(haft), hold = Math.abs(along) < .6 ? 1 - smooth(.022, .06, a.addScaledVector(haft, -along).length()) : 0; // on the haft in the library, on the haft here
    let down = aims?.down ?? 0;
    if (down > 0) { // the point of a long weapon goes no lower than the floor, or than the author already took it
      const high = S.copy(to.off['ArmR']!).applyQuaternion(g['ClavicleR']!).add(b.copy(to.off['ClavicleR']!).applyQuaternion(g['Chest']!)).add(chest).y;
      T.subVectors(p['HandR']!, p['ArmR']!).multiplyScalar(ka).addScaledVector(haft, aims!.long); const point = (r: number) => high + T.y * Math.cos(r) - T.z * Math.sin(r), least = Math.min(high + T.y, .06);
      if (point(down) < least) { let lo = 0, hi = down; for (let j = 0; j < 8; j++) { const m = (lo + hi) / 2; if (point(m) < least) hi = m; else lo = m; } down = lo; }
    }
    const turned = (s: 'L' | 'R') => { const w = s === 'R' || aims?.both ? 1 : hold; return D.setFromAxisAngle(Y, (aims?.turn ?? 0) * w).multiply(H.setFromAxisAngle(X, down * w)); }, shorter = 1 - (aims?.in ?? 0); haft.applyQuaternion(turned('R'));
    for (const s of ['R', 'L'] as const) {
      turned(s); if (aims) for (const b of ['Arm', 'Forearm', 'Hand', 'Weapon']) g[b + s]!.premultiply(D);
      const hand = 'Hand' + s, collar = v().copy(to.off['Clavicle' + s]!).applyQuaternion(g['Chest']!).add(chest);
      S.copy(to.off['Arm' + s]!).applyQuaternion(g['Clavicle' + s]!).add(collar); old.copy(p['Arm' + s]!);
      T.subVectors(p[hand]!, old).multiplyScalar(ka * (s === 'R' || aims?.both ? shorter : 1)).applyQuaternion(D).add(S);
      const grip = v().copy(to.off['Weapon' + s]!).applyQuaternion(g[hand]!);
      if (s === 'L' && hold > 0) T.lerp(b.copy(palm).addScaledVector(haft, along * ka).sub(grip), hold);
      limb('Arm' + s, 'Forearm' + s, hand, i, g['Clavicle' + s]!, v().subVectors(p['Forearm' + s]!, old).applyQuaternion(D), v().subVectors(p[hand]!, old).applyQuaternion(D).normalize());
      if (s === 'R') palm.copy(P).add(grip);
      else if (nock) {
        const free = read.get('Nock.position')!.evaluate(t) as unknown as number[], on = (drawn ? read.get('Arrow.scale')!.evaluate(t)[0]! : 0) > .5;
        a.copy(palm).sub(P.add(grip)).applyQuaternion(H.copy(g['WeaponL']!).invert()).multiplyScalar(Math.min(1, b.fromArray(free).length() / Math.max(.01, was.distanceTo(p['WeaponL']!)))); // on its way back to the string once let go
        if (!on) a.fromArray(free); a.toArray(nock, i * 3);
      }
    }
  }
  return new THREE.AnimationClip(clip.name, clip.duration, [
    ...tracks.filter((t) => !(t.name in out) && !(t.name.replace('.quaternion', '') in out)),
    new THREE.VectorKeyframeTrack('Pelvis.position', times as unknown as number[], out['Pelvis.position']! as unknown as number[]),
    ...(nock ? [new THREE.VectorKeyframeTrack('Nock.position', times as unknown as number[], nock as unknown as number[])] : []),
    ...[...moved, ...back].map((bone) => new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times as unknown as number[], out[bone]! as unknown as number[])),
  ]);
}

/** Reads a clip fitted to `body`: where the last bone of a chain from the hips is at an instant, and how it is turned. */
function follow(clip: THREE.AnimationClip, body: Body) {
  const reads = new Map(clip.tracks.map((k) => [k.name, (k as unknown as { createInterpolant(): { evaluate(t: number): number[] } }).createInterpolant()])), q = new THREE.Quaternion();
  return (bones: string[], t: number) => {
    const at = new THREE.Vector3(), turn = new THREE.Quaternion();
    for (const b of bones) {
      const place = b === 'Pelvis' && reads.get('Pelvis.position')?.evaluate(t), r = reads.get(b + '.quaternion')?.evaluate(t);
      at.add((place ? new THREE.Vector3().fromArray(place) : body.off[b]!.clone()).applyQuaternion(turn)); if (r) turn.multiply(q.fromArray(r).normalize());
    }
    return { at, turn };
  };
}
/** Where a fist is at an instant of a clip fitted to `body`, how it is turned, and which way what it holds points. */
export function fist(clip: THREE.AnimationClip, body: Body, t: number, side: 'L' | 'R'): { at: THREE.Vector3; along: THREE.Vector3; turn: THREE.Quaternion } {
  const { at, turn } = follow(clip, body)(['Pelvis', 'Spine', 'Chest', 'Clavicle' + side, 'Arm' + side, 'Forearm' + side, 'Hand' + side, 'Weapon' + side], t);
  return { at, turn, along: new THREE.Vector3(0, 1, 0).applyQuaternion(turn) };
}
export interface Treads { front: 'L' | 'R'; L: [number, number][]; R: [number, number][] }
/** When each foot is on its way somewhere else in a clip of the library, from and to, and which of them starts ahead. */
export function treads(clip: THREE.AnimationClip, body: Body): Treads {
  const read = follow(clip, body), n = Math.round(clip.duration * 60), sole = new THREE.Vector3();
  const [L, R] = SIDES.map((s) => {
    const path = Array.from({ length: n + 1 }, (_, i) => { const { at, turn } = read(['Pelvis', 'Thigh' + s, 'Shin' + s, 'Foot' + s], i / 60); return at.add(sole.set(0, -body.ankle, BALL).applyQuaternion(turn)); });
    const moves: [number, number][] = []; for (let i = 1; i <= n; i++) if (Math.hypot(path[i]!.x - path[i - 1]!.x, path[i]!.z - path[i - 1]!.z) > .006) { const m = moves.at(-1); if (m && i / 60 - m[1] < .04) m[1] = i / 60; else moves.push([(i - 1) / 60, i / 60]); }
    return { z: path[0]!.z, moves: moves.filter(([a, b]) => b - a > .06) };
  }) as [{ z: number; moves: [number, number][] }, { z: number; moves: [number, number][] }];
  return { front: L.z > R.z ? 'L' : 'R', L: L.moves, R: R.moves };
}

/** The library as one figure plays it: each clip is fitted the first time it is asked for. */
export class ClipSet {
  private own = new Map<string, THREE.AnimationClip>();
  /** `gown`: its cloth reaches the ground, and it walks and runs in short low steps that do not kick it up. */
  constructor(private library: Map<string, THREE.AnimationClip>, private from: Body, private to: Body, private gown = false) {}
  /** This figure's arms and legs against the library's. */
  get size() { return (this.to.leg / this.from.leg + this.to.arm / this.from.arm) / 2; }
  has(name: string) { return this.library.has(name); }
  get(name: string): THREE.AnimationClip | undefined {
    let c = this.own.get(name); const source = this.library.get(name);
    if (!c && source) this.own.set(name, c = refit(source, this.from, this.to, this.gown && /^(walk|run|climb|descend)_/.test(name) ? { tall: .5, hem: .6 } : {}));
    return c;
  }
  private lands = new Map<string, number | null>();
  /** Where a blow lands with a weapon this long. */
  arrival(name: string, long: number): number | null {
    const key = `${name}:${long.toFixed(2)}`; let z = this.lands.get(key);
    if (z === undefined) { const c = this.get(name); this.lands.set(key, z = c ? arrival(name, c, this.to, this.size, long) : null); }
    return z;
  }
}
