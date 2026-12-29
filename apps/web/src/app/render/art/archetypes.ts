/**
 * How each hero and each ability looks: figure, colour, temper, and which clip of the shared library plays with which weapon.
 * The rules (game-core `HEROES`, `ABILITIES`, `ITEMS`) never read this file, and nothing here changes a result.
 */
import { ITEMS, ROWS, weaponCardId, type Family, type HeroId } from '@aoth/game-core';
import type { Sfx } from '../../core/audio';
import type { BurstKind, ProjectileKind } from '../effects';
import type { Deed, OneShotAnim } from './contracts';
import { CLIPS } from './clips';

export type Stance = 'guard' | 'axe' | 'dagger' | 'bow' | 'staff' | 'mace' | 'hammer' | 'crook' | 'hatchet' | 'aim' | 'sling' | 'spear' | 'dart';

/** How each family of the catalogue is held, how it sounds and what leaves it. */
interface Handling { stance?: Stance; sfx?: Sfx; proj?: ProjectileKind }
const FAMILY_HELD: Partial<Record<Family, Handling>> = {
  ...of(['shortsword', 'longsword'], { stance: 'guard', sfx: 'sword' }), ...of(['greatsword'], { stance: 'axe', sfx: 'heavy' }), ...of(['scythe'], { stance: 'axe', sfx: 'reap' }),
  ...of(['axe', 'pick'], { stance: 'hatchet', sfx: 'chop' }), ...of(['sickle', 'polehook'], { stance: 'hatchet', sfx: 'cut' }), ...of(['hammer'], { stance: 'hammer', sfx: 'heavy' }),
  ...of(['mace', 'club'], { stance: 'mace', sfx: 'blunt' }), ...of(['flail'], { stance: 'mace', sfx: 'chain' }), ...of(['spear', 'halberd'], { stance: 'spear', sfx: 'thrust' }), ...of(['dagger'], { stance: 'dagger', sfx: 'cut' }),
  ...of(['lightbow', 'longbow', 'compoundbow', 'exotic'], { stance: 'bow', sfx: 'arrow', proj: 'arrow' }), ...of(['crossbow', 'handcrossbow'], { stance: 'aim', sfx: 'quarrel', proj: 'quarrel' }),
  ...of(['firearm'], { stance: 'aim', sfx: 'gunshot', proj: 'shot' }), ...of(['sling'], { stance: 'sling', sfx: 'sling', proj: 'stone' }), ...of(['thrown'], { stance: 'dart', sfx: 'whirr', proj: 'held' }),
  ...of(['staff', 'wand'], { stance: 'staff', sfx: 'magic', proj: 'bolt' }), ...of(['scepter'], { stance: 'mace', sfx: 'magic', proj: 'holy' }),
  ...of(['shield', 'buckler', 'sidearm', 'focus', 'orb', 'rune', 'seal', 'summoner', 'grimoire'], {}),
};
/** What sets one weapon apart from its family. */
const ITEM_HELD: Record<string, Handling> = {
  fowler_net: { stance: 'sling', sfx: 'whirr', proj: 'held' }, chain_harpoon: { stance: 'dart', sfx: 'chain', proj: 'held' }, comet_sling: { proj: 'ember' }, cinderjaw_axe: { stance: 'axe' }, sealbreaker: { stance: 'hammer' },
  cinder_wand: { sfx: 'fire', proj: 'fire' }, pyre_staff: { sfx: 'fire', proj: 'fire' }, glacier_rod: { sfx: 'frost', proj: 'frost' }, bell_staff: { sfx: 'bell', proj: 'holy' },
};
function of<T>(families: Family[], held: T) { return Object.fromEntries(families.map((f) => [f, held])) as Partial<Record<Family, T>>; }
const handling = (id = ''): Handling | undefined => { const f = ITEMS[id]?.family as Family | undefined, held = f && FAMILY_HELD[f]; return held && { ...held, ...ITEM_HELD[id] }; };
/** Item → how it is held, and the piece of class-gear.glb that shows it (a piece may dress several items). */
export const HELD: Record<string, { stance?: Stance; piece?: string }> = {
  guard_blade: { stance: 'guard', piece: 'guard_blade' }, runed_blade: { stance: 'guard', piece: 'guard_blade' }, iron_sword: { stance: 'guard' },
  twin_axe: { stance: 'axe', piece: 'twin_axe' },
  forest_bow: { stance: 'bow', piece: 'forest_bow' }, longshot_bow: { stance: 'bow', piece: 'forest_bow' }, enchanted_bow: { stance: 'bow' },
  twin_daggers: { stance: 'dagger', piece: 'twin_daggers' }, road_hatchet: { stance: 'hatchet', piece: 'road_hatchet' },
  // specialization gear: nearest sculpted piece until its own is made (docs/especializaciones/asset-production-backlog.json)
  watch_saber: { stance: 'guard', piece: 'guard_blade' }, watch_dirk: { piece: 'twin_daggers' },
  ember_staff: { stance: 'staff', piece: 'ember_staff' }, frost_rod: { stance: 'staff', piece: 'frost_rod' }, storm_rod: { stance: 'staff', piece: 'storm_rod' },
  dawn_scepter: { stance: 'mace', piece: 'dawn_scepter' }, light_mace: { stance: 'mace', piece: 'light_mace' },
  votive_hammer: { stance: 'hammer', piece: 'votive_hammer' }, crow_crook: { stance: 'crook', piece: 'crow_crook' },
  tide_ink: { stance: 'staff' }, dragon_ink: { stance: 'dagger' }, // tattoos: how the bare hands move, nothing held
  guard_shield: { piece: 'guard_shield' }, tower_shield: { piece: 'guard_shield' }, solar_relic: { piece: 'solar_relic' },
  // the market's (art/scripts/item_gear.py): one piece each, by its own name
  ...Object.fromEntries(ROWS.filter((r) => r.slot === 'weapon' || r.slot === 'offhand').map((r) => [r.id, { stance: handling(r.id)!.stance, piece: r.id }])),
};
export const stanceOf = (weapon?: string): Stance => HELD[weapon ?? '']?.stance ?? 'guard';

export interface Look {
  /** Accent of rings and cards. */
  color: number;
  portrait: string;
  victory: string;
  /** Gestures between breaths, when nothing happens. */
  fidgets: string[];
  /** Idle tempo: a wary scout breathes faster than an old mage. */
  tempo: number;
  /** Figure borrowed from another hero while this one has no mesh of its own. */
  stand?: HeroId;
}
export const LOOKS: Record<HeroId, Look> = {
  kael: { color: 0xe32a35, portrait: 'art/hero-0.webp', victory: 'cheer', fidgets: ['select', 'taunt'], tempo: 1 },
  sylra: { color: 0x24cb81, portrait: 'art/hero-1.webp', victory: 'flourish', fidgets: ['listen', 'select'], tempo: 1.15 },
  eldric: { color: 0x458fff, portrait: 'art/hero-2.webp', victory: 'omen', fidgets: ['show'], tempo: .8 },
  maelis: { color: 0xffcd5a, portrait: 'art/hero-3.webp', victory: 'thanks', fidgets: ['bless', 'select'], tempo: .9 },
  orsen: { color: 0xd9a441, portrait: 'art/hero-orsen.webp', victory: 'toll', fidgets: ['select'], tempo: .85 },
  ismere: { color: 0xa2487f, portrait: 'art/hero-ismere.webp', victory: 'omen', fidgets: ['read'], tempo: .75 },
  nilo: { color: 0xe0a92c, portrait: 'art/hero-nilo.webp', victory: 'flourish', fidgets: ['show', 'listen'], tempo: 1.3 },
  vesna: { color: 0x4fc3d9, portrait: 'art/hero-vesna.webp', victory: 'cheer', fidgets: ['conjure'], tempo: 1.1 },
  torvald: { color: 0xa9703c, portrait: 'art/hero-torvald.webp', victory: 'taunt_axe', fidgets: ['taunt_axe', 'select'], tempo: .85 },
  runa: { color: 0x5568c9, portrait: 'art/hero-runa.webp', victory: 'whistle', fidgets: ['whistle'], tempo: .95 },
  aldous: { color: 0x3f8f63, portrait: 'art/hero-aldous.webp', victory: 'thanks', fidgets: ['select', 'show'], tempo: .95 },
  liss: { color: 0x5b7fb5, portrait: 'art/hero-liss.webp', victory: 'thanks', fidgets: ['listen'], tempo: .8 },
  kerra: { color: 0xd8502a, portrait: 'art/hero-kerra.webp', victory: 'cheer', fidgets: ['show', 'select'], tempo: 1.25 },
  sabeth: { color: 0x8f86a8, portrait: 'art/hero-sabeth.webp', victory: 'omen', fidgets: ['omen'], tempo: .7 },
  ingrith: { color: 0xc8ccd6, portrait: 'art/hero-ingrith.webp', victory: 'thanks', fidgets: ['select'], tempo: .95 },
  jarek: { color: 0xc4622d, portrait: 'art/hero-jarek.webp', victory: 'taunt_axe', fidgets: ['select', 'show'], tempo: 1.1 },
  dorrin: { color: 0xff8a2a, portrait: 'art/hero-dorrin.webp', victory: 'thanks', fidgets: ['select', 'show'], tempo: .85 },
  silvia: { color: 0x2ff0dc, portrait: 'art/hero-4.webp', victory: 'cheer', fidgets: ['select'], tempo: 1 },
  inigo: { color: 0xf2b824, portrait: 'art/hero-inigo.webp', victory: 'taunt_axe', fidgets: ['select', 'taunt_axe'], tempo: 1 },
  manveth: { color: 0x4fb4ec, portrait: 'art/hero-manveth.webp', victory: 'cheer', fidgets: ['select', 'show'], tempo: 1.15 },
  martino: { color: 0xe9dfc8, portrait: 'art/hero-martino.webp', victory: 'thanks', fidgets: ['select'], tempo: .85 },
};

/** What one ability plays. `clip` may name one clip per blow of the same card; `by` replaces it for a given weapon. */
export interface Cast { clip: string | string[]; by?: Partial<Record<Stance, string>>; proj?: ProjectileKind; burst?: BurstKind; sfx: Sfx; hue?: number }
const invoke = { hammer: 'invoke', crook: 'soothe' } as const;
export const CASTS: Record<string, Cast> = {
  // warriors
  sword_strike: { clip: 'slash', sfx: 'sword' },
  returning_blade: { clip: 'throw_sword', proj: 'blade', sfx: 'sword' },
  shield_bash: { clip: 'bash', sfx: 'heavy' },
  protective_stance: { clip: 'brace', burst: 'shield', sfx: 'shield' },
  interception: { clip: 'dash', sfx: 'shield' },
  unbreakable: { clip: 'last_stand', by: { axe: 'whirl' }, burst: 'shield', sfx: 'heavy', hue: 0xff8539 },
  challenge: { clip: 'taunt', by: { axe: 'taunt_axe' }, sfx: 'shield' },
  ram: { clip: 'ram', by: { axe: 'ram_axe' }, burst: 'dust', sfx: 'heavy' },
  last_bastion: { clip: 'brace', by: { axe: 'taunt_axe' }, burst: 'shield', sfx: 'shield' },
  brutal_cleave: { clip: 'cleave', by: { guard: 'sweep' }, sfx: 'heavy' },
  whirling_axe: { clip: 'whirl', by: { guard: 'sweep' }, burst: 'hit', sfx: 'heavy' },
  rending_blow: { clip: 'hew', by: { guard: 'backslash' }, sfx: 'sword' },
  headsman_stroke: { clip: 'execute', by: { guard: 'sunder' }, sfx: 'heavy' },
  crushing_blow: { clip: 'hew', by: { guard: 'bash' }, sfx: 'heavy' },
  one_more_tree: { clip: 'execute', sfx: 'heavy', hue: 0xff9a4a },
  hold_the_line: { clip: 'point', burst: 'shield', sfx: 'shield', hue: 0xdfe6f5 },
  to_the_last: { clip: 'sweep', by: { axe: 'whirl' }, burst: 'hit', sfx: 'heavy', hue: 0xe9dfc8 },
  // scouts
  precise_shot: { clip: 'shoot', proj: 'arrow', sfx: 'arrow' },
  enchanted_shot: { clip: 'shoot', proj: 'arrow', sfx: 'arrow' },
  double_shot: { clip: 'shoot', proj: 'arrow', sfx: 'arrow' },
  pinning_arrow: { clip: 'shoot_low', proj: 'arrow', sfx: 'arrow' },
  piercing_shot: { clip: 'shoot_far', proj: 'arrow', sfx: 'arrow' },
  volley: { clip: 'shoot_twice', proj: 'arrow', sfx: 'arrow' },
  rain_of_arrows: { clip: 'shoot_sky', proj: 'arrow', sfx: 'arrow', hue: 0x90ffd0 },
  disengage: { clip: 'slip', burst: 'dust', sfx: 'step' },
  detect_trap: { clip: 'listen', burst: 'magic', sfx: 'magic' },
  dagger_flurry: { clip: ['flurry', 'stab'], by: { hatchet: 'chop' }, sfx: 'sword' },
  venom_blade: { clip: 'stab', by: { hatchet: 'hook_chop' }, burst: 'poison', sfx: 'sword' },
  throwing_knives: { clip: 'throw', by: { hatchet: 'throw_hatchet' }, proj: 'knife', sfx: 'sword' },
  shadow_strike: { clip: 'shadow_stab', by: { hatchet: 'hook_chop' }, sfx: 'sword' },
  hatchet_chop: { clip: 'chop', sfx: 'sword' },
  vanish: { clip: 'smoke', burst: 'dust', sfx: 'step', hue: 0xe0a92c },
  reappear: { clip: 'slip', burst: 'dust', sfx: 'step' },
  river_run: { clip: 'dash', burst: 'dust', sfx: 'step', hue: 0x7fb4e8 },
  between_steps: { clip: 'dash', burst: 'dust', sfx: 'magic', hue: 0xff7a4a },
  last_round: { clip: 'cheer', burst: 'holy', sfx: 'heal', hue: 0x6fc4f4 },
  // mages
  arcane_bolt: { clip: 'bolt', proj: 'bolt', sfx: 'magic' },
  fireball: { clip: 'hurl', proj: 'fire', burst: 'fire', sfx: 'fire' },
  frost_nova: { clip: 'nova', burst: 'frost', sfx: 'frost' },
  teleport: { clip: 'blink', sfx: 'magic' },
  arcane_cataclysm: { clip: 'cataclysm', burst: 'magic', sfx: 'magic', hue: 0x9775ff },
  kindle: { clip: 'kindle', proj: 'fire', sfx: 'fire' },
  inferno: { clip: 'inferno', proj: 'fire', burst: 'fire', sfx: 'fire' },
  pyre: { clip: 'upheaval', proj: 'fire', sfx: 'fire' },
  frost_bolt: { clip: 'frost_bolt', proj: 'frost', sfx: 'frost' },
  ice_shard: { clip: 'ice_shard', proj: 'frost', sfx: 'frost' },
  glacial_prison: { clip: 'glacial_prison', proj: 'frost', sfx: 'frost' },
  blizzard: { clip: 'blizzard', burst: 'frost', sfx: 'frost' },
  storm_lash: { clip: 'lash', proj: 'bolt', sfx: 'magic' },
  eye_of_storm: { clip: 'storm_eye', burst: 'magic', sfx: 'magic', hue: 0x6fe0ff },
  open_page: { clip: 'read', burst: 'magic', sfx: 'magic', hue: 0xe07fc0 },
  two_names: { clip: 'twin_hex', proj: 'frost', sfx: 'frost', hue: 0xb9b0e0 },
  // Silvia: ink turned to water
  tide_lash: { clip: 'tide_lash', proj: 'frost', sfx: 'frost' },
  undertow: { clip: 'riptide', proj: 'frost', sfx: 'frost' },
  tide_break: { clip: 'tide_break', burst: 'frost', sfx: 'frost' },
  living_water: { clip: 'living_water', burst: 'heal', sfx: 'heal' },
  dragon_unbound: { clip: 'dragon_unbound', burst: 'frost', sfx: 'frost', hue: 0x2ff0dc },
  maelstrom: { clip: 'maelstrom', burst: 'frost', sfx: 'frost' },
  leviathan_bite: { clip: 'leviathan_bite', proj: 'frost', sfx: 'frost' },
  ink_claws: { clip: ['flurry', 'stab'], sfx: 'sword' },
  scale_skin: { clip: 'scale_skin', burst: 'shield', sfx: 'shield' },
  salt_rend: { clip: 'shadow_stab', sfx: 'sword' },
  storm_skin: { clip: 'storm_skin', burst: 'shield', sfx: 'shield' },
  dragon_coil: { clip: 'flurry', burst: 'frost', sfx: 'heavy' },
  // healers
  sacred_strike: { clip: 'mace', by: { hammer: 'smash' }, sfx: 'sword' },
  mace_blow: { clip: 'mace', by: { hammer: 'smash' }, sfx: 'sword' },
  votive_smash: { clip: 'smash', by: { mace: 'smite' }, sfx: 'heavy' },
  crook_sweep: { clip: 'crook', by: { mace: 'mace', hammer: 'smash' }, sfx: 'sword' },
  judgement: { clip: 'smite', by: { hammer: 'judge' }, sfx: 'heavy' },
  martyr_hammer: { clip: 'smite', by: { hammer: 'judge' }, sfx: 'heavy' },
  holy_fire: { clip: 'sear', proj: 'holy', sfx: 'fire' },
  healing_light: { clip: 'heal', by: invoke, burst: 'heal', sfx: 'heal' },
  mending_prayer: { clip: 'pray', burst: 'heal', sfx: 'heal' },
  divine_shield: { clip: 'ward', by: { hammer: 'aegis', crook: 'aegis' }, burst: 'shield', sfx: 'shield' },
  radiant_ward: { clip: 'bulwark', burst: 'shield', sfx: 'shield' },
  purification: { clip: 'cleanse', by: { hammer: 'wash', crook: 'wash' }, burst: 'holy', sfx: 'heal' },
  blessing: { clip: 'bless', by: { hammer: 'anoint', crook: 'anoint' }, burst: 'holy', sfx: 'heal' },
  second_dawn: { clip: 'dawn', by: { hammer: 'sunrise', crook: 'sunrise' }, burst: 'holy', sfx: 'heal', hue: 0xffdb77 },
  bell_of_mercy: { clip: 'toll', burst: 'heal', sfx: 'bell', hue: 0xffd37a },
  murder_of_crows: { clip: 'whistle', burst: 'death', sfx: 'step', hue: 0x7f8fe0 },
  last_stitch: { clip: 'mend', burst: 'heal', sfx: 'heal', hue: 0x8fe8a0 },
  // specializations: clips already in the library; a passive plays nothing of its own
  saber_cut: { clip: 'slash', sfx: 'sword' }, dirk_lunge: { clip: 'lunge', sfx: 'sword' },
  steel_step: { clip: 'dash', burst: 'dust', sfx: 'step' }, ashen_feint: { clip: 'slip', burst: 'dust', sfx: 'step' }, breach_dance: { clip: 'flourish', burst: 'dust', sfx: 'sword' },
  guard_formation: { clip: 'point', burst: 'shield', sfx: 'shield' }, iron_escort: { clip: 'dash', burst: 'shield', sfx: 'shield' }, walking_wall: { clip: 'brace', by: { axe: 'taunt_axe' }, burst: 'shield', sfx: 'shield' },
  savage_pulse: { clip: 'taunt', by: { axe: 'taunt_axe' }, burst: 'fire', sfx: 'heavy' }, rupture_blow: { clip: 'hew', by: { guard: 'bash' }, sfx: 'heavy' }, last_gasp_flash: { clip: 'whirl', by: { guard: 'sweep' }, burst: 'fire', sfx: 'heavy' },
  trace_seal: { clip: 'trace_seal', burst: 'magic', sfx: 'seal' }, threshold_closing: { clip: 'threshold_closing', burst: 'magic', sfx: 'seal' }, convergence: { clip: 'convergence', burst: 'magic', sfx: 'magic' },
  soot_servant: { clip: 'soot_servant', burst: 'dust', sfx: 'magic' }, veil_of_remains: { clip: 'veil_of_remains', burst: 'dust', sfx: 'magic' }, ember_pact: { clip: 'ember_pact', burst: 'fire', sfx: 'fire' },
  anchor_point: { clip: 'anchor_point', burst: 'magic', sfx: 'magic' }, space_fold: { clip: 'space_fold', burst: 'magic', sfx: 'magic' }, impossible_chamber: { clip: 'impossible_chamber', burst: 'magic', sfx: 'magic' },
  high_post: { clip: 'listen', burst: 'dust', sfx: 'step' }, containing_shot: { clip: 'shoot_low', proj: 'arrow', sfx: 'arrow' }, terrain_mastery: { clip: 'earth', burst: 'magic', sfx: 'magic' },
  veiled_trail: { clip: 'cover_tracks', burst: 'dust', sfx: 'step' }, veil_slip: { clip: 'slip', burst: 'dust', sfx: 'step' }, tactical_eclipse: { clip: 'shroud', burst: 'dust', sfx: 'magic' },
  step_trap: { clip: 'search', burst: 'dust', sfx: 'lever' }, favorable_angle: { clip: 'show', burst: 'dust', sfx: 'step' }, calculated_haul: { clip: 'toss', burst: 'heal', sfx: 'loot' },
  ember_signal: { clip: 'beacon', burst: 'holy', sfx: 'heal' }, threshold_guide: { clip: 'usher', burst: 'holy', sfx: 'step' }, memory_circle: { clip: 'circle', burst: 'heal', sfx: 'heal' },
  shelter_light: { clip: 'lantern', burst: 'shield', sfx: 'shield' }, steady_hand: { clip: 'steady', burst: 'heal', sfx: 'heal' }, moving_sanctuary: { clip: 'shepherd', burst: 'holy', sfx: 'heal' },
  marching_beat: { clip: 'drum', burst: 'holy', sfx: 'bell' }, cadence_change: { clip: 'halt', burst: 'shield', sfx: 'bell' }, ember_chorus: { clip: 'conduct', burst: 'holy', sfx: 'bell' },
};

/** The plain blow of each weapon, for a card its hands cannot play as written. */
export const BASIC: Record<Stance, string> = { guard: 'slash', axe: 'cleave', dagger: 'stab', bow: 'shoot', staff: 'bolt', mace: 'mace', hammer: 'smash', crook: 'crook', hatchet: 'chop', aim: 'loose', sling: 'sling_shot', spear: 'thrust', dart: 'fling' };
// The card each weapon of the market puts in its bearer's hand: its family's blow, except a sweep, a scepter and what bursts over an area.
/** What a weapon with a spell of its own asks of the hands. */
const WIELDED: Record<string, string> = { cinder_wand: 'kindle', reed_staff: 'tide_lash', bent_lightning_rod: 'lash', bell_staff: 'anchor_point', pyre_staff: 'upheaval', glacier_rod: 'nova', dusk_wand: 'ice_shard', root_scepter: 'pray', choir_scepter: 'conduct' };
for (const { id, family, attack: a } of ROWS) if (a) {
  const { stance, sfx, proj } = handling(id)!;
  CASTS[weaponCardId(id)] = { clip: a.sweep ? 'whirl' : WIELDED[id] ?? (family === 'scepter' ? 'heal' : a.radius ? 'conjure' : BASIC[stance!]), sfx: sfx!, proj, ...(a.radius ? { burst: proj === 'frost' ? 'frost' : 'holy' } : {}) };
}
/** How a card looks and sounds in the hands that play it: a plain blow or shot takes the voice of the weapon held. */
export function lookOf(ability: string, weapon?: string): Cast | undefined {
  const cast = CASTS[ability], own = handling(weapon);
  if (!cast || !own?.sfx) return cast;
  if (cast.proj === 'arrow') return own.proj ? { ...cast, sfx: own.sfx, proj: own.proj } : cast;
  return !cast.proj && !own.proj && (cast.sfx === 'sword' || cast.sfx === 'heavy') ? { ...cast, sfx: own.sfx } : cast;
}
/** A plain blow is never the same twice running: what else those hands do instead of it, turn about, and what they do when it lands with everything behind it. */
const TURNS: Record<string, { by: string[]; strong?: string }> = {
  slash: { by: ['slash', 'backslash', 'lunge'], strong: 'sunder' }, cleave: { by: ['cleave', 'hew'], strong: 'execute' }, stab: { by: ['stab'], strong: 'shadow_stab' },
  mace: { by: ['mace', 'mace_back'], strong: 'smite' }, smash: { by: ['smash', 'hammer_sweep'], strong: 'judge' }, crook: { by: ['crook', 'crook_hook'], strong: 'crook' },
  bolt: { by: ['bolt', 'bolt_sweep'], strong: 'surge' }, chop: { by: ['chop', 'hook_chop'], strong: 'split' }, thrust: { by: ['thrust', 'spear_sweep'], strong: 'impale' }, shoot: { by: ['shoot'], strong: 'shoot_far' },
};
/** Every clip that may come out where the registry says `clip`. */
export const turnsOf = (clip: string): string[] => { const t = TURNS[clip]; return [...new Set([clip, ...t?.by ?? [], ...t?.strong ? [t.strong] : []])]; };
/** Clips that only make sense with one weapon in hand; every other clip works with any. */
const OWN: Record<Stance, string> = {
  guard: 'slash backslash lunge sunder sweep bash brace taunt last_stand ram throw_sword', axe: 'cleave hew whirl execute taunt_axe ram_axe doom eclipse quake uproot', dagger: 'flurry stab shadow_stab throw',
  bow: 'shoot shoot_twice shoot_low shoot_far shoot_sky', staff: 'bolt bolt_sweep hurl nova cataclysm conjure blink read lash fell storm_eye twin_hex kindle inferno upheaval frost_bolt ice_shard glacial_prison blizzard trace_seal threshold_closing convergence soot_servant veil_of_remains ember_pact anchor_point space_fold impossible_chamber surge',
  mace: 'mace mace_back smite heal ward cleanse dawn bless toll', hammer: 'smash hammer_sweep judge invoke', crook: 'crook crook_hook whistle soothe', hatchet: 'chop hook_chop split throw_hatchet',
  aim: 'loose', sling: 'sling_shot', spear: 'thrust spear_sweep impale', dart: 'fling',
};
export const CLIP_STANCE: Record<string, Stance> = Object.fromEntries(Object.entries(OWN).flatMap(([s, names]) => names.split(' ').map((n) => [n, s as Stance])));

const REACTIONS = ['hit', 'stagger', 'knockback', 'dodge', 'block'];
const DEEDS: Partial<Record<OneShotAnim, string>> = { door: 'push', chest: 'search', interact: 'search', lever: 'lever', potion: 'drink', toss: 'toss', select: 'select', revive: 'rise', death: 'down' };

/** The same spell with a weapon its gesture was not made for: another gesture that any hand can do, never the bare pointing. */
const ANYWAY: Record<string, string> = {
  bolt: 'toss', twin_hex: 'flourish', hurl: 'sear', kindle: 'toss', frost_bolt: 'toss', ice_shard: 'sear', lash: 'tide_lash', nova: 'maelstrom', upheaval: 'sear', inferno: 'conduct', cataclysm: 'dragon_unbound', glacial_prison: 'riptide', blizzard: 'conduct', blink: 'slip',
  storm_eye: 'beacon', read: 'show', trace_seal: 'circle', threshold_closing: 'tide_break', convergence: 'conduct', soot_servant: 'shroud', veil_of_remains: 'scale_skin', ember_pact: 'lantern', anchor_point: 'earth', space_fold: 'slip', impossible_chamber: 'halt',
  heal: 'mend', invoke: 'mend', soothe: 'mend', ward: 'aegis', cleanse: 'wash', bless: 'anoint', dawn: 'sunrise', toll: 'flourish', whistle: 'shepherd',
};
/** The clip a hero plays for an ability card, or for a plain deed or reaction. */
export function clipFor(hero: HeroId, stance: Stance, anim: OneShotAnim, ability?: string, { blow = 0, nth = 0, strong }: Deed = {}): string {
  const cast = ability ? CASTS[ability] : undefined;
  if (cast) {
    const clip = cast.by?.[stance] ?? (Array.isArray(cast.clip) ? cast.clip[blow % cast.clip.length]! : cast.clip);
    const plays = (CLIP_STANCE[clip] ?? stance) === stance ? clip : ANYWAY[clip] ?? (cast.proj || !cast.burst ? BASIC[stance] : 'point'), turns = TURNS[plays];
    return !turns ? plays : strong && turns.strong || turns.by[nth % turns.by.length]!;
  }
  if (REACTIONS.includes(anim)) return `${anim}_${stance}`;
  if (anim === 'victory') { const v = LOOKS[hero].victory; return (CLIP_STANCE[v] ?? stance) === stance ? v : 'cheer'; }
  return DEEDS[anim] ?? BASIC[stance];
}

/** Everything the registry names that the clip library lacks. Empty is healthy; the test and the laboratory read it. */
export function missingClips(): string[] {
  const want = new Set([...Object.keys(CLIP_STANCE), ...Object.values(BASIC), ...Object.values(DEEDS), ...Object.values(LOOKS).flatMap((l) => [l.victory, ...l.fidgets]),
    ...Object.values(TURNS).flatMap((t) => [...t.by, t.strong ?? []].flat()), ...Object.values(CASTS).flatMap((c) => [c.clip, Object.values(c.by ?? {})].flat(2)),
    ...Object.keys(BASIC).flatMap((s) => ['idle', 'walk', 'run', 'climb', 'descend', 'turn', 'stunned', 'held', 'sick', 'arrive', ...REACTIONS].map((n) => `${n}_${s}`)), 'downed']);
  return [...want].filter((n) => !CLIPS[n]);
}
