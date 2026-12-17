import type { DieType, GameState, StatusEffect, StatusId, Unit } from './types';
import { UNIT_DEFS, type UnitDef } from './content/units';
import { ITEMS } from './content/items';
import type { AbilityDef } from './content/abilities';

export function unitDef(u: Unit): UnitDef {
  const d = UNIT_DEFS[u.defId];
  if (!d) throw new Error(`Unknown unit def ${u.defId}`);
  return d;
}

export function equipmentMods(u: Unit) {
  const out = { meleeDice: 0, rangedDice: 0, magicDice: 0, defenseDice: 0, maxHp: 0, range: 0, healBonus: 0 };
  for (const itemId of Object.values(u.equipment)) {
    const m = itemId ? ITEMS[itemId]?.mods : undefined;
    if (!m) continue;
    for (const k of Object.keys(m) as (keyof typeof out)[]) out[k] += m[k] ?? 0;
  }
  return out;
}

export const isBoss = (u: Unit): boolean => !!unitDef(u).boss;

/** Max HP gained per campaign level above 1. */
export const LEVEL_HP = 2;

export function maxHpOf(u: Unit): number { return unitDef(u).maxHp + equipmentMods(u).maxHp + ((u.level ?? 1) - 1) * LEVEL_HP; }

const upgradeCount = (u: Unit, abilityId: string) => (u.upgrades ?? []).filter((x) => x === abilityId).length;

/** Upgraded abilities without dice recharge one round faster per upgrade (dice abilities get dice instead). */
export function cooldownOf(u: Unit, a: AbilityDef): number {
  return a.dice?.length ? a.cooldown : Math.max(0, a.cooldown - upgradeCount(u, a.id));
}
export function healBonusOf(u: Unit): number { return equipmentMods(u).healBonus; }
export function movementOf(u: Unit, state?: GameState): number {
  let m = unitDef(u).movement;
  if (isBoss(u) && state?.flags['bossEnraged']) m += 1;
  return m;
}

export function hasStatus(u: Unit, id: StatusId): StatusEffect | undefined {
  return u.statuses.find((s) => s.id === id);
}

export function defenseDiceOf(u: Unit): number {
  return unitDef(u).defense + equipmentMods(u).defenseDice;
}

export function abilityRange(u: Unit, a: AbilityDef): number {
  return a.range + (a.style === 'ranged' && a.range > 1 ? equipmentMods(u).range : 0);
}

/** Final attack dice for an ability, including equipment, Blessed, Weakened and boss enrage. */
export function attackDiceOf(u: Unit, a: AbilityDef, state?: GameState): DieType[] {
  const dice = [...(a.dice ?? [])];
  if (!dice.length) return dice;
  for (let i = upgradeCount(u, a.id); i > 0; i--) dice.push(dice[0]);
  const m = equipmentMods(u);
  const extra = a.style === 'melee' ? m.meleeDice : a.style === 'ranged' ? m.rangedDice : a.style === 'magic' ? m.magicDice : 0;
  const base: DieType = a.style === 'melee' ? 'crimson' : a.style === 'ranged' ? 'amber' : 'azure';
  for (let i = 0; i < extra; i++) dice.push(base);
  if (hasStatus(u, 'blessed')) dice.push(dice[0]);
  if (isBoss(u) && state?.flags['bossEnraged']) dice.push('crimson');
  if (hasStatus(u, 'weakened') && dice.length > 1) dice.pop();
  return dice;
}

export const NEGATIVE_STATUSES: StatusId[] = ['burning', 'frozen', 'poisoned', 'stunned', 'weakened'];

export const STATUS_INFO: Record<StatusId, { name: string; description: string }> = {
  burning: { name: 'Ardiendo', description: 'Recibe 1 de daño en cada fase de entorno. No se acumula: renueva la duración.' },
  frozen: { name: 'Congelado', description: 'No puede moverse mientras dure.' },
  poisoned: { name: 'Envenenado', description: 'Recibe 1 de daño en cada fase de entorno. No se acumula.' },
  stunned: { name: 'Aturdido', description: 'Pierde su próxima activación.' },
  shielded: { name: 'Escudado', description: 'Absorbe tanto daño como su valor. Se queda con el valor más alto.' },
  blessed: { name: 'Bendecido', description: '+1 dado de ataque.' },
  weakened: { name: 'Debilitado', description: '-1 dado de ataque (mínimo 1).' },
  taunting: { name: 'Provocando', description: 'Los enemigos prefieren atacar a esta unidad.' },
};

/** Compare an actual slot replacement without mutating saved or network state. */
export function compareGear(u: Unit, id: string) {
  const item = ITEMS[id];
  if (!item?.slot) return [];
  const before = equipmentMods(u);
  const after = equipmentMods({ ...u, equipment: { ...u.equipment, [item.slot]: id } });
  return (Object.keys(before) as (keyof typeof before)[])
    .map(stat => ({ stat, delta: after[stat] - before[stat] }))
    .filter(change => change.delta !== 0);
}
