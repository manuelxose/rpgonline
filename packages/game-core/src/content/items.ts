import type { EquipSlot, GameState, HeroProgress } from '../types';
import { ROSTER, type HeroId } from './units';
import { CLASSES } from './classes';

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: 'consumable' | 'equipment';
  rarity: 'common' | 'uncommon' | 'rare' | 'relic';
  slot?: EquipSlot;
  /** Class gear references an existing skill instead of granting a second attack or bonus. */
  classSkill?: string;
  /** Equipment modifiers. */
  mods?: { meleeDice?: number; rangedDice?: number; magicDice?: number; defenseDice?: number; maxHp?: number; range?: number; healBonus?: number };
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
  guard_blade: {id:'guard_blade', name:'Espada del Umbral', description:'Tajo de espada. Marfil + 2 carmesí contra un enemigo adyacente.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'sword_strike'},
  guard_shield: {id:'guard_shield', name:'Escudo del centinela', description:'Golpe de escudo. Empuja y aturde si causa daño.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'shield_bash'},
  forest_bow: {id:'forest_bow', name:'Arco de Velmorra', description:'Disparo preciso. Marfil + 2 ámbar, hasta 7 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'precise_shot'},
  ember_staff: {id:'ember_staff', name:'Báculo de las Brasas', description:'Proyectil arcano. Marfil + 1 carmesí + 1 ámbar, hasta 6 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'arcane_bolt'},
  dawn_scepter: {id:'dawn_scepter', name:'Maza del Alba', description:'Golpe sagrado. Ataque adyacente con marfil + 1 carmesí.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'sacred_strike'},
  solar_relic: {id:'solar_relic', name:'Escudo solar', description:'Luz sanadora. Cura a un aliado o a la propia portadora a 4 casillas.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'healing_light'},
  twin_axe: {id:'twin_axe', name:'Hacha de doble filo', description:'A dos manos. Tajo brutal: marfil + 1 carmesí + 1 ámbar.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'brutal_cleave'},
  twin_daggers: {id:'twin_daggers', name:'Dagas gemelas', description:'Ráfaga de dagas: dos ataques de marfil + 1 ámbar.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'dagger_flurry'},
  frost_rod: {id:'frost_rod', name:'Vara de escarcha', description:'A dos manos. Saeta de escarcha: marfil + 1 ámbar; ✦: Inmovilizado.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'frost_bolt'},
  light_mace: {id:'light_mace', name:'Maza ligera', description:'Mazazo: marfil + 1 carmesí cuerpo a cuerpo.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'mace_blow'},
  votive_hammer: {id:'votive_hammer', name:'Martillo votivo', description:'A dos manos. Martillazo votivo: marfil + 2 carmesí.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'votive_smash'},
  storm_rod: {id:'storm_rod', name:'Vara de tormenta', description:'A dos manos. Latigazo de tormenta: marfil + 2 ámbar; ✦: Perforante 2.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'storm_lash'},
  crow_crook: {id:'crow_crook', name:'Cayado de los cuervos', description:'A dos manos. Golpe de cayado: marfil + 1 carmesí; ✦: Debilitado.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'crook_sweep'},
  road_hatchet: {id:'road_hatchet', name:'Hachuela del camino', description:'Tajo de hachuela: marfil + 2 ámbar cuerpo a cuerpo. Perforante 1.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'hatchet_chop'},
  tide_ink: {id:'tide_ink', name:'Tinta de marea', description:'Tatuaje. Latigazo de marea: marfil + 1 carmesí + 1 ámbar, hasta 5 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'tide_lash', art:'arcane_bolt'},
  dragon_ink: {id:'dragon_ink', name:'Tinta del dragón', description:'Tatuaje. Garras de tinta: marfil + 1 carmesí + 1 ámbar cuerpo a cuerpo.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'ink_claws', art:'unbreakable'},
  healing_potion: { id: 'healing_potion', rarity: 'common', name: 'Poción curativa', description: 'Restaura 5 de vida a ti o a un aliado adyacente.', kind: 'consumable', use: { heal: 5 }, gold: 25, market: 1, price: 50 },
  water_skin: { id: 'water_skin', rarity: 'common', name: 'Odre de agua', description: 'Apaga Ardiendo (y quita Envenenado y Debilitado) y cura 2.', kind: 'consumable', use: { heal: 2, cleanse: true }, gold: 10 },
  antidote: { id: 'antidote', rarity: 'common', name: 'Antídoto', description: 'Elimina Envenenado, Ardiendo y Debilitado y cura 1.', kind: 'consumable', use: { heal: 1, cleanse: true }, gold: 25, market: 1, price: 50 },
  iron_sword: { id: 'iron_sword', rarity: 'uncommon', name: 'Espada de hierro', description: '+1 dado carmesí en ataques cuerpo a cuerpo.', kind: 'equipment', slot: 'weapon', mods: { meleeDice: 1 }, gold: 50, market: 1, price: 150 },
  reinforced_shield: { id: 'reinforced_shield', rarity: 'uncommon', name: 'Escudo reforzado', description: '+1 dado de defensa de ceniza.', kind: 'equipment', slot: 'offhand', mods: { defenseDice: 1 }, gold: 50, market: 1, price: 150 },
  enchanted_bow: { id: 'enchanted_bow', rarity: 'rare', name: 'Arco encantado', description: '+1 dado ámbar y +1 de alcance en ataques a distancia.', kind: 'equipment', slot: 'weapon', mods: { rangedDice: 1, range: 1 }, gold: 75, market: 1, price: 200 },
  arcane_ring: { id: 'arcane_ring', rarity: 'rare', name: 'Anillo arcano', description: '+1 dado carmesí en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 1 }, gold: 75, market: 1, price: 200 },
  ward_charm: { id: 'ward_charm', rarity: 'uncommon', name: 'Amuleto de guarda', description: '+2 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2 }, gold: 50, market: 1, price: 125, art: 'sacred_amulet' },
  vault_ember: { id: 'vault_ember', rarity: 'common', name: 'El Ascua', description: 'Quien la lleva sufre 1 de fatiga al empezar su turno. Sácala por una salida.', kind: 'consumable', art: 'second_dawn' },
  vein_map: { id: 'vein_map', rarity: 'common', name: 'Plano de vetas', description: 'El mapa de las galerías de Tavia. Sácalo por la salida.', kind: 'consumable', art: 'purification' },
  ward_token: { id: 'ward_token', rarity: 'common', name: 'Escoltado', description: 'Va contigo: -1 a tu Velocidad. Pásalo a un héroe adyacente (1 acción). Si acabas el turno junto a heridos, recoges al que elijas.', kind: 'consumable', use: { pass: true }, art: 'healing_potion' },
  bronze_key: { id: 'bronze_key', rarity: 'common', name: 'Llave de bronce', description: 'Abre la puerta bajo el pórtico. Tiene grabado un ojo cerrado. Si su portador cae, la llave cae con él.', kind: 'consumable', quest: true, model: { id: 'mason_key', hue: 0xffc46a } },
  sleepers_register: { id: 'sleepers_register', rarity: 'common', name: 'Registro de los Dormidos', description: 'Trescientos nombres y una sola letra. Sácalo de los archivos. Si su portador cae, el libro cae con él.', kind: 'consumable', quest: true, art: 'purification', model: { id: 'mason_register', hue: 0xffd9a0, tilt: 1.13 } },
  sunk_lantern: { id: 'sunk_lantern', rarity: 'common', name: 'Farol de la abadía', description: 'Los monjes lo hundieron encendido. Llévalo encima al terminar o se lo quedará la Hueca. Si su portador cae, el farol cae con él.', kind: 'consumable', quest: true, art: 'second_dawn', model: { id: 'mason_lantern', hue: 0xffb45e } },
  lamp_oil: { id: 'lamp_oil', rarity: 'common', name: 'Odre de aceite', description: 'Viértelo en la gran linterna, junto a Ennis (1 acción).', kind: 'consumable', art: 'healing_potion' },
  powder_charge: { id: 'powder_charge', rarity: 'common', name: 'Carga de pólvora', description: 'Colócala sobre una runa de la veta madre (1 acción).', kind: 'consumable', art: 'healing_potion' },
  passage_seal: { id: 'passage_seal', rarity: 'common', name: 'Sello de paso', description: 'Sales por una salida sin gastar movimiento.', kind: 'consumable', art: 'purification' },
  oil_flask: { id: 'oil_flask', rarity: 'common', name: 'Odre de aceite', description: 'Tu siguiente ataque contra una raíz hace +2 de daño. Se gasta solo.', kind: 'consumable', art: 'healing_potion' },
  prayer_beads: { id: 'prayer_beads', rarity: 'uncommon', name: 'Cuentas de oración', description: '+1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { healBonus: 1 }, gold: 50, market: 1, price: 125, art: 'purification' },
  sacred_amulet: { id: 'sacred_amulet', rarity: 'rare', name: 'Amuleto sagrado', description: '+2 de vida máxima y +1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2, healBonus: 1 }, gold: 100, market: 2, price: 250 },
  greater_potion: { id: 'greater_potion', rarity: 'uncommon', name: 'Poción mayor', description: 'Restaura 8 de vida a ti o a un aliado adyacente.', kind: 'consumable', use: { heal: 8 }, gold: 50, market: 2, price: 100, art: 'healing_potion' },
  clean_elixir: { id: 'clean_elixir', rarity: 'uncommon', name: 'Elixir limpio', description: 'Elimina Envenenado, Ardiendo y Debilitado y cura 3.', kind: 'consumable', use: { heal: 3, cleanse: true }, gold: 50, market: 2, price: 100, art: 'antidote' },
  runed_blade: { id: 'runed_blade', rarity: 'rare', name: 'Hoja rúnica', description: '+2 dados carmesí en ataques cuerpo a cuerpo.', kind: 'equipment', slot: 'weapon', mods: { meleeDice: 2 }, gold: 100, market: 2, price: 350, art: 'iron_sword' },
  tower_shield: { id: 'tower_shield', rarity: 'rare', name: 'Escudo de torre', description: '+2 dados de defensa de ceniza.', kind: 'equipment', slot: 'offhand', mods: { defenseDice: 2 }, gold: 100, market: 2, price: 350, art: 'reinforced_shield' },
  longshot_bow: { id: 'longshot_bow', rarity: 'rare', name: 'Arco de largo tiro', description: '+1 dado ámbar y +3 de alcance en ataques a distancia.', kind: 'equipment', slot: 'weapon', mods: { rangedDice: 1, range: 3 }, gold: 100, market: 2, price: 300, art: 'enchanted_bow' },
  ember_crown: { id: 'ember_crown', rarity: 'rare', name: 'Diadema de brasas', description: '+2 dados carmesí en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 2 }, gold: 100, market: 2, price: 350, art: 'arcane_ring' },
  vital_band: { id: 'vital_band', rarity: 'rare', name: 'Brazal vital', description: '+4 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 4 }, gold: 100, market: 2, price: 300, art: 'sacred_amulet' },
  // ---------------- relics, heroes' face (the Hollow's face is in relics.ts)
  last_flame_hammer: { id: 'last_flame_hammer', rarity: 'relic', relic: true, name: 'Martillo de la Última Llama', description: 'Reliquia. +1 dado carmesí cuerpo a cuerpo y +2 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { meleeDice: 1, maxHp: 2 }, art: 'sacred_strike' },
  anvil_chain: { id: 'anvil_chain', rarity: 'relic', relic: true, name: 'Cadena del Yunque', description: 'Reliquia. +1 dado de defensa de ceniza.', kind: 'equipment', slot: 'trinket', mods: { defenseDice: 1 }, art: 'shield_bash' },
  choir_lamp: { id: 'choir_lamp', rarity: 'relic', relic: true, name: 'Lámpara del Coro', description: 'Reliquia. +1 a tus curaciones y +1 dado carmesí en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { healBonus: 1, magicDice: 1 }, art: 'healing_light' },
  seradyn_veil: { id: 'seradyn_veil', rarity: 'relic', relic: true, name: 'Velo de Seradyn', description: 'Reliquia. +1 dado de defensa de ceniza y +1 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { defenseDice: 1, maxHp: 1 }, art: 'divine_shield' },
  first_ember: { id: 'first_ember', rarity: 'relic', relic: true, name: 'Ascua Primera', description: 'Reliquia. +1 dado a todos tus ataques.', kind: 'equipment', slot: 'trinket', mods: { meleeDice: 1, rangedDice: 1, magicDice: 1 }, art: 'second_dawn' },
  pocket_anvil: { id: 'pocket_anvil', rarity: 'relic', relic: true, name: 'Yunque de Bolsillo', description: 'Reliquia. +1 dado de defensa de ceniza y +2 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { defenseDice: 1, maxHp: 2 }, art: 'reinforced_shield' },
  slag_heart: { id: 'slag_heart', rarity: 'relic', relic: true, name: 'Corazón de Escoria', description: 'Reliquia. +4 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 4 }, art: 'fireball' },
  veiled_mirror: { id: 'veiled_mirror', rarity: 'relic', relic: true, name: 'Espejo Velado', description: 'Reliquia. +1 dado carmesí y +1 de alcance en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 1, range: 1 }, art: 'teleport' },
  watcher_eye: { id: 'watcher_eye', rarity: 'relic', relic: true, name: 'Ojo de la Vigía', description: 'Reliquia. +1 dado ámbar y +2 de alcance en ataques a distancia.', kind: 'equipment', slot: 'trinket', mods: { rangedDice: 1, range: 2 }, art: 'detect_trap' },
  ash_quill: { id: 'ash_quill', rarity: 'relic', relic: true, name: 'Pluma de Ceniza', description: 'Reliquia. +2 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { healBonus: 2 }, art: 'purification' },
  white_ash_seed: { id: 'white_ash_seed', rarity: 'relic', relic: true, name: 'Semilla de Fresno Blanco', description: 'Reliquia. +3 de vida máxima y +1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 3, healBonus: 1 }, art: 'sacred_amulet' },
  rellegar_lantern: { id: 'rellegar_lantern', rarity: 'relic', relic: true, name: 'Farol de Rellegar', description: 'Reliquia. +2 de vida máxima y +1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2, healBonus: 1 }, art: 'second_dawn' },
  farrow_seal: { id: 'farrow_seal', rarity: 'relic', relic: true, name: 'Sello de los Farrow', description: 'Reliquia. +1 dado de defensa de ceniza.', kind: 'equipment', slot: 'trinket', mods: { defenseDice: 1 }, art: 'arcane_ring' },
  ivenna_chalice: { id: 'ivenna_chalice', rarity: 'relic', relic: true, name: 'Cáliz de Ivenna', description: 'Reliquia. +1 dado carmesí en ataques mágicos y +2 de vida máxima.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 1, maxHp: 2 }, art: 'healing_light' },
  morvane_sickle: { id: 'morvane_sickle', rarity: 'relic', relic: true, name: 'Hoz de Morvane', description: 'Reliquia. +2 dados carmesí cuerpo a cuerpo.', kind: 'equipment', slot: 'trinket', mods: { meleeDice: 2 }, art: 'sword_strike' },
};

/** Market deck of an act (REGLAMENTO §20.4.5). */
export const marketDeck = (act: 1 | 2): string[] => Object.values(ITEMS).filter((i) => i.market === act).map((i) => i.id);
/** Resale: half the price, rounded down to a multiple of 25; starting class gear sells for 25 (REGLAMENTO §20.4.5). */
export const resaleOf = (id: string): number => (ITEMS[id]?.classSkill ? 25 : Math.floor((ITEMS[id]?.price ?? ITEMS[id]?.gold ?? 0) / 50) * 25);

const KITS: Record<HeroId, {gear:string[]; supply:string}> = {
  kael: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
  sylra: {gear:['forest_bow'], supply:'antidote'},
  eldric: {gear:['ember_staff'], supply:'healing_potion'},
  maelis: {gear:['dawn_scepter','solar_relic'], supply:'healing_potion'},
  orsen: {gear:['light_mace','solar_relic'], supply:'healing_potion'},
  ismere: {gear:['ember_staff'], supply:'healing_potion'},
  nilo: {gear:['twin_daggers'], supply:'antidote'},
  vesna: {gear:['storm_rod'], supply:'healing_potion'},
  torvald: {gear:['twin_axe'], supply:'healing_potion'},
  runa: {gear:['crow_crook'], supply:'healing_potion'},
  aldous: {gear:['votive_hammer'], supply:'healing_potion'},
  liss: {gear:['forest_bow'], supply:'antidote'},
  kerra: {gear:['road_hatchet'], supply:'antidote'},
  sabeth: {gear:['frost_rod'], supply:'healing_potion'},
  ingrith: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
  jarek: {gear:['twin_axe'], supply:'healing_potion'},
  dorrin: {gear:['votive_hammer'], supply:'healing_potion'},
  silvia: {gear:['tide_ink'], supply:'healing_potion'},
  inigo: {gear:['twin_axe'], supply:'healing_potion'},
  manveth: {gear:['twin_daggers'], supply:'antidote'},
  martino: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
};

type Loadout = Pick<HeroProgress,'equipment'|'inventory'> & {cls?:string};

/** Starting gear of a class, or the hero's fixed kit outside class campaigns. */
export const gearOf = (hero:HeroId, cls?:string): string[] => (cls ? CLASSES[cls]?.gear : undefined) ?? KITS[hero].gear;

function fillClassGear(hero:HeroId, loadout:Loadout) {
  for (const id of gearOf(hero, loadout.cls)) {
    const slot = ITEMS[id].slot!;
    if (loadout.equipment[slot]===id || loadout.inventory.includes(id)) continue;
    if (loadout.equipment[slot]) loadout.inventory.push(id);
    else loadout.equipment[slot]=id;
  }
}

export function startingLoadout(hero:HeroId, cls?:string): Loadout {
  const loadout: Loadout = {equipment:{}, inventory:[KITS[hero].supply], cls};
  fillClassGear(hero,loadout);
  delete loadout.cls;
  return loadout;
}

/** Backfill missing permanent cards on old saves, never refill a spent consumable. */
export function restoreClassGear(state:GameState) {
  for (const id of ROSTER) if (state.units[id]) fillClassGear(id,state.units[id]);
}

/** Barrel loot table: deterministic roll picks one entry (null = nothing). */
export const BARREL_LOOT: (string | null)[] = ['healing_potion', 'antidote', null, 'healing_potion', null, 'antidote'];
