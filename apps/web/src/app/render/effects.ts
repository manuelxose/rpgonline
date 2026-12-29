/** Short-lived combat effects. Kept restrained: small particle counts, additive sprites, no bloom. */
import * as THREE from 'three';
import { ABILITIES, BEASTS, CATALOG_CARDS, ITEMS, type Theme } from '@aoth/game-core';
import { flameSprite, softSprite } from './art/textures';
import { spellOf, type Stage } from './spells/book';
import { Kit, primer, type Live } from './spells/kit';

export type ProjectileKind = 'arrow' | 'bolt' | 'fire' | 'ember' | 'holy' | 'frost' | 'blade' | 'knife' | 'potion' | 'antidote' | 'blood' | 'quarrel' | 'stone' | 'shot' | 'held';
export type BurstKind = 'hit' | 'crit' | 'block' | 'magic' | 'fire' | 'frost' | 'heal' | 'holy' | 'dust' | 'debris' | 'poison' | 'shield' | 'summon' | 'death' | 'sap' | 'splash' | 'blood';

const BURST: Record<BurstKind, { color: number; count: number; speed: number; life: number; size: number; up: number; tex?: 'flame' }> = {
  hit: { color: 0xd8a070, count: 14, speed: 1.6, life: 0.45, size: 0.09, up: 0.6 },
  crit: { color: 0xffd27a, count: 26, speed: 2.4, life: 0.6, size: 0.12, up: 0.8 },
  block: { color: 0xbfd0e0, count: 12, speed: 1.4, life: 0.35, size: 0.08, up: 0.4 },
  magic: { color: 0x7fb0ff, count: 22, speed: 1.5, life: 0.7, size: 0.12, up: 0.6 },
  fire: { color: 0xff7a2a, count: 34, speed: 1.8, life: 0.8, size: 0.22, up: 1.4, tex: 'flame' },
  frost: { color: 0xbfe6ff, count: 30, speed: 2.0, life: 0.8, size: 0.12, up: 0.3 },
  heal: { color: 0x8fe8a0, count: 18, speed: 0.5, life: 1.1, size: 0.1, up: 1.2 },
  holy: { color: 0xffe2a0, count: 22, speed: 0.8, life: 1.0, size: 0.12, up: 1.4 },
  dust: { color: 0x8a7f70, count: 12, speed: 0.6, life: 0.7, size: 0.18, up: 0.3 },
  debris: { color: 0x9a9184, count: 26, speed: 1.7, life: 1.9, size: 0.75, up: 1.7 },
  splash: { color: 0xbfe4e8, count: 70, speed: 1.5, life: 0.95, size: 0.2, up: 2.9 },
  poison: { color: 0x8fd060, count: 14, speed: 0.5, life: 0.9, size: 0.12, up: 0.7 },
  shield: { color: 0x9fc8ff, count: 16, speed: 0.9, life: 0.6, size: 0.1, up: 0.5 },
  summon: { color: 0xff6a1a, count: 30, speed: 1.0, life: 1.2, size: 0.18, up: 1.6, tex: 'flame' },
  sap: { color: 0x9fdc6a, count: 18, speed: 0.9, life: 1.1, size: 0.08, up: 1.1 },
  blood: { color: 0xd81e36, count: 22, speed: 1.1, life: 0.85, size: 0.1, up: 1.1 },
  death: { color: 0x5a5048, count: 20, speed: 0.7, life: 1.2, size: 0.2, up: 0.6 },
};

/** What flies off whoever is struck. `size` is thickness, length, width; `glow` lights the piece from within. */
export type Stuff = 'wood' | 'bone' | 'stone' | 'metal' | 'ember' | 'feather' | 'blood' | 'sap';
const STUFF: Record<Stuff, { color: number; glow: number; size: [number, number, number]; count: number; fall: number; life: number }> = {
  wood: { color: 0x7a5232, glow: 0, size: [0.018, 0.13, 0.026], count: 16, fall: 7, life: 1.1 },
  bone: { color: 0xcfc3a4, glow: 0, size: [0.024, 0.07, 0.024], count: 13, fall: 7.5, life: 1.1 },
  stone: { color: 0x7d7a76, glow: 0, size: [0.045, 0.05, 0.04], count: 14, fall: 8.5, life: 1.1 },
  metal: { color: 0xffc27a, glow: 5, size: [0.008, 0.075, 0.008], count: 18, fall: 6, life: 0.42 },
  ember: { color: 0xff6a22, glow: 3, size: [0.022, 0.03, 0.022], count: 15, fall: 3.2, life: 0.9 },
  feather: { color: 0x1c1b22, glow: 0.05, size: [0.004, 0.12, 0.032], count: 12, fall: 0.9, life: 1.5 },
  blood: { color: 0x5c0f0c, glow: 0, size: [0.018, 0.034, 0.018], count: 11, fall: 7, life: 0.65 },
  sap: { color: 0xa6e06a, glow: 1.4, size: [0.02, 0.036, 0.02], count: 14, fall: 5, life: 0.9 },
};
/** Only the grazing edge of a shell shows, so it never veils the figure inside. */
export function rimLit(mat: THREE.MeshBasicMaterial) {
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'varying float edge;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n edge = pow(1.0 - clamp(abs(dot(normalize(normalMatrix * normal),normalize(-mvPosition.xyz))),0.0,1.0),2.1);');
    shader.fragmentShader = 'varying float edge;\n' + shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a *= 0.045 + 0.88 * edge;\n #include <opaque_fragment>');
  };
}
/** Paints brightness per vertex: additive bands then fade out instead of ending in a cut edge. */
function feather(geo: THREE.BufferGeometry, light: (u: number, v: number) => number, across: number, along: number) {
  const c = new Float32Array((across + 1) * (along + 1) * 3);
  for (let v = 0; v <= across; v++) for (let u = 0; u <= along; u++) c.fill(light(u / along, v / across), (v * (along + 1) + u) * 3, (v * (along + 1) + u) * 3 + 3);
  return geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

// Each line describes the shape, enamel colour, radial extent and number of elements.
type Motif = 'cut' | 'ward' | 'ray' | 'shell' | 'coil' | 'shards' | 'seal' | 'wave' | 'sun';
/** Light of the catalogue's weapons, by what they are made of (docs/OBJETOS.md). */
const HUE: Record<Theme, number> = { forge: 0xff9a4a, bone: 0xeadfbe, crystal: 0xa9b6ff, root: 0xa9c56a, marsh: 0x79c7a8, ruin: 0xd8b98a, ash: 0xb9b2ab, ice: 0xbfe6ff, fire: 0xff7a2a, light: 0xffe2a0, shadow: 0xb48ad6 };
const motifs: Record<string, [Motif, number, number, number]> = {
  ...Object.fromEntries(Object.values(CATALOG_CARDS).map((a): [string, [Motif, number, number, number]] => {
    const hue = HUE[(ITEMS[a.weapon!]?.theme ?? 'ruin') as Theme];
    return [a.id, a.style === 'melee' ? ['cut', hue, .6, 2] : a.style === 'ranged' ? ['ray', hue, .09, 1] : ['shards', hue, .62, 9]];
  })),
  returning_blade: ['cut', 0xffc878, .56, 2],
  // El Bosque de Ceniza Fría
  spider_bite: ['cut', 0xb9a48c, .4, 2], // the siege of the Celestial Tower
  spider_web: ['ward', 0xd8d2c8, .7, 3],
  guard_bolt: ['ray', 0xe8d9b0, .07, 1], // the guards of Caladen
  alric_shield: ['wave', 0xc08a4a, 1, 2],
  belthir_glaive: ['cut', 0xb58ad0, .55, 3],
  hound_bite: ['cut', 0xff8a3a, .46, 2],
  barghest_bite: ['cut', 0xd9422a, .5, 2],
  howl: ['wave', 0x9aa4c8, 1.4, 3],
  goblin_arrow: ['ray', 0xb9c46a, .08, 1],
  eliza_blade: ['cut', 0xe0405a, .64, 2],
  mist_lash: ['cut', 0xe0405a, .9, 1],
  ilvar_blade: ['cut', 0xc9d2e8, .64, 2],
  slag_fist: ['wave', 0xff6a1a, .7, 2],
  chain_hook: ['cut', 0x9a9690, .6, 2],
  drowned_drag: ['wave', 0x2f4a52, .6, 2], // black water of the Mines
  echo_lance: ['ray', 0xa685e5, .15, 3], // Seradyn's Echo, a thinner void lance
  crow_talons: ['shards', 0xff6a28, .5, 4],
  morvane_scythe: ['cut', 0xd0471f, .9, 1],
  splig_chop: ['wave', 0xffae45, .8, 2],
  goblin_cut: ['cut', 0xc8b06a, .44, 1],
  merick_flame: ['ray', 0xff5a32, .09, 3],
  merick_rend: ['wave', 0x9fd4e6, 1.5, 3],
  maw_bite: ['wave', 0x5a2a6a, .9, 2], // the Maw of the Hollow (FIN-A, FIN-B)
  // the crimson liturgy
  blood_thread: ['ray', 0xc8283f, 0.09, 3],
  blood_offering: ['coil', 0xc8283f, 0.5, 4],
  cinder_lantern: ['coil', 0xffa24a, .42, 2], slag_bite: ['cut', 0xff6a2a, .55, 2], piston_fist: ['wave', 0xd9b48a, .9, 2], furnace_vent: ['sun', 0xff7a2a, 1.1, 9],
  crucible_staff: ['cut', 0xffb060, 1.0, 2], molten_ladle: ['ray', 0xff8a3a, .1, 3], ceramic_rain: ['shards', 0xffe0c0, 1.2, 14], crucible_draught: ['coil', 0x99d8bf, 1.0, 4],
  crimson_invocation: ['sun', 0xd8304a, 1.3, 12],
  censer_blow: ['wave', 0xe8804a, 0.9, 3],
  blood_link: ['ray', 0xff2f45, 0.07, 4],
  shroud_grasp: ['cut', 0xb08a92, 0.5, 3],
  // bestiary
  soot_knife: ['cut', 0x8f8a82, 0.42, 1],
  brood_sting: ['shards', 0xa9c05a, 0.4, 4],
  web_snare: ['ray', 0xe6e0d2, 0.07, 3],
  borrowed_hand: ['cut', 0xd8a890, 0.5, 3],
  tide_gnaw: ['shards', 0x9a7a64, 0.6, 8],
  bone_splinters: ['shards', 0xe0d6ba, 0.42, 6],
  charnel_fist: ['wave', 0xd8cba8, 0.8, 2],
  bell_blow: ['wave', 0x7fc4a4, 1.1, 4],
  mire_lash: ['wave', 0x6a8a5a, 0.9, 3],
  cinder_stomp: ['wave', 0xff6a28, 1.1, 3],
  wyrm_bite: ['cut', 0x8a6ad0, 0.9, 3],
  shadow_fire: ['shards', 0xff7a34, 1.35, 10],
  verdigris_spear: ['ray', 0x7fc4a4, 0.12, 3],
  company_blade: ['cut', 0xd0a890, 0.7, 2],
  green_ether: ['coil', 0x8fe08a, 0.5, 4],
  morvane_sap: ['coil', 0x9fd06a, .5, 3],
  enchanted_shot: ['ray', 0x8befc6, .11, 3],
  sword_strike: ['cut', 0xffe6ac, .72, 1],
  shield_bash: ['wave', 0xe7d4be, .75, 2],
  protective_stance: ['shell', 0x80b9ff, .61, 4],
  interception: ['ray', 0xffce6f, .12, 2],
  unbreakable: ['ward', 0xffbf57, .68, 6],
  precise_shot: ['seal', 0xaaffce, .42, 4],
  double_shot: ['ray', 0xb2edaf, .08, 2],
  disengage: ['cut', 0xa7d8a2, .54, 3],
  detect_trap: ['wave', 0xeeda6a, 1.65, 3],
  rain_of_arrows: ['shards', 0x8cdf9d, 1.1, 8],
  arcane_bolt: ['ray', 0x92beff, .16, 3],
  fireball: ['coil', 0xff7125, .82, 5],
  frost_nova: ['shards', 0x7ceeff, 1.15, 11],
  teleport: ['coil', 0x8e8dff, .43, 2],
  arcane_cataclysm: ['sun', 0xb889ff, 1.35, 12],
  sacred_strike: ['cut', 0xffda73, .62, 2],
  healing_light: ['coil', 0xffde82, .42, 3],
  divine_shield: ['shell', 0xffe5a0, .66, 8],
  purification: ['seal', 0xd8fff4, .63, 8],
  second_dawn: ['sun', 0xffd35c, 1.25, 8],
  // class decks (Hito 05): the motif of the card they grew from, in their own colour
  challenge: ['shell', 0xff9a6a, .61, 4],
  ram: ['wave', 0xe7c4a0, .8, 2],
  last_bastion: ['ward', 0x9fc8ff, .72, 6],
  brutal_cleave: ['cut', 0xff9a6a, .78, 1],
  whirling_axe: ['wave', 0xffb070, 1.2, 3],
  rending_blow: ['cut', 0xff7a5a, .7, 2],
  headsman_stroke: ['cut', 0xff4a3a, .86, 3],
  crushing_blow: ['wave', 0xd5835a, .9, 3],
  pinning_arrow: ['seal', 0x9ae0ff, .4, 4],
  piercing_shot: ['ray', 0xc8ffb0, .1, 3],
  volley: ['shards', 0xa8e8a0, 1.05, 7],
  dagger_flurry: ['cut', 0xc8e8b0, .5, 2],
  venom_blade: ['cut', 0x9ee86a, .56, 2],
  throwing_knives: ['ray', 0xd8e8c0, .07, 2],
  shadow_strike: ['cut', 0x8f7ab8, .66, 3],
  kindle: ['coil', 0xff8a3a, .5, 3],
  inferno: ['coil', 0xff5a1a, .95, 6],
  pyre: ['sun', 0xff6a2a, 1.1, 9],
  frost_bolt: ['ray', 0x9aeeff, .14, 3],
  ice_shard: ['shards', 0xb8f4ff, .6, 4],
  glacial_prison: ['shell', 0x9ae8ff, .55, 6],
  blizzard: ['shards', 0xd0f6ff, 1.4, 12],
  mace_blow: ['cut', 0xffe0a0, .6, 1],
  mending_prayer: ['coil', 0xffe8a0, .5, 4],
  radiant_ward: ['shell', 0xfff0b8, .7, 8],
  votive_smash: ['wave', 0xffd890, .78, 2],
  blessing: ['seal', 0xffe9a8, .5, 6],
  judgement: ['cut', 0xfff0a0, .74, 2],
  holy_fire: ['coil', 0xffc060, .48, 3],
  martyr_hammer: ['sun', 0xffd070, 1.05, 7],
  // Silvia: her ink turned to water
  tide_lash: ['ray', 0x35e0d0, .2, 4],
  undertow: ['coil', 0x1fb5b0, .62, 4],
  tide_break: ['wave', 0x5ff0e0, 1.35, 4],
  living_water: ['coil', 0x8ffbea, .46, 4],
  dragon_unbound: ['sun', 0x2ff0dc, 1.3, 10],
  maelstrom: ['coil', 0x2aa8c0, 1.1, 7],
  leviathan_bite: ['shards', 0x39d8d8, .8, 8],
  ink_claws: ['cut', 0x35e0d0, .62, 3],
  scale_skin: ['shell', 0x4fd8d0, .61, 6],
  salt_rend: ['cut', 0xc8fff6, .74, 2],
  storm_skin: ['ward', 0x3fc8e0, .72, 6],
  dragon_coil: ['wave', 0x2ff0dc, 1.2, 4],
  rusty_blade: ['cut', 0xba946d, .64, 1],
  bone_arrow: ['ray', 0xcdce93, .08, 1],
  ash_hex: ['seal', 0x8857d4, .48, 3],
  ember_curse: ['coil', 0xe75425, .48, 2],
  dark_mending: ['coil', 0xaae285, .48, 3],
  crushing_maul: ['wave', 0xd59158, .86, 2],
  sweeping_blow: ['cut', 0xd5996f, 1.18, 2],
  ash_blade: ['cut', 0xff6935, .85, 3],
  ash_eruption: ['shards', 0xff6424, 1.35, 10],
  chain_lash: ['ray', 0xebb754, .17, 3],
  molten_pour: ['wave', 0xff9a45, 1.28, 4],
  void_lance: ['ray', 0xb97aff, .16, 4],
  void_collapse: ['coil', 0x9c5fe8, 1.42, 6],
  summon_acolytes: ['seal', 0xdf58ff, .85, 7],
  summon_hollow: ['seal', 0xef8136, .76, 5],
  varkhul: ['shards', 0xff4b10, 1.25, 12],
  brannoc: ['ward', 0xff9e36, 1.15, 9],
  seradyn: ['sun', 0xc481ff, 1.65, 9],
  revive: ['coil', 0xffe3a2, .36, 4],
  poison: ['coil', 0xa4ec45, .32, 2],
  death: ['shards', 0xc7976b, .65, 7],
  // the twelve of the second roster
  storm_lash: ['ray', 0x8fe4ff, .13, 4],
  crook_sweep: ['cut', 0xc7d0ff, .68, 1],
  hatchet_chop: ['cut', 0xffb088, .52, 1],
  bell_of_mercy: ['wave', 0xffd37a, 1.5, 4],
  open_page: ['seal', 0xe07fc0, .6, 9],
  vanish: ['coil', 0xb9a06a, .4, 3],
  reappear: ['cut', 0xe8cf8a, .5, 2],
  eye_of_storm: ['ward', 0x6fe0ff, .7, 5],
  one_more_tree: ['cut', 0xffa050, .95, 2],
  murder_of_crows: ['shards', 0x4a5bb0, .7, 9],
  last_stitch: ['coil', 0x8fe8a0, .36, 5],
  river_run: ['wave', 0x7fb4e8, .9, 3],
  between_steps: ['cut', 0xff7a4a, .6, 3],
  two_names: ['seal', 0xb9b0e0, .5, 5],
  hold_the_line: ['shell', 0xdfe6f5, .6, 4],
  last_round: ['wave', 0x6fc4f4, 1.3, 4],
  to_the_last: ['cut', 0xe9dfc8, .7, 8],
  // specializations (docs/especializaciones): existing shapes in each one's colour, provisional until their own VFX
  saber_cut: ['cut', 0xffe0b0, .7, 1], dirk_lunge: ['ray', 0xffc9a0, .09, 1], steel_step: ['cut', 0xd9a27a, .5, 2],
  iron_rhythm: ['cut', 0xff9a6a, .6, 2], ashen_feint: ['coil', 0xb8a89a, .42, 2], breach_dance: ['wave', 0xff7a4a, 1.1, 3],
  guard_formation: ['shell', 0x9fc0e8, .6, 4], firm_footing: ['wave', 0xb9c4d0, .6, 2], iron_escort: ['ward', 0x9fc0e8, .6, 6],
  walking_wall: ['ward', 0xb9c4d0, 1.2, 8], savage_pulse: ['wave', 0xff5a3a, .9, 3], hardened_hide: ['shell', 0xc98a5a, .6, 4],
  rupture_blow: ['wave', 0xe7a070, .85, 2], last_gasp_flash: ['sun', 0xff6a3a, 1.1, 8], trace_seal: ['seal', 0xff9a3c, .45, 5],
  latent_resonance: ['wave', 0xffb060, .8, 2], threshold_closing: ['ward', 0xff9a3c, .7, 5], convergence: ['seal', 0xffc46b, 1.2, 10],
  gather_vestiges: ['coil', 0xc8beb4, .4, 3], soot_servant: ['coil', 0x9c958c, .5, 4], veil_of_remains: ['shell', 0x9c958c, .6, 5],
  ember_pact: ['sun', 0xffa060, .7, 6], anchor_point: ['seal', 0x8fa8ff, .4, 4], position_echo: ['wave', 0x8fa8ff, .7, 2],
  space_fold: ['coil', 0x8f8fff, .45, 3], impossible_chamber: ['ward', 0x7a6cff, 1.3, 8], read_trail: ['wave', 0xbfe08a, 1.2, 2],
  high_post: ['ward', 0x9adf8a, .5, 5], containing_shot: ['ray', 0xaee89a, .08, 1], terrain_mastery: ['wave', 0x6fce7a, 1.7, 3],
  veiled_trail: ['coil', 0x8a76b0, .7, 4], shade_edge: ['cut', 0x9a86c8, .5, 2], veil_slip: ['coil', 0x8a76b0, .42, 3],
  tactical_eclipse: ['seal', 0x8a76b0, 1.4, 9], quick_hands: ['cut', 0xe8cf8a, .4, 2], step_trap: ['seal', 0xd8b04a, .4, 6],
  favorable_angle: ['ray', 0xe8cf6a, .07, 1], calculated_haul: ['coil', 0xe8cf6a, .4, 3], ember_signal: ['coil', 0x7fd8c4, .42, 3],
  memory_of_living: ['coil', 0x9fe8d4, .36, 2], threshold_guide: ['wave', 0x7fd8c4, .6, 2], memory_circle: ['seal', 0x7fd8c4, 1.2, 8],
  shelter_light: ['shell', 0xffe2a0, .62, 6], vigil: ['ward', 0xffe2a0, .5, 5], steady_hand: ['coil', 0xffe8b0, .4, 3],
  moving_sanctuary: ['sun', 0xffe2a0, 1.1, 8], marching_beat: ['wave', 0xe0b354, 1.3, 3], motif_answer: ['wave', 0xf0c878, .6, 2],
  cadence_change: ['shell', 0xe0b354, .6, 5], ember_chorus: ['wave', 0xffb860, 1.7, 4], furnace_temper: ['coil', 0xff8a2a, .4, 3],
  last_sheaf: ['cut', 0xf2c84a, .7, 3], house_round: ['wave', 0x6fc4f4, .8, 2], roll_call: ['shell', 0xe9dfc8, .6, 4],
};
// The expansion's creatures read theirs from their own sheet: what the action does gives the shape, their colour the enamel.
for (const { color, size, hit, act, trait } of Object.values(BEASTS)) {
  const enamel = new THREE.Color(color).lerp(new THREE.Color(0xffffff), .35).getHex(), reach = .3 + .2 * (size?.[1] ?? 1);
  motifs[hit.id] = hit.style === 'melee' ? ['cut', enamel, reach, 2] : ['ray', enamel, hit.style === 'magic' ? .13 : .07, hit.style === 'magic' ? 3 : 1];
  const { kind } = act.rule;
  motifs[act.id] = kind === 'zone' ? ['seal', enamel, .6, 4] : kind === 'aid' || kind === 'self' ? ['ward', enamel, .6, 2] : ['wave', enamel, reach + .4, 3];
  motifs[trait.id] = ['ward', enamel, .5, 2];
}

/** How far from its centre each area reaches, in metres. */
export const REACH: Record<string, number> = Object.fromEntries(Object.values(ABILITIES).flatMap((a) => { const r = a.radius || a.zone?.radius; return r ? [[a.id, r + .5]] : []; }));

export class Effects {
  private live: Live[] = [];
  private sparks: THREE.Sprite[] = [];
  readonly group = new THREE.Group();
  /** 0..1 multiplier from settings (reduced motion lowers particle counts). */
  intensity = 1;

  /** Fixed pool: adding/removing lights at runtime would force shader recompiles (hitches). */
  private lightPool: { light: THREE.PointLight; busy: boolean }[] = [];

  private primed?: THREE.Group;

  /** `plain`: a renderer that does not speak GLSL (the WebGPU trial) keeps the old figures. */
  constructor(private scene: THREE.Scene, private camera: THREE.Camera, private plain = false) {
    scene.add(this.group);
    if (!plain) scene.add(this.primed = primer());
    for (let i = 0; i < 3; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 5, 2);
      this.group.add(light);
      this.lightPool.push({ light, busy: false });
    }
  }

  acquireLight(color: number): { light: THREE.PointLight; release: () => void } | null {
    const slot = this.lightPool.find((s) => !s.busy);
    if (!slot) return null;
    slot.busy = true;
    slot.light.color.setHex(color);
    return { light: slot.light, release: () => { slot.busy = false; slot.light.intensity = 0; slot.light.decay = 2; } };
  }

  get eye() { return this.camera.position; }
  add(l: Live) { this.live.push(l); }

  update(dt: number) {
    // Effects can emit other effects. Filtering the array used to orphan those objects.
    for (let i = this.live.length - 1; i >= 0; i--) {
      const effect = this.live[i];
      if (!effect.update(dt)) { effect.dispose(); this.live.splice(i, 1); }
    }
  }

  /** The spell of a card, if it is one and this board can show it whole. */
  private spell(id: string) { return this.plain || this.intensity < .5 ? undefined : spellOf(id); }
  /** Seconds a spell takes from the hand to where it lands; undefined when it has no way of its own. */
  airOf(id: string, from: THREE.Vector3, to: THREE.Vector3): number | undefined { const s = this.spell(id); return s && (s.air?.(from.distanceTo(to)) ?? 0); }
  /** The power gathers while the gesture winds up. */
  charge(id: string, s: Stage, seconds: number, speed = 1) { this.spell(id)?.charge?.(new Kit(this, speed), s, Math.max(.12, seconds * speed)); }
  /** It leaves the hand; resolves when it arrives. */
  fly(id: string, s: Stage, speed = 1): Promise<void> {
    const spell = this.spell(id), seconds = this.airOf(id, s.hand(), s.chest);
    if (!spell || !seconds) return Promise.resolve();
    const kit = new Kit(this, speed);
    spell.fly?.(kit, s, seconds);
    return new Promise((done) => kit.run(seconds, () => {}, done));
  }
  /** It arrives; returns how hard the ground takes it. */
  land(id: string, s: Stage, speed = 1): number { const spell = this.spell(id); if (spell?.land) spell.land(new Kit(this, speed), s); else this.signature(id, s.from, s.to, speed); return spell?.quake ?? 0; }
  /** What will fall a turn from now begins to stir in the ground it marks. */
  warn(id: string, s: Stage, speed = 1) { this.spell(id)?.warn?.(new Kit(this, speed), s); }
  /** Whether its spell already shows someone leaving one place and arriving at another. */
  carries(id: string) { return !!this.spell(id)?.passage; }
  /** The bone a spell is born from, if it is not the weapon in hand. */
  sourceOf(id: string) { return this.spell(id)?.source; }
  /** An area spell reaches one of those it caught. */
  touch(id: string, at: THREE.Vector3, s: Stage, speed = 1) { this.spell(id)?.touch?.(new Kit(this, speed), at, s); }

  /** Ground anchors come from the presented snapshot. These marks never determine a hit. */
  signature(id: string, from: THREE.Vector3, to: THREE.Vector3, speed = 1, reach = REACH[id] ?? 0) {
    const spell = this.spell(id);
    if (spell?.land) { const chest = to.clone().setY(to.y + .6), hand = from.clone().setY(from.y + .9); spell.land(new Kit(this, speed), { hand: () => hand.clone(), from, to, chest, r: reach }); return; }
    if (!Object.hasOwn(motifs, id)) return;
    const [shape, color, radius, count] = motifs[id];
    if (this.intensity < .5) {
      this.ring(to, Math.min(.5, radius), color, .26);
      return;
    }
    const direction = Math.atan2(from.x - to.x, from.z - to.z);
    const length = Math.max(.25, from.distanceTo(to));
    const up = new THREE.Vector3(0, 1, 0);
    const duration = (shape === 'cut' ? .34 : shape === 'ray' ? .4 : .84) / Math.max(.1, speed);
    const mat = new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, forceSinglePass: true});
    let geo: THREE.BufferGeometry;
    switch (shape) {
      case 'shards': geo = new THREE.OctahedronGeometry(.1).scale(.7, 4, .7); break;
      case 'ward': geo = new THREE.RingGeometry(radius - .15, radius, 6); break;
      case 'seal': geo = new THREE.RingGeometry(.084, .122, 4).rotateX(-Math.PI/2); break;
      case 'wave': geo = new THREE.RingGeometry(.95, 1, 48).rotateX(-Math.PI / 2); break;
      case 'sun': geo = new THREE.OctahedronGeometry(.075).scale(.55, radius * 9, .55); break;
      case 'shell': geo = new THREE.SphereGeometry(radius, 36, 24, 0, 2*Math.PI, 0, Math.PI/2).scale(1,2.7,1); break;
      case 'cut': geo = feather(new THREE.RingGeometry(radius - .16, radius, 28, 2, .2, 2.45).rotateX(Math.PI/2), (u, v) => Math.sin(Math.PI * u) ** 1.5 * [0, .55, 1][v * 2], 2, 28); mat.vertexColors = true; break;
      case 'coil': case 'ray': {
        const points = Array.from({length: 24}, (_, i) => {
          const t = i / 23, a = t * Math.PI * 2;
          if (shape === 'ray') return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, t * length);
          const r = radius * (id === 'fireball' ? Math.sin(Math.PI * t) : .93 - .68 * t);
          return new THREE.Vector3(Math.cos(a) * r, t * (id === 'revive' ? 2.5 : 1.45), Math.sin(a) * r);
        });
        geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, shape === 'ray' ? .009 : .014, 5, false);
      }
    }
    if (shape === 'shell') {
      // Grazing light outlines the shield without obscuring the miniature.
      mat.side = THREE.FrontSide;
      rimLit(mat);
      this.ring(to, radius, color, duration);
    }
    const mesh = new THREE.InstancedMesh(geo, mat, shape === 'shell' ? 1 : count);
    mesh.frustumCulled = false;
    mesh.position.copy(to); mesh.position.y += .055;
    mesh.rotation.y = direction;
    this.group.add(mesh);
    if (shape === 'seal' || shape === 'ward' || shape === 'sun') this.ring(to, radius, color, duration);
    const pose = new THREE.Object3D();
    let elapsed = 0;
    const animate = (dt: number) => {
      elapsed += dt;
      const k = Math.min(1, elapsed / duration), lift = Math.sin(k * Math.PI);
      mat.opacity = (shape === 'ray' ? .3 : .55) * Math.min(1, (1-k)*2);
      for (let i = 0; i < mesh.count; i++) {
        const a = i * Math.PI * 2 / count, phase = (i+k)/count;
        pose.rotation.set(0, a, 0);
        pose.scale.setScalar(1);
        pose.position.set(0, 0, 0);
        switch (shape) {
          case 'cut':
            pose.rotation.set((i%2 ? 1 : -1)*.52, (k-.5)*2.8, .31, 'YXZ');
            pose.position.y = .45 + i * .12;
            break;
          case 'coil': pose.rotation.y += k * 3; pose.scale.y = .2 + .9 * Math.sin(k * Math.PI/2); break;
          case 'ray': pose.rotation.set(0, 0, a + k * 2); pose.position.y = .72; break;
          case 'shell': pose.scale.setScalar(.85 + lift*.18); break;
          case 'wave': pose.scale.setScalar(radius * phase); break;
          case 'sun':
            pose.rotation.set(0, a, Math.PI/2, 'YXZ');
            pose.position.set(.66 * radius * (k+.2), .18 + lift * .3, 0).applyAxisAngle(up,a);
            pose.scale.y = lift;
            break;
          case 'ward': pose.rotation.y = a/2 + k; pose.position.y = radius; break;
          case 'seal': pose.position.set(radius * .79, .02, 0).applyAxisAngle(up, a+k); break;
          case 'shards':
            pose.position.set(radius*(.33 + .67*k), id === 'rain_of_arrows' ? 2 * (1-k) : lift * (.5 + i%3 * .19), 0).applyAxisAngle(up,a);
            pose.rotation.set(.24, a, .38, 'YXZ');
            pose.scale.setScalar(lift * (id === 'death' ? .4 : 1));
            break;
        }
        pose.updateMatrix();
        mesh.setMatrixAt(i,pose.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      return k < 1;
    };
    animate(0);
    this.live.push({update:animate, dispose:()=>{mesh.removeFromParent(); mesh.dispose(); mat.dispose(); geo.dispose();}});
  }

  /** Power drawn in from the air towards a hand or a staff while a spell is made ready. */
  gather(to: () => THREE.Vector3, color: number, seconds: number) {
    if (this.intensity < .5) return;
    const n = 26, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), out = new THREE.Vector3();
    const mat = new THREE.PointsMaterial({ map: softSprite(), color, size: .09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const from = Array.from({ length: n }, () => ({ d: new THREE.Vector3().randomDirection().multiplyScalar(.45 + Math.random() * .5), at: Math.random() * .55 }));
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; this.group.add(pts);
    const slot = this.acquireLight(color);
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      const k = t / seconds, c = to();
      from.forEach((f, i) => { const p = THREE.MathUtils.clamp((k - f.at) / .45, 0, 1); out.copy(f.d).applyAxisAngle(THREE.Object3D.DEFAULT_UP, p * 2.4).multiplyScalar(1 - p * p).add(c); if (p <= 0) out.y = -99; out.toArray(pos, i * 3); });
      geo.getAttribute('position').needsUpdate = true;
      mat.opacity = Math.min(1, (1 - k) * 6);
      if (slot) { slot.light.position.copy(c); slot.light.intensity = 3 * k; }
      return k < 1;
    };
    step(0);
    this.live.push({ update: step, dispose: () => { pts.removeFromParent(); geo.dispose(); mat.dispose(); slot?.release(); } });
  }

  /** Pieces of what was hit, thrown on in the direction of the blow; they fall, bounce on `floor` and dwindle. */
  shards(at: THREE.Vector3, from: THREE.Vector3, stuff: Stuff, power = 1, floor = at.y - 0.5) {
    if (this.intensity < .5) return;
    const s = STUFF[stuff], n = Math.round(s.count * Math.min(1.8, power) * this.intensity), away = Math.atan2(at.x - from.x, at.z - from.z);
    const geo = new THREE.OctahedronGeometry(.5).scale(...s.size), mat = new THREE.MeshStandardMaterial({ color: s.color, roughness: .8, emissive: s.color, emissiveIntensity: s.glow });
    const mesh = new THREE.InstancedMesh(geo, mat, n), pose = new THREE.Object3D(), spin = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), way = new THREE.Vector3();
    mesh.frustumCulled = false;
    const bits = Array.from({ length: n }, () => {
      const a = away + (Math.random() - .5) * 2.1, v = (1 + Math.random() * 2.2) * (.75 + power * .3) * (s.life < .5 ? 1.7 : 1);
      return { p: at.clone(), v: new THREE.Vector3(Math.sin(a) * v, .6 + Math.random() * 2, Math.cos(a) * v), r: spin.randomDirection().multiplyScalar(9).clone(), k: .55 + Math.random() * .8 };
    });
    let t = 0;
    const step = (dt: number) => {
      t += dt;
      bits.forEach((b, i) => {
        b.v.y -= s.fall * dt;
        if (stuff === 'feather') b.v.multiplyScalar(Math.exp(-dt * 2.6));
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < floor) { b.p.y = floor; b.v.y *= -.32; b.v.x *= .5; b.v.z *= .5; b.r.multiplyScalar(.5); }
        pose.position.copy(b.p); pose.scale.setScalar(b.k * Math.min(1, (1 - t / s.life) * 2.2));
        if (stuff === 'metal') pose.quaternion.setFromUnitVectors(up, way.copy(b.v).normalize()); // a spark is a streak along its path
        else pose.rotation.set(b.r.x * t, b.r.y * t, b.r.z * t);
        pose.updateMatrix(); mesh.setMatrixAt(i, pose.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      return t < s.life;
    };
    step(0);
    this.group.add(mesh);
    this.live.push({ update: step, dispose: () => { mesh.removeFromParent(); mesh.dispose(); geo.dispose(); mat.dispose(); } });
  }

  burst(at: THREE.Vector3, kind: BurstKind) {
    if (this.intensity === 0) return;
    const c = BURST[kind];
    const n = Math.max(3, Math.round(c.count * this.intensity));
    const pos = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos.set([at.x, at.y, at.z], i * 3);
      const a = Math.random() * Math.PI * 2, s = c.speed * (0.4 + Math.random() * 0.6);
      vel.set([Math.cos(a) * s, c.up * (0.5 + Math.random()), Math.sin(a) * s], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ map: c.tex === 'flame' ? flameSprite() : softSprite(), color: c.color, size: c.size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.group.add(pts);
    let t = 0;
    this.live.push({
      update: (dt) => {
        t += dt;
        for (let i = 0; i < n; i++) {
          vel[i * 3 + 1] = vel[i * 3 + 1]! - (kind === 'heal' || kind === 'holy' || kind === 'summon' ? -0.2 : 2.5) * dt;
          for (let k = 0; k < 3; k++) pos[i * 3 + k] = pos[i * 3 + k]! + vel[i * 3 + k]! * dt;
        }
        (geo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
        mat.opacity = Math.max(0, 1 - t / c.life);
        return t < c.life;
      },
      dispose: () => { this.group.remove(pts); geo.dispose(); mat.dispose(); },
    });
  }

  /** Masonry coming down: chunks fall from each `from` to the ground at `floor`, bounce once or twice and sink out of sight. */
  stones(from: THREE.Vector3[], floor: number, each = 14) {
    const n = Math.round(from.length * each * Math.max(0.4, this.intensity));
    const geo = new THREE.DodecahedronGeometry(0.13, 0), mat = new THREE.MeshStandardMaterial({ color: 0x5e594f, roughness: 0.95, flatShading: true });
    const mesh = new THREE.InstancedMesh(geo, mat, n);
    mesh.castShadow = true; mesh.frustumCulled = false; mesh.raycast = () => {};
    this.group.add(mesh);
    const rocks = Array.from({ length: n }, (_, i) => {
      const o = from[i % from.length]!, a = Math.random() * Math.PI * 2, v = Math.random() * 1.4;
      return { p: o.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.4, Math.random() - 0.5)), v: new THREE.Vector3(Math.cos(a) * v, 0.6 + Math.random() * 1.6, Math.sin(a) * v),
        r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: 2 + Math.random() * 6, s: 0.35 + Math.random() ** 2 * 1.9 };
    });
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    let t = 0;
    this.live.push({
      update: (dt) => {
        t += dt;
        rocks.forEach((k, i) => {
          k.v.y -= 9.8 * dt;
          k.p.addScaledVector(k.v, dt);
          if (k.p.y < floor + 0.08 * k.s && k.v.y < 0) { k.p.y = floor + 0.08 * k.s; k.v.multiplyScalar(0.42); k.v.y *= -0.7; k.w *= 0.5; }
          k.r.x += k.w * dt; k.r.y += k.w * 0.6 * dt;
          mesh.setMatrixAt(i, m.compose(k.p, q.setFromEuler(k.r), s.setScalar(k.s * Math.min(1, (3.4 - t) * 1.6))));
        });
        mesh.instanceMatrix.needsUpdate = true;
        return t < 3.4;
      },
      dispose: () => { this.group.remove(mesh); mesh.dispose(); geo.dispose(); mat.dispose(); },
    });
  }

  /** A stone thrown by an engine: a high arc from a to b; resolves when it lands. */
  boulder(a: THREE.Vector3, b: THREE.Vector3, seconds = 1.5): Promise<void> {
    const geo = new THREE.DodecahedronGeometry(0.42, 1), mat = new THREE.MeshStandardMaterial({ color: 0x6d685e, roughness: 1, flatShading: true }), mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this.group.add(mesh);
    const top = Math.max(4, a.distanceTo(b) * 0.35);
    return new Promise((done) => {
      let t = 0, puff = 0;
      this.live.push({
        update: (dt) => {
          const k = Math.min(1, (t += dt) / seconds);
          mesh.position.lerpVectors(a, b, k).y += Math.sin(k * Math.PI) * top;
          mesh.rotation.x += dt * 5; mesh.rotation.z += dt * 3;
          if ((puff += dt) > 0.09) { puff = 0; this.burst(mesh.position, 'dust'); }
          return k < 1;
        },
        dispose: () => { this.group.remove(mesh); geo.dispose(); mat.dispose(); done(); },
      });
    });
  }

  /** What billows: the dust of falling masonry or the smother of a rising column of fire; puffs that swell as they climb. */
  plume(at: THREE.Vector3, kind: 'dust' | 'fire' | 'steam', size = 1) {
    if (this.intensity === 0) return;
    const fire = kind === 'fire', n = Math.round((fire ? 34 : 18) * Math.max(0.4, Math.min(1, this.intensity)));
    const puffs = Array.from({ length: n }, (_, i) => {
      const m = new THREE.SpriteMaterial({ map: fire ? flameSprite() : softSprite(), color: fire ? (i % 3 ? 0xff7a2a : 0xffc060) : kind === 'steam' ? (i % 2 ? 0xb9c6c4 : 0x93a3a4) : (i % 2 ? 0x8a8070 : 0x6f6655), transparent: true, opacity: 0, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending });
      const s = new THREE.Sprite(m);
      s.raycast = () => {};
      this.group.add(s);
      return { s, m, a: Math.random() * Math.PI * 2, r: Math.random(), wait: fire ? (i / n) * 0.9 : Math.random() * 0.3, life: fire ? 0.55 + Math.random() * 0.35 : 1.3 + Math.random() * 1.1 };
    });
    const end = Math.max(...puffs.map((p) => p.wait + p.life));
    let t = 0;
    this.live.push({
      update: (dt) => {
        t += dt;
        for (const p of puffs) {
          const k = Math.min(1, Math.max(0, (t - p.wait) / p.life)), out = 1 - (1 - k) * (1 - k);
          if (fire) { const lean = p.a + k * 3; p.s.position.set(at.x + Math.cos(lean) * 0.28 * size * (1 - k * 0.6) * p.r, at.y + k * 1.9 * size, at.z + Math.sin(lean) * 0.28 * size * (1 - k * 0.6) * p.r); p.s.scale.setScalar(size * 0.55 * (1 - k * 0.55)); }
          else if (kind === 'steam') { const far = size * (0.06 + out * 0.45 * p.r); p.s.position.set(at.x + Math.cos(p.a + k) * far, at.y + size * out * (0.7 + p.r), at.z + Math.sin(p.a + k) * far); p.s.scale.setScalar(size * (0.22 + out * 0.95)); }
          else { const far = size * (0.25 + out * (0.5 + p.r)); p.s.position.set(at.x + Math.cos(p.a) * far, at.y + size * (0.15 + out * p.r * 0.7), at.z + Math.sin(p.a) * far); p.s.scale.setScalar(size * (0.45 + out * 1.1)); }
          p.m.opacity = (fire ? 0.75 : kind === 'steam' ? 0.22 : 0.5) * Math.min(1, k * 8) * (1 - k);
        }
        return t < end;
      },
      dispose: () => { for (const p of puffs) { this.group.remove(p.s); p.m.dispose(); } },
    });
  }

  /** Seconds a projectile is in the air. */
  flight(a: THREE.Vector3, b: THREE.Vector3, kind: ProjectileKind, speed = 1) {
    return (kind==='potion' || kind==='antidote' ? .55 : kind==='blade' ? .4 : kind==='knife' ? .26 : kind === 'shot' ? Math.max(.07, a.distanceTo(b) / 45) : Math.max(0.18, a.distanceTo(b) / (kind === 'quarrel' ? 20 : kind === 'arrow' ? 14 : kind === 'stone' ? 12 : 8))) / speed;
  }

  /** Flies a projectile from a to b; resolves on arrival. `model`: what a `held` one shows, the weapon that left the hand. */
  projectile(a: THREE.Vector3, b: THREE.Vector3, kind: ProjectileKind, speed = 1, model?: THREE.Object3D): Promise<void> {
    const obj = new THREE.Group();
    let lightSlot: ReturnType<Effects['acquireLight']> = null;
    const color = { arrow: 0xc9b89a, bolt: 0x7fb0ff, fire: 0xff7a2a, ember: 0xff8a3a, holy: 0xffe2a0, frost: 0xbfe6ff, blade:0xffe9bd,knife:0xd8e8c0,potion:0xff394c,blood: 0xff2f45, antidote:0x50ffa3, quarrel: 0xc9b89a, stone: 0xb9b2a4, shot: 0xffd9a0, held: 0xd8cdb8 }[kind];
    const vial=kind==='potion' || kind==='antidote';
    const thrown=kind==='blade' || kind==='knife';
    if (vial || thrown) {
      const part=(geometry:THREE.BufferGeometry,tint:number,y:number,metalness=.5)=>{
        const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:tint,metalness,roughness:.27,emissive:tint,emissiveIntensity:metalness ? .1 : .6}));
        mesh.position.y=y;obj.add(mesh);
      };
      if(vial){
        part(new THREE.IcosahedronGeometry(.115,1),color,-.02,0);
        part(new THREE.CylinderGeometry(.045,.054,.072,10),0xdebb83,.097);
        part(new THREE.CylinderGeometry(.036,.033,.045,8),0x935135,.148,.05);
        part(new THREE.TorusGeometry(.111,.009,5,14).rotateX(Math.PI/2),0xeac690,-.02);
      }else{
        part(new THREE.OctahedronGeometry(1).scale(.06,.32,.022),0xe4efff,.092,.73);
        part(new THREE.BoxGeometry(.27,.038,.049),0xffbd63,-.16);
        part(new THREE.CylinderGeometry(.023,.026,.18,7),0x623720,-.255);
        part(new THREE.OctahedronGeometry(.048),0xe2a348,-.354);
        if (kind==='knife') obj.scale.setScalar(.55);
      }
    } else if (kind === 'held') {
      if (model) { model.position.set(0, 0, 0); model.rotation.set(Math.PI / 2, 0, 0); obj.add(model); } // its haft along the way it flies
    } else if (kind === 'stone' || kind === 'shot') {
      obj.add(new THREE.Mesh(new THREE.IcosahedronGeometry(kind === 'stone' ? .045 : .022), new THREE.MeshStandardMaterial({ color, roughness: .8, emissive: color, emissiveIntensity: kind === 'shot' ? 3 : 0 })));
      if (kind === 'shot') { this.flash(a, 0xffb060, 6); this.burst(a, 'dust'); }
    } else if (kind === 'arrow' || kind === 'quarrel') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6a4a2e }));
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.09, 5).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.7, roughness: 0.4 }));
      head.position.z = 0.29;
      obj.add(shaft, head);
      if (kind === 'quarrel') obj.scale.set(1.5, 1.5, .62);
    } else {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: kind === 'fire' || kind === 'ember' ? flameSprite() : softSprite(), color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      const s = kind === 'fire' ? 0.7 : 0.4;
      spr.scale.set(s, s, 1);
      obj.add(spr);
      lightSlot = this.acquireLight(color);
      if (lightSlot) lightSlot.light.intensity = kind === 'fire' ? 4 : 2;
    }
    this.group.add(obj);
    const dist = a.distanceTo(b);
    const dur = this.flight(a, b, kind, speed);
    const arc = vial ? .58 : kind==='blade' ? .39 : kind==='knife' ? .08 : kind === 'arrow' || kind === 'held' ? dist * 0.08 : kind === 'stone' ? dist * .12 : kind === 'quarrel' || kind === 'shot' ? .01 : kind === 'fire' ? dist * 0.18 : 0.1;
    let t = 0, trail = 0;
    const p = new THREE.Vector3(), prev = a.clone();
    return new Promise<void>((resolve) => {
      this.live.push({
        update: (dt) => {
          t += dt;
          const k = Math.min(1, t / dur);
          p.lerpVectors(a, b, k);
          p.y += Math.sin(k * Math.PI) * arc;
          obj.position.copy(p);
          if(vial || thrown) {
            obj.rotation.order='YXZ';
            obj.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
            obj.rotation.x=k*Math.PI*(vial?2:3.5);
          }
          lightSlot?.light.position.copy(p);
          if (kind === 'arrow' || kind === 'quarrel' || kind === 'held') obj.lookAt(p.clone().add(p.clone().sub(prev)));
          prev.copy(p);
          trail += dt;
          if (trail > 0.03 && this.intensity > 0.5) { trail = 0; this.spark(p, color); }
          return k < 1;
        },
        dispose: () => {
          this.group.remove(obj);
          if (!model) obj.traverse(o => { // a held one shares its mesh with the weapon in the hand
            if (o instanceof THREE.Mesh) { o.geometry.dispose(); o.material.dispose(); }
            if (o instanceof THREE.Sprite) o.material.dispose();
          });
          lightSlot?.release();
          resolve();
        },
      });
    });
  }

  /** The path of a weapon's edge, as a ribbon that fades from its tail. `edge` writes both ends in world space each frame. */
  trail(edge: (a: THREE.Vector3, b: THREE.Vector3) => boolean, seconds: number, color: number) {
    if (this.intensity < .5) return;
    // three points across (so neither border is a cut edge) and, between two frames, points along the curve the blade really drew
    const N = 44, SUB = 4, pos = new Float32Array(N * 9), rgb = new Float32Array(N * 9), idx: number[] = [], tint = new THREE.Color(color).multiplyScalar(.22 * this.intensity);
    for (let i = 0; i < N - 1; i++) for (const k of [0, 1]) { const o = i * 3 + k; idx.push(o, o + 1, o + 3, o + 1, o + 4, o + 3); }
    const geo = new THREE.BufferGeometry().setIndex(idx).setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.visible = false;
    this.group.add(mesh);
    const now = [new THREE.Vector3(), new THREE.Vector3()], was = now.map((v) => v.clone()), slope = now.map((v) => v.clone()), p = now.map((v) => v.clone());
    let t = 0, n = 0;
    const push = () => {
      pos.copyWithin(9, 0, (N - 1) * 9);
      for (let c = 0; c < 3; c++) { const a = p[0]!.getComponent(c), b = p[1]!.getComponent(c); pos[c] = a; pos[3 + c] = a + (b - a) * .72; pos[6 + c] = b; }
      n = Math.min(N, n + 1);
    };
    this.live.push({
      update: (dt) => {
        t += dt;
        if (t < seconds && edge(now[0]!, now[1]!)) {
          for (let s = n ? 1 : SUB; s <= SUB; s++) {
            const k = s / SUB;
            now.forEach((v, i) => { if (!n) { p[i]!.copy(v); return; } const step = v.clone().sub(was[i]!); if (n === 1) slope[i]!.copy(step); p[i]!.copy(was[i]!).addScaledVector(slope[i]!, k * (1 - k) * .5).addScaledVector(step, k).addScaledVector(step, -k * (1 - k) * .5); });
            push();
          }
          now.forEach((v, i) => { slope[i]!.copy(v).sub(was[i]!); was[i]!.copy(v); });
        }
        const out = t < seconds ? 1 : Math.max(0, 1 - (t - seconds) / .16);
        for (let i = 0; i < N; i++) { const k = i < n ? (1 - i / Math.max(n, 12)) ** 1.6 * out : 0, l = i < n ? k : 0; for (let c = 0; c < 3; c++) { const x = [tint.r, tint.g, tint.b][c]! * l; rgb[i * 9 + c] = 0; rgb[i * 9 + 3 + c] = x; rgb[i * 9 + 6 + c] = x * .15; } }
        // what has not been drawn yet waits, unseen, at the oldest point
        for (let i = n; i < N && n; i++) pos.copyWithin(i * 9, (n - 1) * 9, n * 9);
        geo.attributes['position']!.needsUpdate = geo.attributes['color']!.needsUpdate = true;
        mesh.visible = n > 1;
        return out > 0;
      },
      dispose: () => { mesh.removeFromParent(); geo.dispose(); mat.dispose(); },
    });
  }

  /** A little dust under a running foot. */
  puff(at: THREE.Vector3) { if (this.intensity > .5) this.spark(at, 0x4a4238); }

  private spark(at: THREE.Vector3, color: number) {
    const spr = this.sparks.pop() ?? new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    spr.material.color.setHex(color);
    spr.material.opacity = .5;
    spr.position.copy(at);
    spr.scale.set(0.22, 0.22, 1);
    this.group.add(spr);
    let t = 0;
    this.live.push({
      update: (dt) => { t += dt; spr.material.opacity = .5 * (1 - t / 0.35); spr.scale.setScalar(0.22 * (1 - t / 0.5)); return t < 0.35; },
      dispose: () => { this.group.remove(spr); if (this.sparks.length < 48) this.sparks.push(spr); else spr.material.dispose(); },
    });
  }

  /** Rising, fading text (damage numbers, "Fallo", "+3"). */
  floatText(at: THREE.Vector3, text: string, color: string, big = false) {
    const c = document.createElement('canvas');
    const font = `700 ${big ? 64 : 52}px Cinzel, Georgia, serif`;
    let g = c.getContext('2d')!;
    g.font = font;
    // canvas grows with the label so long words ("¡BLOQUEADO!") are not clipped
    c.width = Math.max(256, Math.ceil(g.measureText(text).width) + 24); c.height = 96;
    g = c.getContext('2d')!;
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = 'rgba(10,8,8,0.9)';
    g.strokeText(text, c.width / 2, 50);
    g.fillStyle = color;
    g.fillText(text, c.width / 2, 50);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.renderOrder = 20;
    const s = big ? 1.15 : 0.9;
    spr.scale.set(s * c.width / 256, s * 0.375, 1);
    if (/^[-+]\d/.test(text)) spr.center.x = .12; // a number stands beside the gem of whoever acts, not on it
    spr.position.copy(at);
    this.group.add(spr);
    let t = 0;
    const y0 = at.y;
    this.live.push({
      update: (dt) => {
        t += dt;
        spr.position.y = y0 + Math.min(1, t * 1.6) * 0.55;
        spr.material.opacity = t < 1.1 ? 1 : Math.max(0, 1 - (t - 1.1) / 0.5);
        return t < 1.6;
      },
      dispose: () => { this.group.remove(spr); tex.dispose(); spr.material.dispose(); },
    });
  }

  /** Expanding ground ring (area spells, boss slam, shields). */
  ring(at: THREE.Vector3, radius: number, color: number, dur = 0.6) {
    if (this.intensity === 0) return;
    const m = new THREE.Mesh(feather(new THREE.RingGeometry(0.72, 1, 48, 2).rotateX(-Math.PI / 2), (_, v) => v === .5 ? 1 : 0, 2, 48), new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.copy(at).setY(at.y + 0.03);
    this.group.add(m);
    let t = 0;
    this.live.push({
      update: (dt) => { t += dt; const k = t / dur; m.scale.setScalar(0.1 + k * radius); (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * .7 * Math.max(.4, this.intensity); return k < 1; },
      dispose: () => { this.group.remove(m); m.geometry.dispose(); (m.material as THREE.Material).dispose(); },
    });
  }

  /** Brief light flash (fireball, boss slam). */
  flash(at: THREE.Vector3, color: number, power = 8, dur = 0.4) {
    if (this.intensity < .5) return;
    const slot = this.acquireLight(color);
    if (!slot) return;
    slot.light.position.copy(at).setY(at.y + 0.8);
    let t = 0;
    this.live.push({
      update: (dt) => { t += dt; slot.light.intensity = power * Math.max(0, 1 - t / dur); return t < dur; },
      dispose: () => slot.release(),
    });
  }

  dispose() {
    this.live.forEach((l) => l.dispose());
    this.live = [];
    this.sparks.forEach(s => s.material.dispose());
    this.sparks = [];
    this.scene.remove(this.group);
    this.primed?.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.Material).dispose(); });
    this.primed?.removeFromParent();
  }
}
