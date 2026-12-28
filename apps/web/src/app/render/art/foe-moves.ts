/**
 * What the two-legged creatures of the bestiary do with the heroes' clips. Each keeps its own idle, gait, roar and death (art/scripts/bestiary/motion.py)
 * and strikes, parries and staggers like a hero with the same thing in its hands: the shared clip is fitted to its arms and legs, bent as
 * far as it stoops, and its own jaw, wings, cloak and tail go on over it.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CLIPS } from './clips';
import type { Deed, OneShotAnim } from './contracts';
import { bodyOf, refit, type Bearing, type Body } from './refit';
import { GIRTH, strike } from './stride';

type Hands = 'guard' | 'axe' | 'spear' | 'staff' | 'claws' | 'hatchet' | 'aim';
/** What each one fights with. A figure that is not here plays only its own clips. */
export const FOES: Record<string, Hands> = {
  ...of('guard', 'alric borrowed_face copper_oath hollow_guard'),
  ...of('axe', 'brannoc chalice_warden crypt_brute ilvar varkhul vhar'),
  ...of('spear', 'belthir broken_lance chain_jailer hathar ledge_sentinel sluice_newt'),
  ...of('staff', 'ash_watch black_salt_alchemist blind_cartographer chalice_priestess cold_crystal_monk edrec lantern_mother last_taper obsidian_pilgrim odrana soot_seer tide_oracle ulvane veyr'),
  ...of('claws', 'bell_golem drowned living_slag quarry_warden quarry_widow risen_penitent root_flayer soot_automaton sootling thorn_beggar urn_bearer wicker_man'),
  ...of('hatchet', 'counterweight_warden mirror_wanderer'), ...of('aim', 'tithe_robber'),
};
function of(hands: Hands, kinds: string) { return Object.fromEntries(kinds.split(' ').map((k) => [k, hands])); }

/** The blows of each, in turns: `heavy` is the plain blow of the large ones. */
const DEEDS: Record<Hands, Partial<Record<OneShotAnim, string[]>>> = {
  guard: { melee: ['slash', 'backslash', 'lunge'], heavy: ['sunder', 'slash', 'backslash'], critical: ['sunder'] },
  axe: { melee: ['cleave', 'hew'], heavy: ['cleave', 'hew'], critical: ['execute'] },
  spear: { melee: ['thrust', 'spear_sweep'], heavy: ['thrust', 'spear_sweep'], critical: ['impale'] },
  staff: { melee: ['lash', 'bolt_sweep'], heavy: ['lash'], critical: ['fell'], ranged: ['bolt', 'bolt_sweep'], cast: ['conjure'], heal: ['invoke'] },
  claws: { melee: ['rake', 'rake_back'], heavy: ['pound', 'rake', 'rake_back'], critical: ['rend'], ranged: ['lob'], cast: ['beckon'] },
  hatchet: { melee: ['chop', 'hook_chop'], heavy: ['chop', 'hook_chop'], critical: ['split'] },
  aim: { ranged: ['loose'] },
};
const REACT = new Set<OneShotAnim>(['hit', 'stagger', 'knockback', 'block', 'dodge']);

/** Those in robes to the ground keep their knees nearly straight. */
const robed = (kind: string) => handsOf(kind) === 'staff' || kind === 'quarry_widow' || kind === 'counterweight_warden';

const handsOf = (kind: string): Hands | undefined => FOES[kind.replace(/_captain$/, '')];
export function foeClip(kind: string, anim: OneShotAnim, deed: Deed = {}): string {
  const hands = handsOf(kind);
  if (!hands) return '';
  if (REACT.has(anim)) return `${anim}_${hands}`;
  const turns = DEEDS[hands][anim];
  return turns ? turns[((deed.nth ?? 0) + kind.replace(/_captain$/, '').length) % turns.length]! : ''; // two kinds side by side do not open with the same blow
}
export const foeClips = (hands: Hands) => [...[...REACT].map((a) => `${a}_${hands}`), ...Object.values(DEEDS[hands]).flat()];

/** Bones the shared clips move; whatever else a creature has moves as in its own clip of that gesture. */
const SHARED = /^(Pelvis|Spine|Chest|Neck|Head|Nock|Arrow|(Clavicle|Arm|Forearm|Hand|Weapon|Thigh|Shin|Foot|Toes)[LR])\./;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How far forward a back leans in the first frame of a clip, against the way its hips face. */
function stoop(clip: THREE.AnimationClip): number {
  const q = new THREE.Quaternion(), all = new THREE.Quaternion(); let hips = new THREE.Vector3(0, 0, 1);
  for (const b of ['Pelvis', 'Spine', 'Chest']) {
    const t = clip.tracks.find((x) => x.name === `${b}.quaternion`); if (t) all.multiply(q.fromArray(t.values as unknown as number[]));
    if (b === 'Pelvis') hips = hips.applyQuaternion(all).setY(0).normalize();
  }
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(all); return Math.atan2(up.dot(hips), up.y);
}

/** Where a blow should land on a hero, over the floor: the chest of a tall one, the head of a short one. */
const CHEST = .84;
/** How far each correction may go: more, and the blow is no longer the author's. */
const MOST = { held: 1.3, in: .3, back: .34, down: .7, sink: .2, bow: .4 };

/** What sticks out of the right fist, measured on the figure itself: each carries a weapon of its own. */
function weapon(figure: THREE.Object3D): number {
  let long = 0; const p = new THREE.Vector3();
  figure.traverse((o) => {
    const m = o as THREE.SkinnedMesh, j = m.isSkinnedMesh ? m.skeleton.bones.findIndex((b) => b.name === 'WeaponR') : -1; if (j < 0) return;
    const { position, skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, inverse = m.skeleton.boneInverses[j]!;
    for (let i = 0; i < position!.count; i++) for (let k = 0; k < 4; k++)
      if (skinIndex!.getComponent(i, k) === j && skinWeight!.getComponent(i, k) > .6) long = Math.max(long, p.fromBufferAttribute(position!, i).applyMatrix4(m.bindMatrix).applyMatrix4(inverse).y);
  });
  return long;
}

/** The shared clips as one kind of creature plays them, each fitted the first time it is asked for. */
export class FoeMoves {
  /** Its limbs against the library's, and what sticks out of its fist. */
  readonly size: number; readonly long: number;
  private scale: number;
  private made = new Map<string, THREE.AnimationClip>();
  private from: Body; private to: Body; private shared: Map<string, THREE.AnimationClip>; private own: Map<string, THREE.AnimationClip>; private bones = new Set<string>();
  constructor(private kind: string, figure: GLTF, library: GLTF, private timing: Record<string, [number, number]>) {
    this.from = bodyOf(library.scene); this.to = bodyOf(figure.scene);
    this.scale = figure.scene.getObjectByName('Pelvis')!.parent!.getWorldScale(new THREE.Vector3()).x; // some figures are enlarged as a whole
    this.size = (this.to.leg / this.from.leg + this.to.arm / this.from.arm) / 2; this.long = weapon(figure.scene);
    this.shared = new Map(library.animations.map((c) => [c.name, c])); this.own = new Map(figure.animations.map((c) => [c.name, c]));
    figure.scene.traverse((o) => this.bones.add(o.name));
  }
  private lands = new Map<string, number | null>();
  /** Where a blow lands, in metres ahead of its cell. */
  arrival(name: string, as: OneShotAnim) { this.get(name, as); return this.lands.get(`${name}:${as}`)!; }
  /** The library's blows are a hero's on somebody of the same height. One twice as tall sinks and turns its arms down to the chest of a hero, and one
   * whose axe is half as long again steps in less, or gives ground, bends its arms and holds its back straighter: just enough, and only around the blow. */
  private meet(name: string, source: THREE.AnimationClip, { tall = 0, lean }: Bearing, at: number, last: number, both: boolean): Bearing {
    const during = (t: number) => smooth(at - .32, at - .02, t) * (1 - smooth(last + .28, last + .7, t)), part = (x: number) => Math.min(1, Math.max(0, x));
    // `far`: 0 as the author did it, then in turn the step, the arms and the back; `high`: 0 to 1
    const bearing = (far: number, high: number): Bearing => ({
      tall, held: MOST.held * part(far), lean: far > 2 || lean || high && tall ? (t) => (lean?.(t) ?? 0) + (MOST.bow * tall * high - MOST.back * part(far - 2)) * during(t) : undefined, // a skirt to the ground bows, it does not crouch
      aim: far > 1 || high ? (t) => { const w = during(t); return { down: MOST.down * high * w, both, in: MOST.in * part(far - 1) * w, sink: MOST.sink * this.to.leg * (1 - tall) * high * w, long: this.long }; } : undefined,
    });
    const lands = (far: number, high: number) => strike(name, refit(source, this.from, this.to, bearing(far, high), [0, at]), this.to, this.size, this.long)!;
    /** The least that brings `what` down to `to`. */
    const least = (most: number, to: number, what: (x: number) => number) => { if (what(0) <= to) return 0; if (what(most) >= to) return most; let lo = 0, hi = most; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (what(m) > to) lo = m; else hi = m; } return hi; };
    let far = 0, high = 0;
    for (let i = 0; i < 2; i++) { high = least(1, CHEST / this.scale, (x) => lands(far, x).y); far = least(3, (1 - GIRTH + .06) / this.scale, (x) => lands(x, high).z); }
    return bearing(far, high);
  }
  get(name: string, as: OneShotAnim): THREE.AnimationClip {
    const key = `${name}:${as}`; let clip = this.made.get(key);
    if (clip) return clip;
    const source = this.shared.get(name); if (!source) throw Error(`No clip ${name}`);
    const d = source.duration, idle = this.own.get('idle'), more = idle ? stoop(idle) - stoop(source) : 0;
    // on its way into the blow it straightens a little, and comes back to its own stoop
    const tall = robed(this.kind) ? .7 : 0, bear: Bearing = { tall, lean: Math.abs(more) > .02 ? (t) => more * (1 - .55 * smooth(0, .25, t) * (1 - smooth(d - .4, d, t))) : undefined };
    const { reach, hits } = CLIPS[name] ?? {}, at = hits?.[0];
    if (at && (reach === 'weapon' || reach === 'hand')) Object.assign(bear, this.meet(name, source, bear, at, hits![hits!.length - 1]!, reach === 'hand'));
    clip = refit(source, this.from, this.to, bear);
    const z = strike(name, clip, this.to, this.size, this.long)?.z; this.lands.set(key, z === undefined ? null : z * this.scale);
    clip.name = key; clip.tracks = clip.tracks.filter((t) => this.bones.has(t.name.split('.')[0]!));
    const own = this.own.get(as), hit = CLIPS[name]?.hits?.[0] ?? d / 2, was = (this.timing[as]?.[1] ?? .5) * (own?.duration ?? 1);
    for (const t of own?.tracks ?? []) if (!SHARED.test(t.name)) {
      const c = t.clone(); c.times = c.times.map((x) => x < was ? x * hit / was : hit + (x - was) * (d - hit) / (own!.duration - was)); clip.tracks.push(c);
    }
    this.made.set(key, clip);
    return clip;
  }
}
