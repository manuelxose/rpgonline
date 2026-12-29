/**
 * What the two-legged creatures of the bestiary do with the heroes' clips. Each keeps its own idle, gait, roar and death (art/scripts/bestiary/motion.py)
 * and strikes, parries and staggers like a hero with the same thing in its hands: the shared clip is fitted to its arms and legs, bent as
 * far as it stoops, and its own jaw, wings, cloak and tail go on over it.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CLIPS } from './clips';
import type { Deed, OneShotAnim } from './contracts';
import { string } from './foe-archery';
import { bodyOf, refit, treads, type Bearing, type Body, type Ground, type Treads } from './refit';
import { GIRTH, strike } from './stride';

type Hands = 'guard' | 'axe' | 'spear' | 'staff' | 'claws' | 'hatchet' | 'aim' | 'scythe' | 'bow' | 'own';
/** What each one fights with: `own` keeps its own blows and takes from the library only its spells. A figure that is not here plays only its own clips. */
export const FOES: Record<string, Hands> = {
  ...of('guard', 'alric borrowed_face copper_oath hollow_guard'),
  ...of('axe', 'brannoc chalice_warden counterweight_warden crypt_brute ilvar varkhul vhar'),
  ...of('spear', 'belthir broken_lance chain_jailer hathar ledge_sentinel sluice_newt'),
  ...of('staff', 'ash_watch ashen_cultist black_salt_alchemist blind_cartographer chalice_priestess edrec lantern_mother last_taper obsidian_pilgrim odrana seradyn seradyn_echo seradyn_herald soot_seer tide_oracle ulvane veyr'),
  ...of('claws', 'bell_golem cold_crystal_monk drowned living_slag quarry_warden quarry_widow risen_penitent root_flayer soot_automaton sootling thorn_beggar urn_bearer vault_echo wicker_man'),
  ...of('hatchet', 'goblin_cutter mirror_wanderer'), ...of('aim', 'tithe_robber'), ...of('scythe', 'morvane'), ...of('bow', 'goblin_archer grave_archer ossuary_archer'), ...of('own', 'merick eliza'),
};
function of(hands: Hands, kinds: string) { return Object.fromEntries(kinds.split(' ').map((k) => [k, hands])); }

type Turns = Partial<Record<OneShotAnim, string[]>>;
/** The blows of each, in turns: `heavy` is the plain blow of the large ones. */
const DEEDS: Record<Hands, Turns> = {
  guard: { melee: ['slash', 'backslash', 'lunge'], heavy: ['sunder', 'slash', 'backslash'], critical: ['sunder'] },
  axe: { melee: ['cleave', 'hew'], heavy: ['cleave', 'hew'], critical: ['execute'] },
  spear: { melee: ['thrust', 'spear_sweep'], heavy: ['thrust', 'spear_sweep'], critical: ['impale'] },
  staff: { melee: ['lash', 'bolt_sweep'], heavy: ['lash', 'bolt_sweep'], critical: ['fell'], ranged: ['bolt', 'bolt_sweep'], cast: ['conjure'], heal: ['invoke'] },
  claws: { melee: ['rake', 'rake_back'], heavy: ['pound', 'rake', 'rake_back'], critical: ['rend'], ranged: ['lob'], cast: ['beckon'] },
  hatchet: { melee: ['chop', 'hook_chop'], heavy: ['chop', 'hook_chop'], critical: ['split'] },
  aim: { ranged: ['loose'] }, own: {},
  scythe: { melee: ['reap', 'reap_back'], heavy: ['reap', 'reap_back'], critical: ['harvest'], cast: ['invoke'] },
  bow: { melee: ['arrow_stab', 'bow_club'], heavy: ['arrow_stab', 'bow_club'], critical: ['arrow_stab'], ranged: ['snapshot', 'snap_low', 'heartseeker'] },
};
/** The gesture of each of their spells, whatever they hold; one who casts it another way is named after the slash. */
export const SPELLS: Record<string, string> = {
  ash_hex: 'glacial_prison', ember_curse: 'kindle', dark_mending: 'steady', summon_acolytes: 'conduct', summon_hollow: 'soot_servant', 'summon_hollow/brannoc': 'beacon',
  ash_eruption: 'upheaval', 'ash_eruption/varkhul': 'quake', molten_pour: 'judge', void_lance: 'frost_bolt', void_collapse: 'threshold_closing', echo_lance: 'surge', merick_flame: 'bulwark', merick_rend: 'tide_break',
  blood_thread: 'riptide', blood_offering: 'ember_pact', crimson_invocation: 'sunrise', blood_link: 'convergence', furnace_vent: 'scale_skin', molten_ladle: 'toss', ceramic_rain: 'maelstrom', crucible_draught: 'drink',
  bone_splinters: 'inferno', green_ether: 'blizzard', soot_dart: 'living_water', wax_spark: 'halt', obsidian_flake: 'ice_shard', cold_needle: 'sear', oracle_lash: 'tide_lash', mist_lash: 'tide_lash', compass_needle: 'space_fold', lantern_glare: 'lantern', salt_flask: 'toss',
};
/** Who has blows of their own: the great ones and those who cast are each known by theirs. Two plain ones in turns, what finishes a hero, and for some their spell. */
const OWN: Record<string, Turns> = {
  brannoc: blows('forge backhand', 'quake'), chalice_warden: blows('smash hammer_sweep', 'judge'), counterweight_warden: blows('deadfall pendulum', 'quake'), crypt_brute: blows('clobber hew', 'uproot'),
  ilvar: blows('moulinet glide', 'eclipse'), varkhul: blows('kingscut rising', 'doom'), vhar: blows('roundhouse cleave', 'whirl'), copper_oath: { critical: ['split'] },
  ash_watch: blows('watchlight thrust', 'overboard'), ashen_cultist: blows('ward pyre', 'gyre'), black_salt_alchemist: blows('stir vitriol', 'flask', 'twin_hex'), blind_cartographer: blows('sounding tremor', 'impale'),
  chalice_priestess: blows('libation tithe', 'communion', 'dawn'), edrec: blows('lancet stab', 'shadow_stab'), lantern_mother: blows('swing_lamp vigil', 'lullaby', 'storm_eye'), last_taper: blows('gutter snuff', 'blowout'),
  obsidian_pilgrim: blows('crook penance', 'haul'), odrana: blows('decree codex', 'judge', 'invoke'), soot_seer: blows('unseen ember', 'flint', 'twin_hex'), tide_oracle: blows('undertow breaker', 'drown', 'storm_eye'),
  ulvane: blows('knell crook_hook', 'angelus', 'nova'), veyr: blows('scourge brand', 'headlong', 'nova'),
  seradyn: blows('voidlance grasp', 'crownfall', 'storm_eye conjure'), seradyn_echo: blows('grasp bolt_sweep', 'crownfall', 'conjure twin_hex'), seradyn_herald: blows('voidlance decree', 'crownfall', 'conjure storm_eye'),
  goblin_archer: { ranged: ['shoot_low', 'shoot', 'shoot_far'] }, // the other two always have an arrow in the hand, and shoot that one
};
function blows(plain: string, last: string, spell?: string): Turns { return { melee: plain.split(' '), heavy: plain.split(' '), critical: [last], ...(spell && { cast: spell.split(' ') }) }; }
/** Who does not parry as its weapon says: a sword with no shield beside it, and a crown and a belly the weight would go through. '' is its own clip. */
const PARRY: Record<string, string> = { copper_oath: 'block_hatchet', counterweight_warden: '' };
const REACT = new Set<OneShotAnim>(['hit', 'stagger', 'knockback', 'block', 'dodge']);

/** Those in stiff robes keep their knees nearly straight, the smith half so for his apron, those whose cloth gives way (cloth.ts) hardly at all, and a bell that hangs in the air has none to bend. */
const robed = (kind: string) => ['vault_echo', 'eliza'].includes(kind) ? 1 : kind === 'brannoc' ? .55 : ['staff', 'scythe'].includes(handsOf(kind)!) ? .2 : ['cold_crystal_monk', 'quarry_widow', 'counterweight_warden'].includes(kind) ? .7 : 0;
/** Whose reactions are another weapon's: a scythe is carried across the body like a hammer. */
const LIKE: Partial<Record<Hands, string>> = { scythe: 'hammer' };

const plain = (kind: string) => kind.replace(/_captain$/, '');
const handsOf = (kind: string): Hands | undefined => FOES[plain(kind)];
const turnsOf = (kind: string, anim: OneShotAnim) => OWN[plain(kind)]?.[anim] ?? DEEDS[handsOf(kind)!][anim];
export function foeClip(kind: string, anim: OneShotAnim, deed: Deed = {}): string {
  const hands = handsOf(kind);
  if (!hands) return '';
  if (REACT.has(anim)) return hands === 'own' ? '' : anim === 'block' && PARRY[plain(kind)] !== undefined ? PARRY[plain(kind)]! : `${anim}_${LIKE[hands] ?? hands}`;
  const spell = deed.ability && anim !== 'death' && (SPELLS[`${deed.ability}/${plain(kind)}`] ?? SPELLS[deed.ability]); if (spell) return spell;
  const turns = turnsOf(kind, anim);
  return turns ? turns[((deed.nth ?? 0) + plain(kind).length) % turns.length]! : ''; // two kinds side by side do not open with the same blow
}
/** Every shared clip a creature may play. */
export const foeClips = (kind: string) => [...[...REACT].map((a) => foeClip(kind, a)).filter(Boolean), ...(Object.keys(DEEDS[handsOf(kind)!]) as OneShotAnim[]).flatMap((a) => turnsOf(kind, a)!)];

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
const MOST = { give: 1.02, in: .4, back: .36, down: .7, turn: .42, sink: .12, bow: .4 };
/** How far from the middle of the hero a blow may land to either side. */
const ASIDE = .08;

/** How much farther back than it needs it goes while it raises the blow, in metres and as a share at most, to have that way to go forward again: a blow that goes away from whom it hits has no weight. */
const FROM = .13, MORE = .22;
/** The step back while the blow is being raised, for a body whose weapon is too long to come any nearer. It is over when the foot that lunges leaves the floor: from there on it
 * only comes forward. The other foot takes its new ground in a step of the author's, if it has one before, and if not in one of its own. `d`: the ground it needs. */
function retreat({ front, ...feet }: Treads, at: number, last: number, dur: number, lift: number): (t: number, d: number) => Ground {
  type Step = [number, number]; type Side = 'L' | 'R'; const rear = front === 'L' ? 'R' : 'L', STEP = .24;
  const long = (m: Step[]) => m.filter(([a, b]) => b - a > .1).reduce<Step | null>((a, b) => !a || b[1] - b[0] > a[1] - a[0] ? b : a, null);
  const lunges = (['L', 'R'] as const).flatMap((s) => feet[s].filter(([a, b]) => b - a > .1 && a > .1 && a < at - .04 && b < at + .04).map((m) => ({ s, m }))).sort((a, b) => b.m[0] - a.m[0]), lunge = lunges[0];
  const goes: Side = lunge?.s ?? front, stays: Side = goes === 'L' ? 'R' : 'L', off = lunge?.m[0] ?? at * .6, early = Math.min(off, ...feet[stays].map(([a]) => a - .02).filter((a) => a > off - .1 && a > .2)); // when it first leaves the floor, or the other does
  const windup = long(feet[stays].filter(([a, b]) => a > .1 && a < off - .04 && b < at - .1)), start = Math.max(.02, early - .5), half = (start + early) / 2;
  const hasty = !!lunge && off < .22; // no time to go back and come again: it lunges to its new ground
  const turned = lunge && long(feet[goes].filter(([a, b]) => a > .1 && b < off)); // it has a step of its own before the lunge, as whoever turns round has: that one takes it back
  const between = windup && off - windup[1] > windup[0] - .02; // where there is more time for it: after the other's step or before
  const out = { [stays]: windup ?? [start, hasty ? off : half], [goes]: hasty ? lunge.m : turned ? turned : between ? [Math.max(windup[1], off - .3), off] : windup ? [Math.max(.02, windup[0] - .3), windup[0]] : [half, early] } as Record<Side, Step>;
  const home = (side: Side) => long(feet[side].filter(([a]) => a > last)), f = home(front), r = home(rear);
  const before = ([a]: Step): Step => [Math.max(.02, a - STEP), Math.max(.18, a)], after = ([, b]: Step): Step => [Math.min(b, dur - .22), Math.min(b + STEP, dur - .03)];
  const late = Math.min(dur - .32, ...[...feet.L, ...feet.R].map(([a]) => a - STEP).filter((a) => a > last + .3)), alone: Step = [late - STEP, late]; // before any little step with which the author ends
  const back = { [front]: f ?? (r ? before(r) : alone), [rear]: r ?? after(f ?? alone) } as Record<Side, Step>;
  const way = (t: number, s: Side) => smooth(...out[s], t) * (1 - smooth(...back[s], t)), hop = (t: number, [a, b]: Step) => t <= a || t >= b ? 0 : lift * Math.sin(Math.PI * (t - a) / (b - a));
  const up = (t: number, s: Side) => ((s === stays ? windup : hasty || turned) ? 0 : hop(t, out[s])) + ((s === front ? f : r) ? 0 : hop(t, back[s]));
  return (t, d) => {
    const from = lunge && !hasty ? Math.min(MORE * d, FROM) : 0, L = way(t, 'L'), R = way(t, 'R'), foot = (s: Side, w: number) => w * (d + from * (s === goes && lunge ? 1 - smooth(...lunge.m, t) : 1));
    return { hips: (L + R) / 2 * (d + from * (1 - .7 * smooth(off, at, t))), L: foot('L', L), R: foot('R', R), upL: up(t, 'L'), upR: up(t, 'R') };
  };
}

/** A great sword bites with the end of its edge and not with the point alone, and Vhar's ring of fire goes in to its middle. */
const EDGE: Record<string, number> = { varkhul: .84, ilvar: .84, vhar: .84 };
/** What is hung on the hand after the figure is loaded (cast-figure.ts, character.ts): the cultist's ember, the middle of Morvane's blade, the cutter's hatchet. */
const HUNG: Record<string, number> = { ashen_cultist: .78, morvane: .74, goblin_cutter: .3 };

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
  /** Its limbs against the library's, and what of its weapon sticks out of its fist up to where it bites. */
  readonly size: number; readonly long: number;
  private scale: number;
  private made = new Map<string, THREE.AnimationClip>();
  private from: Body; private to: Body; private shared: Map<string, THREE.AnimationClip>; private own: Map<string, THREE.AnimationClip>; private bones = new Set<string>();
  constructor(private kind: string, figure: GLTF, library: GLTF, private timing: Record<string, [number, number]>) {
    this.from = bodyOf(library.scene); this.to = bodyOf(figure.scene);
    this.scale = figure.scene.getObjectByName('Pelvis')!.parent!.getWorldScale(new THREE.Vector3()).x; // some figures are enlarged as a whole
    this.size = (this.to.leg / this.from.leg + this.to.arm / this.from.arm) / 2; this.long = HUNG[plain(kind)] ?? weapon(figure.scene) * (EDGE[plain(kind)] ?? 1);
    this.shared = new Map(library.animations.map((c) => [c.name, c])); this.own = new Map(figure.animations.map((c) => [c.name, c]));
    figure.scene.traverse((o) => this.bones.add(o.name));
  }
  private lands = new Map<string, number | null>();
  /** Where a blow lands, in metres ahead of its cell. */
  arrival(name: string, as: OneShotAnim) { this.get(name, as); return this.lands.get(`${name}:${as}`)!; }
  /** The library's blows are a hero's on somebody of the same height. One twice as tall sinks and turns its arms down to the chest of a hero, and one
   * whose axe is half as long again gives ground first, then bends its arms and holds its back straighter: just enough, and only around the blow. What would pass beside the hero is turned to them. */
  private meet(name: string, source: THREE.AnimationClip, { tall = 0, lean }: Bearing, at: number, last: number, both: boolean): Bearing {
    const during = (t: number) => smooth(at - .32, at - .02, t) * (1 - smooth(last + .28, last + .7, t)), part = (x: number) => Math.min(1, Math.max(0, x));
    const back = retreat(treads(source, this.from), at, last, source.duration, .07 * this.to.leg);
    // `far`: 0 as the author did it, then in turn the ground, the arms and the back; `high`: 0 to 1
    const bearing = (far: number, high: number, turn: number): Bearing => ({
      tall, lean: far > 2 || lean || high ? (t) => (lean?.(t) ?? 0) + (MOST.bow * Math.max(.45, tall) * high - MOST.back * part(far - 2)) * during(t) : undefined, // they bow to it more than they crouch, and a skirt to the ground does nothing else
      give: far ? (t) => { const g = back(t, MOST.give * this.to.leg * part(far)), up = Math.min(1, part(far) * 3); return { ...g, upL: g.upL * up, upR: g.upR * up }; } : undefined,
      aim: far > 1 || high || turn ? (t) => { const w = during(t); return { down: MOST.down * high * w, turn: turn * w, both, in: MOST.in * part(far - 1) * w, sink: MOST.sink * this.to.leg * (1 - tall) * high * w, long: this.long }; } : undefined,
    });
    let far = 0, high = 0, turn = 0;
    const lands = (far: number, high: number) => strike(name, refit(source, this.from, this.to, bearing(far, high, turn), [0, at]), this.to, this.size, this.long)!;
    /** The least that brings `what` down to `to`. */
    const least = (most: number, to: number, what: (x: number) => number) => { if (what(0) <= to) return 0; if (what(most) >= to) return most; let lo = 0, hi = most; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (what(m) > to) lo = m; else hi = m; } return hi; };
    for (let i = 0; i < 3; i++) {
      high = least(1, CHEST / this.scale, (x) => lands(far, x).y); far = least(3, (1 - GIRTH + .06) / this.scale, (x) => lands(x, high).z);
      const { x, z } = lands(far, high), most = ASIDE / this.scale, off = x - Math.max(-most, Math.min(most, x)); turn = Math.max(-MOST.turn, Math.min(MOST.turn, turn - off / Math.max(.4, z)));
    }
    return bearing(far, high, turn);
  }
  get(name: string, as: OneShotAnim): THREE.AnimationClip {
    const key = `${name}:${as}`; let clip = this.made.get(key);
    if (clip) return clip;
    const source = this.shared.get(name); if (!source) throw Error(`No clip ${name}`);
    const d = source.duration, idle = this.own.get('idle'), more = idle ? stoop(idle) - stoop(source) : 0;
    // on its way into the blow it straightens a little, and comes back to its own stoop
    const tall = robed(plain(this.kind)), bear: Bearing = { tall, lean: Math.abs(more) > .02 ? (t) => more * (1 - .55 * smooth(0, .25, t) * (1 - smooth(d - .4, d, t))) : undefined };
    const { reach, hits } = CLIPS[name] ?? {}, at = hits?.[0];
    if (at && (reach === 'weapon' || reach === 'hand')) Object.assign(bear, this.meet(name, source, bear, at, hits![hits!.length - 1]!, reach === 'hand'));
    clip = refit(source, this.from, this.to, bear);
    const z = strike(name, clip, this.to, this.size, this.long)?.z; this.lands.set(key, z === undefined ? null : z * this.scale);
    if (handsOf(this.kind) === 'bow') string(plain(this.kind), name, clip, this.to);
    clip.name = key; clip.tracks = clip.tracks.filter((t) => this.bones.has(t.name.split('.')[0]!));
    const own = this.own.get(as), hit = CLIPS[name]?.hits?.[0] ?? d / 2, was = (this.timing[as]?.[1] ?? .5) * (own?.duration ?? 1);
    for (const t of own?.tracks ?? []) if (!SHARED.test(t.name)) {
      const c = t.clone(); c.times = c.times.map((x) => x < was ? x * hit / was : hit + (x - was) * (d - hit) / (own!.duration - was)); clip.tracks.push(c);
    }
    this.made.set(key, clip);
    return clip;
  }
}
