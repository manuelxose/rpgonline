import type { EquipSlot } from '../types';

export interface ItemDef {
  id: string;
  name: string;
  description: string;
  kind: 'consumable' | 'equipment';
  rarity: 'common' | 'uncommon' | 'rare' | 'relic';
  slot?: EquipSlot;
  /** Equipment modifiers. */
  mods?: { meleeDice?: number; rangedDice?: number; magicDice?: number; defenseDice?: number; maxHp?: number; range?: number; healBonus?: number };
  /** Consumable effect. */
  use?: { heal?: number; cleanse?: boolean };
}

export const ITEMS: Record<string, ItemDef> = {
  healing_potion: { id: 'healing_potion', rarity: 'common', name: 'Poción curativa', description: 'Restaura 5 de vida a ti o a un aliado adyacente.', kind: 'consumable', use: { heal: 5 } },
  antidote: { id: 'antidote', rarity: 'common', name: 'Antídoto', description: 'Elimina Envenenado, Ardiendo y Debilitado y cura 1.', kind: 'consumable', use: { heal: 1, cleanse: true } },
  iron_sword: { id: 'iron_sword', rarity: 'uncommon', name: 'Espada de hierro', description: '+1 dado carmesí en ataques cuerpo a cuerpo.', kind: 'equipment', slot: 'weapon', mods: { meleeDice: 1 } },
  reinforced_shield: { id: 'reinforced_shield', rarity: 'uncommon', name: 'Escudo reforzado', description: '+1 dado de defensa.', kind: 'equipment', slot: 'offhand', mods: { defenseDice: 1 } },
  enchanted_bow: { id: 'enchanted_bow', rarity: 'rare', name: 'Arco encantado', description: '+1 dado ámbar y +1 de alcance en ataques a distancia.', kind: 'equipment', slot: 'weapon', mods: { rangedDice: 1, range: 1 } },
  arcane_ring: { id: 'arcane_ring', rarity: 'rare', name: 'Anillo arcano', description: '+1 dado azur en ataques mágicos.', kind: 'equipment', slot: 'trinket', mods: { magicDice: 1 } },
  sacred_amulet: { id: 'sacred_amulet', rarity: 'relic', name: 'Amuleto sagrado', description: '+2 de vida máxima y +1 a tus curaciones.', kind: 'equipment', slot: 'trinket', mods: { maxHp: 2, healBonus: 1 } },
};

/** Barrel loot table: deterministic roll picks one entry (null = nothing). */
export const BARREL_LOOT: (string | null)[] = ['healing_potion', 'antidote', null, 'healing_potion', null, 'antidote'];
