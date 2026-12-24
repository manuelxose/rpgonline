/**
 * A bare board where every effect of the catalogue is set off for real: the conditions it asks for are laid out, or one of them is
 * broken on purpose. The tests (bench.spec.ts) and the auditor (tools/items.ts) read the same answers.
 */
import type { Cell, GameEvent, GameState, StatusId, Unit } from './types';
import { ABILITIES, ability, type AbilityDef } from './content/abilities';
import { ITEMS } from './content/items';
import { RELICS } from './content/relics';
import type { Cond, Effect } from './content/effects';
import { MAPS, getMap, registerMap, type MapDef } from './map';
import { countSymbols } from './dice';
import { maxHpOf, staminaOf } from './stats';
import { type Ctx, createGame, resolveAttack } from './engine';
import { fieldMoment, gearBonus, gearRange, gearStand, handUse, moment, useBlock, useGear, useRelic, type Moment, type UseTarget } from './gear';

const W = 16, H = 11;
const BENCH: MapDef = {
  id: 'bench', name: 'Banco de pruebas', intro: '', rows: ['#'.repeat(W), ...Array<string>(H - 2).fill(`#${'.'.repeat(W - 2)}#`), '#'.repeat(W)],
  areas: [{ id: 'all', name: 'Todo', rect: { x0: 1, y0: 1, x1: W - 2, y1: H - 2 } }], startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }], enemies: [{ defId: 'hollow_guard', x: 14, y: 9 }, { defId: 'hollow_guard', x: 13, y: 9 }],
  reinforcementSpawns: [{ x: 14, y: 1 }], loot: {}, decor: [], objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }],
};
/** The west half stands two levels over the east one. */
const LEDGE: MapDef = { ...BENCH, id: 'bench_ledge', elevation: Array.from({ length: H }, () => '3'.repeat(7) + '0'.repeat(W - 7)) };

/** What bears the effect: an item on a hero, or the Hollow's face of a relic. */
export interface Bearer { id: string; hollow?: boolean }
export const effectsOf = (b: Bearer): Effect[] => (b.hollow ? RELICS[b.id]!.hollow.fx : ITEMS[b.id]!.fx) ?? [];
export interface Stage { s: GameState; c: Ctx; u: Unit; ally: Unit; foe: Unit; foe2: Unit; card: AbilityDef }

const STRIKE = { melee: 'rusty_blade', ranged: 'w_hedge_bow', magic: 'w_cinder_wand' } as const;
const AILING: Partial<Record<Cond, StatusId>> = { afflicted: 'weakened', burning: 'burning', poisoned: 'poisoned', immobilized: 'immobilized' };

/** Lays the board out so that everything `e` asks for holds, except `broken`. */
export function stage(b: Bearer, e: Effect, broken?: Cond): Stage {
  const wants = (c: Cond) => !!e.if?.includes(c) && c !== broken, breaks = (c: Cond) => c === broken;
  const map = wants('high') ? LEDGE : BENCH;
  if (!MAPS[map.id]) registerMap(map);
  const s = createGame({ seed: 1, owners: { kael: 'p', maelis: 'p' }, heroes: ['kael', 'maelis'], mapId: map.id });
  s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
  const [h1, h2] = [s.units['kael']!, s.units['maelis']!], [e1, e2] = Object.values(s.units).filter((x) => x.side === 'enemy') as [Unit, Unit];
  const [u, ally, foe, foe2] = b.hollow ? [e1, e2, h1, h2] : [h1, h2, e1, e2];
  for (const x of [u, ally, foe, foe2]) { x.equipment = {}; x.inventory = []; x.awake = true; delete x.captain; }
  for (const x of [h1, h2]) x.fatigue = 2;
  // who bears it
  const it = ITEMS[b.id]!, face = b.hollow ? RELICS[b.id]!.hollow : undefined;
  if (face) {
    if (face.scope === 'field') { s.arsenal = { why: [], field: b.id }; u.captain = true; } else { u.relic = b.id; if (face.scope === 'group') ally.relic = b.id; }
  } else if (it.kind === 'equipment') u.equipment[it.slot!] = b.id; else u.inventory = [b.id];
  // sturdy enough to live through the rolls, but its own side with wounds to tend
  for (const x of [foe, foe2]) x.hp = x.maxHp = 50;
  for (const x of [u, ally]) { x.maxHp = maxHpOf(x); x.hp = e.on === 'struck' ? 50 : Math.max(1, x.maxHp - 4); }
  // the blow it goes with: its own if it is a weapon
  const own = ABILITIES[`w_${b.id}`], style = (['melee', 'ranged', 'magic'] as const).find((x) => e.if?.includes(x));
  const other = style === 'melee' ? 'ranged' : 'melee';
  const card = ability(own && ['attack', 'ember', 'miss', 'hit', 'kill'].includes(e.on) ? own.id : STRIKE[style && breaks(style) ? other : style ?? (wants('far') ? 'ranged' : 'melee')]);
  // where everyone stands
  const reach = e.on === 'use' || e.on === 'round' ? Math.min(3, e.reach ?? e.radius ?? 1) : 1;
  const d = wants('far') || breaks('near') ? 5 : breaks('far') ? 2 : wants('near') || wants('high') ? 1 : wants('clear') ? 4 : card.style === 'melee' || e.on === 'struck' ? (e.do.pull ? Math.max(1, card.range) : 1) : Math.max(2, reach);
  const at = (x: Unit, cx: number, cy: number) => Object.assign(x, { x: cx, y: cy });
  at(u, 6, 5);
  at(foe, 6 + (breaks('clear') ? 1 : e.on === 'use' && !e.if ? reach : d), 5);
  // the second one: at hand when the effect passes on to it or the first must not be alone, across the board otherwise
  if (e.to === 'other' || breaks('alone')) at(foe2, foe.x + 1, 5); else if (wants('crowd')) { at(foe, 7, 5); at(foe2, 6, 4); } else at(foe2, 14, 9);
  if (breaks('company')) at(ally, 1, 9); else at(ally, 5, 5);
  for (const [c, id] of Object.entries(AILING) as [Cond, StatusId][]) if (wants(c)) foe.statuses.push({ id, rounds: 3 });
  if (wants('hurt')) u.hp = Math.floor(maxHpOf(u) / 2);
  if (breaks('hurt')) u.hp = maxHpOf(u) - 1;
  if (breaks('full')) foe.hp = maxHpOf(foe) - 1;
  if (wants('bloodied')) foe.hp = Math.floor(maxHpOf(foe) / 2);
  if (wants('leader')) foe.captain = true;
  if (wants('fresh')) u.fatigue = 0;
  if (wants('tired')) u.fatigue = staminaOf(u);
  if (wants('moved') || breaks('still')) u.usedThisActivation.push('moved');
  if (breaks('first')) u.loud = s.round;
  if (wants('clock')) s.clock = { progress: 0, limit: 9 };
  // something for it to do
  if (e.do.cleanse) for (const x of [u, ally]) x.statuses.push({ id: 'poisoned', rounds: 3 }, { id: 'weakened', rounds: 3 });
  if (e.do.recharge) u.spent = { other: { n: 1, at: 0 } };
  if (e.do.reveal) s.objects['snare'] = { id: 'snare', kind: 'trap', x: 6, y: 6, state: 'armed' };
  if (e.do.omen) s.hollow.deck = ['weariness', 'bone_storm', 'cinder_pit'];
  if (e.on === 'round' || b.hollow) s.phase = 'enemies';
  if (e.on === 'kill') foe.hp = 1;
  if (e.on === 'fell') ally.dead = true;
  return { s, c: { s, map: getMap(map.id), events: [], debug: false }, u, ally, foe, foe2, card };
}

const answered = (ev: GameEvent[], id: string) => ev.filter((e) => e.type === 'gear' && e.itemId === id).length;
/** Where a thing used by hand is aimed at on the bench. */
export const aimOf = (g: Stage, e: Effect): UseTarget => {
  const cell = (c: Cell): Cell => ({ x: c.x, y: c.y });
  return e.to === 'foe' ? { unitId: g.foe.id } : e.to === 'ally' ? { unitId: g.ally.id } : e.to === 'blast' ? { cell: cell(g.foe) } : e.to === 'spot' ? { cell: { x: 6, y: 5 - Math.min(2, e.reach ?? 1) } } : {};
};

/** Sets the effect off once on a stage. True when it answered. */
export function setOff(b: Bearer, i: number, g: Stage): boolean {
  const e = effectsOf(b)[i]!, { s, c, u, foe, ally, card } = g, from = c.events.length, said = () => answered(c.events.slice(from), b.id) > 0;
  const m: Moment = { foe, a: card };
  switch (e.on) {
    case 'attack': case 'guard': {
      const [by, on] = e.on === 'attack' ? [u, foe] : [foe, u], k = gearBonus(s, c.map, by, on, card);
      const more = e.on === 'attack' ? { damage: k.damage, pierce: k.pierce, range: gearRange(s, c.map, u, card) } : { armor: k.armor };
      return Object.entries(more).some(([op, n]) => n > 0 && (e.do as Record<string, unknown>)[op]);
    }
    case 'ember': case 'miss': case 'hit': case 'kill': case 'struck': {
      // the same roll of the dice until they show what the effect waits for
      const [by, on] = e.on === 'struck' ? [foe, u] : [u, foe], keep = { hp: on.hp, own: by.hp, tired: u.fatigue, on: structuredClone(on.statuses) };
      for (let seed = 1; seed < 900; seed++) {
        s.rngState = seed * 7919;
        const n = c.events.length;
        resolveAttack(c, by, on, card);
        const hit = c.events.slice(n).find((x) => x.type === 'attack');
        if (hit?.type !== 'attack') continue;
        const k = hit.breakdown, right = e.on === 'miss' ? k.miss : !k.miss && k.damage > 0 && (e.on !== 'ember' || countSymbols(k.attackDice).ember >= 3) && (e.on !== 'kill' || !!on.dead);
        if (answered(c.events.slice(n), b.id)) return true;
        if (right && e.on !== 'miss') return false;
        if (right && !e.do.reroll) return false;
        // a reroll may still end in a miss, and shows up as an answer anyway; put the board back and roll again
        if (right) return said();
        on.hp = keep.hp; on.dead = on.downed = false; by.hp = keep.own; u.fatigue = keep.tired; on.statuses = structuredClone(keep.on);
      }
      return false;
    }
    case 'fall': return gearStand(c, u) > 0;
    case 'round': fieldMoment(c, 'round', m); return said();
    case 'fell': fieldMoment(c, 'fell', { fallen: ally }); return said();
    case 'chest': if (b.hollow) fieldMoment(c, 'chest'); else moment(c, u, 'chest'); return said();
    case 'heal': moment(c, u, 'heal', { ally }); return said();
    case 'consume': moment(c, u, 'consume'); return said();
    case 'turnStart': case 'turnEnd': moment(c, u, e.on); return said() || (!e.per && !!e.do.surge && !!u.surge);
    case 'use': {
      if (b.hollow) return useRelic(c, u, i, e.to === 'blast' ? { cell: { x: foe.x, y: foe.y } } : { foe }) && said();
      const aim = aimOf(g, e);
      if (useBlock(s, c.map, u, b.id, aim)) return false;
      useGear(c, u, b.id, aim);
      return true;
    }
  }
}

/** Everything an entry should do and does not: an effect that never answers, that ignores a condition, its cost or its limit. */
export function rehearse(b: Bearer): string[] {
  const out: string[] = [];
  effectsOf(b).forEach((e, i) => {
    const at = `${b.id}${b.hollow ? ' (Hueco)' : ''} fx[${i}] ${e.on}`;
    const g = stage(b, e);
    if (!setOff(b, i, g)) { out.push(`${at}: no responde`); return; }
    for (const c of e.if ?? []) {
      const g2 = stage(b, e, c);
      if (setOff(b, i, g2)) out.push(`${at}: responde aunque no se cumpla «${c}»`);
    }
    if (e.per && !ITEMS[b.id]!.use && e.on !== 'attack' && e.on !== 'guard') {
      // again and again on the same turn: only as many times as it says
      let n = 0, u: Unit['spent'], relic: GameState['arsenal'];
      while (n < 9) {
        const g3 = stage(b, e); // the board as it was, with what has been spent
        if (u) g3.u.spent = { ...g3.u.spent, ...u };
        if (relic?.spent) (g3.s.arsenal ??= { why: [] }).spent = relic.spent;
        if (!setOff(b, i, g3)) break;
        n++; u = g3.u.spent; relic = g3.s.arsenal;
      }
      if (n !== (e.uses ?? 1)) out.push(`${at}: respondió ${n} veces, límite ${e.uses ?? 1}`);
    }
    if (e.on === 'use' && !b.hollow) {
      const poor = (k: 'ap' | 'fatigue' | 'hp', set: (u: Unit) => void) => { if (!e.cost?.[k]) return; const p = stage(b, e); set(p.u); if (!useBlock(p.s, p.c.map, p.u, b.id, aimOf(p, e))) out.push(`${at}: se usa sin poder pagar ${k}`); };
      poor('ap', (u) => (u.ap = 0)); poor('fatigue', (u) => (u.fatigue = staminaOf(u))); poor('hp', (u) => (u.hp = e.cost!.hp!));
      if (handUse(g.u, b.id)?.worn === false) out.push(`${at}: el consumible sigue en la mochila`);
    }
  });
  return out;
}
