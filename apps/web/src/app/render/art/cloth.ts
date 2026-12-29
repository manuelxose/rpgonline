/**
 * Cloaks, skirts and robes that lag, billow and give way to the legs. A figure's cloth hangs on one or two bones, so on its own it moves like a
 * board. Over that pose goes a coarse net of points, simulated here: each one is pulled to where the skin and its own weight put it, more loosely the lower it hangs,
 * drags in the air, keeps its distance from the ones it hangs from, and never enters a leg or the floor. The vertices follow the net on the GPU.
 */
import * as THREE from 'three';
import { LIMB, atRest } from './shanks';
import { onSkin } from './skin-hook';

/** Points of one figure's net that move; its top edge does not. */
const NODES = 56;
/** How fast a leg may push the cloth aside, m/s and pass. */
const PUSH = 3;
/** How much of what a leg does to one point the next one down inherits. */
const LEAN = .85;
/** How much of the way from where the skin has it to where it would hang by itself. A skirt less: under it there are knees. */
const WEIGHT = { cape: .7, skirt: .4, apron: .6, gown: .8 };
/** Robes without a cloth bone of their own, bound to the legs: whatever hangs well clear of a leg is cloth. */
export const ROBES = new Set(('veyr odrana lantern_mother last_taper edrec soot_seer black_salt_alchemist chalice_priestess chalice_warden tide_oracle ulvane obsidian_pilgrim seradyn seradyn_echo seradyn_herald ' +
  'ashen_cultist brannoc blind_cartographer ash_watch urn_bearer cold_crystal_monk chain_jailer hathar thorn_beggar risen_penitent sootling mirror_wanderer varkhul ilvar vhar').split(' '));
/** Of those, the ones closed down to the ankle: no thigh nor shin of theirs is ever seen, so everything round one is cloth. One without feet in its mesh is closed too. */
const GOWNS = new Set('veyr ashen_cultist edrec black_salt_alchemist ulvane odrana obsidian_pilgrim'.split(' '));

/** And of these, the ones whose legs show up to the knee through the front. */
const OPEN = new Set(['edrec', 'ulvane']);
/** Whose cloak and robe are one surface all round: one net carries both. */
const COATS = new Set(['veyr']);
/** An apron as wide as a bell: there is room for the knees under it, so it may hang more. */
const APRONS = new Set(['brannoc']);
/** An apron over a robe: drawn in tight over a bent leg, the one would come through the other. */
const LAYERS = new Set(['edrec', 'black_salt_alchemist']);

interface Net {
  /** Skin of every point, the fixed ones included: place in the rest pose and up to four bones. */
  rest: Float32Array; bone: Uint8Array; weight: Float32Array;
  /** The point it hangs from, its neighbours to the sides (-1: none) and its place in the uniforms (-1: fixed). */
  up: Int16Array; left: Int16Array; right: Int16Array; slot: Int16Array;
  /** 0 at the top, 1 at the hem. */
  down: Float32Array; round: Float32Array; free: number;
  /** The bone it hangs round: the chest for a cloak, the hips for a skirt. */
  trunk: Uint8Array; heavy: Float32Array;
  /** What is under the cloth: bone and the one it goes to; and how near to each every point may come. */
  limbs: [string, string][]; room: Float32Array;
  /** On which side of each limb a point lies at rest, and stays however the limb turns. */
  side: Float32Array;
  /** For a point of the cloak: the one of the skirt under it (-1: none), which way is out there at rest, and how far out it lies. */
  under: Int16Array; outX: Float32Array; outZ: Float32Array; gap: Float32Array;
}
const NETS = new WeakMap<THREE.BufferGeometry, Net | null>(); // one figure, many copies

const HEAD = `attribute vec4 clothAt; attribute vec4 clothBy; uniform vec3 clothGo[${NODES}]; uniform vec3 clothTurn[${NODES}]; uniform mat3 clothIn; uniform float clothFloor;
vec3 clothSum(vec3 a, vec3 b, vec3 c, vec3 d) { return a * clothBy.x + b * clothBy.y + c * clothBy.z + d * clothBy.w; }
`;
/**
 * The net is wide and a knee is quick, so between two points of it a thigh could still come through. The last word is every vertex's own: whatever lay before a leg at
 * rest stays before it, however the leg goes, and what is beside it slopes down from it like a tent. `clothOld`: both ends of thighs and shins, left and right, at rest and in the figure's space; `clothNow`: the same in the world.
 */
const OVER_LEGS = `uniform mat4 clothRest; uniform vec3 clothOld[8]; uniform vec3 clothNow[8]; uniform mat3 clothLimb[4]; uniform vec3 clothTall; vec3 clothFaces;
vec3 clothOver(vec3 at, vec3 rest, vec3 face) {
  clothFaces = vec3(0.);
  for (int k = 0; k < 6; k++) { // both thighs, both shins, both knees
    int l = k > 3 ? k - 4 : k; float reach = k > 1 ? 1.3 : 1.; vec3 a = clothOld[l * 2], ab = clothOld[l * 2 + 1] - a; float t = clamp(dot(rest - a, ab) / dot(ab, ab), 0., reach);
    if (k > 3) { t = 1.; if (rest.y - clothOld[l * 2 + 1].y > clothTall.x * .16) continue; }
    vec3 side = rest - a - ab * t; float low = k > 3 ? max(0., -side.y) : 0.; side.y += low; float far = length(side), near = 1. - smoothstep(.24, .38, far / clothTall.x); if (k > 3) near *= mix(1., smoothstep(.1, .6, side.z / max(far, 1e-4)), smoothstep(.05, .16, low / clothTall.x)); if (near <= 0. || far < 1e-4) continue;
    vec3 b = clothNow[l * 2], n = clothNow[l * 2 + 1] - b, way = normalize(clothLimb[l] * side); float v = k > 3 ? 1. : clamp(dot(at - b, n) / dot(n, n), 0., reach), faces = clamp(dot(side, face) / far * 3., -1., 1.);
    if (k > 3) { way = normalize(way + normalize(clothLimb[l + 2] * side)); way = normalize(mix(way, vec3(way.x, 0., way.z), smoothstep(0., .1, low / clothTall.x))); } // a bent knee looks between the thigh and the shin, and what hangs in front of it falls straight from it
    float leg = (k == 2 || k == 3 ? mix(.082, .066, min(v, 1.)) : mix(.1, .084, v)) * clothTall.x, room = (far < leg * 1.03 ? far * .97 : leg + clothTall.z * (far - leg) + .006 * faces * clothTall.x) * clothTall.y; // the lining stays under the face of the cloth
    vec3 d = at - b - n * v; if (low > 0.) { room -= .12 * max(0., -d.y); d.y = max(d.y, 0.); } float on = dot(d, way), by = length(d - way * on), need = by < room * .8 ? sqrt(room * room - by * by) : room * .6 - (by - room * .8) * 1.333, push = clamp(need - on, 0., clothTall.y) * near;
    at += way * push; clothFaces += way * faces * smoothstep(0., .1, push / clothTall.y);
  }
  return at;
}
`;
const at = (name: string) => `clothSum(${name}[int(clothAt.x)], ${name}[int(clothAt.y)], ${name}[int(clothAt.z)], ${name}[int(clothAt.w)])`;
// what would hang through the floor lies on it, in the order it hung
const PLACE = `if (clothBy.x + clothBy.y + clothBy.z + clothBy.w > 0.) {
  transformed += clothIn * ${at('clothGo')}; OVER
  float clothUp = (modelMatrix * vec4(transformed, 1.)).y - clothFloor; if (clothUp < .02) transformed += clothIn * vec3(0., .02 * exp((clothUp - .02) * 12.) - clothUp, 0.);
}`;
const LEGGED = PLACE.replace('OVER', `vec3 clothWas = (modelMatrix * vec4(transformed, 1.)).xyz; float clothLoose = smoothstep(0., .12, clothBy.x + clothBy.y + clothBy.z + clothBy.w);
  transformed += clothIn * (clothOver(clothWas, (clothRest * vec4(position, 1.)).xyz, mat3(clothRest) * normal) - clothWas) * clothLoose;
  #if defined(STANDARD) && !defined(FLAT_SHADED)
    if (dot(clothFaces, clothFaces) > 1e-4) { float clothSoft = min(1., length(clothFaces)) * .75 * clothLoose; vNormal = normalize(mix(normalize(vNormal), mat3(viewMatrix) * normalize(clothFaces), clothSoft)); }
  #endif`), LEGLESS = PLACE.replace('OVER', '');
const TILT = `if (clothBy.x + clothBy.y + clothBy.z + clothBy.w > 0.) objectNormal += cross(clothIn * ${at('clothTurn')}, objectNormal);`;

const V = () => new THREE.Vector3();
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One sheet of cloth while it is being measured: vertices, their angle round the body and their height. */
class Sheet {
  mesh: number[] = []; i: number[] = []; angle: number[] = []; y: number[] = []; loose: number[] = [];
  add(mesh: number, i: number, angle: number, y: number, loose: number) { this.mesh.push(mesh); this.i.push(i); this.angle.push(angle); this.y.push(y); this.loose.push(loose); }
}

/** Whether the mesh has any foot at all. */
const shod = (m: THREE.SkinnedMesh) => { const { skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, foot = m.skeleton.bones.map((b) => /^(Foot|Toes)/.test(b.name)); let n = 0; for (let i = 0; i < skinIndex!.count && n < 20; i++) if (foot[skinIndex!.getX(i)] && skinWeight!.getX(i) > .5) n++; return n >= 20; };

/** Finds the cloth of a figure in its rest pose and lays the net over it. */
function weave(meshes: THREE.SkinnedMesh[], figure: THREE.Object3D, robe: boolean, gown: boolean, coat: boolean, apron: boolean, open: boolean): Net | null {
  const place = (name: string) => { const o = figure.getObjectByName(name); return o ? figure.worldToLocal(o.getWorldPosition(V())) : null; };
  figure.updateWorldMatrix(true, true);
  const hip = place('Pelvis'), neck = place('Neck') ?? place('Chest'), legs = ['L', 'R'].map((s) => ['Thigh', 'Shin', 'Foot', 'Toes'].map((b) => place(b + s) ?? (b === 'Toes' ? place('Foot' + s) : null)));
  if (!hip || !neck || legs.some((l) => l.some((x) => !x))) return null;
  for (const l of legs) l[3]!.add(V().subVectors(l[3]!, l[2]!).multiplyScalar(.9)); // the joint of the toes is half way to their tips
  const heels = legs.map((l) => V().copy(l[2]!).addScaledVector(V().subVectors(l[3]!, l[2]!).setY(0), -.28));
  const tall = hip.y - Math.min(...legs.map((l) => l[2]!.y)), seg = new THREE.Line3(), near = V();
  const fromLeg = (p: THREE.Vector3) => { let d = 9; for (const l of legs) for (const k of [0, 1, 2]) { seg.set(l[k]!, l[k + 1]!).closestPointToPoint(p, true, near); d = Math.min(d, near.distanceTo(p)); } return d; };
  const knees = legs.map((l) => V().lerpVectors(l[1]!, l[0]!, .25));
  /** From the foot, the shaft of its boot and the knee: they go with the leg, or the boot stretches when the foot steps out. */
  const fromFoot = (p: THREE.Vector3) => Math.min(...legs.flatMap((l, k) => [[heels[k]!, l[3]!], [knees[k]!, l[1]!], [l[1]!, l[2]!]].map(([a, b]) => { seg.set(a!, b!).closestPointToPoint(p, true, near); return near.distanceTo(p); })));
  const cape = new Sheet(), skirt = new Sheet(), p = V(), closed = robe && (gown || !meshes.some(shod)), places = meshes.map((m) => new Float32Array(m.geometry.getAttribute('position').count * 3));
  for (const [n, m] of meshes.entries()) {
    const { skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, count = skinIndex!.count, names = m.skeleton.bones.map((b) => b.name);
    const kind = names.map((b) => b === 'Cape' || b === 'Hem' ? 1 : b === 'Skirt' ? 2 : /^(Shin|Foot|Toes)/.test(b) ? 4 : /^Thigh/.test(b) ? 5 : b === 'Pelvis' ? 3 : 0);
    const limb = LIMB.get(m.geometry); for (let i = 0; i < count; i++) {
      if (limb?.[i]) continue; let c = 0, s = 0, l = 0, f = 0, over = 0;
      for (let k = 0; k < 4; k++) { const w = skinWeight!.getComponent(i, k), of = kind[skinIndex!.getComponent(i, k)]; if (of === 1) c += w; else if (of === 2) s += w; else if (of! > 2) { l += w; if (of === 4) f += w; else if (of === 5) over += w * .5; } }
      if (c < .1 && s < .1 && !(robe && l > .5)) continue;
      figure.worldToLocal(m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld)); p.toArray(places[n]!, i * 3); if (open && p.y > legs[0]![1]!.y - tall * .03) f += over; // a rag bound to the thigh and hanging by the shin is no leg
      const angle = Math.atan2(p.x, -(p.z - hip.z)); // 0 straight behind
      if (coat && p.y < hip.y) { s += c; c = 0; }
      const seam = smooth(Math.abs(c - s), 0, .5); // where cape and skirt are one surface, both stay on the skin: each follows a net of its own
      // in a robe a trace of the skirt's bone says little: what counts is where it hangs
      const robed = !robe || p.y >= hip.y || c > .4 || l + s + c < .5 ? 0 : closed ? smooth(hip.y - p.y, tall * .06, tall * .3) * (gown ? 1 - smooth(f, .2, .5) * (1 - smooth(fromFoot(p), tall * .07, tall * .1)) : 1) : l > .5 ? smooth(fromLeg(p), tall * .13, tall * .2) : 0;
      if (c >= .1 && c >= s && !(closed && robed > .02)) cape.add(n, i, angle, p.y, smooth(c, .1, .6) * seam);
      else if (s >= .1 || robed > .02) skirt.add(n, i, angle, p.y, Math.max(robed, smooth(s, .1, .5) * seam));
    }
  }
  const net = { rest: [] as number[], up: [] as number[], left: [] as number[], right: [] as number[], slot: [] as number[], down: [] as number[], round: [] as number[], bone: [] as number[], weight: [] as number[], trunk: [] as number[], heavy: [] as number[] };
  const by = meshes.map((m) => ({ at: new Uint8Array(m.geometry.getAttribute('position').count * 4), w: new Uint16Array(m.geometry.getAttribute('position').count * 4) }));
  let free = 0;
  for (const sheet of [cape, skirt]) {
    if (sheet.i.length < 60) continue;
    const ys = [...sheet.y].sort((a, b) => a - b), low = ys[Math.floor(ys.length * .01)]!, high = ys[Math.ceil(ys.length * .99) - 1]!, long = high - low; if (long < tall * .12) continue;
    const as = [...sheet.angle].sort((a, b) => a - b), a0 = as[Math.floor(as.length * .01)]!, a1 = as[Math.ceil(as.length * .99) - 1]!, whole = a1 - a0 > 5.2;
    let rows = Math.min(4, Math.max(2, Math.round(long / (tall * .2)))); const alone = sheet === cape && skirt.i.length < 60, cols = whole ? 9 : Math.min(alone ? 9 : 6, Math.max(3, Math.round((a1 - a0) / (alone ? .32 : .6)) + 1)); // a cloak with no skirt under it can afford threads closer than a leg is wide
    while (rows > 2 && free + rows * cols > NODES) rows--; // under a wide cloak the skirt makes do with fewer
    if (free + rows * cols > NODES) continue;
    // every vertex is shared out among the four points round it, and every point is the mean of the vertices it carries
    const first = net.slot.length, total = (rows + 1) * cols, sum = new Float64Array(total * 4), skin = Array.from({ length: total }, () => new Map<number, number>()), own: [number, number][][] = [];
    for (let n = 0; n < sheet.i.length; n++) {
      const c = whole ? ((sheet.angle[n]! + Math.PI) / (2 * Math.PI)) * cols : Math.min(cols - 1, Math.max(0, (sheet.angle[n]! - a0) / (a1 - a0) * (cols - 1))), r = Math.min(rows, Math.max(0, (high - sheet.y[n]!) / long * rows));
      const c0 = Math.min(whole ? cols : cols - 2, Math.floor(c)), r0 = Math.min(rows - 1, Math.floor(r)), fc = c - c0, fr = r0 ? r - r0 : (r - r0) ** 1.7, // no crease along the top edge
         P = places[sheet.mesh[n]!]!, i = sheet.i[n]!, corners: [number, number][] = [];
      const { skinIndex, skinWeight } = meshes[sheet.mesh[n]!]!.geometry.attributes as Record<string, THREE.BufferAttribute>;
      for (const [dc, dr] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const node = (r0 + dr) * cols + (c0 + dc) % cols, w = (dc ? fc : 1 - fc) * (dr ? fr : 1 - fr); corners.push([node, w]); if (w <= 0) continue;
        sum[node * 4]! += P[i * 3]! * w; sum[node * 4 + 1]! += P[i * 3 + 1]! * w; sum[node * 4 + 2]! += P[i * 3 + 2]! * w; sum[node * 4 + 3]! += w;
        for (let k = 0; k < 4; k++) { const x = skinWeight!.getComponent(i, k) * w, b = skinIndex!.getComponent(i, k); if (x > 0) skin[node]!.set(b, (skin[node]!.get(b) ?? 0) + x); }
      }
      own.push(corners);
    }
    const least = sheet.i.length / total * .02, alive = Array.from({ length: total }, (_, k) => sum[k * 4 + 3]! > least), id = (k: number) => alive[k] ? first + k : -1;
    for (let k = 0; k < total; k++) {
      const r = Math.floor(k / cols), c = k % cols, w = sum[k * 4 + 3]! || 1; let above = k - cols; while (above >= 0 && !alive[above]) above -= cols;
      net.rest.push(sum[k * 4]! / w, sum[k * 4 + 1]! / w, sum[k * 4 + 2]! / w); net.down.push(r / rows); net.round.push(c / cols);
      net.up.push(above >= 0 ? first + above : -1); net.left.push(c || whole ? id(r * cols + (c + cols - 1) % cols) : -1); net.right.push(c < cols - 1 || whole ? id(r * cols + (c + 1) % cols) : -1);
      net.trunk.push(Math.max(0, meshes[0]!.skeleton.bones.findIndex((b) => b.name === (sheet === cape ? 'Chest' : 'Pelvis')))); net.heavy.push(sheet === cape ? WEIGHT.cape : closed || coat ? WEIGHT.gown : apron ? WEIGHT.apron : WEIGHT.skirt);
      net.slot.push(alive[k] && above >= 0 ? free++ : alive[k] ? -1 : -2);
      const most = [...skin[k]!].sort((a, b) => b[1] - a[1]).slice(0, 4), all = most.reduce((s, x) => s + x[1], 0) || 1; while (most.length < 4) most.push([0, 0]);
      for (const [b, x] of most) { net.bone.push(b); net.weight.push(x / all); }
    }
    for (let n = 0; n < own.length; n++) {
      const to = by[sheet.mesh[n]!]!, i = sheet.i[n]!, live = own[n]!.filter(([k]) => alive[k]), all = live.reduce((s, x) => s + x[1], 0); if (all < .05) continue;
      live.forEach(([k, w], j) => { const slot = net.slot[first + k]!; if (slot < 0) return; to.at[i * 4 + j] = slot; to.w[i * 4 + j] = Math.round(w / all * sheet.loose[n]! * 65535); });
    }
  }
  if (!free) return null;
  meshes.forEach((m, n) => { m.geometry.setAttribute('clothAt', new THREE.BufferAttribute(by[n]!.at, 4)); m.geometry.setAttribute('clothBy', new THREE.BufferAttribute(by[n]!.w, 4, true)); });
  // a limb is as thick as a limb is, or as the cloth over it leaves room for at rest
  const limbs = ([['ThighL', 'ShinL', .16], ['ThighR', 'ShinR', .16], ['ShinL', 'FootL', .09], ['ShinR', 'FootR', .09], ['Pelvis', 'Chest', .3], ...(figure.getObjectByName('Neck') ? [['Chest', 'Neck', .2]] as const : []), ...(figure.getObjectByName('ToesL') && figure.getObjectByName('ToesR') ? [['FootL', 'ToesL', 0], ['FootR', 'ToesR', 0]] as const : [])] as const), room = new Float32Array(net.slot.length * limbs.length), side = new Float32Array(room.length * 3);
  limbs.forEach(([a, b, thick], l) => { seg.set(place(a)!, place(b)!); for (let k = 0; k < net.slot.length; k++) { p.fromArray(net.rest, k * 3); seg.closestPointToPoint(p, true, near); V().subVectors(p, near).normalize().toArray(side, (k * limbs.length + l) * 3); room[k * limbs.length + l] = Math.min(thick * tall, near.distanceTo(p) * .92);
      if (net.heavy[k] === WEIGHT.cape && a !== 'Pelvis' && a !== 'Chest') room[k * limbs.length + l] = Math.min((l < 2 ? .23 : l < 4 ? .17 : .13) * tall, near.distanceTo(p) * .92); // a cloak goes over the seat as well, and its threads are far apart: the calf must not come out between them
      if ((a === 'Pelvis' || a === 'Chest') && near.distanceTo(place(a)!) > 1e-3) room[k * limbs.length + l] = near.distanceTo(p) * .92; } }); // what lies on the back stays on it, however fast the body drops
  const n = net.slot.length, under = new Int16Array(n).fill(-1), outX = new Float32Array(n), outZ = new Float32Array(n), gap = new Float32Array(n), q = V();
  for (let k = 0; k < n; k++) {
    if (net.heavy[k] !== WEIGHT.cape || net.slot[k]! < 0) continue; p.fromArray(net.rest, k * 3); let least = tall * .35; const x = p.x - hip.x, z = p.z - hip.z, r = Math.hypot(x, z) || 1; outX[k] = x / r; outZ[k] = z / r;
    for (let j = 0; j < n; j++) if (net.heavy[j] !== WEIGHT.cape && net.slot[j]! > -2) { const d = q.fromArray(net.rest, j * 3).distanceTo(p); if (d < least) { least = d; under[k] = j; gap[k] = Math.max(.012, (p.x - q.x) * outX[k]! + (p.z - q.z) * outZ[k]!); } }
  }
  return { under, outX, outZ, gap, rest: new Float32Array(net.rest), bone: new Uint8Array(net.bone), weight: new Float32Array(net.weight), up: new Int16Array(net.up), left: new Int16Array(net.left), right: new Int16Array(net.right), slot: new Int16Array(net.slot),
    down: new Float32Array(net.down), round: new Float32Array(net.round), trunk: new Uint8Array(net.trunk), heavy: new Float32Array(net.heavy), free, limbs: limbs.map(([a, b]) => [a, b]), room, side };
}

const place = (figure: THREE.Object3D, bone: string) => figure.worldToLocal(figure.getObjectByName(bone)!.getWorldPosition(V())).y;

export class Cloth {
  /** "Movimiento reducido": the cloth still gives way to legs and floor, but does not swing. */
  static calm = false;
  readonly net: Net | null = null;
  private meshes: THREE.SkinnedMesh[] = []; private tall!: THREE.Vector3;
  private go = Array.from({ length: NODES }, V); private turn = Array.from({ length: NODES }, V); private into = new Map<THREE.Mesh, THREE.Matrix3>();
  private under = { value: -1e3 };
  private want!: Float32Array; private was!: Float32Array; private out!: Float32Array; private p!: Float32Array; private v!: Float32Array; private lean!: Float32Array; private met!: Uint8Array;
  private skin: THREE.Matrix4[] = []; private bones: THREE.Bone[] = []; private limbs: { a: THREE.Object3D; b: THREE.Object3D; at: THREE.Vector3; to: THREE.Vector3; bone: number; turn: THREE.Matrix4 }[] = [];
  private undo: (() => void)[] = []; private fresh = true; private time = Math.random() * 60; private scale = 1;
  private now = Array.from({ length: 8 }, V); private bent = Array.from({ length: 4 }, () => new THREE.Matrix3());
  private a = V(); private b = V(); private c = V(); private bend = V(); private m = new THREE.Matrix4();

  /** `figure`: the clone on show, still in its rest pose, with its own materials already on. */
  constructor(private figure: THREE.Object3D, kind: string) {
    figure.traverse((o) => { if (o instanceof THREE.SkinnedMesh && !o.userData['limb']) this.meshes.push(o); });
    const key = this.meshes[0]?.geometry; if (!key) return;
    kind = kind.replace(/_captain$/, ''); let net = NETS.get(key); if (net === undefined) NETS.set(key, net = weave(this.meshes, figure, ROBES.has(kind), GOWNS.has(kind), COATS.has(kind), APRONS.has(kind), OPEN.has(kind))); if (!net) return;
    this.net = net; const n = net.slot.length; this.want = new Float32Array(n * 3); this.was = new Float32Array(n * 3); this.out = new Float32Array(n * 3); this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.lean = new Float32Array(n * 3); this.met = new Uint8Array(n);
    figure.updateWorldMatrix(true, true); this.bones = this.meshes[0]!.skeleton.bones;
    this.skin = this.bones.map((b) => b.matrixWorld.clone().invert().multiply(figure.matrixWorld)); // the points were measured in the figure's own space, at rest
    this.limbs = net.limbs.map(([a, b]) => ({ a: figure.getObjectByName(a)!, b: figure.getObjectByName(b)!, at: V(), to: V(), bone: this.bones.findIndex((x) => x.name === a), turn: new THREE.Matrix4() }));
    // both thighs and both shins come first among the limbs
    const legged = this.meshes.some((m) => LIMB.get(m.geometry)?.includes(1)) && this.limbs.slice(0, 4).every((l) => l.bone >= 0), old = this.limbs.slice(0, 4).flatMap((l) => [l.a, l.b].map((o) => figure.worldToLocal(o.getWorldPosition(V())))), tall = { value: new THREE.Vector3(place(figure, 'Pelvis') - Math.min(place(figure, 'FootL'), place(figure, 'FootR')), 1, LAYERS.has(kind) ? .32 : .16) }; this.tall = tall.value;
    for (const mesh of this.meshes) if (mesh.geometry.hasAttribute('clothAt')) {
      this.into.set(mesh, new THREE.Matrix3());
      this.undo.push(onSkin(mesh, legged ? 'cloth-over-legs' : 'cloth', legged ? HEAD + OVER_LEGS : HEAD, legged ? LEGGED : LEGLESS, TILT, { ...(legged && { clothRest: { value: atRest(mesh, figure) }, clothOld: { value: old }, clothNow: { value: this.now }, clothLimb: { value: this.bent }, clothTall: tall }), clothGo: { value: this.go }, clothTurn: { value: this.turn }, clothIn: { value: this.into.get(mesh)! }, clothFloor: this.under }));
    }
  }

  /** After the figure has been posed. `floor`: height of the slab under it. `still`: no swing, only what gives way. */
  step(dt: number, floor: number, still = false) {
    this.under.value = floor; const { net } = this; if (!net || dt <= 0 && !still && !this.fresh) return;
    const { want, was, p, v, lean, met } = this, n = net.slot.length, { a, b } = this;
    this.figure.updateWorldMatrix(true, false); this.figure.updateMatrixWorld();
    const s = this.scale = this.figure.matrixWorld.getMaxScaleOnAxis();
    const skin = this.pose(); want.set(skin); this.hang(net);
    for (const l of this.limbs) { l.at.setFromMatrixPosition(l.a.matrixWorld); l.to.setFromMatrixPosition(l.b.matrixWorld); if (l.bone >= 0) l.turn.multiplyMatrices(this.bones[l.bone]!.matrixWorld, this.skin[l.bone]!); }
    for (let k = 0; k < 4; k++) { const l = this.limbs[k]!; this.now[k * 2]!.copy(l.at); this.now[k * 2 + 1]!.copy(l.to); this.bent[k]!.setFromMatrix4(l.turn); } this.tall.y = s;
    let far = 0; for (let k = 0; k < 3; k++) far = Math.max(far, Math.abs(want[k]! - was[k]!)); // set down somewhere else, not carried there
    let all = 0, own = floor; for (let k = 0; k < n * 3; k++) { all += p[k]! + v[k]!; own += want[k]!; }
    if (!Number.isFinite(all) || s < 1e-3) this.fresh = true;
    if (!Number.isFinite(own) || s < 1e-3) return; // a figure without a size yet has nowhere to hang from
    const first = this.fresh || !(far <= .8 * Math.max(1, s)); if (first || still || Cloth.calm) { p.set(want); was.set(want); v.fill(0); this.lean.fill(0); this.fresh = false; }
    const settled = still || Cloth.calm || dt <= 0, steps = settled ? 1 : Math.min(4, Math.max(1, Math.ceil(dt * 60 - .2))), h = Math.min(dt, .07) / steps; this.time += dt;
    for (let q = 1; q <= steps; q++) {
      if (!settled) for (let i = 0; i < n; i++) {
        const j = i * 3, over = net.up[i]! * 3; if (net.slot[i]! < 0) { for (let k = 0; k < 3; k++) p[j + k] = was[j + k]! + (want[j + k]! - was[j + k]!) * q / steps; continue; }
        const low = net.down[i]!, w = 19 - 11.5 * low, own = w * .62, drag = 2.4 * low; // looser and slower to come home the lower it hangs; the air holds back what hangs free
        const vx = v[j]!, vz = v[j + 2]!, fast = Math.min(4, Math.hypot(vx, v[j + 1]!, vz)), gust = Math.sin(this.time * 6.3 - low * 4.2 + net.round[i]! * 12.6) * (.35 + fast * 1.7) * low; // ripples run down to the hem
        const ox = p[j]! - this.figure.matrixWorld.elements[12]!, oz = p[j + 2]! - this.figure.matrixWorld.elements[14]!, out = Math.hypot(ox, oz) || 1;
        for (let k = 0; k < 3; k++) {
          const aim = was[j + k]! + (want[j + k]! - was[j + k]!) * q / steps + lean[over + k]! * LEAN, goes = (want[j + k]! - was[j + k]!) / Math.max(dt, h);
          v[j + k]! += h * (w * w * (aim - p[j + k]!) + own * (goes - v[j + k]!) - drag * v[j + k]! + (k === 0 ? gust * ox / out : k === 2 ? gust * oz / out : 0) * s);
          p[j + k]! += h * v[j + k]!;
        }
      }
      met.fill(0); for (let turn = 0; turn < 2; turn++) this.hold(net, floor, settled ? 0 : h);
      if (!settled) for (let i = 0, soon = 1 - Math.exp(-14 * h); i < n; i++) if (net.slot[i]! >= 0) for (let k = 0, j = i * 3, over = net.up[i]! * 3; k < 3; k += 2) // what a knee pushes out, all that hangs below goes with
        lean[j + k]! += ((met[i] ? p[j + k]! - was[j + k]! - (want[j + k]! - was[j + k]!) * q / steps : lean[over + k]! * LEAN) - lean[j + k]!) * soon;
    }
    was.set(want);
    for (let i = 0; i < n; i++) { // how far each point is from the skin, and how the cloth round it has turned
      const slot = net.slot[i]!; if (slot < 0) continue; const j = i * 3, up = net.up[i]! * 3, L = net.left[i]!, R = net.right[i]!;
      a.set(p[j]! - skin[j]!, p[j + 1]! - skin[j + 1]!, p[j + 2]! - skin[j + 2]!); const go = this.go[slot]!, ease = settled || first ? 1 : 1 - Math.exp(-dt * (14 + 70 * Math.min(1, go.distanceTo(a) / (.05 * s)))); // a point caught between two legs quivers: small moves are eased, large ones are not
      go.lerp(a, ease);
      a.set(skin[j]! - skin[up]!, skin[j + 1]! - skin[up + 1]!, skin[j + 2]! - skin[up + 2]!).normalize(); b.set(p[j]! - p[up]!, p[j + 1]! - p[up + 1]!, p[j + 2]! - p[up + 2]!).normalize();
      const turn = this.bend.crossVectors(a, b);
      if (L >= 0 || R >= 0) {
        const x = (L < 0 ? i : L) * 3, y = (R < 0 ? i : R) * 3, down = this.c.copy(b);
        a.set(skin[y]! - skin[x]!, skin[y + 1]! - skin[x + 1]!, skin[y + 2]! - skin[x + 2]!).normalize(); b.set(p[y]! - p[x]!, p[y + 1]! - p[x + 1]!, p[y + 2]! - p[x + 2]!).normalize();
        turn.addScaledVector(down, a.cross(b).dot(down));
      }
      this.turn[slot]!.lerp(turn, ease);
    }
    for (const [mesh, into] of this.into) into.setFromMatrix4(this.m.copy(mesh.matrixWorld).invert());
  }

  /** Where the skin puts every point now, in the world. */
  private pose(): Float32Array {
    const net = this.net!, n = net.slot.length, out = this.out.fill(0), e: Record<number, ArrayLike<number>> = {};
    for (let i = 0; i < n * 4; i++) {
      const w = net.weight[i]!; if (w <= 0) continue; const j = net.bone[i]!, k = Math.floor(i / 4) * 3, x = net.rest[k]!, y = net.rest[k + 1]!, z = net.rest[k + 2]!;
      const m = e[j] ??= new THREE.Matrix4().multiplyMatrices(this.bones[j]!.matrixWorld, this.skin[j]!).elements;
      out[k]! += w * (m[0]! * x + m[4]! * y + m[8]! * z + m[12]!); out[k + 1]! += w * (m[1]! * x + m[5]! * y + m[9]! * z + m[13]!); out[k + 2]! += w * (m[2]! * x + m[6]! * y + m[10]! * z + m[14]!);
    }
    return out;
  }

  /** Its weight: below the edge it is sewn to, cloth goes on hanging as it did when the figure stood straight, whatever the back or the knee does. */
  private hang(net: Net) {
    const { want, out, scale: s } = this;
    for (let i = 0; i < net.slot.length; i++) {
      if (net.slot[i]! < 0) continue; const j = i * 3, up = net.up[i]! * 3, m = this.m.multiplyMatrices(this.bones[net.trunk[i]!]!.matrixWorld, this.skin[net.trunk[i]!]!).elements;
      const long = Math.hypot(m[8]!, m[10]!) || 1, fx = m[8]! / long, fz = m[10]! / long, g = net.heavy[i]! * smooth(m[5]! / s, .1, .5); // who lies on the floor has it lying too
      const x = (net.rest[j]! - net.rest[up]!) * s, y = (net.rest[j + 1]! - net.rest[up + 1]!) * s, z = (net.rest[j + 2]! - net.rest[up + 2]!) * s;
      want[j] = out[j]! + (want[up]! + x * fz + z * fx - out[j]!) * g; want[j + 1] = out[j + 1]! + (want[up + 1]! + y - out[j + 1]!) * g; want[j + 2] = out[j + 2]! + (want[up + 2]! - x * fx + z * fz - out[j + 2]!) * g;
    }
  }

  /** What no thread allows: to stretch, to pass through a leg or to sink into the floor. */
  private hold(net: Net, floor: number, h: number) {
    const { want, out, p, v, a, b, c } = this, n = net.slot.length, s = this.scale;
    const move = (j: number, x: number, y: number, z: number) => { p[j]! += x; p[j + 1]! += y; p[j + 2]! += z; if (h > 0) { v[j]! += x / h * .5; v[j + 1]! += y / h * .5; v[j + 2]! += z / h * .5; } };
    const apart = (i: number, k: number, least: number, most: number, share: number) => {
      const x = i * 3, y = k * 3, long = Math.hypot(want[x]! - want[y]!, want[x + 1]! - want[y + 1]!, want[x + 2]! - want[y + 2]!), dx = p[x]! - p[y]!, dy = p[x + 1]! - p[y + 1]!, dz = p[x + 2]! - p[y + 2]!, d = Math.hypot(dx, dy, dz) || 1e-6;
      const to = Math.min(long * most, Math.max(long * least, d)); if (Math.abs(to - d) < 1e-5) return; const f = (to - d) / d;
      move(x, dx * f * share, dy * f * share, dz * f * share); if (share < 1 && net.slot[k]! >= 0) move(y, -dx * f * (1 - share), -dy * f * (1 - share), -dz * f * (1 - share));
    };
    for (let i = 0; i < n; i++) {
      if (net.slot[i]! < 0) continue; const j = i * 3;
      if (net.right[i]! >= 0) apart(i, net.right[i]!, .72, 1.12, .5);
      apart(i, net.up[i]!, .86, 1.03, 1);
    }
    for (let i = 0; i < n; i++) { // the last word is the body's and the floor's
      if (net.slot[i]! < 0) continue; const j = i * 3;
      if (net.under[i]! >= 0) { // and a cloak lies over the skirt
        const o = net.under[i]! * 3, m = this.bones[net.trunk[net.under[i]!]!]!, e = this.m.multiplyMatrices(m.matrixWorld, this.skin[net.trunk[net.under[i]!]!]!).elements, long = Math.hypot(e[8]!, e[10]!) || 1, fx = e[8]! / long, fz = e[10]! / long;
        const nx = net.outX[i]! * fz + net.outZ[i]! * fx, nz = net.outZ[i]! * fz - net.outX[i]! * fx, short = net.gap[i]! * s - (p[j]! - p[o]!) * nx - (p[j + 2]! - p[o + 2]!) * nz;
        if (short > 0) { const f = h > 0 ? Math.min(1, PUSH * s * h / short) : 1; p[j]! += nx * short * f; p[j + 2]! += nz * short * f; if (h > 0) { const in_ = Math.min(0, v[j]! * nx + v[j + 2]! * nz); v[j]! -= nx * in_; v[j + 2]! -= nz * in_; } }
      }
      for (let k = 0; k < this.limbs.length; k++) {
        let r = net.room[i * this.limbs.length + k]! * s; if (r <= 0) continue; const l = this.limbs[k]!; a.set(p[j]!, p[j + 1]!, p[j + 2]!); b.subVectors(l.to, l.at); const t = Math.min(1, Math.max(0, c.subVectors(a, l.at).dot(b) / b.lengthSq())); c.copy(l.at).addScaledVector(b, t); // nearest place of the limb
        const flat = (k === 2 || k === 3) && t >= 1 ? 0 : 1; // below the ankle it is only put aside: pushed down, the floor would throw it back
        const dx = a.x - c.x, dy = (a.y - c.y) * flat, dz = a.z - c.z, d = Math.hypot(dx, dy, dz), robe = net.heavy[i] === WEIGHT.gown && k < 4; if (d >= (robe ? r + .3 * s : r)) continue;
        let wx = out[j]! - c.x, wy = (out[j + 1]! - c.y) * flat, wz = out[j + 2]! - c.z, x: number, y: number, z: number, fast = PUSH; const wd = Math.hypot(wx, wy, wz) || 1; r = Math.min(r, Math.max(r * .4, wd)); // where the skin itself goes into the leg there is no room to ask for
        if (robe) { // it is skinned to the legs: what was before the shin at rest stays before it, however fast the leg goes
          const e = l.turn.elements, q = (i * this.limbs.length + k) * 3, sx = net.side[q]!, sy = net.side[q + 1]!, sz = net.side[q + 2]!; wx = (e[0]! * sx + e[4]! * sy + e[8]! * sz) / s; wy = (e[1]! * sx + e[5]! * sy + e[9]! * sz) / s * flat; wz = (e[2]! * sx + e[6]! * sy + e[10]! * sz) / s;
          const long = Math.hypot(wx, wy, wz); if (long < .3) continue; wx /= long; wy /= long; wz /= long; const on = dx * wx + dy * wy + dz * wz, beside = Math.sqrt(Math.max(0, d * d - on * on)), short = Math.sqrt(Math.max(0, r * r - beside * beside)) - on; if (beside >= r || short <= 0) continue;
          x = wx * short; y = wy * short; z = wz * short; fast *= smooth(r - beside, 0, r * .5);
        } else { // out on the side where the skin has it, so that it never hooks on a leg
          if (d >= r) continue; wx /= wd; wy /= wd; wz /= wd; const side = smooth((dx * wx + dy * wy + dz * wz) / r, -.3, .2), deep = smooth((r - d) / r, 0, .3), keep = 1 - (1 - side) * deep, to = r * .35 * deep; // a touch only stops it
          const nx = dx * keep + wx * to, ny = dy * keep + wy * to, nz = dz * keep + wz * to, nd = Math.hypot(nx, ny, nz) || 1; x = c.x + nx / nd * r - a.x; y = (c.y + ny / nd * r - a.y) * flat; z = c.z + nz / nd * r - a.z;
        }
        const by = Math.hypot(x, y, z) || 1e-6; this.met[i] = 1; const f = h > 0 ? Math.min(1, fast * s * h / by) : 1; // eased out, not thrown
        p[j]! += x * f; p[j + 1]! += y * f; p[j + 2]! += z * f; if (h <= 0) continue;
        const back = Math.min(0, v[j]! * x + v[j + 1]! * y + v[j + 2]! * z) / by / by; v[j]! -= x * back; v[j + 1]! -= y * back; v[j + 2]! -= z * back; // and it lies against the leg, without bouncing off
      }
      const under = floor + .014 * s - p[j + 1]!; if (under > 0) { p[j + 1]! += under; if (h > 0) { v[j]! *= .85; v[j + 1] = 0; v[j + 2]! *= .85; } }
    }
  }

  dispose() { this.undo.forEach((f) => f()); }
}
