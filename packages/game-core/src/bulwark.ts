/**
 * A gate that is not opened but beaten down (EncounterDef.bulwark). It has a life of its own and lets only the heroes' side through; the
 * monsters break it from outside or slip out by another way, and each that does wears it down. Behind it waits what a leader comes for.
 */
import type { Cell, DieRoll, GameState, Unit } from './types';
import { chebyshev, distance, levelGap, type GameMap, type Spot } from './map';
import { type Ctx, embersFor, endMission, enemies, heroes, npcs, pushLog, rollAttack } from './engine';
import { encounterOf, run } from './encounter';
import { ABILITIES, type AbilityDef } from './content/abilities';
import { UNIT_DEFS } from './content/units';
import { attackOdds, countSymbols, diceOf, spendEmbers } from './dice';
import { attackDiceOf, groupSize, isBoss, movementOf, unitDef } from './stats';
import { computeReach, hasLineOfSight, reachKey, reachableCells } from './pathfinding';
import { ref } from './i18n';

export interface BulwarkDef {
  /** Text id of its name. */
  name: string;
  /** Object ids of its leaves. */
  gates: string[];
  hp: number;
  perHero: number;
  /** ▲ it always defends with. */
  shields: number;
  /** Areas no monster sets foot in while it stands, however it moves. */
  behind: string[];
  /** A leader that leaves by the exit of this area ends the mission for the Hollow. */
  goal: { area: string; outcome: string };
  /** Any other monster that leaves by the exit of this one wears it down, with no defence. */
  flank?: { area: string; harm: number };
  /** Shots of whoever stands in `from` may be measured from here, over everybody's head. */
  perch?: { x: number; y: number; from: string };
  /** What the Hollow keeps back: a group at each mark of the clock, split between two points, and one leader with one of them. */
  reserves?: { marks: number[]; groups: string[]; at: [string, string]; leaders: string[]; leaderAt: string };
}
export interface BulwarkState { hp: number; max: number; /** Groups that have come, and the leader the Hollow chose. */ came: string[]; leader?: string }
/** Why it lost health, for whoever draws it. */
export type BulwarkWhy = 'struck' | 'flanked';

export const bulwarkOf = (map: GameMap): BulwarkDef | undefined => encounterOf(map)?.bulwark;
/** 3 whole, 2 splintered, 1 hanging from its hinges, 0 down. */
export const bulwarkStage = (st: Pick<BulwarkState, 'hp' | 'max'>): 0 | 1 | 2 | 3 => (st.hp <= 0 ? 0 : st.hp * 3 > st.max * 2 ? 3 : st.hp * 3 > st.max ? 2 : 1);

export function setupBulwark(s: GameState, map: GameMap): void {
  delete s.bulwark;
  const def = bulwarkOf(map);
  if (!def) return;
  const max = def.hp + def.perHero * heroes(s).length;
  s.bulwark = { hp: max, max, came: [] };
}

/** Is it still up, and is this one of its leaves? Then the heroes' side walks and looks through it as if it were open. */
export const isLeaf = (s: GameState, map: GameMap, id: string): boolean => !!s.bulwark?.hp && !!bulwarkOf(map)?.gates.includes(id);
/** Ground no monster reaches while it stands. */
export const barred = (s: GameState, map: GameMap, c: Cell): boolean => !!s.bulwark?.hp && !!bulwarkOf(map)?.behind.includes(map.areaAt(c.x, c.y, c.z) ?? '');
/** Whoever of the heroes' side stands beside it sees through it. */
export const seesThrough = (s: GameState, map: GameMap, a: Spot & { side?: Unit['side'] }): boolean =>
  !!s.bulwark?.hp && !!a.side && a.side !== 'enemy' && !!bulwarkOf(map)?.gates.some((id) => s.objects[id] && chebyshev(s.objects[id]!, a) <= 1);

/** From where an attack of `u` on `t` is measured: where it stands or, from the bridge, the raised stone, if it sees what `u` does not or is nearer. */
export function aimFrom(s: GameState, map: GameMap, u: Spot & { side?: Unit['side'] }, t: Spot, a: AbilityDef): Spot {
  const p = bulwarkOf(map)?.perch;
  if (!p || !u.side || u.side === 'enemy' || a.style === 'melee' || !a.dice?.length || a.style === 'support' || map.areaAt(u.x, u.y, u.z) !== p.from) return u;
  if (!hasLineOfSight({ ...s, units: {} }, map, p, t)) return u;
  return distance(map, p, t) < distance(map, u, t) || !hasLineOfSight(s, map, u, t) ? { x: p.x, y: p.y } : u;
}

/** It loses health; with none left it comes down and the way is open to everybody. */
function wear(ctx: Ctx, n: number, why: BulwarkWhy, by: Unit, dice?: DieRoll[]): void {
  const { s, map } = ctx, def = bulwarkOf(map)!, st = s.bulwark!, name = ref.text(map.def.id, def.name);
  st.hp = Math.max(0, st.hp - n);
  ctx.events.push({ type: 'bulwark', why, n, hp: st.hp, max: st.max, byId: by.id, ...(dice ? { dice } : {}) });
  pushLog(ctx, why === 'flanked' ? 'bulwarkFlanked' : n ? 'bulwarkStruck' : 'bulwarkHolds', { unit: ref.unit(by), name, n, hp: st.hp, max: st.max }, n ? 'danger' : 'combat');
  if (st.hp) return;
  for (const id of def.gates) if (s.objects[id]) s.objects[id]!.state = 'open';
  pushLog(ctx, 'bulwarkFalls', { name }, 'danger');
}

/** A monster beside it strikes it with its own attack. */
export function batter(ctx: Ctx, e: Unit, a: AbilityDef): void {
  const dice = rollAttack(ctx, e, a), c = countSymbols(dice), fx = spendEmbers(a, c.miss ? 0 : c.ember, embersFor(ctx, e, a));
  wear(ctx, c.miss ? 0 : Math.max(0, c.damage + fx.damage - Math.max(0, bulwarkOf(ctx.map)!.shields - (a.pierce ?? 0) - fx.pierce)), 'struck', e, dice);
}

/** A monster has ended a move on an exit: a leader wins by the one it came for, and the rest slip out by the other. */
export function leaves(ctx: Ctx, u: Unit): void {
  const { s, map } = ctx, def = bulwarkOf(map);
  if (!def || !s.bulwark || u.side !== 'enemy' || u.dead || !map.isExit(u.x, u.y)) return;
  const area = map.areaAt(u.x, u.y, u.z);
  if (isBoss(u)) {
    if (area !== def.goal.area) return;
    pushLog(ctx, 'leaderThrough', { unit: ref.unit(u) }, 'danger');
    s.flags[`through_${u.defId}`] = true;
    endMission(ctx, 'hollow', def.goal.outcome);
    return;
  }
  if (area !== def.flank?.area) return;
  u.dead = u.escaped = true;
  wear(ctx, def.flank!.harm, 'flanked', u);
}

const below = (s: GameState, map: GameMap) => [...heroes(s).filter((h) => !h.downed && !h.hidden), ...npcs(s).filter((u) => !u.dead)].filter((u) => !bulwarkOf(map)!.behind.includes(map.areaAt(u.x, u.y, u.z) ?? '')).length;

/** The clock has moved: at each mark a group comes in, and once the gate is giving way, or at the last of them, so does a leader. */
export function reserveStep(ctx: Ctx): void {
  const { s, map } = ctx, def = bulwarkOf(map), r = def?.reserves, st = s.bulwark;
  if (!def || !r || !st || !s.clock || !r.marks.includes(s.clock.progress)) return;
  // a leader comes once the gate hangs from its hinges, or with the last of them; and first, so that nobody takes its place at the head of the road
  if (!st.leader && r.leaders.length && (s.clock.progress === r.marks.at(-1) || bulwarkStage(st) <= 1)) {
    st.leader = r.leaders[((s.seed >>> 0) + st.came.length) % r.leaders.length]!;
    run(ctx, [{ type: 'spawn', defId: st.leader, at: r.leaderAt, n: 1, enter: 'road' }]);
    const boss = enemies(s).find((e) => e.defId === st.leader && !e.dead);
    if (boss) { ctx.events.push({ type: 'bossIntro', unitId: boss.id }); pushLog(ctx, 'leaderComes', { unit: ref.unit(boss) }, 'danger'); }
  }
  // with nobody down there the fast ones come first, by the near way; otherwise the strong ones, to the gate
  const fast = !!def.flank && !below(s, map), kind = (id: string) => UNIT_DEFS[id]!;
  const group = r.groups.filter((g) => !st.came.includes(g)).sort((a, b) => (fast ? kind(b).movement - kind(a).movement : attackWorth(s, map, b) - attackWorth(s, map, a)))[0];
  if (!group) return;
  st.came.push(group);
  const size = groupSize(group, heroes(s).length), n = size.commons + size.captains, near = Math.ceil(n / 2);
  pushLog(ctx, 'reservesCome', { unit: ref.unit({ defId: group }) }, 'danger');
  run(ctx, [{ type: 'spawn', defId: group, at: r.at[fast ? 1 : 0], n: near, enter: 'road' }, { type: 'spawn', defId: group, at: r.at[fast ? 0 : 1], n: n - near, enter: 'road' }]);
}

/** ♥ a blow of this kind takes off the gate on average. */
const attackWorth = (s: GameState, map: GameMap, defId: string, e?: Unit): number => {
  const a = ABILITIES[UNIT_DEFS[defId]!.basic]!, u = e ?? ({ defId, side: 'enemy', equipment: {}, statuses: [], upgrades: [], inventory: [] } as unknown as Unit);
  return attackOdds(diceOf(s, attackDiceOf(u, a, s)), [], { ward: bulwarkOf(map)!.shields, card: a }).harm;
};

/** Way still to go from a cell, 0 once there; `pull`: what each cell of it is worth; `prize`: what being there is; `blow`: ♥ it takes off the gate from there. */
export interface AssaultDuty { what: 'gate' | 'flank' | 'goal'; left: (c: Cell) => number; pull: number; prize: number; blow?: number }

/**
 * What a monster is about besides fighting: a common one weighs what it can still take off the gate against what it does by slipping
 * out below, where fewer get through the more there are waiting. Once the gate is down the leader runs for what it came for.
 */
export function assaultDuty(s: GameState, map: GameMap, e: Unit): AssaultDuty | undefined {
  const def = bulwarkOf(map), st = s.bulwark, speed = 2 * movementOf(e, s);
  if (!def || !st || !speed) return undefined;
  const from = { x: e.x, y: e.y, ...(e.z ? { z: e.z } : {}), cost: 0 }, all = [from, ...reachableCells(s, map, e, computeReach(s, map, e, Infinity))];
  const nearest = (ok: (c: Cell) => boolean) => all.filter(ok).sort((a, b) => a.cost - b.cost)[0];
  const toward = (goal: Cell, what: AssaultDuty['what'], pull: number, prize: number, there: (c: Cell) => boolean, blow?: number): AssaultDuty => {
    const back = computeReach(s, map, { ...e, x: goal.x, y: goal.y, z: goal.z }, Infinity);
    return { what, pull, prize, blow, left: (c) => (there(c) ? 0 : back.get(reachKey(map, c))?.cost ?? 99) };
  };
  const out = (area: string) => (c: Cell) => map.isExit(c.x, c.y) && map.areaAt(c.x, c.y, c.z) === area;
  if (!st.hp) {
    const goal = isBoss(e) ? nearest(out(def.goal.area)) : undefined;
    return goal && toward(goal, 'goal', 5, 1000, out(def.goal.area));
  }
  const beside = (c: Cell) => def.gates.some((id) => s.objects[id] && chebyshev(c, s.objects[id]!) <= 1 && levelGap(map, c, s.objects[id]!) <= map.rules.meleeLevels);
  const rounds = s.clock ? s.clock.limit - s.clock.progress : 9, late = (c: { cost: number }) => Math.ceil(c.cost / speed);
  const gate = nearest(beside), exit = def.flank && !isBoss(e) ? nearest(out(def.flank.area)) : undefined, blow = attackWorth(s, map, e.defId, e);
  const batters = gate ? blow * Math.min(3, Math.max(0, rounds - late(gate) + 1)) : 0, slips = exit && late(exit) <= rounds ? def.flank!.harm * 0.75 ** below(s, map) : 0;
  if (exit && slips > batters) return toward(exit, 'flank', 2, 30, out(def.flank!.area));
  return gate && toward(gate, 'gate', 2, 0, beside, blow);
}

/** What is wrong with it as written, in the world creator's words. */
export function bulwarkProblems(map: GameMap, def: BulwarkDef): string[] {
  const out: string[] = [], enc = encounterOf(map)!, own = new Set(map.initialObjects().filter((o) => o.kind === 'gate').map((o) => o.id));
  const area = (id: string, what: string, exit = false) => {
    if (!map.def.areas.some((a) => a.id === id)) out.push(`${what} «${id}» no existe`);
    else if (exit && ![...Array(map.height).keys()].some((y) => [...Array(map.width).keys()].some((x) => map.isExit(x, y) && map.areaAt(x, y) === id))) out.push(`${what} «${id}» no tiene ninguna casilla de salida`);
  };
  const foe = (id: string) => { if (UNIT_DEFS[id]?.side !== 'enemy') out.push(`enemigo desconocido «${id}» en la reserva`); };
  if (!def.gates.length) out.push('la barricada necesita al menos una puerta');
  for (const id of def.gates) if (!own.has(id)) out.push(`la puerta «${id}» no existe`);
  if (![def.hp, def.perHero, def.shields].every((n) => Number.isInteger(n) && n >= 0) || def.hp < 1) out.push('la barricada necesita una vida de 1 o más y cifras enteras');
  def.behind.forEach((id) => area(id, 'el área de detrás de la barricada'));
  area(def.goal.area, 'la salida del lugarteniente', true);
  if (!enc.outcomes?.[def.goal.outcome]) out.push(`el final «${def.goal.outcome}» no está escrito`);
  if (def.flank) { area(def.flank.area, 'la salida lateral', true); if (!(Number.isInteger(def.flank.harm) && def.flank.harm > 0)) out.push('la salida lateral debe quitar 1 ♥ o más'); }
  if (def.perch) { area(def.perch.from, 'el área que tira desde la posición elevada'); if (!map.inBounds(def.perch.x, def.perch.y) || !map.terrainAt(def.perch.x, def.perch.y).walk) out.push('la posición elevada no se pisa'); }
  const r = def.reserves;
  if (r) {
    [...r.groups, ...r.leaders].forEach(foe);
    if (r.leaders.some((id) => UNIT_DEFS[id] && !UNIT_DEFS[id]!.boss)) out.push('un lugarteniente de la reserva no es un jefe');
    for (const id of [...r.at, r.leaderAt]) if (!enc.points?.[id]) out.push(`el punto «${id}» no existe`);
    if (!map.def.clock || r.marks.some((n) => !Number.isInteger(n) || n < 1 || n > map.def.clock!.limit)) out.push('las marcas de los refuerzos deben caber en el reloj');
  }
  return out;
}
