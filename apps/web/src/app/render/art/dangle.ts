/**
 * What hangs from an arm: wide sleeves, a lantern on its hook, a bell on its crook. In the mesh all of it is one piece with the forearm or the staff, and
 * raised with them it would stand out like a board. Each hangs from a pendulum of its own instead, and the vertices follow on the GPU.
 */
import * as THREE from 'three';
import { onSkin } from './skin-hook';

/** The ring each one hangs from, measured from the fist that holds the staff, and what of the staff's own mesh hangs from it. */
const HUNG: Record<string, { at: [number, number, number]; part: (x: number, y: number, z: number) => boolean }> = {
  ash_watch: { at: [0, .71, .19], part: (_, y, z) => z > .1 && y < .71 && y > .3 },
  lantern_mother: { at: [-.158, .62, 0], part: (x, y) => x < -.09 && y < .62 && y > .2 },
  ulvane: { at: [.123, .827, 0], part: (x, y) => x > .038 && y < .827 && y > .4 },
};
/** Whose sleeves are wide and of cloth. A bracer stands as far off the arm, and must not bend: no measure tells one from the other. */
const SLEEVES = new Set('eldric maelis seradyn seradyn_echo seradyn_herald lantern_mother last_taper tide_oracle odrana morvane ashen_cultist'.split(' '));

const HEAD = `attribute vec4 hungAt; uniform vec4 hungGo[2]; uniform mat3 hungArm[2]; uniform mat3 hungRing; uniform mat3 hungIn;
// the cuff past the wrist folds down, what stands over the arm comes to lie on it, and raised it all slides back to the elbow
vec3 sleeve(vec3 p, vec4 go) {
  float k = go.w / .25, side = length(go.xy), out_ = smoothstep(.05, .09, length(p.xz) / k), past = max(0., -p.y - go.w - .03 * k); vec2 down = side > 1e-3 ? go.xy / side : vec2(0., 1.);
  float u = dot(p.xz, down), fall = side * (.85 * max(0., -u - .05 * k) + .45 * max(0., u - .03 * k) * out_ + .9 * past);
  return vec3(down.x * fall, past * .8 * min(1., side + go.z) + max(0., -p.y - .2 * go.w) * .4 * go.z * out_, down.y * fall);
}
`;
const PLACE = `if (hungAt.w > 1.5) transformed += hungIn * (hungRing * hungAt.xyz);
else if (hungAt.w > 0.) transformed += hungIn * (hungArm[0] * sleeve(hungAt.xyz, hungGo[0])) * hungAt.w;
else if (hungAt.w < 0.) transformed += hungIn * (hungArm[1] * sleeve(hungAt.xyz, hungGo[1])) * -hungAt.w;`;

const V = () => new THREE.Vector3();
interface Found { arms: boolean[]; ring: boolean }
const FOUND = new WeakMap<THREE.BufferGeometry, Found | null>(); // one figure, many copies

/** Marks the vertices that hang, each with its place in the space of the bone it hangs from. */
function find(meshes: THREE.SkinnedMesh[], figure: THREE.Object3D, kind: string): Found | null {
  const hung = HUNG[kind], found: Found = { arms: [false, false], ring: false }, p = V();
  for (const m of meshes) {
    const { position, skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, bones = m.skeleton.bones, at = new Float32Array(position!.count * 4); let any = false;
    const share = (i: number, j: number) => { let w = 0; for (let k = 0; k < 4; k++) if (skinIndex!.getComponent(i, k) === j) w += skinWeight!.getComponent(i, k); return w; };
    const place = (i: number, j: number) => p.fromBufferAttribute(position!, i).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[j]!);
    for (const [n, s] of ['L', 'R'].entries()) {
      const j = bones.findIndex((b) => b.name === 'Forearm' + s), hand = figure.getObjectByName('Hand' + s); if (!SLEEVES.has(kind) || j < 0 || !hand) continue;
      for (let i = 0; i < position!.count; i++) { const w = share(i, j); if (w < .05) continue; place(i, j); at.set([p.x, p.y, p.z, n ? -w : w], i * 4); found.arms[n] = any = true; }
    }
    const r = hung ? bones.findIndex((b) => b.name === 'WeaponR') : -1;
    if (r >= 0) for (let i = 0; i < position!.count; i++) if (share(i, r) > .6 && (place(i, r), hung!.part(p.x, p.y, p.z))) { at.set([p.x - hung!.at[0], p.y - hung!.at[1], p.z - hung!.at[2], 2], i * 4); found.ring = any = true; }
    if (any) m.geometry.setAttribute('hungAt', new THREE.BufferAttribute(at, 4));
  }
  return found.ring || found.arms.some(Boolean) ? found : null;
}

/** However hard they are flung, a sleeve never goes over the hand it hangs from, and a lantern keeps its weight. */
const HIGH = { sleeve: -.2, ring: -.62 };
/** A weight on a thread: where it hangs from may be flung about, and it swings after it. */
class Pendulum {
  readonly dir = new THREE.Vector3(0, -1, 0); private at = V(); private v = V(); private fresh = true; private was = V();
  constructor(private long: number, private heavy: number, private air: number, private high: number) {}
  step(from: THREE.Vector3, dt: number, scale: number) {
    const long = this.long * scale; if (this.fresh || from.distanceToSquared(this.at) > (long + .8 * scale) ** 2) { this.at.copy(from).addScaledVector(this.dir.set(0, -1, 0), long); this.v.set(0, 0, 0); this.fresh = false; return; }
    const n = Math.min(4, Math.max(1, Math.ceil(dt * 60 - .2))), h = Math.min(dt, .07) / n; if (h <= 0) return;
    for (let i = 0; i < n; i++) {
      this.was.copy(this.at); this.v.y -= this.heavy * scale * h; this.v.multiplyScalar(Math.exp(-this.air * h)); this.at.addScaledVector(this.v, h);
      this.dir.subVectors(this.at, from); if (this.dir.lengthSq() < 1e-8) this.dir.set(0, -1, 0); this.dir.normalize(); if (this.dir.y > this.high) { const k = Math.sqrt((1 - this.high * this.high) / Math.max(1e-6, 1 - this.dir.y * this.dir.y)); this.dir.set(this.dir.x * k, this.high, this.dir.z * k).normalize(); } this.at.copy(from).addScaledVector(this.dir, long);
      this.v.subVectors(this.at, this.was).divideScalar(h).clampLength(0, 5 * scale);
    }
  }
  rest() { this.fresh = true; }
}

export class Dangle {
  readonly found: Found | null = null;
  /** Where each hangs to, in the world: the two sleeves and what is on the hook. */
  readonly hangs = [new Pendulum(.24, 14, 3.4, HIGH.sleeve), new Pendulum(.24, 14, 3.4, HIGH.sleeve), new Pendulum(.2, 30, 3, HIGH.ring)];
  private go = [new THREE.Vector4(0, 0, 0, .25), new THREE.Vector4(0, 0, 0, .25)]; private arm = [new THREE.Matrix3(), new THREE.Matrix3()]; private ring = new THREE.Matrix3();
  private into = new Map<THREE.Mesh, THREE.Matrix3>(); private bones: (THREE.Object3D | undefined)[] = []; private hands: THREE.Object3D[] = []; private undo: (() => void)[] = [];
  private at?: THREE.Vector3; private p = V(); private q = new THREE.Quaternion(); private turn = new THREE.Matrix4(); private m = new THREE.Matrix4();

  /** `figure`: the clone on show, still in its rest pose, with its own materials already on. */
  constructor(private figure: THREE.Object3D, kind: string) {
    const meshes: THREE.SkinnedMesh[] = []; figure.traverse((o) => { if (o instanceof THREE.SkinnedMesh) meshes.push(o); }); const key = meshes[0]?.geometry; if (!key) return;
    kind = kind.replace(/_captain$/, ''); let found = FOUND.get(key); if (found === undefined) FOUND.set(key, found = find(meshes, figure, kind)); if (!found) return;
    this.found = found; if (found.ring) this.at = V().fromArray(HUNG[kind]!.at);
    this.bones = [found.arms[0] ? 'ForearmL' : '', found.arms[1] ? 'ForearmR' : '', found.ring ? 'WeaponR' : ''].map((b) => b ? figure.getObjectByName(b) : undefined); this.hands = ['HandL', 'HandR'].map((b) => figure.getObjectByName(b)!);
    for (const m of meshes) if (m.geometry.hasAttribute('hungAt')) { this.into.set(m, new THREE.Matrix3()); this.undo.push(onSkin(m, 'hung', HEAD, PLACE, '', { hungGo: { value: this.go }, hungArm: { value: this.arm }, hungRing: { value: this.ring }, hungIn: { value: this.into.get(m)! } })); }
  }

  /** After the figure has been posed. `still`: it hangs, but does not swing. */
  step(dt: number, still = false) {
    if (!this.found) return; this.figure.updateWorldMatrix(true, false); this.figure.updateMatrixWorld(); const s = this.figure.matrixWorld.getMaxScaleOnAxis(); if (s < 1e-3) return;
    this.bones.forEach((b, i) => {
      if (!b) return; const hang = this.hangs[i]!; if (still) hang.rest();
      if (i < 2) {
        hang.step(this.p.setFromMatrixPosition(this.hands[i]!.matrixWorld), dt, s); this.arm[i]!.setFromMatrix4(b.matrixWorld);
        this.p.copy(hang.dir).applyQuaternion(b.getWorldQuaternion(this.q).invert()); this.go[i]!.set(this.p.x, this.p.z, Math.max(0, this.p.y), this.hands[i]!.position.length()); return;
      }
      hang.step(this.p.copy(this.at!).applyMatrix4(b.matrixWorld), dt, s); // from where the staff has it to where it hangs
      this.p.set(0, -1, 0).transformDirection(b.matrixWorld); this.turn.makeRotationFromQuaternion(this.q.setFromUnitVectors(this.p, hang.dir)).multiply(this.m.extractRotation(b.matrixWorld));
      const e = this.ring.setFromMatrix4(this.turn).elements, w = this.m.elements; for (let k = 0; k < 9; k++) e[k] = (e[k]! - w[Math.floor(k / 3) * 4 + k % 3]!) * s;
    });
    for (const [mesh, into] of this.into) into.setFromMatrix4(this.m.copy(mesh.matrixWorld).invert());
  }

  dispose() { this.undo.forEach((f) => f()); }
}
