/** Every spell of the game and what it looks like. The rules never read this; `spells.spec.ts` sees that none is missing and that none leaves anything behind. */
import { ABILITIES } from '@aoth/game-core';
import type { School, SpellVoice } from '../../core/audio';
import { FOES_BOOK } from './foes';
import { HEROES_BOOK } from './heroes';
import type { Spell } from './phrases';

export type { Spell, Stage } from './phrases';
export const BOOK: Record<string, Spell> = { ...HEROES_BOOK, ...FOES_BOOK };
/** Those that shake whoever is watching. */
const QUAKES: Record<string, number> = {
  arcane_cataclysm: 1.1, inferno: .9, fireball: .5, pyre: .5, w_pyre_staff: .3, glacial_prison: .4, frost_nova: .4, threshold_closing: .6, convergence: .5, soot_servant: .4, storm_lash: .3, eye_of_storm: .8, w_bent_lightning_rod: .3, impossible_chamber: .5,
  tide_break: .8, dragon_unbound: .9, leviathan_bite: .7, maelstrom: .6, holy_fire: .4, second_dawn: .5, bell_of_mercy: .4, w_bell_staff: .3, void_lance: .4, summon_acolytes: .4, summon_hollow: .6, crimson_invocation: .7, howl: .5, molten_ladle: .3,
};
for (const [id, quake] of Object.entries(QUAKES)) BOOK[id]!.quake = quake;
export const spellOf = (id: string): Spell | undefined => (Object.hasOwn(BOOK, id) ? BOOK[id] : undefined);
/** What each one sounds like it is made of. */
const SCHOOLS: Record<School, string> = {
  arcane: 'arcane_bolt arcane_cataclysm two_names trace_seal convergence w_dusk_wand echo_bolt void_lance echo_lance oracle_lash',
  fire: 'fireball kindle inferno pyre ember_pact threshold_closing holy_fire ember_signal w_cinder_wand w_pyre_staff ember_curse summon_hollow ash_eruption shadow_fire cinder_spit wax_spark merick_flame red_flash',
  frost: 'frost_bolt ice_shard glacial_prison blizzard frost_nova w_glacier_rod merick_rend cold_needle splinter_ray', storm: 'storm_lash eye_of_storm w_bent_lightning_rod',
  water: 'tide_lash undertow tide_break living_water dragon_unbound maelstrom leviathan_bite scale_skin storm_skin w_reed_staff purification crucible_draught salt_flask',
  shade: 'soot_servant veil_of_remains tactical_eclipse veiled_trail veil_slip vanish reappear murder_of_crows ash_hex dark_mending summon_acolytes void_collapse soot_dart howl green_ether mist_lash',
  light: 'healing_light mending_prayer divine_shield radiant_ward blessing second_dawn shelter_light steady_hand moving_sanctuary threshold_guide memory_circle w_root_scepter w_choir_scepter lantern_glare last_stitch',
  bronze: 'bell_of_mercy marching_beat cadence_change ember_chorus w_bell_staff toll_shard', fold: 'teleport anchor_point space_fold impossible_chamber between_steps compass_needle', page: 'open_page',
  blood: 'blood_thread blood_offering crimson_invocation blood_link morvane_sap', iron: 'molten_pour molten_ladle ceramic_rain furnace_vent', earth: 'terrain_mastery detect_trap bone_splinters web_snare reed_spit obsidian_flake',
};
const VOICES: Record<string, SpellVoice> = {};
for (const [school, ids] of Object.entries(SCHOOLS) as [School, string][]) ids.split(' ').forEach((id, i) => { VOICES[id] = { school, pitch: 2 ** ((i * 5 % 12 - 5) / 12), weight: Math.min(1, BOOK[id]?.quake ?? (ABILITIES[id]?.targeting === 'area' ? .8 : .1)) }; });
export const voiceOf = (id: string): SpellVoice => VOICES[id] ?? { school: 'arcane', pitch: 1, weight: .1 };
/** Cards that work magic at a distance or over an area: all of them must be in the book. */
export const magicCards = () => Object.values(ABILITIES).filter((a) => a.style === 'magic' && a.kind !== 'passive').map((a) => a.id);
