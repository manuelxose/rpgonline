/**
 * What the two-legged creatures of the bestiary do with the heroes' clips. Each keeps its own idle, gait, roar and death (art/scripts/bestiary/motion.py)
 * and strikes, parries and staggers like a hero with the same thing in its hands: the shared clip is fitted to its arms and legs, bent as
 * far as it stoops, and its own jaw, wings, cloak and tail go on over it.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CLIPS } from './clips';
import type { Deed, OneShotAnim } from './contracts';
import { bodyOf, refit, type Body } from './refit';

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
  spear: { melee: ['thrust', 'spear_sweep'], heavy: ['thrust', 'spear_sweep'], critical: ['spear_sweep'] },
  staff: { melee: ['lash', 'bolt_sweep'], heavy: ['lash'], critical: ['bolt_sweep'], ranged: ['bolt', 'bolt_sweep'], cast: ['conjure'], heal: ['invoke'] },
  claws: { melee: ['rake', 'rake_back'], heavy: ['pound', 'rake', 'rake_back'], critical: ['rend'], ranged: ['lob'], cast: ['beckon'] },
  hatchet: { melee: ['chop', 'hook_chop'], heavy: ['chop', 'hook_chop'], critical: ['chop'] },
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
  return turns ? turns[(deed.nth ?? 0) % turns.length]! : '';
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

/** The shared clips as one kind of creature plays them, each fitted the first time it is asked for. */
export class FoeMoves {
  readonly size: number;
  private made = new Map<string, THREE.AnimationClip>();
  private from: Body; private to: Body; private shared: Map<string, THREE.AnimationClip>; private own: Map<string, THREE.AnimationClip>; private bones = new Set<string>();
  constructor(private kind: string, figure: GLTF, library: GLTF, private timing: Record<string, [number, number]>) {
    this.from = bodyOf(library.scene); this.to = bodyOf(figure.scene);
    this.size = (this.to.leg / this.from.leg + this.to.arm / this.from.arm) / 2;
    this.shared = new Map(library.animations.map((c) => [c.name, c])); this.own = new Map(figure.animations.map((c) => [c.name, c]));
    figure.scene.traverse((o) => this.bones.add(o.name));
  }
  get(name: string, as: OneShotAnim): THREE.AnimationClip {
    const key = `${name}:${as}`; let clip = this.made.get(key);
    if (clip) return clip;
    const source = this.shared.get(name); if (!source) throw Error(`No clip ${name}`);
    const d = source.duration, idle = this.own.get('idle'), more = idle ? stoop(idle) - stoop(source) : 0;
    // on its way into the blow it straightens a little, and comes back to its own stoop
    clip = refit(source, this.from, this.to, { tall: robed(this.kind) ? .7 : 0, lean: Math.abs(more) > .02 ? (t) => more * (1 - .55 * smooth(0, .25, t) * (1 - smooth(d - .4, d, t))) : undefined });
    clip.name = key; clip.tracks = clip.tracks.filter((t) => this.bones.has(t.name.split('.')[0]!));
    const own = this.own.get(as), hit = CLIPS[name]?.hits?.[0] ?? d / 2, was = (this.timing[as]?.[1] ?? .5) * (own?.duration ?? 1);
    for (const t of own?.tracks ?? []) if (!SHARED.test(t.name)) {
      const c = t.clone(); c.times = c.times.map((x) => x < was ? x * hit / was : hit + (x - was) * (d - hit) / (own!.duration - was)); clip.tracks.push(c);
    }
    this.made.set(key, clip);
    return clip;
  }
}
