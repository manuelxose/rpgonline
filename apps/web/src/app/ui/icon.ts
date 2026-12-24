import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SPEC_GLYPHS } from './spec-glyphs';

/** Hand-drawn 24x24 stroke icons (original). */
export const ICONS: Record<string, string> = {
  ...SPEC_GLYPHS,
  sword: 'M20 4 L20 8 L9 19 L5 15 L16 4 Z M7 13 L11 17 M4 20 L6.5 17.5',
  shield: 'M12 3 L19 6 V11 C19 16 15.5 19.5 12 21 C8.5 19.5 5 16 5 11 V6 Z',
  bash: 'M13 4 L19 6.5 V11 C19 15 16.5 18 13 19.5 C9.5 18 7 15 7 11 V6.5 Z M2 9 L4.5 10 M2 14 L4.5 13 M3 11.5 H5',
  stance: 'M12 3 L19 6 V11 C19 16 15.5 19.5 12 21 C8.5 19.5 5 16 5 11 V6 Z M12 8 V15 M8.5 11.5 H15.5',
  intercept: 'M2 12 H10 M7 9 L10 12 L7 15 M16 6 L21 8 V12 C21 15 19 17 16 18.5 C13 17 11 15 11 12 V8 Z',
  unbreakable: 'M12 3 L19 6 V11 C19 16 15.5 19.5 12 21 C8.5 19.5 5 16 5 11 V6 Z M12 7.5 L13.2 10.5 L16.2 10.7 L13.9 12.6 L14.7 15.6 L12 13.9 L9.3 15.6 L10.1 12.6 L7.8 10.7 L10.8 10.5 Z',
  bow: 'M6 3 C14 6 14 18 6 21 M6 3 V21 M6 12 H20 M17 9 L20 12 L17 15',
  double: 'M3 8 H17 M14 5 L17 8 L14 11 M3 16 H17 M14 13 L17 16 L14 19 M20 6 V18',
  disengage: 'M14 5 L7 12 L14 19 M20 5 L13 12 L20 19',
  eye: 'M2 12 C5 6 19 6 22 12 C19 18 5 18 2 12 Z M12 9.5 A2.5 2.5 0 1 0 12 14.5 A2.5 2.5 0 1 0 12 9.5 Z',
  rain: 'M6 3 V13 M3.5 10.5 L6 13 L8.5 10.5 M12 7 V17 M9.5 14.5 L12 17 L14.5 14.5 M18 3 V13 M15.5 10.5 L18 13 L20.5 10.5 M4 21 H20',
  arcane: 'M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z',
  fire: 'M12 2 C14 6 18 8 18 13.5 A6 6 0 0 1 6 13.5 C6 10.5 8 8.5 9 6.5 C9.5 9 10.5 10.5 12 10.5 C12.5 7.5 11 5 12 2 Z',
  frost: 'M12 2 V22 M3.3 7 L20.7 17 M3.3 17 L20.7 7 M9 4 L12 7 L15 4 M9 20 L12 17 L15 20',
  teleport: 'M12 3 A9 9 0 1 1 3 12 M12 7 A5 5 0 1 1 7 12 M12 11 A1 1 0 1 1 11 12',
  cataclysm: 'M12 1 L13.5 8 L19 4 L15.5 10 L23 12 L15.5 14 L19 20 L13.5 16 L12 23 L10.5 16 L5 20 L8.5 14 L1 12 L8.5 10 L5 4 L10.5 8 Z',
  hammer: 'M4 20 L12 12 M10 6 L15 2 L22 9 L18 14 Z',
  heal: 'M10 3 H14 V10 H21 V14 H14 V21 H10 V14 H3 V10 H10 Z',
  divine: 'M12 5 L18 7.5 V11.5 C18 15.5 15 18.5 12 20 C9 18.5 6 15.5 6 11.5 V7.5 Z M12 1 V3 M4 4 L5.5 5.5 M20 4 L18.5 5.5',
  purify: 'M12 3 C16 9 18 12 18 15 A6 6 0 0 1 6 15 C6 12 8 9 12 3 Z M9.5 15 A2.5 2.5 0 0 0 12 17.5',
  sun: 'M12 8 A4 4 0 1 1 11.99 8 Z M12 1.5 V4.5 M12 19.5 V22.5 M1.5 12 H4.5 M19.5 12 H22.5 M4.6 4.6 L6.7 6.7 M17.3 17.3 L19.4 19.4 M4.6 19.4 L6.7 17.3 M17.3 6.7 L19.4 4.6',
  move: 'M7 3.5 C9 3.5 10 6.5 9 9.5 C8 11.5 5 11.5 5 8.5 C5 6.5 5 3.5 7 3.5 Z M16 11 C18 11 19 14 18 17 C17 19 14 19 14 16 C14 14 14 11 16 11 Z',
  search: 'M10 4 A6 6 0 1 1 9.99 4 Z M14.5 14.5 L20 20',
  hand: 'M8 13 V5 A1.5 1.5 0 0 1 11 5 V11 M11 10 V3.5 A1.5 1.5 0 0 1 14 3.5 V11 M14 10 V5 A1.5 1.5 0 0 1 17 5 V13 C17 18 14 21 11 21 C8 21 6 19 5 16 L4 12 A1.5 1.5 0 0 1 7 11 L8 13',
  heart: 'M12 20 C5 15 3 11 3 8 A4.5 4.5 0 0 1 12 6 A4.5 4.5 0 0 1 21 8 C21 11 19 15 12 20 Z',
  bag: 'M6 8 H18 L19 21 H5 Z M9 8 V6 A3 3 0 0 1 15 6 V8',
  hourglass: 'M6 3 H18 M6 21 H18 M7 3 C7 9 12 10 12 12 C12 14 7 15 7 21 M17 3 C17 9 12 10 12 12 C12 14 17 15 17 21',
  gear: 'M12 9 A3 3 0 1 1 11.99 9 Z M12 2 V5 M12 19 V22 M2 12 H5 M19 12 H22 M4.9 4.9 L7 7 M17 17 L19.1 19.1 M4.9 19.1 L7 17 M17 7 L19.1 4.9',
  rotl: 'M4 12 A8 8 0 1 0 7 5.6 M3.5 3 V7.5 H8',
  rotr: 'M20 12 A8 8 0 1 1 17 5.6 M20.5 3 V7.5 H16',
  focus: 'M12 5 A7 7 0 1 1 11.99 5 Z M12 2 V6 M12 18 V22 M2 12 H6 M18 12 H22',
  skull: 'M12 3 C7 3 4 6.5 4 10.5 C4 13 5.5 14.5 7 15.5 V19 H17 V15.5 C18.5 14.5 20 13 20 10.5 C20 6.5 17 3 12 3 Z M9 10 A1.5 1.5 0 1 0 9 13 A1.5 1.5 0 1 0 9 10 Z M15 10 A1.5 1.5 0 1 0 15 13 A1.5 1.5 0 1 0 15 10 Z M10 19 V21 M14 19 V21',
  crown: 'M3 8 L7.5 12 L12 5 L16.5 12 L21 8 L19 18 H5 Z M5 21 H19',
  link: 'M10 14 L14 10 M8.5 11 L6 13.5 A3.5 3.5 0 0 0 11 18.5 L13.5 16 M15.5 13 L18 10.5 A3.5 3.5 0 0 0 13 5.5 L10.5 8',
  close: 'M5 5 L19 19 M19 5 L5 19',
  check: 'M4 12.5 L9.5 18 L20 6',
  door: 'M5 21 V4 C5 3 6 2 7 2 H17 C18 2 19 3 19 4 V21 M3 21 H21 M15 12 H16',
  flag: 'M5 21 V3 M5 4 H17 L15 8 L17 12 H5',
  wifi: 'M2 9 C8 3.5 16 3.5 22 9 M5.5 12.5 C9.5 9 14.5 9 18.5 12.5 M9 16 C11 14.5 13 14.5 15 16 M12 19.5 V19.6',
  book: 'M4 4 H10 C11 4 12 5 12 6 V20 C12 19 11 18 10 18 H4 Z M20 4 H14 C13 4 12 5 12 6 V20 C12 19 13 18 14 18 H20 Z',
  bug: 'M8 9 A4 4 0 0 1 16 9 V15 A4 4 0 0 1 8 15 Z M12 9 V19 M4 10 H8 M16 10 H20 M4 15 H8 M16 15 H20 M9 5 L7 3 M15 5 L17 3',
  potion: 'M10 3 H14 M10.5 3 V8 L6 15 A4.5 4.5 0 0 0 10 21 H14 A4.5 4.5 0 0 0 18 15 L13.5 8 V3 M7.5 14 H16.5',
  ring: 'M12 8 A6.5 6.5 0 1 1 11.99 8 Z M9.5 4 L12 7.5 L14.5 4 L12 2 Z',
  amulet: 'M6 3 L12 11 L18 3 M12 11 A4.5 4.5 0 1 1 11.99 11 Z',
};

/** Cards and gear of the specializations carry an emblem under their own id. */
const own = Object.fromEntries(Object.keys(SPEC_GLYPHS).map((id) => [id, id]));
export const ABILITY_ICON: Record<string, string> = {
  ...own,
  sword_strike: 'sword', shield_bash: 'bash', protective_stance: 'stance', interception: 'intercept', unbreakable: 'unbreakable',
  precise_shot: 'bow', double_shot: 'double', disengage: 'disengage', detect_trap: 'eye', rain_of_arrows: 'rain',
  arcane_bolt: 'arcane', fireball: 'fire', frost_nova: 'frost', teleport: 'teleport', arcane_cataclysm: 'cataclysm',
  sacred_strike: 'hammer', healing_light: 'heal', divine_shield: 'divine', purification: 'purify', second_dawn: 'sun',
  challenge: 'stance', ram: 'bash', last_bastion: 'unbreakable', brutal_cleave: 'sword', whirling_axe: 'unbreakable', rending_blow: 'sword', headsman_stroke: 'sword', crushing_blow: 'bash',
  pinning_arrow: 'bow', piercing_shot: 'bow', volley: 'rain', dagger_flurry: 'double', venom_blade: 'sword', throwing_knives: 'double', shadow_strike: 'disengage',
  kindle: 'fire', inferno: 'fire', pyre: 'cataclysm', frost_bolt: 'frost', ice_shard: 'frost', glacial_prison: 'frost', blizzard: 'cataclysm',
  mace_blow: 'hammer', mending_prayer: 'heal', radiant_ward: 'divine', votive_smash: 'hammer', blessing: 'sun', judgement: 'hammer', holy_fire: 'fire', martyr_hammer: 'hammer',
  storm_lash: 'arcane', crook_sweep: 'hammer', hatchet_chop: 'sword', bell_of_mercy: 'sun', open_page: 'book', vanish: 'disengage', reappear: 'eye', eye_of_storm: 'unbreakable',
  one_more_tree: 'sword', murder_of_crows: 'rain', last_stitch: 'heal', river_run: 'move', between_steps: 'teleport', two_names: 'double', hold_the_line: 'intercept', last_round: 'sun', to_the_last: 'double',
};
export const ITEM_ICON: Record<string, string> = {
  ...own,
  guard_blade:'sword', guard_shield:'shield', forest_bow:'bow', ember_staff:'arcane', dawn_scepter:'hammer', solar_relic:'sun',
ward_charm:'amulet', prayer_beads:'purify', greater_potion:'potion', clean_elixir:'purify', runed_blade:'sword', tower_shield:'shield', longshot_bow:'bow', ember_crown:'ring', vital_band:'amulet',
last_flame_hammer:'sword', anvil_chain:'shield', choir_lamp:'heal', seradyn_veil:'shield', first_ember:'fire', pocket_anvil:'shield', slag_heart:'fire', veiled_mirror:'ring', watcher_eye:'bow', ash_quill:'purify', white_ash_seed:'amulet', morvane_sickle:'sword',
  twin_axe:'sword', twin_daggers:'double', frost_rod:'frost', storm_rod:'arcane', crow_crook:'hammer', road_hatchet:'sword', light_mace:'hammer', votive_hammer:'hammer',
    healing_potion: 'potion', antidote: 'purify', iron_sword: 'sword', reinforced_shield: 'shield', enchanted_bow: 'bow', arcane_ring: 'ring', sacred_amulet: 'amulet',
};

@Component({
  selector: 'aoth-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg viewBox="0 0 24 24" [attr.width]="size()" [attr.height]="size()" aria-hidden="true" focusable="false"><path [attr.d]="d()" /></svg>`,
  host: { class: 'icon' },
})
export class IconComponent {
  readonly name = input.required<string>();
  readonly size = input<number>(20);
  readonly d = computed(() => ICONS[this.name()] ?? ICONS['arcane']);
}
