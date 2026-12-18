import type { EquipSlot, GameState, HeroProgress } from '../types';
import { HERO_IDS, type HeroId } from './units';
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
  use?: { heal?: number; cleanse?: boolean };
}

export const ITEMS: Record<string, ItemDef> = {
  guard_blade: {id:'guard_blade', name:'Espada del Umbral', description:'Tajo de espada. Marfil + 2 carmesí contra un enemigo adyacente.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'sword_strike'},
  guard_shield: {id:'guard_shield', name:'Escudo del centinela', description:'Golpe de escudo. Empuja y aturde si causa daño.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'shield_bash'},
  forest_bow: {id:'forest_bow', name:'Arco de Velmorra', description:'Disparo preciso. Marfil + 2 ámbar, hasta 7 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'precise_shot'},
  ember_staff: {id:'ember_staff', name:'Báculo de las Brasas', description:'Proyectil arcano. Marfil + 1 carmesí + 1 ámbar, hasta 6 casillas.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'arcane_bolt'},
  dawn_scepter: {id:'dawn_scepter', name:'Cetro del Alba', description:'Golpe sagrado. Ataque adyacente con marfil + 1 carmesí.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'sacred_strike'},
  solar_relic: {id:'solar_relic', name:'Reliquia solar', description:'Luz sanadora. Cura a un aliado o a la propia portadora a 4 casillas.', kind:'equipment', rarity:'common', slot:'offhand', classSkill:'healing_light'},
  twin_axe: {id:'twin_axe', name:'Hacha de doble filo', description:'A dos manos. Tajo brutal: marfil + 1 carmesí + 1 ámbar.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'brutal_cleave'},
  twin_daggers: {id:'twin_daggers', name:'Dagas gemelas', description:'Ráfaga de dagas: dos ataques de marfil + 1 ámbar.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'dagger_flurry'},
  frost_rod: {id:'frost_rod', name:'Vara de escarcha', description:'A dos manos. Saeta de escarcha: marfil + 1 ámbar; ✦: Inmovilizado.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'frost_bolt'},
  light_mace: {id:'light_mace', name:'Maza ligera', description:'Mazazo: marfil + 1 carmesí cuerpo a cuerpo.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'mace_blow'},
  votive_hammer: {id:'votive_hammer', name:'Martillo votivo', description:'A dos manos. Martillazo votivo: marfil + 2 carmesí.', kind:'equipment', rarity:'common', slot:'weapon', classSkill:'votive_smash'},
  healing_potion: { id: 'healing_potion', rarity: 'common', name: 'Poción curativa', description: 'Restaura 5 de vida a ti o a un aliado adyacente.', kind: 'consumable', use: { heal: 5 } },
  antidote: { id: 'antidote', rarity: 'common', name: 'Antídoto', description: 'Elimina Envenenado, Ardiendo y Debilitado y cura 1.', kind: 'consumable', use: { heal: 1, cleanse: true } },
  iron_sword: { id: 'iron_sword', rarity: 'uncommon', name: 'Espada de hierro', description: '+1 dado carmesí en ataques cuerpo a cuerpo.', kind: 'equipment', slot: 'weapon', mods: { meleeDice: 1 } },
  reinforced_shield: { id: 'reinforced_shield', rarity: 'uncommon', name: 'Escudo reforzado', description: '+1 dado de defensa de ceniza.', kind: 'equipment', slot: 'offhand', mods: { defenseDice: 1 } },
  enchanted_bow: { id: 'enchanted_bow', rarity: 'rare', name: 'Arco encantado', description: '+1 dado ámbar y +1 de alcance en ataques a distancia.', kind: 'equipment', slot: 'weapon', mods: { rangedDice: 1, range: 1 } },
  arcane_ring: { id: 'arcane_ring', rarity: 'rare', name: 'Anillo arcano', description: '+1 dado carmesí en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 1 } },
  sacred_amulet: { id: 'sacred_amulet', rarity: 'relic', name: 'Amuleto sagrado', description: '+2 de vida máxima y +1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2, healBonus: 1 } },
};

const KITS: Record<HeroId, {gear:string[]; supply:string}> = {
  kael: {gear:['guard_blade','guard_shield'], supply:'healing_potion'},
  sylra: {gear:['forest_bow'], supply:'antidote'},
  eldric: {gear:['ember_staff'], supply:'healing_potion'},
  maelis: {gear:['dawn_scepter','solar_relic'], supply:'healing_potion'},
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
  for (const id of HERO_IDS) {
    if (state.units[id]) fillClassGear(id,state.units[id]);
    const checkpoint = state.campaign?.party[id];
    if (checkpoint) fillClassGear(id,checkpoint);
  }
}

/** Barrel loot table: deterministic roll picks one entry (null = nothing). */
export const BARREL_LOOT: (string | null)[] = ['healing_potion', 'antidote', null, 'healing_potion', null, 'antidote'];
