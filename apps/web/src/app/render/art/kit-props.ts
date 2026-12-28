import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { withHeightFog } from './height-fog';
import { masonSlot } from './masonry';
import { hewn } from './sculpted';
import type { MachineSpec } from './machines';

/**
 * Blender pieces placed on a cell: the decor a map lists (MapDef.decor) and the things of an encounter (encounter.ts), the
 * abbey's kit of art/scripts/rellegar_kit.py and the camp and tower furniture made before it. Adding a piece to the game, and
 * to the world creator's palette, is adding a line here.
 */
interface Piece { model: string; width?: number; scale?: number; yaw?: number; lift?: number; back?: boolean; at?: [number, number] }
export interface KitSpec { states: Record<string, Piece | null>; /** Moving parts instead of a piece to each state (machines.ts). */ machine?: MachineSpec; /** How it goes from one state to the next (props.ts); at once when absent. */ motion?: 'fall' | 'lid' | 'float' | 'heap' | 'crank'; /** Its flames under the halls, where fire is drawn as the lamps' is: x, y, z and size. */ tongues?: [number, number, number, number][]; /** What of it stops the light: half its width, half its depth, its height. */ bulk?: [number, number, number]; /** Cells to each side of its own that it covers, all round. */ cover?: number; /** Radius of a shaft of cold daylight through the broken roof. */ beam?: number; fire?: [number, number, number]; /** The fire is a big one: how much light it gives. */ blaze?: number; /** Where a cold light burns, and a warm steady one. */ rune?: [number, number, number]; /** The colour of the cold one, when it is not the runes' own; it goes out once the thing is open. */ hue?: number; warm?: [number, number, number]; ring?: number }

const one = (model: string, more: Omit<Piece, 'model'> = {}): KitSpec['states'] => ({ '': { model, ...more } });
const COFFER = { closed: { model: 'mason_coffer_closed' }, open: { model: 'mason_coffer_open' } };
const BUNDLE = { closed: { model: 'rellegar_bundle_closed' }, open: { model: 'rellegar_bundle_open' }, carried: null };

/** A load of the archive: `scorched` once fire has reached it. The nth of a pool takes the nth look when there is one (board.ts). */
const register = (n: number): KitSpec => {
  const whole = { model: `mason_register_${n}` }, burnt = { model: `mason_register_${n}_burnt` };
  return { states: { closed: whole, 'closed:scorched': burnt, 'dropped:scorched': burnt, 'carried:scorched': burnt, out: null, lost: null }, ring: 0.3 };
};

/** Scenery a map may place, in the order the world creator shows it. */
export const DECOR = {
  archive_shelf: { states: one('rellegar_shelf') },
  archive_table: { states: one('rellegar_table'), fire: [0.34, 0.66, -0.16] },
  weapon_rack: { states: one('raven_rack', { width: 0.95, back: true }) },
  armour_stand: { states: one('raven_armour', { width: 0.72, back: true }) },
  barrels: { states: one('raven_barrels', { width: 0.78, back: true }) },
  camp_tent: { states: one('forest/camp_tent') },
  camp_fire: { states: one('forest/camp_fire'), fire: [0, 0.3, 0], blaze: 3 },
  camp_bench: { states: one('forest/camp_bench', { scale: 0.8 }) },
  camp_wagon: { states: one('forest/camp_wagon', { scale: 0.8 }) },
  sunken_boat: { states: one('rellegar_boat', { yaw: 0.35, lift: 0.24 }) },
  portico: { states: one('rellegar_portico', { at: [1.5, 0.45] }) },
  rune_circle: { states: one('rellegar_rune_circle', { lift: 0.02 }), rune: [0, 0.55, 0] },
  standing_stone: { states: one('rellegar_standing_stone'), rune: [0, 0.8, 0.45] },
  rib_arch: { states: one('rellegar_rib_arch', { at: [1.5, 0] }) },
  lamp: { states: one('rellegar_lamp'), rune: [0, 1.05, 0] },
  hearth: { states: one('rellegar_hearth', { at: [0, 0.1] }), fire: [0, 0.2, -0.2] },
  window: { states: one('rellegar_window', { at: [0, 0.12] }), warm: [0, 0.9, 0.1] },
  newel: { states: one('rellegar_newel'), fire: [0, 1.0, 0] },
  // the masonry kit (art/scripts/masonry). What a wall carries is built into it by the vault look (vault.ts): here it only gives
  // its light. It takes the wall behind its cell and behind the next one to its right.
  bay_shelf: { states: { '': null }, warm: [0.5, 1.7, 0.3] },
  bay_window: { states: { '': null }, warm: [0.5, 1.5, 0.35] },
  bay_saint: { states: { '': null } },
  bay_cloth: { states: { '': null } },
  bay_arms: { states: { '': null } },
  bay_hearth: { states: { '': null }, fire: [0.5, 0.12, -0.3], blaze: 5 },
  rosette: { states: one('mason_rosette') },
  carpet: { states: one('mason_carpet') },
  armillary: { bulk: [0.32, 0.32, 1.1], states: one('mason_armillary', { scale: 1.3 }), warm: [0, 1.95, 0], blaze: 1.1 },
  study_table: { bulk: [0.55, 0.36, 0.78], states: one('mason_study_table'), fire: [0.36, 0.84, 0.2] },
  study_bench: { bulk: [0.5, 0.18, 0.42], states: one('mason_bench') },
  reading_desk: { bulk: [0.24, 0.2, 1], states: one('mason_reading_desk'), fire: [0.31, 1.35, -0.12] },
  bookcase: { bulk: [0.5, 0.25, 1.8], states: one('mason_bookcase') },
  ladder: { states: one('mason_ladder') },
  candelabrum: { states: one('mason_candelabrum'), fire: [0, 1.5, 0], blaze: 2.4 },
  fire_basket: { states: one('mason_brazier'), fire: [0, 0.86, 0], blaze: 4.5 },
  arms_rack: { bulk: [0.45, 0.2, 1.3], states: one('mason_weapon_rack') }, arms_rack_b: { states: one('mason_weapon_rack_b') },
  workbench: { bulk: [0.6, 0.34, 0.8], states: one('mason_workbench') },
  grindstone: { bulk: [0.3, 0.26, 0.7], states: one('mason_grindstone') },
  anvil: { bulk: [0.3, 0.28, 0.75], states: one('mason_anvil'), warm: [0, 1.0, 0] },
  harness: { bulk: [0.26, 0.2, 1.6], states: one('mason_harness') },
  floor_drain: { states: one('mason_floor_drain') },
  arms_spilt: { states: one('mason_arms_spilt') },
  tomes: { bulk: [0.42, 0.34, 0.3], states: one('mason_tomes') },
  crates: { bulk: [0.4, 0.36, 0.7], states: one('mason_crates') },
  barrel_group: { bulk: [0.42, 0.4, 0.75], states: one('mason_barrel_group') },
  store_shelf: { bulk: [0.5, 0.24, 1.5], states: one('mason_store_shelf') },
  rubble_heap: { states: one('mason_rubble_heap') },
  sunk_column: { bulk: [0.24, 0.24, 0.8], states: one('mason_sunk_a', { lift: -0.4 }) },
  sunk_stump: { states: one('mason_sunk_b', { lift: -0.4 }) },
  water_light: { states: one('mason_water_light'), fire: [0, 0.2, 0], blaze: 1.8 },
  sluice: { states: one('mason_sluice', { at: [0.5, 0], lift: 0.5 }) },
  chain: { states: one('mason_chain', { at: [0.5, 0] }) },
  light_shaft: { states: { '': null }, beam: 1.15 },
  // under the hill (art/scripts/masonry/crypt_kit.py). On the cell of a gate, `great_door` is its front and its leaves, with a lock
  // lit for each seal still whole (board.ts)
  great_door: { states: { '': null } },
  bay_loculi: { states: { '': null }, warm: [0.5, 1.2, 0.5] },
  bay_chains: { states: { '': null } },
  rite_altar: { bulk: [1.0, 0.36, 0.95], states: one('mason_rite_altar'), rune: [0, 1.7, 0.2], hue: 0xff2f4c, blaze: 3.2 },
  rite_ring: { states: one('mason_rite_ring'), rune: [0, 0.35, 0], hue: 0xff2f4c },
  censer: { states: one('mason_censer'), fire: [0, 0.8, 0], blaze: 1.6 },
  votives: { states: one('mason_votives'), fire: [0, 0.2, 0], blaze: 1.8 },
  ossuary: { bulk: [0.4, 0.3, 0.4], states: one('mason_ossuary') },
  crystals: { states: one('mason_crystals'), rune: [0, 0.8, 0], blaze: 4, hue: 0x58c8ff },
  dripstone: { bulk: [0.3, 0.3, 1], states: one('mason_dripstone') },
  // the crucible pact (art/scripts/masonry/crucible.py): floors laid in a circle, whose arches and railing the vault look adds, and a way out over the mist
  round_ring: { states: { '': null } }, round_pit: { states: { '': null }, cover: 2, warm: [0, 0.6, 0], blaze: 7 },
  viaduct: { states: { '': null } },
  furnace: { bulk: [0.95, 0.95, 2.6], states: { '': null }, warm: [0, 1.1, 1.2], blaze: 5, machine: { model: 'furnace', lift: 1.5, staged: true, plays: { '0': ['idle'], '1': ['active'], '2': ['overheat'], '3': ['overheat'], done: ['cool'] }, puffs: { overheat: [{ at: [0, 3.5, 0], kind: 'steam', size: 0.9, every: 1.7 }], active: [{ at: [0, 3.5, 0], kind: 'steam', size: 0.6, every: 3.4 }] } } },
  crucible: { states: { '': null }, rune: [0, 5.3, 0], hue: 0x99d8bf, warm: [0, 1.4, 0], blaze: 3.4, machine: { model: 'crucible', lift: 3, staged: true, plays: { '0': ['stable'], '1': ['active'], '2': ['warning'], '3': ['critical'], done: ['resolved'] },
    fluid: { '0': 0x7fd0b0, '1': 0xc9c46a, '2': 0xe98a3a, '3': 0xe0502e, done: 0x3f7f78 }, boil: { '0': 0.6, '1': 1.2, '2': 2.2, '3': 3.4, done: 0.2 },
    puffs: { warning: [{ at: [0.4, 2.1, 0.2], kind: 'steam', size: 0.9, every: 1.6 }], critical: [{ at: [0.3, 2.1, 0.3], kind: 'steam', size: 1.3, every: 0.8 }, { at: [-0.4, 2.0, -0.2], kind: 'fire', size: 0.8, after: 0.5, every: 2.1 }] } } },
  vat_green: { bulk: [0.4, 0.4, 2], states: one('crisol_vat_green'), rune: [0, 1.0, 0], hue: 0x7fd8a0, blaze: 1.5 }, vat_violet: { bulk: [0.4, 0.4, 2], states: one('crisol_vat_violet'), rune: [0, 0.8, 0], hue: 0xa98af0, blaze: 1.5 },
  alembic_green: { bulk: [0.5, 0.25, 0.8], states: one('crisol_alembic_green') }, alembic_violet: { bulk: [0.5, 0.25, 0.8], states: one('crisol_alembic_violet') },
  order_standard: { states: one('mason_standard') }, crane: { bulk: [0.25, 0.25, 1], states: one('mason_crane') }, floor_pipes: { states: one('mason_floor_pipes') }, coal_heap: { states: one('mason_coal_heap') },
  glass_dome: { states: one('mason_glass_dome') },
  // opened in the face of a terrace two high, or of a canal's wall, behind this cell and the next to its right (vault.ts)
  undercroft_a: { states: { '': null } }, undercroft_b: { states: { '': null } }, undercroft_c: { states: { '': null } }, weir: { states: { '': null } },
  runner: { states: { '': null } }, creeper: { states: { '': null } },
  boiler_red: { bulk: [0.95, 0.42, 1.4], states: one('crisol_boiler_red'), warm: [-0.45, 0.8, 0.7], blaze: 2.2 },
  boiler_green: { bulk: [0.95, 0.42, 1.4], states: one('crisol_boiler_green'), rune: [0.92, 1.1, 0.5], hue: 0x7fd8a0, blaze: 2.2 }, boiler_violet: { bulk: [0.95, 0.42, 1.4], states: one('crisol_boiler_violet'), rune: [0.92, 1.1, 0.5], hue: 0xa98af0, blaze: 2.4 },
  great_sphere: { bulk: [0.5, 0.5, 1.1], states: { '': null }, warm: [0, 2.3, 0], blaze: 3, machine: { model: 'sphere', plays: { '': ['turn'] } } },
  bay_banner: { states: { '': null } }, bay_pipes: { states: { '': null } }, bay_twilight: { states: { '': null } }, bay_emblem: { states: { '': null } },
  // Arrizon's archive (art/scripts/masonry/caldera.py). The columns stand in the lava as well as beside it; the chains hang over a
  // bridge two cells wide that starts past this cell and the next to its left, nine cells long
  basalt_a: { states: one('mason_basalt_a') }, basalt_b: { states: one('mason_basalt_b') }, basalt_c: { states: one('mason_basalt_c') },
  mine_rails: { states: one('mason_mine_rails') }, mine_cart: { bulk: [0.36, 0.44, 0.8], states: one('mason_mine_cart') },
  bridge_chains: { states: one('mason_bridge_chains') },
  stacks_curve: { states: one('mason_stacks_curve') }, loose_leaves: { states: one('mason_loose_leaves') },
  blood_roots: { states: one('mason_blood_roots') }, blood_roots_b: { states: one('mason_blood_roots_b') },
} satisfies Record<string, KitSpec>;

/** Encounter props by how they look (PROP_LOOKS), pillars and what a collapse leaves. The scout is a figure (board.ts). */
const THINGS = {
  cache_bundle: { states: BUNDLE, motion: 'float' }, cache_coffer: { states: COFFER, motion: 'lid' },
  /** Bait in a wreck: a bundle in somebody's cloak, and the light left on it so that it is found. */
  cache_carriage: { states: BUNDLE, rune: [0, 0.7, 0], hue: 0xc2402c }, cache_satchel: { states: one('rellegar_satchel') },
  cache_shelf: { states: one('mason_bookcase') }, cache_rack: { states: one('mason_weapon_rack', { back: true }) },
  cache_tracks: { states: one('rellegar_tracks', { lift: 0.01 }) }, cache_lectern: { states: one('rellegar_lectern'), fire: [0.3, 0.95, -0.13] },
  cache_winch: { states: one('rellegar_winch'), motion: 'crank' }, cache_charm: { states: one('raven_shrine', { width: 0.6 }) },
  // the crucible pact's machines (art/scripts/masonry/machines.py)
  cache_core: { states: { '': null }, ring: 0.3, machine: { model: 'core', plays: { closed: ['idle'], dropped: ['drop', 'idle'], carried: ['pickup', 'carry'], 'carried:stable': ['stabilize', 'carry'], out: ['deposit', 'gone'], lost: ['deposit', 'gone'] },
    fluid: { closed: 0xe9a44a, 'closed:stable': 0x7fd8b0, dropped: 0xe9a44a, 'dropped:stable': 0x7fd8b0, carried: 0xe9a44a, 'carried:stable': 0x7fd8b0 }, boil: { closed: 2.2, 'closed:stable': 0.7, dropped: 2.2, 'dropped:stable': 0.7, carried: 2.2, 'carried:stable': 0.7 } } },
  cache_still: { bulk: [0.42, 0.36, 1.5], states: { '': null }, warm: [0, 0.3, 0.5], blaze: 1.2, machine: { model: 'still', seat: [0, 0.44, 0.27], plays: { closed: ['idle'], works: ['activate', 'process', 'ready', 'idle'] }, puffs: { process: [{ at: [0, 1.6, -0.1], kind: 'steam', size: 0.45, every: 0.8 }], ready: [{ at: [-0.33, 1.3, 0], kind: 'steam', size: 0.6 }] } } },
  cache_terminal: { bulk: [0.45, 0.4, 1.2], states: { '': null }, machine: { model: 'terminal', fills: 5, seat: [0, 0.5, 0.42], plays: { closed: ['idle'], works: ['accept', 'idle'], secured: ['secured'] }, puffs: { accept: [{ at: [0, 0.75, 0.45], kind: 'steam', size: 0.6, after: 0.5 }, { at: [0.3, 1.3, -0.3], kind: 'steam', size: 0.5, after: 2.1 }] } } },
  cache_brazier: { bulk: [0.3, 0.3, 0.8], states: { closed: { model: 'mason_reading_brazier' }, open: { model: 'mason_reading_brazier_out' } }, fire: [0, 0.8, 0], tongues: [[0, 0.84, 0, 0.55]], blaze: 4.5, rune: [0, 1.2, 0], hue: 0x9c4e1c },
  cache_ark: { bulk: [0.45, 0.32, 0.6], states: one('mason_ark') }, cache_press: { bulk: [0.42, 0.3, 1], states: one('mason_copy_press') },
  cache_weight: { bulk: [0.3, 0.24, 1.6], states: { closed: { model: 'mason_weight_up' }, open: { model: 'mason_weight_down' } } },
  cache_record: register(1), cache_record_2: register(2), cache_record_3: register(3), cache_record_4: register(4), cache_record_5: register(5),
  burning: { states: one('mason_pyre'), fire: [0, 0.1, 0], tongues: [[0, 0.2, 0, 0.75], [-0.27, 0.1, 0.16, 0.45], [0.25, 0.1, -0.17, 0.52]], blaze: 4, rune: [0, 0.7, 0], hue: 0x6a300e },
  cache_panel: { bulk: [0.2, 0.2, 0.8], states: { '': null }, machine: { model: 'panel', plays: { closed: ['idle'], open: ['pull', 'spent'] } } },
  cache_lift: { states: { '': null }, machine: { model: 'lift', plays: { closed: ['locked'], open: ['low'], low: ['descend', 'low'], high: ['rise', 'high'] } } },
  cache_thermal: { bulk: [0.42, 0.36, 1.3], states: { '': null }, warm: [-0.2, 0.5, 0.5], blaze: 1.4, machine: { model: 'thermal', plays: { closed: ['ready'], resting: ['activate', 'cooldown'] }, puffs: { activate: [{ at: [-0.25, 1.9, 0], kind: 'steam', size: 1.1, after: 0.9 }, { at: [-0.25, 1.9, 0], kind: 'steam', size: 1.3, after: 1.7 }], cooldown: [{ at: [-0.25, 1.9, 0], kind: 'steam', size: 1, every: 1.3 }] } } },
  cache_cooling: { bulk: [0.42, 0.36, 1.2], states: { '': null }, rune: [0, 0.6, 0.6], hue: 0x5fe0cc, machine: { model: 'cooling', plays: { closed: ['cooldown', 'ready'], resting: ['activate', 'flow'] } } },
  cache_purge: { bulk: [0.42, 0.36, 1.3], states: { '': null }, machine: { model: 'purge', plays: { closed: ['ready'], open: ['pull', 'open', 'spent'] }, puffs: { open: [{ at: [0, 1.7, 0.2], kind: 'steam', size: 1.4 }, { at: [-0.25, 1.4, 0.2], kind: 'steam', size: 1.2, after: 0.4 }, { at: [0.25, 1.5, 0.2], kind: 'steam', size: 1.2, after: 0.8 }], spent: [{ at: [0, 1.7, 0.2], kind: 'steam', size: 0.4, every: 2.4 }] } } },
  support: { states: { whole: { model: 'rellegar_pillar_whole' }, cracked: { model: 'rellegar_pillar_cracked' }, fallen: { model: 'rellegar_pillar_fallen' } }, ring: 0.52, motion: 'fall' },
  vault_support: { bulk: [0.36, 0.36, 3.3], states: { whole: { model: 'mason_pillar_whole' }, cracked: { model: 'mason_pillar_cracked' }, fallen: { model: 'mason_pillar_fallen' } }, ring: 0.56, motion: 'fall' },
  cache_sunken: { states: { closed: { model: 'mason_flotsam' }, open: { model: 'mason_flotsam_open' } }, rune: [0, 0.35, 0], motion: 'float' },
  cache_seal: { states: { closed: { model: 'mason_seal_closed' }, open: { model: 'mason_seal_open' } }, rune: [0, 1.25, 0], hue: 0x8f78ff },
  sealed_door: { states: { '3': { model: 'mason_sealed_3' }, '2': { model: 'mason_sealed_2' }, '1': { model: 'mason_sealed_1' }, open: { model: 'mason_sealed_open' } }, rune: [0, 1.5, 0.5], hue: 0x8f78ff },
  vault_tomb: { bulk: [0.48, 0.28, 0.7], states: { closed: { model: 'mason_tomb_closed' }, open: { model: 'mason_tomb_open' } } },
  debris: { states: { '': { model: 'rellegar_debris', scale: 1.15 }, cut: null, cleared: null }, motion: 'heap' },
  vault_debris: { states: { '': { model: 'mason_rubble_heap' }, cut: null, cleared: null }, motion: 'heap' },
} satisfies Record<string, KitSpec>;

export const KIT: Record<KitKind, KitSpec> = { ...DECOR, ...THINGS };
export type DecorKind = keyof typeof DECOR;
/** Whether a piece of decor takes up a cell: its own, and those a wide one runs over. */
export function stoodOn(d: { kind: string; x: number; y: number; face: string }, x: number, y: number) {
  const round = isKit(d.kind) ? KIT[d.kind].cover : undefined;
  if (round) return Math.abs(d.x - x) <= round && Math.abs(d.y - y) <= round;
  const wide = isKit(d.kind) ? Math.floor((KIT[d.kind].bulk?.[0] ?? 0) + 0.1) : 0, side = d.face === 'E' || d.face === 'W';
  return Math.abs(d.x - x) <= (side ? 0 : wide) && Math.abs(d.y - y) <= (side ? wide : 0);
}
export type KitKind = DecorKind | keyof typeof THINGS;
export const isKit = (kind: string): kind is KitKind => kind in KIT;

export interface KitPart { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial; /** The material's name in Blender. */ slot: string }

const slots = new Map<string, THREE.MeshStandardMaterial>();
/** The materials the Blender slots stand for: painted PBR sets tinted by the baked occlusion, plain colour, or light. */
function slot(name: string): THREE.MeshStandardMaterial {
  let m = slots.get(name);
  if (m) return m;
  if (name === 'ashlar' || name === 'oak') {
    const tex = (f: string) => {
      const t = new THREE.TextureLoader().load(`/assets/textures/tower/${name}-${f}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    // the abbey's own masonry, painted for it (art/rellegar/prompts.json); its timber is the tower's
    const map = name === 'oak' ? tex('color') : new THREE.TextureLoader().load(`/assets/textures/twilight/${name}.webp`);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshStandardMaterial({ vertexColors: true, map, ...(name === 'oak' ? { normalMap: tex('normal'), roughnessMap: tex('roughness'), color: new THREE.Color(1.05, 1.25, 1.4) } : { roughness: 0.85, color: new THREE.Color(1.55, 1.65, 1.75) }) });
  } else if (name === 'foliage') {
    const [map, normalMap] = ['color', 'normal'].map((f) => { const t = new THREE.TextureLoader().load(`/assets/textures/valley/leaves-${f}.webp`); t.flipY = false; t.anisotropy = 8; return t; }) as [THREE.Texture, THREE.Texture];
    map.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap, normalScale: new THREE.Vector2(0.8, -0.8), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, color: new THREE.Color(3.4, 4.4, 5.2) }); // the leaves are photographed dark: their light is the board's
    // the normals round the crown: the back of a clump is lit like its face
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
    m.customProgramCacheKey = () => 'foliage';
  } else if (name === 'rune') m = new THREE.MeshStandardMaterial({ color: 0x0c2a30, emissive: 0x3fd8ff, emissiveIntensity: 1.5 });
  else if (name === 'glow') m = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa040, emissiveIntensity: 2 });
  else m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  slots.set(name, withHeightFog(m));
  return m;
}

/** Texture coordinates by box projection, a tile per 2 cells: the pieces carry none. */
function boxUv(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / 2; uv[i * 2 + 1] = v / 2;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const library = new Map<string, Promise<KitPart[]>>();
/** A model's parts in cells, shared by every board like the other props' geometry (props.ts keeps its own for good too). */
export function loadKit(model: string): Promise<KitPart[]> {
  let ready = library.get(model);
  if (!ready) library.set(model, ready = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/assets/models/environment/${model}.glb`).then(({ scene }) => {
    scene.updateMatrixWorld(true);
    const ours = model.startsWith('rellegar_'), mason = /^(mason|crisol)_/.test(model), parts: KitPart[] = [];
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const src = o.geometry as THREE.BufferGeometry, g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(src.attributes)) { // quantized in the file; world units need floats
        const out = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
        if (o instanceof THREE.SkinnedMesh && name === 'position') for (let i = 0, v = new THREE.Vector3(); i < a.count; i++) o.getVertexPosition(i, v).toArray(out, i * 3); // a machine standing still: its bones hold its measures
        g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
      }
      g.setIndex(src.index);
      g.applyMatrix4(o.matrixWorld);
      const own = o.material as THREE.MeshStandardMaterial;
      if (/^((caldera|saradyn)_|wreckage$)/.test(model)) { parts.push({ geometry: g, material: hewn(own.name.replace(/[@^~]/, '')), slot: own.name }); return; }
      if (mason) { parts.push({ geometry: g, material: masonSlot(own.name), slot: own.name }); return; }
      if (!ours) own.flatShading = !own.map; else if (own.name !== 'foliage') boxUv(g);
      parts.push({ geometry: g, material: ours ? slot(own.name) : withHeightFog(own), slot: own.name });
    });
    if (model.startsWith('raven_')) { // the tower's furniture comes at any size: one cell wide, centred on its feet
      const box = new THREE.Box3();
      for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!); }
      const c = box.getCenter(new THREE.Vector3()), k = 1 / (box.max.x - box.min.x);
      for (const p of parts) { p.geometry.translate(-c.x, -box.min.y, -c.z); p.geometry.scale(k, k, k); }
    }
    return parts;
  }));
  ready.catch(() => library.delete(model)); // a failed download is asked for again
  return ready;
}

/** A piece's meshes, there as soon as its file is. */
export function kitPiece(piece: Piece): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = piece.yaw ?? 0;
  g.position.set(piece.at?.[0] ?? 0, piece.lift ?? 0, piece.at?.[1] ?? 0);
  g.scale.setScalar(piece.width ?? piece.scale ?? 1);
  loadKit(piece.model).then((parts) => {
    for (const p of parts) {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.castShadow = m.receiveShadow = true;
      m.raycast = () => {};
      g.add(m);
    }
    if (piece.back) { // pushed against what stands behind it
      const box = new THREE.Box3().setFromObject(g, true).getSize(new THREE.Vector3());
      g.position.z = -Math.max(0, 0.47 - Math.min(box.x, box.z) / 2);
    }
  }).catch((e) => console.error('[kit]', piece.model, e));
  return g;
}
