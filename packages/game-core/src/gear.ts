/**
 * Runs what items and relics do (content/effects.ts, docs/OBJETOS.md). One engine for both sides: a hero's sources are the
 * things worn, a monster's are the relic it carries or shares and the one that hangs over the encounter. Effects answer on
 * their own when they help, never set off another effect (`Ctx.gearing`) and only spend a use when they did something.
 */
import type { Cell, DieRoll, GameState, Unit } from './types';
import type { AbilityDef } from './content/abilities';
import { ITEMS } from './content/items';
import { RELICS } from './content/relics';
import type { Cond, Effect, When } from './content/effects';
import { ELEVATION_RULES, chebyshev, isWalkable, levelGap, type GameMap } from './map';
import { hasLineOfSight } from './pathfinding';
import { countSymbols, rollDice } from './dice';
import { NEGATIVE_STATUSES, hasStatus, isBoss, maxHpOf, resists, staminaOf, unitDef } from './stats';
import {
  type Ctx, RuleError, addStatus, advanceClock, areaCells, bossFell, dealDamage, enemies, heal, heroes, isUnitVisible, living, pull, pushLog, removeStatus, shove, spawnAt, unitAt, walkPath,
} from './engine';
import { drawOmen } from './omens';
import { boost, brace, cannotShield, stride } from './specialization';
import { ref, type MsgKey } from './i18n';

/** Who and what an effect is about, besides its bearer. */
export interface Moment { foe?: Unit; ally?: Unit; cell?: Cell; a?: AbilityDef }
interface Source { id: string; fx: Effect[]; relic?: boolean; weapon?: boolean }
interface Live { src: Source; i: number; e: Effect }

// ====================================================================== whose effects, and which ones hold

const leads = (u: Unit) => !!u.captain || isBoss(u);
/** The relic over the whole encounter works while a captain or a herald stands to hold it up. */
export const fieldRelic = (s: GameState): string | undefined =>
  (s.arsenal?.field && enemies(s).some((e) => !e.dead && leads(e)) ? s.arsenal.field : undefined);

function sources(s: GameState, u: Unit): Source[] {
  if (u.side === 'hero') return Object.entries(u.equipment).flatMap(([slot, id]) => { const fx = ITEMS[id!]?.fx; return fx ? [{ id: id!, fx, weapon: slot === 'weapon' }] : []; });
  if (u.side !== 'enemy') return [];
  return [u.relic, fieldRelic(s)].flatMap((id) => { const fx = id ? RELICS[id]?.hollow.fx : undefined; return fx ? [{ id: id!, fx, relic: true }] : []; });
}

const stamp = (s: GameState, e: Effect) => (e.per === 'mission' ? 0 : s.round);
/** A relic's uses are the relic's own, whoever of its group spends them; an item's are its bearer's, so swapping never refills it. */
const bookOf = (s: GameState, u: Unit, src: Pick<Source, 'relic'>) => (src.relic ? s.arsenal?.spent : u.spent);
/** Uses an effect still has, or undefined when it is always on. */
export function usesLeft(s: GameState, u: Unit, id: string, i: number, e: Effect, relic = false): number | undefined {
  if (!e.per) return undefined;
  const c = bookOf(s, u, { relic })?.[`${id}#${i}`];
  return (e.uses ?? 1) - (c && c.at === stamp(s, e) ? c.n : 0);
}
function spend(s: GameState, u: Unit, { src, i, e }: Live): void {
  if (!e.per) return;
  const book = src.relic ? ((s.arsenal ??= { why: [] }).spent ??= {}) : (u.spent ??= {}), k = `${src.id}#${i}`, at = stamp(s, e);
  book[k] = { n: (book[k]?.at === at ? book[k]!.n : 0) + 1, at };
}

const friends = (s: GameState, u: Unit) => (u.side === 'hero' ? heroes(s) : enemies(s).filter((e) => e.awake)).filter(living);
const rivals = (s: GameState, u: Unit) => (u.side === 'hero' ? enemies(s).filter((e) => e.awake) : heroes(s)).filter(living);
const beside = (list: Unit[], c: Cell, but?: Unit) => list.filter((x) => x !== but && chebyshev(x, c) <= 1).length;

function met(s: GameState, map: GameMap, u: Unit, c: Cond, m: Moment): boolean {
  const t = m.foe;
  switch (c) {
    case 'melee': case 'ranged': case 'magic': return m.a?.style === c;
    case 'first': return u.loud !== s.round;
    case 'moved': return u.usedThisActivation.includes('moved');
    case 'still': return !u.usedThisActivation.includes('moved');
    case 'fresh': return !u.fatigue;
    case 'tired': return u.fatigue * 2 >= staminaOf(u);
    case 'hurt': return u.hp * 2 <= maxHpOf(u);
    case 'crowd': return beside(rivals(s, u), u) >= 2;
    case 'clear': return !beside(rivals(s, u), u);
    case 'company': return beside(friends(s, u), u, u) > 0;
    case 'clock': return !!s.clock;
    case 'high': return !!t && map.surfaceLevel(u.x, u.y, u.z) > map.surfaceLevel(t.x, t.y, t.z);
    case 'far': return !!t && chebyshev(u, t) >= 4;
    case 'near': return !!t && chebyshev(u, t) <= 1;
    case 'full': return !!t && t.hp >= maxHpOf(t);
    case 'bloodied': return !!t && t.hp * 2 <= maxHpOf(t);
    case 'leader': return !!t && leads(t);
    case 'alone': return !!t && !beside(friends(s, t), t, t);
    case 'afflicted': return !!t && NEGATIVE_STATUSES.some((x) => hasStatus(t, x));
    case 'burning': case 'poisoned': case 'immobilized': return !!t && !!hasStatus(t, c);
  }
}
/** A weapon's own effects follow only the attacks made with it. */
const ATTACKS: When[] = ['attack', 'ember', 'miss', 'hit', 'kill'];
const wields = (src: Source, a?: AbilityDef) => !src.weapon || !a || !!a.weaponAttack || a.weapon === src.id;

function live(s: GameState, map: GameMap, u: Unit, on: When, m: Moment): Live[] {
  return sources(s, u).flatMap((src) => src.fx.map((e, i) => ({ src, i, e })).filter(({ e, i }) =>
    e.on === on && (usesLeft(s, u, src.id, i, e, src.relic) ?? 1) > 0 && (!ATTACKS.includes(on) || wields(src, m.a)) && (e.if ?? []).every((c) => met(s, map, u, c, m))));
}

function told(ctx: Ctx, u: Unit, src: Source, target?: Unit): void {
  ctx.events.push({ type: 'gear', unitId: u.id, itemId: src.id, targetId: target?.id });
  const seen = src.relic ? ctx.s.arsenal?.brought?.[src.id] : undefined;
  if (seen) seen.used++;
  const on = target && target !== u;
  pushLog(ctx, on ? 'gearOn' : 'gear', { unit: ref.unit(u.defId), item: src.relic ? ref.relic(src.id) : ref.item(src.id), ...(on ? { target: ref.unit(target.defId) } : {}) }, src.relic ? 'danger' : 'info');
}

// ====================================================================== an attack

/** What both sides' gear adds to this attack, without spending anything: the engine, the bot and the preview all read it. */
export function gearBonus(s: GameState, map: GameMap, attacker: Unit, target: Unit, a: AbilityDef): { damage: number; pierce: number; armor: number } {
  const sum = (l: Live[], k: 'damage' | 'pierce' | 'armor') => l.reduce((n, x) => n + (x.e.do[k] ?? 0), 0);
  const mine = live(s, map, attacker, 'attack', { foe: target, a }), theirs = live(s, map, target, 'guard', { foe: attacker, a });
  return { damage: sum(mine, 'damage'), pierce: sum(mine, 'pierce'), armor: sum(theirs, 'armor') };
}
export const gearRange = (s: GameState, map: GameMap, u: Unit, a: AbilityDef): number => live(s, map, u, 'attack', { a }).reduce((n, x) => n + (x.e.do.range ?? 0), 0);

/** The attack is made: limited bonuses that counted are spent. A miss spends nothing. */
export function spendGear(ctx: Ctx, attacker: Unit, victims: Unit[], a: AbilityDef, miss: boolean): void {
  if (miss) return;
  const { s, map } = ctx, used = new Map<string, Live>();
  for (const v of victims) {
    for (const x of live(s, map, attacker, 'attack', { foe: v, a })) if (x.e.per) used.set(`${x.src.id}#${x.i}`, x);
    for (const x of live(s, map, v, 'guard', { foe: attacker, a })) if (x.e.per) { spend(s, v, x); told(ctx, v, x.src); }
  }
  for (const x of used.values()) { spend(s, attacker, x); told(ctx, attacker, x.src); }
}

/** A missed roll that some gear rolls again: the ✕, or the die that came up shortest. */
export function gearReroll(ctx: Ctx, attacker: Unit, a: AbilityDef, rolled: DieRoll[], need: number): DieRoll[] {
  const c = countSymbols(rolled), of = (r: DieRoll) => countSymbols([r]);
  if (!c.miss && c.range >= need) return rolled;
  const x = live(ctx.s, ctx.map, attacker, 'miss', { a }).find((l) => l.e.do.reroll);
  if (!x) return rolled;
  const i = c.miss ? rolled.findIndex((r) => of(r).miss > 0) : rolled.reduce((low, r, k) => (of(r).range < of(rolled[low]!).range ? k : low), 0);
  spend(ctx.s, attacker, x);
  told(ctx, attacker, x.src);
  return rolled.map((r, k) => (k === i ? rollDice(ctx.s, [r.die])[0]! : r));
}

/** ✦ left after the card's own, spent on harm and piercing where they count. Each option pays its own ✦, once per attack. */
export function gearEmbers(ctx: Ctx, attacker: Unit, target: Unit, a: AbilityDef, left: number, defense: number): { damage: number; pierce: number; spent: number } {
  const out = { damage: 0, pierce: 0, spent: 0 };
  for (const x of live(ctx.s, ctx.map, attacker, 'ember', { foe: target, a })) {
    const { damage = 0, pierce = 0 } = x.e.do, price = x.e.cost?.ember ?? 1;
    if (price > left - out.spent || !(damage || (pierce && defense > out.pierce))) continue;
    out.damage += damage; out.pierce += pierce; out.spent += price;
    spend(ctx.s, attacker, x);
    told(ctx, attacker, x.src);
  }
  return out;
}

/** A blow has been dealt: ✦ still in hand, wounds, kills and what the wounded one answers with. Returns the ✦ spent. */
export function gearStruck(ctx: Ctx, attacker: Unit, target: Unit, a: AbilityDef, taken: number, left: number): number {
  if (taken <= 0 || ctx.gearing) return 0;
  const m: Moment = { foe: target, a };
  let spent = 0;
  if (living(attacker)) {
    // one roll against several: what its bearer gets from it comes once
    const fresh = (x: Live) => { const k = `${x.src.id}#${x.i}`; if (!ctx.swept || x.e.to === 'foe') return true; return !ctx.swept.has(k) && !!ctx.swept.add(k); };
    for (const x of live(ctx.s, ctx.map, attacker, 'ember', m)) {
      const price = x.e.cost?.ember ?? 1;
      if (x.e.do.damage || x.e.do.pierce || price > left - spent || !fresh(x)) continue;
      if (run(ctx, attacker, x, m)) spent += price;
    }
    for (const x of live(ctx.s, ctx.map, attacker, 'hit', m)) if (fresh(x)) run(ctx, attacker, x, m);
    if (target.dead || target.downed) moment(ctx, attacker, 'kill', m);
  }
  if (living(target)) moment(ctx, target, 'struck', { foe: attacker, a });
  return spent;
}

// ====================================================================== any other moment

/** Every effect of a figure that answers at this moment. */
export function moment(ctx: Ctx, u: Unit, on: When, m: Moment = {}): void {
  if (ctx.gearing) return;
  for (const x of live(ctx.s, ctx.map, u, on, m)) if (!x.e.do.reroll) run(ctx, u, x, m);
}
/** Something keeps it up when it was about to fall: the health it is left with. */
export function gearStand(ctx: Ctx, u: Unit): number {
  const x = live(ctx.s, ctx.map, u, 'fall', {})[0];
  if (!x) return 0;
  spend(ctx.s, u, x);
  told(ctx, u, x.src);
  return x.e.do.stand ?? 0;
}
/** The encounter's relic, at moments that belong to nobody: the Hollow's round, a chest, one of its own falling. */
export function fieldMoment(ctx: Ctx, on: 'round' | 'chest' | 'fell', m: Moment & { fallen?: Unit } = {}): void {
  const { s } = ctx, id = fieldRelic(s), holder = enemies(s).filter((e) => !e.dead && leads(e)).sort((p, q) => Number(isBoss(q)) - Number(isBoss(p)))[0];
  if (!id || !holder || ctx.gearing || s.phase === 'victory' || s.phase === 'defeat') return;
  const src: Source = { id, fx: RELICS[id]!.hollow.fx ?? [], relic: true };
  for (const [i, e] of src.fx.entries()) {
    if (e.on !== on || (usesLeft(s, holder, id, i, e, true) ?? 1) <= 0 || !(e.if ?? []).every((c) => met(s, ctx.map, holder, c, m))) continue;
    if (e.do.summon) {
      // nothing that stands for a mission's goal comes back: hearts, thrones, what has to be destroyed
      if (!m.fallen || leads(m.fallen) || !unitDef(m.fallen).movement || m.fallen.defId === ctx.map.def.mission?.destroy || !spawnAt(ctx, m.fallen.defId, e.do.summon)) continue;
      spend(s, holder, { src, i, e }); told(ctx, holder, src);
      continue;
    }
    const pick = e.to === 'foe' ? best(ctx, holder, e) : undefined;
    if (e.to === 'foe' && !pick) continue;
    run(ctx, holder, { src, i, e }, { ...m, foe: pick });
  }
}

/** Would the effect change anything on this figure? Uses are never thrown away. */
export function helps(s: GameState, map: GameMap, u: Unit, t: Unit, e: Effect): number {
  const o = e.do, ours = t.side === u.side;
  let n = 0;
  if (ours) {
    if (o.heal && !t.dead && (t.downed || t.hp < maxHpOf(t))) n += Math.min(o.heal, maxHpOf(t) - t.hp) + (t.downed ? 6 : 0);
    if (t.downed) return n;
    if (o.rest && t.side === 'hero') n += Math.min(o.rest, t.fatigue);
    if (o.move) n += o.move / 2;
    if (o.shield && !cannotShield(t)) n += Math.max(0, o.shield - (hasStatus(t, 'shielded')?.value ?? 0));
    if (o.edge) n += Math.max(0, o.edge - (t.edge?.damage ?? 0));
    if (o.guard) n += Math.max(0, o.guard - (t.guard?.value ?? 0)) * 0.8;
    if (o.bless && !hasStatus(t, 'blessed')) n += 1.5;
    if (o.cleanse) n += Math.min(o.cleanse, NEGATIVE_STATUSES.filter((x) => hasStatus(t, x)).length) * 1.5;
    if (o.surge) n += o.surge;
    if (o.act) n += 3;
    if (o.recharge && Object.keys(t.spent ?? {}).length) n += 2;
    return n;
  }
  if (!living(t)) return 0;
  if (o.harm) n += o.harm * 1.5 + (o.harm >= t.hp ? 4 : 0);
  if (o.status && !hasStatus(t, o.status) && !resists(t, o.status)) n += 2;
  if (o.drain && t.side === 'hero') n += Math.min(o.drain, Math.max(0.5, staminaOf(t) - t.fatigue));
  if (o.slow) n += o.slow > (t.slow ?? 0) ? 1 : 0;
  if (o.push && unitDef(t).movement) n += 1;
  if (o.pull && unitDef(t).movement && chebyshev(u, t) > 1 && !hasStatus(t, 'immobilized')) n += u.side === 'hero' ? 1.5 : 2 + (beside(friends(s, t), t, t) ? 0 : -1);
  return n;
}
/** The rival an unaimed effect of the Hollow falls on. Only what everyone can see counts. */
function best(ctx: Ctx, u: Unit, e: Effect): Unit | undefined {
  return rivals(ctx.s, u).filter((t) => chebyshev(u, t) <= (e.reach ?? 1)).map((t) => ({ t, n: helps(ctx.s, ctx.map, u, t, e) })).filter((x) => x.n > 0).sort((p, q) => q.n - p.n || p.t.hp - q.t.hp)[0]?.t;
}

/** Figures an effect reaches. */
export function aimed(s: GameState, map: GameMap, u: Unit, e: Effect, m: Moment): Unit[] {
  const within = (l: Unit[], c: Cell, r: number) => l.filter((x) => chebyshev(x, c) <= r);
  switch (e.to ?? 'self') {
    case 'self': case 'spot': return [u];
    case 'foe': return m.foe ? [m.foe] : [];
    case 'other': return m.foe ? within(rivals(s, u), m.foe, e.radius ?? 1).filter((x) => x !== m.foe && isUnitVisible(s, map, x)).sort((p, q) => chebyshev(p, m.foe!) - chebyshev(q, m.foe!) || p.hp - q.hp).slice(0, 1) : [];
    // whoever was chosen or healed; otherwise the one who needs it most
    case 'ally': return m.ally ? [m.ally] : within(friends(s, u), u, e.reach ?? 1).map((t) => ({ t, n: helps(s, map, u, t, e) })).sort((p, q) => q.n - p.n).slice(0, 1).map((x) => x.t);
    case 'allies': return within(friends(s, u), u, e.radius ?? 1);
    case 'foes': return within(rivals(s, u), u, e.radius ?? 1).filter((x) => isUnitVisible(s, map, x));
    case 'blast': return m.cell ? within(rivals(s, u), m.cell, e.radius ?? 1).filter((x) => isUnitVisible(s, map, x)) : [];
  }
}

const CURSES: (keyof Effect['do'])[] = ['harm', 'drain'];
/** Runs one effect. False, and nothing spent, when it would do nothing. */
function run(ctx: Ctx, u: Unit, x: Live, m: Moment): boolean {
  const { s, map } = ctx, { e } = x, o = e.do;
  const all = aimed(s, map, u, e, m);
  // what an item costs its own bearer is no choice of theirs
  const price = (e.to ?? 'self') === 'self' && CURSES.some((k) => o[k]);
  const wide = o.gold || o.reveal || o.omen || o.clock || o.blink || o.refund;
  const hit = price ? all : all.filter((t) => helps(s, map, u, t, e) > 0);
  if (!hit.length && !wide) return false;
  if (o.reveal && !hiddenNear(s, u, o.reveal).length && !hit.some((t) => helps(s, map, u, t, { ...e, do: { ...o, reveal: undefined } }) > 0)) return false;
  if (o.clock && !s.clock) return false;
  spend(s, u, x);
  if (e.per || !o.surge) told(ctx, u, x.src, hit.length === 1 ? hit[0] : undefined); // what every monster of a group does every turn is not news
  apply(ctx, u, e, hit, m);
  return true;
}
const hiddenNear = (s: GameState, u: Unit, r: number) => Object.values(s.objects).filter((t) => (t.kind === 'trap' || t.kind === 'trapped_chest') && !t.detected && ['armed', 'closed'].includes(t.state) && chebyshev(t, u) <= r);

function apply(ctx: Ctx, u: Unit, e: Effect, hit: Unit[], m: Moment): void {
  const { s } = ctx, o = e.do;
  ctx.gearing = true;
  try {
    if (o.gold) { s.goldFound = (s.goldFound ?? 0) + o.gold; ctx.events.push({ type: 'loot', heroId: u.id, itemIds: [], gold: o.gold }); }
    if (o.reveal) for (const t of hiddenNear(s, u, o.reveal)) { t.detected = true; ctx.events.push({ type: 'object', objectId: t.id, state: t.kind === 'trap' ? 'revealed' : 'disarmed', byId: u.id }); }
    for (let i = o.omen ?? 0; i > 0; i--) drawOmen(ctx);
    if (o.clock) advanceClock(ctx, o.clock);
    if (o.refund) u.ap += 1;
    if (o.act) u.ap += o.act;
    if (o.recharge) delete u.spent;
    if (o.blink && m.cell) {
      u.usedThisActivation.push('moved');
      walkPath(ctx, u, [{ x: u.x, y: u.y, ...(u.z ? { z: u.z } : {}) }, m.cell], 'teleport');
    }
    for (const t of hit) {
      if (o.heal) heal(ctx, u, t, o.heal);
      if (o.rest && t.side === 'hero') t.fatigue = Math.max(0, t.fatigue - o.rest);
      if (o.move && t.side === 'hero') stride(ctx, t, o.move);
      if (o.shield) addStatus(ctx, t, 'shielded', 2, o.shield);
      if (o.edge) boost(ctx, t, o.edge);
      if (o.guard) brace(ctx, t, o.guard);
      if (o.bless) addStatus(ctx, t, 'blessed', 2);
      if (o.surge) t.surge = Math.max(t.surge ?? 0, o.surge);
      for (const st of NEGATIVE_STATUSES.filter((x) => hasStatus(t, x)).slice(0, o.cleanse ?? 0)) removeStatus(ctx, t, st);
      if (o.drain && t.side === 'hero') {
        // forced fatigue that does not fit becomes harm (§6)
        const fits = Math.min(o.drain, Math.max(0, staminaOf(t) - t.fatigue));
        t.fatigue += fits;
        if (o.drain > fits) hurt(ctx, u, t, o.drain - fits);
      }
      if (o.slow) t.slow = Math.max(t.slow ?? 0, o.slow);
      if (o.status) addStatus(ctx, t, o.status, o.rounds ?? 1);
      for (let i = 0; i < (o.push ?? 0) && living(t) && shove(ctx, u, t); i++);
      if (o.pull && living(t)) pull(ctx, u, t, o.pull);
      if (o.harm) hurt(ctx, u, t, o.harm);
    }
  } finally { delete ctx.gearing; }
}
function hurt(ctx: Ctx, by: Unit, t: Unit, n: number): void {
  if (t.dead || t.downed) return;
  dealDamage(ctx, t, n, by.id, true);
  if (isBoss(t) && t.dead) bossFell(ctx, t);
}

// ====================================================================== items a hero uses by hand

export type UseTarget = { unitId?: string; cell?: Cell };
/** The effect a hero sets off by hand: that of a consumable in the pack, or of something worn. */
export function handUse(hero: Unit, itemId: string): { e: Effect; i: number; worn: boolean } | undefined {
  const it = ITEMS[itemId], worn = it?.kind === 'equipment';
  if (!it?.fx || (worn ? !Object.values(hero.equipment).includes(itemId) : !hero.inventory.includes(itemId))) return undefined;
  const i = it.fx.findIndex((e) => e.on === 'use');
  return i < 0 ? undefined : { e: it.fx[i]!, i, worn };
}

/** Why a hero cannot use an item on that target now, or undefined: the engine, the bot and the interface ask the same question. */
export function useBlock(s: GameState, map: GameMap, hero: Unit, itemId: string, target: UseTarget): MsgKey | undefined {
  const use = handUse(hero, itemId);
  if (!use) return 'noSuchItem';
  const { e, i } = use, cost = e.cost ?? {}, reach = e.reach ?? 1, t = target.unitId ? s.units[target.unitId] : undefined, c = target.cell;
  if ((usesLeft(s, hero, itemId, i, e) ?? 1) <= 0) return 'itemSpent';
  if (hero.ap < (cost.ap ?? 0)) return 'noAp';
  if (cost.fatigue && hero.fatigue + cost.fatigue > staminaOf(hero)) return 'itemTooTired';
  if (cost.hp && hero.hp <= cost.hp) return 'itemTooHurt';
  const sees = (x: Cell) => (x.x === hero.x && x.y === hero.y) || hasLineOfSight(s, map, hero, x);
  switch (e.to) {
    case 'foe':
      if (!t || t.side !== 'enemy' || t.dead) return 'pickEnemy';
      if (!isUnitVisible(s, map, t)) return 'cannotSeeEnemy';
      if (chebyshev(hero, t) > reach) return 'targetOutOfRange';
      if (!sees(t)) return 'noLos';
      break;
    case 'ally':
      if (!t || t.side !== 'hero' || t.dead || t.hidden) return 'pickAlly';
      if (chebyshev(hero, t) > reach || (reach === 1 && levelGap(map, hero, t) > ELEVATION_RULES.meleeLevels)) return 'allyOutOfRange';
      if (!sees(t)) return 'noLos';
      break;
    case 'blast': case 'spot': {
      // it comes from the player's machine
      if (!c || !Number.isInteger(c.x) || !Number.isInteger(c.y) || !map.inBounds(c.x, c.y) || !map.surfaces(c.x, c.y).includes(c.z ?? 0)) return 'pickCell';
      if (chebyshev(hero, c) > reach) return 'cellOutOfRange';
      if (!sees(c)) return 'noLos';
      const area = map.areaAt(c.x, c.y);
      if (area && !s.revealedAreas.includes(area)) return 'unexplored';
      if (e.to === 'spot' && (!isWalkable(s, map, c.x, c.y, c.z) || unitAt(s, c.x, c.y, c.z ?? 0))) return 'cellMustBeFree';
      break;
    }
  }
  if (e.do.reveal || e.do.blink) return undefined;
  const on = aimed(s, map, hero, e, { foe: t, ally: t, cell: c });
  return on.some((x) => helps(s, map, hero, x, e) > 0) ? undefined : 'itemNoUse';
}

/** Everywhere the item can be aimed at now; one empty target when it asks for none. */
export function useTargets(s: GameState, map: GameMap, hero: Unit, itemId: string): UseTarget[] {
  const use = handUse(hero, itemId);
  if (!use) return [];
  const { to, reach = 1 } = use.e;
  const all: UseTarget[] = to === 'foe' || to === 'ally' ? Object.values(s.units).filter((u) => u.side === (to === 'foe' ? 'enemy' : 'hero')).map((u) => ({ unitId: u.id }))
    : to === 'blast' || to === 'spot' ? areaCells(map, hero, reach).flatMap((c) => map.surfaces(c.x, c.y).map((z) => ({ cell: { x: c.x, y: c.y, ...(z ? { z } : {}) } }))) : [{}];
  return all.filter((t) => !useBlock(s, map, hero, itemId, t));
}

export function useGear(ctx: Ctx, hero: Unit, itemId: string, target: UseTarget): void {
  const { s, map } = ctx, why = useBlock(s, map, hero, itemId, target);
  if (why) throw new RuleError({ key: why, args: { item: ref.item(itemId) } });
  const { e, i, worn } = handUse(hero, itemId)!, t = target.unitId ? s.units[target.unitId] : undefined, m: Moment = { foe: t, ally: t, cell: target.cell };
  hero.ap -= e.cost?.ap ?? 0;
  hero.fatigue += e.cost?.fatigue ?? 0;
  if (e.cost?.hp) { hero.hp -= e.cost.hp; ctx.events.push({ type: 'damage', targetId: hero.id, amount: e.cost.hp, hpAfter: hero.hp, source: itemId, killed: false, downed: false }); }
  const x: Live = { src: { id: itemId, fx: ITEMS[itemId]!.fx! }, i, e };
  if (worn) spend(s, hero, x); else hero.inventory.splice(hero.inventory.indexOf(itemId), 1);
  ctx.events.push({ type: 'itemUsed', heroId: hero.id, itemId, targetId: t?.id ?? hero.id });
  pushLog(ctx, t && t !== hero ? 'usesItemOn' : 'usesItem', { hero: ref.unit(hero.defId), item: ref.item(itemId), target: ref.unit((t ?? hero).defId) }, 'info');
  apply(ctx, hero, e, aimed(s, map, hero, e, m), m);
  if (!worn) consumed(ctx, hero, !!e.cost?.ap);
}
/** A consumable has just been spent. Getting the action back needs one to have been paid. */
export function consumed(ctx: Ctx, hero: Unit, paid: boolean): void {
  if (!living(hero) || ctx.gearing) return;
  for (const x of live(ctx.s, ctx.map, hero, 'consume', {})) if (paid || !x.e.do.refund) run(ctx, hero, x, {});
}

/** A monster's own use of the relic it bears, once decided by the Hollow (arsenal.ts). */
export function useRelic(ctx: Ctx, e: Unit, i: number, m: Moment): boolean {
  const id = e.relic!, fx = RELICS[id]!.hollow.fx!;
  if ((usesLeft(ctx.s, e, id, i, fx[i]!, true) ?? 1) <= 0) return false;
  return run(ctx, e, { src: { id, fx, relic: true }, i, e: fx[i]! }, m);
}
