import type { DieType, GameState, StatusEffect, StatusId, Unit } from './types';
import { UNIT_DEFS, type Attribute, type MonsterTier, type Trait, type UnitDef } from './content/units';
import { RELICS } from './content/relics';
import { ITEMS, wear } from './content/items';
import { ABILITIES, weaponCard, type AbilityDef } from './content/abilities';
import { CLASSES } from './content/classes';

export function unitDef(u: Unit): UnitDef {
  const d = UNIT_DEFS[u.defId];
  if (!d) throw new Error(`Unknown unit def ${u.defId}`);
  return d;
}

/** Flat modifiers of what is worn. `but`: an item left out of the sum. */
export function equipmentMods(u: Unit, but?: string) {
  const out = { meleeDice: 0, rangedDice: 0, magicDice: 0, defenseDice: 0, maxHp: 0, range: 0, healBonus: 0, speed: 0, stamina: 0 };
  for (const itemId of Object.values(u.equipment)) {
    const m = itemId && itemId !== but ? ITEMS[itemId]?.mods : undefined;
    if (!m) continue;
    for (const k of Object.keys(m) as (keyof typeof out)[]) out[k] += m[k] ?? 0;
  }
  return out;
}

export const isBoss = (u: Unit): boolean => !!unitDef(u).boss;

/** Max HP gained per campaign level above 1. */
export const LEVEL_HP = 2;

/** The Hollow's face of the relic a herald carries (REGLAMENTO §20.5). */
const relicOf = (u: Unit) => (u.relic ? RELICS[u.relic]?.hollow : undefined);
/** Act II second values: monsters +2 health, heralds +4 base health, both +1 power die (REGLAMENTO §20.6). */
const actHp = (u: Unit) => (u.act === 2 ? (unitDef(u).boss ? 4 : 2) : 0);

/** The side of its own sheet a monster plays with: by act, common or captain (§15). */
export const tierOf = (u: Unit): MonsterTier | undefined => UNIT_DEFS[u.defId]?.sheet?.[u.act ?? 1][u.captain ? 1 : 0];
export const hasTrait = (u: Unit, t: Trait): boolean => !!tierOf(u)?.traits?.includes(t);

export function maxHpOf(u: Unit): number { const t = tierOf(u); return (t ? t.hp : unitDef(u).maxHp + (u.captain ? 2 : 0) + actHp(u)) + (u.bonusHp ?? 0) + (relicOf(u)?.maxHp ?? 0) + equipmentMods(u).maxHp + ((u.level ?? 1) - 1) * LEVEL_HP; }

/** Most figures a monster group may have on the board with this many heroes (§15); Infinity for ungrouped monsters. */
export function groupSize(defId: string, heroCount: number): { commons: number; captains: number } {
  const g = UNIT_DEFS[defId]?.group;
  if (!g) return { commons: Infinity, captains: 0 };
  const [commons, captains] = g[Math.min(4, Math.max(2, heroCount)) as 2 | 3 | 4];
  return { commons, captains };
}

const STRONGER: Record<string, DieType> = { ash: 'steel', steel: 'obsidian' };

const upgradeCount = (u: Unit, abilityId: string) => (u.upgrades ?? []).filter((x) => x === abilityId).length;

/** Fatigue an ability costs. Upgraded abilities without dice cost 1 less per upgrade (dice abilities get dice instead). */
export function fatigueCostOf(u: Unit, a: AbilityDef): number {
  const cost = a.fatigue ?? 0;
  return a.dice?.length ? cost : Math.max(0, cost - upgradeCount(u, a.id));
}
/** Aliento: the most fatigue a hero can hold. Monsters have none. */
export function staminaOf(u: Unit): number { const own = unitDef(u).stamina; return own ? Math.max(1, own + equipmentMods(u).stamina) : 0; }
/**
 * Cards a figure can play. A campaign hero with a class (§19) has the class basic, the card of each class item worn,
 * the cards bought with XP and the hero's own heroic; anyone else has the fixed list of its definition.
 */
export function abilitiesOf(u: Unit): string[] {
  if (u.hidden) return ['reappear'];
  const def = unitDef(u), k = u.cls ? CLASSES[u.cls] : undefined;
  if (!k) return def.abilities;
  const worn = Object.values(u.equipment ?? {}).map((id) => ITEMS[id!]?.classSkill).filter((x): x is string => !!x);
  const heroic = def.abilities.filter((a) => ABILITIES[a]?.heroic);
  // the attack a feat has paid for is made with the weapon in hand, even one the class has no card for
  const paid = u.freeAttack && !ABILITIES[weaponSkillOf(u)]?.weapon ? [weaponSkillOf(u)] : [];
  return [...new Set([k.basic, ...worn, ...(u.skills ?? []), ...paid, ...heroic])];
}

/** The card of the weapon in hand, or the hero's basic attack without class gear. */
export const weaponSkillOf = (u: Unit): string => ITEMS[u.equipment?.weapon ?? '']?.classSkill ?? weaponCard(u.equipment?.weapon)?.id ?? unitDef(u).basic;
/** A card as this figure plays it: a weapon attack takes the dice, ✦, piercing and states of the weapon's own card. */
export function castAs(u: Unit, a: AbilityDef): AbilityDef {
  if (!a.weaponAttack) return a;
  const w = ABILITIES[weaponSkillOf(u)]!;
  return { ...a, dice: w.dice, ember: w.ember, pierce: w.pierce, applies: w.applies, style: w.style };
}
/** Actions a card costs: none for the weapon attack a feat has already paid for. */
export const actionCostOf = (u: Unit, a: AbilityDef): number => (u.freeAttack && a.id === weaponSkillOf(u) ? 0 : a.cost);

/** Illustration file (without extension) for a card or an item. */
export function illustrationOf(id: string): string {
  const a = ABILITIES[id];
  if (a) return a.art ?? a.weapon ?? id;
  const skill = ITEMS[id]?.classSkill;
  return ITEMS[id]?.art ?? (skill ? illustrationOf(skill) : id);
}

export function attributeOf(u: Unit, k: Attribute): number { return unitDef(u).attributes?.[k] ?? 0; }
/** Attacks roll the ivory die; support cards (heals) roll only their own dice. */
export const isAttack = (a: AbilityDef): boolean => a.style !== 'support' && !!a.dice?.length;
export function healBonusOf(u: Unit): number { return equipmentMods(u).healBonus; }
/** Movement the escorted costs whoever carries the ward token (MissionDef.relief). */
export const ESCORT_SLOW = 1;
export function movementOf(u: Unit, state?: GameState): number {
  if (!unitDef(u).movement || u.rooted) return 0; // fixed figures (the Palanquin, mirrors, the Crucible) never move, whatever the omens
  let m = Math.max(1, unitDef(u).movement + (u.surge ?? 0) + (relicOf(u)?.movement ?? 0) + equipmentMods(u).speed);
  if (isBoss(u) && state?.flags['bossEnraged']) m += 1;
  if (u.notes?.['fleet']) m += 1; // lighter since it broke (beasts.ts)
  if (u.inventory.includes('ward_token')) m -= ESCORT_SLOW;
  if (u.slow) m = Math.max(1, m - u.slow);
  return m;
}

/** Conditions its gear keeps away. */
export const resists = (u: Unit, id: StatusId): boolean => Object.values(u.equipment).some((i) => ITEMS[i!]?.resist?.includes(id));

export function hasStatus(u: Unit, id: StatusId): StatusEffect | undefined {
  return u.statuses.find((s) => s.id === id);
}

/** Defence pool: the base dice plus one light (ash) die per armour bonus. */
export function defenseDiceOf(u: Unit, from?: Unit): DieType[] {
  if (u.temper?.is === 'exposed') return []; // cracked open (gauge.ts)
  const tier = tierOf(u);
  const own = [...(tier?.defense ?? unitDef(u).defense)];
  // night hunter: one more light die against a hero who strikes from beyond its side
  if (from?.side === 'hero' && hasTrait(u, 'night_hunter') && Math.max(Math.abs(from.x - u.x), Math.abs(from.y - u.y)) > 1) own.push('ash');
  // a captain's first die is one step stronger; obsidian cannot rise, so it gains an ash die instead
  if (u.captain && !tier) { if (STRONGER[own[0]]) own[0] = STRONGER[own[0]]; else own.push('ash'); }
  const relic = relicOf(u)?.defense;
  const worn = Object.values(u.equipment).flatMap((id) => ITEMS[id!]?.defense ?? []);
  return [...own, ...(relic ? [relic] : []), ...worn, ...Array<DieType>(Math.max(0, equipmentMods(u).defenseDice)).fill('ash')];
}

export function abilityRange(u: Unit, a: AbilityDef): number {
  if (a.range <= 1 || !isAttack(a) || a.style === 'melee') return a.range;
  // a bow's reach is no use to a spell
  return a.range + equipmentMods(u, a.style === 'magic' ? u.equipment?.weapon : undefined).range;
}

/** Final dice for an ability: ivory (attacks only) plus power dice from the card, upgrades, equipment, Blessed, Weakened and boss enrage. */
export function attackDiceOf(u: Unit, card: AbilityDef, state?: GameState): DieType[] {
  const a = castAs(u, card);
  if (a.special === 'bare') return ['ivory']; // a blow at full stretch has no strength behind it
  const tier = isAttack(a) ? tierOf(u) : undefined;
  const dice = [...(tier?.dice ?? a.dice ?? [])];
  if (!dice.length) return dice;
  for (let i = upgradeCount(u, a.id); i > 0; i--) dice.push(dice[0]);
  if (!isAttack(a)) return dice;
  // a weapon's dice are for its own blows and the class's: never for a strike with what is in the other hand
  const other = u.equipment?.offhand;
  const m = equipmentMods(u, other && ITEMS[other]?.classSkill === a.id ? u.equipment?.weapon : undefined);
  const extra = a.style === 'melee' ? m.meleeDice : a.style === 'ranged' ? m.rangedDice : a.style === 'magic' ? m.magicDice : 0;
  for (let i = 0; i < extra; i++) dice.push(a.style === 'ranged' ? 'amber' : 'crimson');
  if (hasStatus(u, 'blessed')) dice.push('crimson');
  const relic = relicOf(u)?.dice;
  if (relic) dice.push(relic);
  if (u.act === 2 && !tier) dice.push(a.style === 'ranged' ? 'amber' : 'crimson');
  if (isBoss(u) && state?.flags['bossEnraged']) dice.push('crimson');
  if (u.temper?.is === 'overheat') dice.push('amber');
  if (hasStatus(u, 'weakened') && dice.length) dice.pop();
  return ['ivory', ...dice];
}

export const NEGATIVE_STATUSES: StatusId[] = ['burning', 'immobilized', 'poisoned', 'stunned', 'weakened'];
/** Statuses that count down at round resolution; the rest end through tests or on their bearer's turn (§8). */
export const TIMED_STATUSES: StatusId[] = ['shielded', 'taunting'];

export const STATUS_INFO: Record<StatusId, { name: string; description: string }> = {
  burning: { name: 'Ardiendo', description: 'Al empezar su turno sufre 1 de daño. Se quita con una prueba de Instinto al final del turno o pisando agua.' },
  immobilized: { name: 'Inmovilizado', description: 'No puede mover. Se quita con una prueba de Fuerza al final de su turno.' },
  poisoned: { name: 'Envenenado', description: 'Al empezar su turno, prueba de Fuerza: si falla sufre 1 de daño; si la supera, se cura.' },
  stunned: { name: 'Aturdido', description: 'Su próximo turno tiene 1 acción en vez de 2.' },
  shielded: { name: 'Escudado', description: 'Absorbe tanto daño como su valor. Se queda con el valor más alto.' },
  blessed: { name: 'Bendecido', description: '+1 dado carmesí en su próximo ataque.' },
  weakened: { name: 'Debilitado', description: '-1 dado de potencia al atacar. Se quita con una prueba de Voluntad al final de su turno.' },
  taunting: { name: 'Provocando', description: 'Los enemigos prefieren atacar a esta unidad.' },
};

/** Compare an actual slot replacement without mutating saved or network state. */
export function compareGear(u: Unit, id: string) {
  const item = ITEMS[id];
  if (!item?.slot) return [];
  const before = equipmentMods(u);
  const l = { equipment: { ...u.equipment }, inventory: [] };
  wear(l, id);
  const after = equipmentMods({ ...u, equipment: l.equipment });
  return (Object.keys(before) as (keyof typeof before)[])
    .map(stat => ({ stat, delta: after[stat] - before[stat] }))
    .filter(change => change.delta !== 0);
}
