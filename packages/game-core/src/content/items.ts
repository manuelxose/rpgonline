import type { DieType, EquipSlot, GameState, HeroProgress, StatusId } from '../types';
import { ROSTER, UNIT_DEFS, type Attribute, type HeroId } from './units';
import { CLASSES, SPEC_OF } from './classes';
import { CATALOG_ITEMS, stateOf, type Role } from './catalog';
import type { Effect } from './effects';

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: 'consumable' | 'equipment';
  rarity: 'common' | 'uncommon' | 'rare' | 'relic';
  slot?: EquipSlot;
  /** Hands it takes (REGLAMENTO §10): two at most, so a two-handed weapon and something in the other hand never go together. */
  hands?: 1 | 2;
  /** Class gear references an existing skill instead of granting a second attack or bonus. */
  classSkill?: string;
  /** Equipment modifiers. */
  mods?: { meleeDice?: number; rangedDice?: number; magicDice?: number; defenseDice?: number; maxHp?: number; range?: number; healBonus?: number; speed?: number; stamina?: number };
  /** Dice it adds to the defence roll, besides the ash ones of `mods`. */
  defense?: DieType[];
  /** Conditions its bearer never takes. */
  resist?: StatusId[];
  /** Attributes its bearer needs, as printed on the hero's card. */
  needs?: Partial<Record<Attribute, number>>;
  /** What it does beyond flat modifiers (effects.ts), run by gear.ts. */
  fx?: Effect[];
  /** Catalogue data (catalog.ts): what the card is, who it suits and the line under its rules. */
  family?: string;
  theme?: string;
  roles?: Role[];
  act?: 1 | 2;
  flavor?: string;
  /** Copies in the act's market deck; 1 when absent. */
  stock?: number;
  /** Consumable effect. */
  use?: { heal?: number; cleanse?: boolean; /** Not spent: handed to an adjacent hero. */ pass?: boolean };
  /** Gold the card is worth when found as loot (REGLAMENTO §12, §20.4.1). */
  gold?: number;
  /** Market: the act whose deck holds it and its price (REGLAMENTO §20.4.5). */
  market?: 1 | 2;
  price?: number;
  /** Illustration of another card or item, for gear without a painting of its own. */
  art?: string;
  /** The heroes' face of a relic (REGLAMENTO §20.5): never bought or sold. */
  relic?: boolean;
  /** An encounter's prize (encounter.ts): it falls where its bearer falls, and stays behind when the mission ends. */
  quest?: boolean;
  /** Its own piece, held up when it is found: glow colour and tilt towards the camera. Without one, its own painting is (never a borrowed `art`). */
  model?: { id: string; hue: number; tilt?: number };
}

export const ITEMS: Record<string, ItemDef> = {
  guard_blade: {id:'guard_blade', hands:1, name:'Espada del Umbral', description:'Tajo de espada. Marfil + 2 carmesí contra un enemigo adyacente.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'sword_strike'},
  guard_shield: {id:'guard_shield', hands:1, name:'Escudo del centinela', description:'Golpe de escudo. Empuja y aturde si causa daño.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'shield_bash'},
  forest_bow: {id:'forest_bow', hands:2, name:'Arco de Velmorra', description:'Disparo preciso. Marfil + 2 ámbar, hasta 7 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'precise_shot'},
  ember_staff: {id:'ember_staff', hands:2, name:'Báculo de las Brasas', description:'Proyectil arcano. Marfil + 1 carmesí + 1 ámbar, hasta 6 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'arcane_bolt'},
  dawn_scepter: {id:'dawn_scepter', hands:1, name:'Maza del Alba', description:'Golpe sagrado. Ataque adyacente con marfil + 1 carmesí.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'sacred_strike'},
  solar_relic: {id:'solar_relic', hands:1, name:'Escudo solar', description:'Luz sanadora. Cura a un aliado o a la propia portadora a 4 casillas.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'healing_light'},
  twin_axe: {id:'twin_axe', hands:2, name:'Hacha de doble filo', description:'A dos manos. Tajo brutal: marfil + 1 carmesí + 1 ámbar.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'brutal_cleave'},
  twin_daggers: {id:'twin_daggers', hands:2, name:'Dagas gemelas', description:'Ráfaga de dagas: dos ataques de marfil + 1 ámbar.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'dagger_flurry'},
  frost_rod: {id:'frost_rod', hands:2, name:'Vara de escarcha', description:'A dos manos. Saeta de escarcha: marfil + 1 ámbar; ✦: Inmovilizado.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'frost_bolt'},
  light_mace: {id:'light_mace', hands:1, name:'Maza ligera', description:'Mazazo: marfil + 1 carmesí cuerpo a cuerpo.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'mace_blow'},
  votive_hammer: {id:'votive_hammer', hands:2, name:'Martillo votivo', description:'A dos manos. Martillazo votivo: marfil + 2 carmesí.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'votive_smash'},
  storm_rod: {id:'storm_rod', hands:2, name:'Vara de tormenta', description:'A dos manos. Latigazo de tormenta: marfil + 2 ámbar; ✦: Perforante 2.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'storm_lash'},
  crow_crook: {id:'crow_crook', hands:2, name:'Cayado de los cuervos', description:'A dos manos. Golpe de cayado: marfil + 1 carmesí; ✦: Debilitado.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'crook_sweep'},
  road_hatchet: {id:'road_hatchet', hands:1, name:'Hachuela del camino', description:'Tajo de hachuela: marfil + 2 ámbar cuerpo a cuerpo. Perforante 1.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'hatchet_chop'},
  tide_ink: {id:'tide_ink', name:'Tinta de marea', description:'Tatuaje. Latigazo de marea: marfil + 1 carmesí + 1 ámbar, hasta 5 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'tide_lash', art:'arcane_bolt'},
  dragon_ink: {id:'dragon_ink', name:'Tinta del dragón', description:'Tatuaje. Garras de tinta: marfil + 1 carmesí + 1 ámbar cuerpo a cuerpo.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'ink_claws', art:'unbreakable'},
  watch_saber: {id:'watch_saber', hands:1, name:'Sable de la Guardia', description:'A una mano. Corte de sable: marfil + 1 carmesí + 1 ámbar; ✦: Perforante 2.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'saber_cut', art:'watch_saber'},
  watch_dirk: {id:'watch_dirk', hands:1, name:'Hoja corta de la Guardia', description:'A una mano, en la otra mano. Estocada corta: marfil + 1 carmesí, Perforante 2. Ataca por su cuenta: nunca suma sus dados a los del sable.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'dirk_lunge', art:'watch_dirk'},
  // keepsakes of a specialization: each one shows its initial card, which its owner knows anyway
  ash_reliquary: {id:'ash_reliquary', name:'Relicario de ceniza', description:'Guarda los vestigios. Muestra Recoger vestigios.', kind:'equipment', rarity:'common', slot:'trinket', classSkill:'gather_vestiges', art:'ash_reliquary'},
  veil_orrery: {id:'veil_orrery', name:'Orbe del Velo', description:'Anillos que señalan dónde cede el espacio. Muestra Punto de anclaje.', kind:'equipment', rarity:'common', slot:'trinket', classSkill:'anchor_point', art:'veil_orrery'},
  smoke_glass: {id:'smoke_glass', name:'Cristal de humo', description:'Dentro no deja de anochecer. Muestra Huella velada.', kind:'equipment', rarity:'common', slot:'trinket', classSkill:'veiled_trail', art:'smoke_glass'},
  vein_tools: {id:'vein_tools', name:'Herramientas de veta', description:'Ganzúas, cuñas y un muelle de trampa. Muestra Manos rápidas.', kind:'equipment', rarity:'common', slot:'trinket', classSkill:'quick_hands', art:'vein_tools'},
  stone_reliquary: {id:'stone_reliquary', name:'Relicario de piedra', description:'Una brasa que no quema la mano. Muestra Señal del rescoldo.', kind:'equipment', rarity:'common', slot:'trinket', classSkill:'ember_signal', art:'stone_reliquary'},
  brass_lamp: {id:'brass_lamp', name:'Lámpara de latón', description:'La llama se inclina hacia los heridos. Muestra Luz de refugio.', kind:'equipment', rarity:'common', slot:'trinket', classSkill:'shelter_light', art:'brass_lamp'},
  echo_psaltery: {id:'echo_psaltery', hands:1, name:'Salterio del eco', description:'A una mano. Diez cuerdas y una campana rota. Muestra Compás de marcha.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'marching_beat', art:'echo_psaltery'},
  healing_potion: { id: 'healing_potion', rarity: 'common', name: 'Poción curativa', description: 'Restaura 5 de vida a ti o a un aliado adyacente.', kind: 'consumable', use: { heal: 5 }, gold: 25, market: 1, price: 50, family: 'potion', theme: 'light', roles: ['warrior', 'scout', 'mage', 'healer'], act: 1 },
  water_skin: { id: 'water_skin', rarity: 'common', name: 'Odre de agua', description: 'Apaga Ardiendo (y quita Envenenado y Debilitado) y cura 2.', kind: 'consumable', use: { heal: 2, cleanse: true }, gold: 10 },
  antidote: { id: 'antidote', rarity: 'common', name: 'Antídoto', description: 'Elimina Envenenado, Ardiendo y Debilitado y cura 1.', kind: 'consumable', use: { heal: 1, cleanse: true }, gold: 25, market: 1, price: 50, family: 'potion', theme: 'marsh', roles: ['healer', 'scout'], act: 1 },
  iron_sword: { id: 'iron_sword', hands: 1, rarity: 'uncommon', name: 'Espada de hierro', description: '+1 dado carmesí en ataques cuerpo a cuerpo.', kind: 'equipment', slot: 'weapon', mods: { meleeDice: 1 }, gold: 50, market: 1, price: 150, family: 'longsword', theme: 'forge', roles: ['warrior'], act: 1 },
  reinforced_shield: { id: 'reinforced_shield', hands: 1, rarity: 'uncommon', name: 'Escudo reforzado', description: '+1 dado de defensa de ceniza.', kind: 'equipment', slot: 'offhand', mods: { defenseDice: 1 }, gold: 50, market: 1, price: 150, family: 'shield', theme: 'forge', roles: ['warrior', 'healer'], act: 1 },
  enchanted_bow: { id: 'enchanted_bow', hands: 2, rarity: 'rare', name: 'Arco encantado', description: '+1 dado ámbar y +1 de alcance en ataques a distancia.', kind: 'equipment', slot: 'weapon', mods: { rangedDice: 1, range: 1 }, gold: 75, market: 1, price: 200, family: 'longbow', theme: 'root', roles: ['scout'], act: 1 },
  arcane_ring: { id: 'arcane_ring', rarity: 'rare', name: 'Anillo arcano', description: '+1 dado carmesí en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 1 }, gold: 75, market: 1, price: 200, family: 'ring', theme: 'crystal', roles: ['mage'], act: 1 },
  ward_charm: { id: 'ward_charm', rarity: 'uncommon', name: 'Amuleto de guarda', description: '+2 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2 }, gold: 50, market: 1, price: 125, family: 'talisman', theme: 'light', roles: ['warrior', 'scout', 'mage', 'healer'], act: 1 },
  vault_ember: { id: 'vault_ember', rarity: 'common', name: 'El Ascua', description: 'Quien la lleva sufre 1 de fatiga al empezar su turno. Sácala por una salida.', kind: 'consumable', art: 'second_dawn' },
  vein_map: { id: 'vein_map', rarity: 'common', name: 'Plano de vetas', description: 'El mapa de las galerías de Tavia. Sácalo por la salida.', kind: 'consumable', art: 'purification' },
  ward_token: { id: 'ward_token', rarity: 'common', name: 'Escoltado', description: 'Va contigo: -1 a tu Velocidad. Pásalo a un héroe adyacente (1 acción). Si acabas el turno junto a heridos, recoges al que elijas.', kind: 'consumable', use: { pass: true }, art: 'healing_potion' },
  bronze_key: { id: 'bronze_key', rarity: 'common', name: 'Llave de bronce', description: 'Abre la puerta bajo el pórtico. Tiene grabado un ojo cerrado. Si su portador cae, la llave cae con él.', kind: 'consumable', quest: true, model: { id: 'mason_key', hue: 0xffc46a } },
  sleepers_register: { id: 'sleepers_register', rarity: 'common', name: 'Registro de los Dormidos', description: 'Trescientos nombres y una sola letra. Sácalo de los archivos. Si su portador cae, el libro cae con él.', kind: 'consumable', quest: true, art: 'purification', model: { id: 'mason_register', hue: 0xffd9a0, tilt: 1.13 } },
  sunk_lantern: { id: 'sunk_lantern', rarity: 'common', name: 'Farol de la abadía', description: 'Los monjes lo hundieron encendido. Llévalo encima al terminar o se lo quedará la Hueca. Si su portador cae, el farol cae con él.', kind: 'consumable', quest: true, art: 'second_dawn', model: { id: 'mason_lantern', hue: 0xffb45e } },
  lamp_oil: { id: 'lamp_oil', rarity: 'common', name: 'Odre de aceite', description: 'Viértelo en la gran linterna, junto a Ennis (1 acción).', kind: 'consumable', art: 'healing_potion' },
  powder_charge: { id: 'powder_charge', rarity: 'common', name: 'Carga de pólvora', description: 'Colócala sobre una runa de la veta madre (1 acción).', kind: 'consumable', art: 'healing_potion' },
  passage_seal: { id: 'passage_seal', rarity: 'common', name: 'Sello de paso', description: 'Sales por una salida sin gastar movimiento.', kind: 'consumable', art: 'purification' },
  oil_flask: { id: 'oil_flask', rarity: 'common', name: 'Odre de aceite', description: 'Tu siguiente ataque contra una raíz hace +2 de daño. Se gasta solo.', kind: 'consumable' },
  prayer_beads: { id: 'prayer_beads', rarity: 'uncommon', name: 'Cuentas de oración', description: '+1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { healBonus: 1 }, gold: 50, market: 1, price: 125, family: 'talisman', theme: 'light', roles: ['healer'], act: 1 },
  sacred_amulet: { id: 'sacred_amulet', rarity: 'rare', name: 'Amuleto sagrado', description: '+2 de vida máxima y +1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2, healBonus: 1 }, gold: 100, market: 2, price: 250, family: 'pendant', theme: 'light', roles: ['healer'], act: 2 },
  greater_potion: { id: 'greater_potion', rarity: 'uncommon', name: 'Poción mayor', description: 'Restaura 8 de vida a ti o a un aliado adyacente.', kind: 'consumable', use: { heal: 8 }, gold: 50, market: 2, price: 100, family: 'potion', theme: 'light', roles: ['warrior', 'scout', 'mage', 'healer'], act: 2 },
  clean_elixir: { id: 'clean_elixir', rarity: 'uncommon', name: 'Elixir limpio', description: 'Elimina Envenenado, Ardiendo y Debilitado y cura 3.', kind: 'consumable', use: { heal: 3, cleanse: true }, gold: 50, market: 2, price: 100, family: 'potion', theme: 'marsh', roles: ['healer', 'scout'], act: 2 },
  runed_blade: { id: 'runed_blade', hands: 1, rarity: 'rare', name: 'Hoja rúnica', description: '+2 dados carmesí en ataques cuerpo a cuerpo.', kind: 'equipment', slot: 'weapon', mods: { meleeDice: 2 }, gold: 100, market: 2, price: 350, family: 'longsword', theme: 'crystal', roles: ['warrior'], act: 2 },
  tower_shield: { id: 'tower_shield', hands: 1, rarity: 'rare', name: 'Escudo de torre', description: '+2 dados de defensa de ceniza.', kind: 'equipment', slot: 'offhand', mods: { defenseDice: 2 }, gold: 100, market: 2, price: 350, family: 'shield', theme: 'forge', roles: ['warrior', 'healer'], act: 2 },
  longshot_bow: { id: 'longshot_bow', hands: 2, rarity: 'rare', name: 'Arco de largo tiro', description: '+1 dado ámbar y +3 de alcance en ataques a distancia.', kind: 'equipment', slot: 'weapon', mods: { rangedDice: 1, range: 3 }, gold: 100, market: 2, price: 300, family: 'longbow', theme: 'root', roles: ['scout'], act: 2 },
  ember_crown: { id: 'ember_crown', rarity: 'rare', name: 'Diadema de brasas', description: '+2 dados carmesí en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 2 }, gold: 100, market: 2, price: 350, family: 'helm', theme: 'fire', roles: ['mage'], act: 2 },
  vital_band: { id: 'vital_band', rarity: 'rare', name: 'Brazal vital', description: '+4 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 4 }, gold: 100, market: 2, price: 300, family: 'bracer', theme: 'light', roles: ['warrior', 'scout'], act: 2 },
  // the shop, the chests and the relics' heroic face come from catalog/*.json
  ...CATALOG_ITEMS,
};
/** Pieces a mission hands out and takes back: they never leave its board. */
export const MISSION_ONLY: readonly string[] = ['ward_token', 'vault_ember', 'vein_map', 'lamp_oil', 'powder_charge', ...Object.values(ITEMS).filter((i) => i.quest).map((i) => i.id)];

/** Market deck of an act (REGLAMENTO §20.4.5). */
/** The act's market deck, copy by copy; nothing still a draft gets in. `stock`: copies a campaign wants instead of the usual ones, 0 to leave a card out. */
export const marketDeck = (act: 1 | 2, stock: Record<string, number> = {}): string[] =>
  Object.values(ITEMS).filter((i) => i.market === act && stateOf(i.id) !== 'DRAFT').flatMap((i) => Array<string>(stock[i.id] ?? i.stock ?? 1).fill(i.id));
/** Resale: half the price, rounded down to a multiple of 25; starting class gear sells for 25 (REGLAMENTO §20.4.5). */
export const resaleOf = (id: string): number => (ITEMS[id]?.classSkill ? 25 : Math.floor((ITEMS[id]?.price ?? ITEMS[id]?.gold ?? 0) / 50) * 25);

/** Gear each hero brings to its own specialization, and to every game outside the campaign. */
const KITS: Record<HeroId, {gear:string[]; supply:string}> = {
  kael: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
  sylra: {gear:['forest_bow'], supply:'antidote'},
  eldric: {gear:['ember_staff'], supply:'healing_potion'},
  maelis: {gear:['dawn_scepter','solar_relic','brass_lamp'], supply:'healing_potion'},
  orsen: {gear:['light_mace','echo_psaltery'], supply:'healing_potion'},
  ismere: {gear:['ember_staff','veil_orrery'], supply:'healing_potion'},
  nilo: {gear:['twin_daggers','vein_tools'], supply:'antidote'},
  vesna: {gear:['storm_rod','veil_orrery'], supply:'healing_potion'},
  torvald: {gear:['twin_axe'], supply:'healing_potion'},
  runa: {gear:['crow_crook','stone_reliquary'], supply:'healing_potion'},
  aldous: {gear:['votive_hammer','brass_lamp'], supply:'healing_potion'},
  liss: {gear:['forest_bow'], supply:'antidote'},
  kerra: {gear:['road_hatchet','smoke_glass'], supply:'antidote'},
  sabeth: {gear:['frost_rod','ash_reliquary'], supply:'healing_potion'},
  ingrith: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
  jarek: {gear:['watch_saber','watch_dirk'], supply:'healing_potion'},
  dorrin: {gear:['votive_hammer'], supply:'healing_potion'},
  silvia: {gear:['tide_ink'], supply:'healing_potion'},
  inigo: {gear:['twin_axe'], supply:'healing_potion'},
  manveth: {gear:['twin_daggers'], supply:'antidote'},
  martino: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
};

type Loadout = Pick<HeroProgress,'equipment'|'inventory'> & {cls?:string};

/** Starting gear of a class; the hero's own kit in its own specialization and outside class campaigns. */
export const gearOf = (hero:HeroId, cls?:string): string[] => (cls && cls !== SPEC_OF[hero] ? CLASSES[cls]?.gear : undefined) ?? KITS[hero].gear;

/** Would these two slots ask for more than two hands together? */
export const handsClash = (equipment:HeroProgress['equipment']): boolean =>
  (ITEMS[equipment.weapon ?? '']?.hands ?? 0) + (ITEMS[equipment.offhand ?? '']?.hands ?? 0) > 2;

/** Where an item goes: an accessory takes the free place of the two, or the one asked for. */
export function slotFor(equipment:HeroProgress['equipment'], id:string, slot?:EquipSlot): EquipSlot {
  const own = ITEMS[id].slot!;
  if (own !== 'trinket') return own;
  if (slot === 'trinket' || slot === 'trinket2') return slot;
  return equipment.trinket && !equipment.trinket2 ? 'trinket2' : 'trinket';
}

/** Why a hero cannot wear an item: attributes short of what it asks for, or a second copy of what they already wear. */
export function wearBlock(hero:string, equipment:HeroProgress['equipment'], id:string): { attribute: Attribute; need: number; has: number } | 'twice' | undefined {
  for (const [k, need] of Object.entries(ITEMS[id]?.needs ?? {}) as [Attribute, number][]) {
    const has = UNIT_DEFS[hero]?.attributes?.[k] ?? 0;
    if (has < need) return { attribute: k, need, has };
  }
  return Object.values(equipment).includes(id) ? 'twice' : undefined;
}

/** Puts an item from the pack on and what it replaces back in; anything the hands no longer reach goes to the pack as well. */
export function wear(l:Pick<HeroProgress,'equipment'|'inventory'>, id:string, into?:EquipSlot): void {
  const slot = slotFor(l.equipment, id, into), i = l.inventory.indexOf(id), before = l.equipment[slot];
  if (i >= 0) l.inventory.splice(i, 1);
  if (before) l.inventory.push(before);
  l.equipment[slot] = id;
  const other = slot === 'weapon' ? 'offhand' : 'weapon';
  if (handsClash(l.equipment)) { l.inventory.push(l.equipment[other]!); delete l.equipment[other]; }
}

function fillClassGear(hero:HeroId, loadout:Loadout, sold:string[] = []) {
  for (const id of gearOf(hero, loadout.cls)) {
    if (sold.includes(id)) continue;
    const slot = ITEMS[id].slot!;
    if (Object.values(loadout.equipment).includes(id) || loadout.inventory.includes(id)) continue;
    if (loadout.equipment[slot] || handsClash({...loadout.equipment, [slot]:id})) loadout.inventory.push(id);
    else loadout.equipment[slot]=id;
  }
}

export function startingLoadout(hero:HeroId, cls?:string): Loadout {
  const loadout: Loadout = {equipment:{}, inventory:[KITS[hero].supply], cls};
  fillClassGear(hero,loadout);
  delete loadout.cls;
  return loadout;
}

/** Backfill missing permanent cards on old saves, never refill a spent consumable nor what the hero sold. */
export function restoreClassGear(state:GameState, sold:Record<string,string[]> = {}) {
  for (const id of ROSTER) if (state.units[id]) fillClassGear(id,state.units[id],sold[id]);
}

/** Barrel loot table: deterministic roll picks one entry (null = nothing). */
export const BARREL_LOOT: (string | null)[] = ['healing_potion', 'antidote', null, 'healing_potion', null, 'antidote'];
