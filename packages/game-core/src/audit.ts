/**
 * Weighs the catalogue (docs/OBJETOS.md §10): what each entry is worth in ♥ a round over a mission, against what it costs. Weapons roll
 * their real dice against each act's defences; the rest is priced with the same table for everyone. It decides nothing by itself:
 * it says which entries fall out of the band, and how far each one has come.
 */
import { catalogIssues } from './catalog-check';
import { rehearse } from './bench';
import { ABILITIES } from './content/abilities';
import { POOLS, RELIC_ROWS, shelfOf, type ArtState, type ContentState } from './content/catalog';
import type { Cond, Effect, Ops } from './content/effects';
import { ITEMS, type ItemDef } from './content/items';
import { RELICS } from './content/relics';
import { ENEMIES } from './content/units';
import { countSymbols, rollDice } from './dice';
import { oddsOf } from './loot';
import { MAPS } from './map';
import type { DieType, StatusId } from './types';

/** How often a condition is there to be used. Estimates, not measurements: the same for every item. */
const CHANCE: Partial<Record<Cond, number>> = {
  melee: .5, ranged: .35, magic: .35, first: .6, moved: .6, still: .4, fresh: .4, tired: .4, hurt: .4, crowd: .4, clear: .5, high: .25, company: .6, far: .4, near: .4, full: .5, bloodied: .45, leader: .2, alone: .4, afflicted: .35, burning: .3, poisoned: .15, immobilized: .3, clock: .5,
};
const STATUS: Partial<Record<StatusId, number>> = { burning: 1.5, poisoned: 1.5, weakened: 1.2, immobilized: 1.3, stunned: 2.5 };
/** One unit of each thing, in ♥. */
const UNIT: Partial<Record<keyof Ops, number>> = {
  damage: 1, pierce: .5, armor: .7, reroll: 1.5, heal: .9, rest: .6, move: .3, shield: .6, edge: .7, guard: .5, cleanse: .9, bless: 1, harm: 1, drain: .7, slow: .25, push: .4, pull: .5, blink: .35, act: 2.2, refund: 1.5, recharge: 1.5, gold: .06, reveal: .12, range: .25,
};
/** Times a round each moment comes, over a round in which somebody fights. */
const TIMES: Partial<Record<Effect['on'], number>> = { attack: 1.5, ember: .5, miss: .3, hit: 1.1, kill: .45, guard: 1, struck: .7, turnStart: 1, turnEnd: 1, heal: .4, fall: .12, chest: .15, consume: .25, use: 1, round: 1, fell: .3 };
/** Rounds with a fight in them, in a mission. */
const ROUNDS = 7;

function yieldOf(e: Effect): number {
  const each = (Object.entries(e.do) as [keyof Ops, unknown][]).reduce((n, [k, v]) => n + (k === 'status' ? STATUS[v as StatusId]! : k === 'stand' ? 5 + (v as number) : (UNIT[k] ?? 0) * (typeof v === 'number' ? v : 1)), 0);
  const own = (e.to ?? 'self') === 'self' && (e.do.harm || e.do.drain) ? -1 : 1; // what it does to its own bearer is a price
  return own * each * (e.to === 'foes' || e.to === 'blast' ? 1.5 : e.to === 'allies' ? 1.7 : 1) * (e.if ?? []).reduce((n, c) => n * (CHANCE[c] ?? .5), 1);
}
/** ♥ a round of an effect, all in all. */
export function effectPower(e: Effect): number {
  const cap = e.per === 'mission' ? (e.uses ?? 1) / ROUNDS : e.per ? e.uses ?? 1 : Infinity;
  const price = (e.cost?.fatigue ?? 0) * .6 + (e.cost?.hp ?? 0) * .8 + (e.cost?.ap ?? 0) * 1.6;
  return Math.max(0, yieldOf(e) - (yieldOf(e) > 0 ? price : 0)) * Math.min(cap, TIMES[e.on] ?? 1) + Math.min(0, yieldOf(e)) * Math.min(cap, TIMES[e.on] ?? 1);
}

/** Only monsters some board places: a new sheet in the bestiary must not move the price of every weapon. */
const PLACED = new Set(Object.values(MAPS).flatMap((m) => m.enemies.map((e) => e.defId)));
const DEFENCES = Object.values(ENEMIES).filter((e) => !e.boss && e.movement && PLACED.has(e.id)).map((e) => e.defense ?? []);
/** ♥ of one swing of a weapon on its own: its dice, ✦ and states, over the common monsters. */
export function swing(it: ItemDef, rolls = 1500): { damage: number; miss: number; power: number } {
  const a = ABILITIES[`w_${it.id}`] ?? (it.classSkill ? ABILITIES[it.classSkill] : undefined);
  if (!a) return { damage: 0, miss: 0, power: 0 };
  const rng = { rngState: 77 }, ember = (it.fx ?? []).filter((e) => e.on === 'ember');
  let harm = 0, miss = 0, extra = 0;
  for (let i = 0; i < rolls; i++) {
    const r = countSymbols(rollDice(rng, ['ivory', ...(a.dice ?? [])])), need = a.style === 'melee' ? 0 : 2 + (i % 2); // shots are taken from three or four cells away
    if (r.miss || r.range < need) { miss++; continue; }
    let left = r.ember, hit = r.damage, pierce = a.pierce ?? 0;
    const pay = (n: number) => (left >= n ? ((left -= n), true) : false);
    if (a.ember?.damage && pay(1)) hit += a.ember.damage;
    if (a.ember?.pierce && pay(1)) pierce += a.ember.pierce;
    if (a.applies && (!a.applies.ember || pay(1))) extra += STATUS[a.applies.status]! * .8;
    for (const e of ember) if (pay(e.cost!.ember!)) { hit += e.do.damage ?? 0; pierce += e.do.pierce ?? 0; extra += yieldOf({ ...e, do: { ...e.do, damage: undefined, pierce: undefined } }); }
    const def = countSymbols(rollDice(rng, DEFENCES[i % DEFENCES.length]!)).shield;
    harm += Math.max(0, hit - Math.max(0, def - pierce));
  }
  const many = a.targeting === 'self' ? 1.6 : a.radius ? 1.5 : 1, twice = a.special === 'double' ? 1.9 : 1;
  const damage = (harm / rolls) * many * twice;
  // a weapon that swings once a turn wastes the second action; two hands leave no room for anything else; reach is worth something
  const pace = a.oncePerActivation ? 1.05 : 1.5;
  return { damage, miss: miss / rolls, power: (damage + (extra / rolls) * many) * pace + (a.style === 'melee' ? (a.range > 1 ? .4 : 0) : 1 + a.range * .12) - (it.hands === 2 ? .9 : 0) };
}

const DIE: Record<DieType, number> = { ivory: 0, crimson: 1.5, amber: 1.1, ash: .67, steel: 1, obsidian: 1.67 };
/** ♥ a round of the whole card. */
export function powerOf(it: ItemDef): number {
  const m = it.mods ?? {}, attack = swing(it);
  const flat = ((m.meleeDice ?? 0) + (m.rangedDice ?? 0) + (m.magicDice ?? 0)) * 1.9 + (m.defenseDice ?? 0) * .9 + (m.maxHp ?? 0) * .3 + (m.range ?? 0) * .35 + (m.healBonus ?? 0) * .6 + (m.speed ?? 0) * .55 + (m.stamina ?? 0) * .5
    + (it.defense ?? []).reduce((n, d) => n + DIE[d] * 1.35, 0) + (it.resist ?? []).reduce((n, x) => n + STATUS[x]! * .5, 0);
  return attack.power + flat + (it.fx ?? []).filter((e) => e.on !== 'ember' || !attack.power).reduce((n, e) => n + effectPower(e), 0);
}
/** ♥ of a single use of a consumable. */
export const doseOf = (it: ItemDef): number => (it.use ? 0 : (it.fx ?? []).reduce((n, e) => n + yieldOf(e) - (e.cost?.ap ? .8 : 0) - (e.cost?.hp ?? 0) * .6, 0));

/** What a class weapon is worth on its own, on average: the cards that only add dice to it are weighed on top. */
const OWN_WEAPON = { melee: 4.1, ranged: 5.4 };
/**
 * Gold a card should cost by its power, one line per act and kind of card. The lines are laid over the sixteen cards the market had before
 * the catalogue, whose prices the campaign's income was built around; they are not fitted to the new ones.
 */
const LINE = { weapon: { 1: [-36, 28], 2: [67, 35] }, gear: { 1: [80, 60], 2: [200, 55] }, dose: { 1: [25, 22], 2: [25, 22] } } as const;
export interface Weighed { id: string; act: 1 | 2; group: keyof typeof LINE; power: number; price: number; fair: number; off: number }
/** Price against power; `off` is how far from its line, in shares of it. */
export const weigh = (): Weighed[] => Object.values(ITEMS).filter((i) => i.market && i.price && !i.use).map((i) => {
  const group = i.kind === 'consumable' ? 'dose' : i.slot === 'weapon' ? 'weapon' : 'gear', act = i.market!;
  const power = group === 'dose' ? doseOf(i) : powerOf(i) + (group === 'weapon' && !ABILITIES[`w_${i.id}`] ? OWN_WEAPON[i.mods?.rangedDice ? 'ranged' : 'melee'] : 0), [base, slope] = LINE[group][act];
  const fair = Math.max(25, base + slope * power);
  return { id: i.id, act, group, power, price: i.price!, fair, off: i.price! / fair - 1 };
});
/** Widest gap between price and worth that still counts as balanced; prices move in steps of 25, so that much is always forgiven. */
export const BAND = .3;
export const inBand = (w: Weighed) => Math.abs(w.off) <= BAND || Math.abs(w.price - w.fair) <= 25;

/** Expected worth in gold of one draw of each pool, and how often it gives nothing. */
export const poolWorth = () => Object.values(POOLS).map((p) => {
  const odds = oddsOf(p), gold = (id?: string) => (id ? ITEMS[id]!.gold ?? 0 : 0);
  return { id: p.id, results: p.entries.length, gold: odds.reduce((n, o) => n + o.chance * (gold(o.entry.item) * (o.entry.n ?? 1) + (o.entry.gold ?? 0)), 0), empty: odds.filter((o) => o.entry.kind === 'empty').reduce((n, o) => n + o.chance, 0) };
});

/** How far each entry has come. Playable means every effect was set off on the bench and answered as its card says. */
export function review(art: (id: string) => ArtState): Record<string, { state: ContentState; art: ArtState }> {
  const wrong = new Set(catalogIssues().map((i) => i.id)), off = new Set(weigh().filter((w) => !inBand(w)).map((w) => w.id)), relics = new Set(RELIC_ROWS.map((r) => r.id));
  const ids = [...Object.values(ITEMS).filter((i) => i.market || i.relic || Object.values(POOLS).some((p) => p.entries.some((e) => e.item === i.id))).map((i) => i.id)];
  return Object.fromEntries(ids.map((id) => {
    const works = !rehearse({ id }).length && (!relics.has(id) || !RELICS[id]!.hollow.fx?.length || !rehearse({ id, hollow: true }).length);
    return [id, { state: wrong.has(id) ? 'DRAFT' : off.has(id) ? 'VALIDATED' : works ? 'GAMEPLAY_READY' : 'BALANCED', art: art(id) }];
  }));
}
export const shelfName = (id: string) => (ITEMS[id]?.family ? shelfOf(ITEMS[id]!.family!) : 'relic');
