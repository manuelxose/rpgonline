/**
 * The Hollow's relics (REGLAMENTO §20.5): which ones it brings to a mission, who bears them and when each one is used. Every
 * decision scores its options with what is on the table for all to see, never the heroes' packs, and is written down.
 */
import type { Cell, GameState, Unit } from './types';
import { RELICS, type RelicDef } from './content/relics';
import type { Cond, Effect, Ops } from './content/effects';
import { ABILITIES } from './content/abilities';
import { chebyshev, type GameMap } from './map';
import { hasLineOfSight } from './pathfinding';
import { abilitiesOf, isBoss, maxHpOf, unitDef, weaponSkillOf } from './stats';
import { type Ctx, enemies, heroes, living, name } from './engine';
import { aimed, helps, useRelic, usesLeft, type Moment } from './gear';
import { veiled } from './specialization';

/** Relics at once by act; one fewer for a party that comes from two defeats in a row, so a bad run does not feed itself. */
export const RELIC_BUDGET = { 1: 2, 2: 3 } as const;
export const budgetOf = (s: GameState): number => Math.max(1, RELIC_BUDGET[s.act ?? 1] - ((s.mercy ?? 0) >= 2 ? 1 : 0));

const WORTH: Partial<Record<keyof Ops, number>> = {
  damage: 1.2, pierce: .6, armor: 1, reroll: 2, heal: .9, shield: .9, edge: 1, guard: .8, harm: 1.5, drain: 1, slow: .6, push: .7, pull: .8, stand: 1.2, surge: .5, summon: 3, omen: 2, clock: 4,
};
interface Table { size: number; melee: number; ranged: number; magic: number; chests: number; clock: boolean; group: number }

/** How often a condition can be counted on against this party. */
function likely(c: Cond, t: Table): number {
  if (c === 'melee' || c === 'ranged' || c === 'magic') return t[c] / t.size;
  if (c === 'clock') return t.clock ? 1 : 0;
  if (c === 'company') return t.group > 1 ? .7 : .3;
  return .5;
}
function worth(e: Effect, t: Table, shared: number): number {
  const each = Object.entries(e.do).reduce((n, [k, v]) => n + (WORTH[k as keyof Ops] ?? 0) * (typeof v === 'number' ? v : 1), 0) + (e.do.status ? 2 : 0);
  const wide = e.to === 'foes' || e.to === 'blast' ? 1.6 : e.to === 'allies' ? 1.4 : 1;
  // a mission lasts some six rounds with monsters in it
  const times = e.per === 'mission' ? (e.uses ?? 1) : e.per ? 4 : 5 * shared;
  const chance = (e.if ?? []).reduce((n, c) => n * likely(c, t), 1) * (e.on === 'chest' ? Math.min(1, t.chests / (e.uses ?? 1)) : 1);
  return each * wide * times * chance;
}
const DIE = { crimson: 5, amber: 4, ash: 2.5, steel: 4, obsidian: 6, ivory: 0 };
/** What a relic is worth here, on this many figures. */
export function relicWorth(r: RelicDef, t: Table): number {
  const h = r.hollow, shared = h.scope === 'herald' ? 1 : h.scope === 'group' ? Math.min(3, t.group) * .7 : 1.5;
  return (h.dice ? DIE[h.dice] : 0) + (h.defense ? DIE[h.defense] : 0) + (h.maxHp ?? 0) * .6 + (h.movement ?? 0) * 1.5 + (h.fx ?? []).reduce((n, e) => n + worth(e, t, shared), 0);
}

function tableOf(s: GameState): Table {
  const party = heroes(s), style = party.map((h) => ABILITIES[weaponSkillOf(h)]?.style ?? ABILITIES[abilitiesOf(h)[0] ?? '']?.style);
  const n = (k: string) => style.filter((x) => x === k).length;
  return {
    size: Math.max(1, party.length), melee: n('melee'), ranged: n('ranged'), magic: n('magic'), clock: !!s.clock, group: 1,
    chests: Object.values(s.objects).filter((o) => o.kind === 'chest' || o.kind === 'trapped_chest').length,
  };
}

/** Hands out the relics the Hollow owns for this board: the best use of each, one per bearer and one over the encounter, within the budget. */
export function planArsenal(s: GameState): void {
  if (!s.relics?.length) return;
  const { spent, lost = [], brought = {} } = s.arsenal ?? {}, why: string[] = [], table = tableOf(s);
  const heralds = enemies(s).filter((u) => isBoss(u) && !u.dead), groups = new Map<string, Unit[]>();
  for (const u of enemies(s)) if (!isBoss(u) && !u.dead && unitDef(u).movement) groups.set(u.defId, [...(groups.get(u.defId) ?? []), u]);
  const leader = heralds.length > 0 || enemies(s).some((u) => u.captain && !u.dead);
  const options = s.relics.filter((id) => RELICS[id]).flatMap((id) => {
    const r = RELICS[id]!, name = r.name;
    if (lost.includes(id)) { why.push(`${name}: perdida esta misión con quien la llevaba.`); return []; }
    const at = (bearer: string, group: number, on: Unit[]) => ({ id, r, bearer, on, score: relicWorth(r, { ...table, group }) });
    const out = r.hollow.scope === 'herald' ? heralds.map((u) => at(u.id, 1, [u])) : r.hollow.scope === 'group' ? [...groups].map(([k, us]) => at(k, us.length, us)) : leader ? [at('field', 1, [])] : [];
    if (!out.length) why.push(`${name}: nadie aquí puede llevarla.`);
    return out;
  }).sort((p, q) => q.score - p.score || p.id.localeCompare(q.id) || p.bearer.localeCompare(q.bearer));
  const taken = new Set<string>(), given = new Set<string>(), budget = budgetOf(s);
  const plan: NonNullable<GameState['arsenal']> = { why, brought, ...(spent ? { spent } : {}), ...(lost.length ? { lost } : {}) };
  for (const o of options) {
    if (given.has(o.id)) continue;
    if (given.size >= budget || taken.has(o.bearer) || o.score <= 0) continue;
    given.add(o.id); taken.add(o.bearer);
    if (o.bearer === 'field') plan.field = o.id;
    brought[o.id] ??= { by: o.on[0]?.defId ?? 'field', used: 0 };
    for (const u of o.on) { u.relic = o.id; u.maxHp = u.hp = maxHpOf(u); }
    why.push(`${o.r.name} → ${o.bearer === 'field' ? 'todo el encuentro' : `${name(o.on[0]!)}${o.on.length > 1 ? ` ×${o.on.length}` : ''}`} · utilidad ${o.score.toFixed(1)}.`);
  }
  for (const id of new Set(options.map((o) => o.id))) if (!given.has(id)) {
    const top = options.find((o) => o.id === id)!;
    why.push(`${top.r.name}: se queda fuera · utilidad ${top.score.toFixed(1)}, ${given.size >= budget ? `límite de ${budget}` : 'otro portador la supera'}.`);
  }
  s.arsenal = plan;
}

/** Its bearer has fallen, or the last of its group: the relic is silent for the rest of the mission. */
export function silence(s: GameState, u: Unit): string | undefined {
  if (!u.relic || enemies(s).some((x) => x !== u && !x.dead && x.relic === u.relic)) return undefined;
  ((s.arsenal ??= { why: [] }).lost ??= []).push(u.relic);
  return u.relic;
}

function trace(ctx: Ctx, text: string): void {
  ctx.s.aiTrace.push(text);
  if (ctx.s.aiTrace.length > 30) ctx.s.aiTrace.shift();
}

/** Before a monster acts: is now the time to use its relic? The bar falls as the mission goes on, and at once when its bearer is failing: a use nobody spends is worth nothing. */
export function considerRelic(ctx: Ctx, e: Unit): void {
  const { s, map } = ctx, r = e.relic ? RELICS[e.relic] : undefined;
  if (!r || e.dead) return;
  const bar = e.hp * 2 <= maxHpOf(e) ? 1.2 : Math.max(1.2, Math.round(24 - 2 * (s.round - 1)) / 10);
  for (const [i, fx] of (r.hollow.fx ?? []).entries()) {
    const left = fx.on === 'use' ? usesLeft(s, e, r.id, i, fx, true) ?? 1 : 0;
    if (left <= 0) continue;
    const best = choices(s, map, e, fx).sort((p, q) => q.score - p.score)[0];
    const about = best && `${best.on.map(name).join(', ')} · utilidad ${best.score.toFixed(1)}`;
    if (!best || best.score < bar) { trace(ctx, `${name(e)} guarda ${r.name}: ${about ? `${about}, por debajo de ${bar}` : 'sin nadie al alcance'}.`); continue; }
    if (useRelic(ctx, e, i, best.m)) trace(ctx, `${name(e)} usa ${r.name} sobre ${about} (mínimo ${bar}, quedan ${left - 1}).`);
  }
}
function choices(s: GameState, map: GameMap, e: Unit, fx: Effect): { m: Moment; on: Unit[]; score: number }[] {
  const seen = heroes(s).filter((h) => living(h) && !(chebyshev(e, h) > 2 && veiled(s, map, h)) && chebyshev(e, h) <= (fx.reach ?? 1) && hasLineOfSight(s, map, e, h));
  const moments: Moment[] = fx.to === 'foe' ? seen.map((h) => ({ foe: h })) : fx.to === 'blast' ? seen.map((h) => ({ cell: { x: h.x, y: h.y } as Cell })) : [{}];
  return moments.map((m) => {
    const on = aimed(s, map, e, fx, m).filter((t) => helps(s, map, e, t, fx) > 0);
    return { m, on, score: on.reduce((n, t) => n + helps(s, map, e, t, fx), 0) };
  }).filter((o) => o.on.length);
}
