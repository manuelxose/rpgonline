/**
 * Buildings on fire (EncounterDef.blaze): each holds people behind its fire tokens. Whoever stokes the fire ruins the building until a
 * token burns; the heroes carry water to it, smother it first and put it out later, and every token put out is somebody alive.
 */
import type { Cell, GameState, Unit } from './types';
import { type GameMap } from './map';
import { type Ctx, attributeTest, endMission, enemies, fail, heroes, pushLog, setObjective, spendAp } from './engine';
import { encounterOf } from './encounter';
import { UNIT_DEFS } from './content/units';
import { attributeOf } from './stats';
import { computeReach, reachKey, reachableCells } from './pathfinding';
import { ref } from './i18n';

export interface BlazeSite {
  id: string;
  /** Text id of its name. */
  name: string;
  area: string;
  /** Fire tokens it starts with, all of them stoked. */
  tokens: number;
  /** Ruin that burns one of them. */
  limit: number;
}
export interface BlazeDef {
  sites: BlazeSite[];
  /** The only kind of monster that feeds the fire: from inside a building, or from this area on any of them. */
  by: string;
  from: string;
  /** One bucket on each of these cells of the bank. They only stand there to be seen: whoever steps into the water has one. */
  buckets: Cell[];
  /** Who answers a call for help, once, and the ruin it takes off (`name` is a text id). `stands`: where they are seen from the start, on a cell nobody walks; `yaw` in radians. */
  help?: { name: string; less: number; stands?: Cell & { figure: string; yaw: number } };
}
/** `out`: smothered, no longer ruined by itself. */
export interface SiteState { left: number; ruin: number; out?: true }
export interface BlazeState { sites: Record<string, SiteState>; buckets: number; saved: number; helped?: true }
/** Why a building's fire changed, for whoever draws it. */
export type BlazeWhy = 'grows' | 'burns' | 'smothered' | 'saved' | 'help';

export const blazeOf = (map: GameMap): BlazeDef | undefined => encounterOf(map)?.blaze;
/** The building on fire a figure stands in. */
export const siteAt = (s: GameState, map: GameMap, c: Cell): BlazeSite | undefined => {
  const area = map.areaAt(c.x, c.y, c.z);
  return blazeOf(map)?.sites.find((b) => b.area === area && s.blaze!.sites[b.id]!.left > 0);
};
/** People brought out alive from an earlier map of the mission. */
export const savedIn = (s: GameState, mapId: string): number => Number(s.outcomes?.find((o) => o.startsWith(`${mapId}:saved:`))?.split(':')[2]) || 0;

export function setupBlaze(s: GameState, map: GameMap): void {
  delete s.blaze;
  for (const h of heroes(s)) delete h.bucket;
  const def = blazeOf(map);
  if (def) s.blaze = { sites: Object.fromEntries(def.sites.map((b) => [b.id, { left: b.tokens, ruin: 0 }])), buckets: def.buckets.length, saved: 0 };
}

const named = (ctx: Ctx, id: string) => ref.text(ctx.map.def.id, id);
const tell = (ctx: Ctx, id: string, why: BlazeWhy, by?: Unit) => ctx.events.push({ type: 'blaze', id, why, ...structuredClone(ctx.s.blaze!.sites[id]!), saved: ctx.s.blaze!.saved, ...(by ? { byId: by.id } : {}) });
const stokers = (s: GameState, map: GameMap, area: string) => enemies(s).filter((e) => !e.dead && e.defId === blazeOf(map)!.by && map.areaAt(e.x, e.y, e.z) === area);

/** Ruin each building will take at the Hollow's next step as things stand; the shot from afar goes where it hurts most. */
export function blazeForecast(s: GameState, map: GameMap): Record<string, number> {
  const def = blazeOf(map), out: Record<string, number> = {};
  if (!def || !s.blaze) return out;
  const live = def.sites.filter((b) => s.blaze!.sites[b.id]!.left > 0);
  for (const b of live) out[b.id] = (s.blaze.sites[b.id]!.out ? 0 : 1) + (stokers(s, map, b.area).length ? 1 : 0);
  if (stokers(s, map, def.from).length) {
    const near = (b: BlazeSite) => b.limit - s.blaze!.sites[b.id]!.ruin - out[b.id]!;
    // what burns by itself this time needs no more fuel
    const worst = [...live].sort((a, b) => Number(near(a) <= 0) - Number(near(b) <= 0) || near(a) - near(b))[0];
    if (worst) out[worst.id]!++;
  }
  return out;
}

/** The Hollow's step: the fire feeds, and what reaches its limit burns there and then. */
export function blazeStep(ctx: Ctx): void {
  const def = blazeOf(ctx.map), st = ctx.s.blaze;
  if (!def || !st) return;
  for (const [id, n] of Object.entries(blazeForecast(ctx.s, ctx.map))) {
    if (!n) continue;
    const b = def.sites.find((x) => x.id === id)!, at = st.sites[id]!;
    at.ruin += n;
    pushLog(ctx, 'blazeGrows', { name: named(ctx, b.name), n: Math.min(at.ruin, b.limit), max: b.limit }, 'danger');
    if (at.ruin < b.limit) { tell(ctx, id, 'grows'); continue; }
    while (at.left && at.ruin >= b.limit) {
      at.ruin -= b.limit;
      if (!--at.left) { at.ruin = 0; delete at.out; } // with nobody left, `out` tells a house put out from one burnt down
      pushLog(ctx, 'blazeBurns', { name: named(ctx, b.name), n: at.left }, 'danger');
      tell(ctx, id, 'burns');
    }
  }
  blazeOver(ctx);
}

/** With no fire left anywhere the encounter is over, whoever got out of it. */
function blazeOver(ctx: Ctx): void {
  const st = ctx.s.blaze!;
  if (Object.values(st.sites).every((x) => !x.left)) endMission(ctx, 'heroes', st.saved ? 'saved' : 'burnt');
}

/** A hero steps into the river: one bucket each, and it costs nothing. */
export function fillBucket(ctx: Ctx, hero: Unit): void {
  const st = ctx.s.blaze;
  if (!st || hero.side !== 'hero' || hero.bucket || !st.buckets) return;
  st.buckets--;
  hero.bucket = true;
  ctx.events.push({ type: 'bucket', unitId: hero.id, has: true });
  pushLog(ctx, 'bucketFilled', { hero: ref.unit(hero) }, 'loot');
}
function emptyBucket(ctx: Ctx, hero: Unit): void {
  delete hero.bucket;
  if (ctx.s.blaze) ctx.s.blaze.buckets++;
  ctx.events.push({ type: 'bucket', unitId: hero.id, has: false });
}
/** A wound may spill it: Strength or Will, whichever the hero has more of. Whoever falls lets go of it. */
export function jogBucket(ctx: Ctx, hero: Unit): void {
  if (!hero.bucket || (!hero.downed && attributeTest(ctx, hero, attributeOf(hero, 'will') > attributeOf(hero, 'strength') ? 'will' : 'strength'))) return;
  emptyBucket(ctx, hero);
  pushLog(ctx, 'bucketSpilt', { hero: ref.unit(hero) }, 'danger');
}

/** Inside a building, with water: smothers its fire or, once smothered, puts it out and gets everybody left in it to safety. */
export function douse(ctx: Ctx, hero: Unit): void {
  if (!ctx.s.blaze) fail('nothingBurns');
  const b = siteAt(ctx.s, ctx.map, hero) ?? fail('nothingBurns'), st = ctx.s.blaze!, at = st.sites[b.id]!;
  if (!hero.bucket) fail('noBucket');
  spendAp(hero);
  emptyBucket(ctx, hero);
  if (!at.out) {
    at.out = true;
    pushLog(ctx, 'blazeSmothered', { hero: ref.unit(hero), name: named(ctx, b.name) }, 'system');
    tell(ctx, b.id, 'smothered', hero);
    return;
  }
  const n = at.left;
  st.saved += n;
  at.left = at.ruin = 0;
  pushLog(ctx, 'blazeOut', { hero: ref.unit(hero), name: named(ctx, b.name), n }, 'loot');
  tell(ctx, b.id, 'saved', hero);
  setObjective(ctx, ctx.s.objective.id, st.saved);
  blazeOver(ctx);
}

/** Once in the encounter, any player calls for help over one building. */
export function callHelp(ctx: Ctx, id: string): void {
  const def = blazeOf(ctx.map), st = ctx.s.blaze, b = def?.sites.find((x) => x.id === id), at = st?.sites[id];
  if (!def?.help || !st || !b || !at?.left) fail('nothingBurns');
  if (st!.helped) fail('helpSpent');
  if (!at!.ruin) fail('nothingRuined');
  st!.helped = true;
  at!.ruin = Math.max(0, at!.ruin - def!.help!.less);
  pushLog(ctx, 'helpComes', { who: named(ctx, def!.help!.name), name: named(ctx, b!.name), n: at!.ruin, max: b!.limit }, 'system');
  tell(ctx, id, 'help');
}

/**
 * Where a monster that feeds the fire makes for: each building with somebody in it and the place they shoot from want one of them, the
 * nearest; the rest fight. `left` is the way still to go from a cell, 0 once there.
 */
export function stokeDuty(s: GameState, map: GameMap, e: Unit): { area: string; left: (c: Cell) => number } | undefined {
  const def = blazeOf(map);
  if (!def || !s.blaze || e.defId !== def.by) return undefined;
  const live = def.sites.filter((b) => s.blaze!.sites[b.id]!.left > 0).sort((a, b) => s.blaze!.sites[b.id]!.ruin - s.blaze!.sites[a.id]!.ruin);
  if (!live.length) return undefined;
  // who goes where is settled as the crow flies; the way there, only for the one about to walk it
  const gap = (x: Unit, id: string) => { const r = map.def.areas.find((a) => a.id === id)!.rect; return Math.max(r.x0 - x.x, x.x - r.x1, r.y0 - x.y, x.y - r.y1, 0); };
  const wants = [def.from, ...live.map((b) => b.area)], busy = new Set<string>(), held = new Set<string>();
  const pairs = enemies(s).filter((x) => !x.dead && x.awake && x.defId === def.by).flatMap((x) => wants.map((area, rank) => ({ x, area, rank, n: gap(x, area) }))).sort((a, b) => a.n - b.n || a.rank - b.rank);
  for (const p of pairs) {
    if (busy.has(p.x.id) || held.has(p.area)) continue;
    busy.add(p.x.id); held.add(p.area);
    if (p.x !== e) continue;
    const inside = (c: Cell) => map.areaAt(c.x, c.y, c.z) === p.area, here = { x: e.x, y: e.y, ...(e.z ? { z: e.z } : {}), cost: 0 };
    const goal = [here, ...reachableCells(s, map, e, computeReach(s, map, e, Infinity))].filter(inside).sort((a, b) => a.cost - b.cost)[0];
    if (!goal) return undefined;
    const back = computeReach(s, map, { ...e, x: goal.x, y: goal.y, z: goal.z }, Infinity);
    return { area: p.area, left: (c) => (inside(c) ? 0 : back.get(reachKey(map, c))?.cost ?? 99) };
  }
  return undefined;
}

/** What is wrong with it as written, in the world creator's words. */
export function blazeProblems(map: GameMap, def: BlazeDef): string[] {
  const out: string[] = [], area = (id: string) => map.def.areas.some((a) => a.id === id);
  if (!def.sites.length) out.push('el incendio necesita al menos un edificio');
  if (new Set(def.sites.map((b) => b.id)).size !== def.sites.length) out.push('hay edificios en llamas con el mismo id');
  for (const b of def.sites) {
    if (!area(b.area)) out.push(`el edificio «${b.id}» arde en un área desconocida «${b.area}»`);
    if (![b.tokens, b.limit].every((n) => Number.isInteger(n) && n > 0)) out.push(`el edificio «${b.id}» necesita indicadores y un umbral de 1 o más`);
  }
  if (!area(def.from)) out.push(`el área desde la que se atiza «${def.from}» no existe`);
  if (!UNIT_DEFS[def.by]) out.push(`quien atiza el fuego «${def.by}» no existe`);
  if (!def.buckets.length || def.buckets.some((c) => !map.inBounds(c.x, c.y))) out.push('apagar el incendio necesita al menos un cubo, y dentro del mapa');
  if (def.help && !(Number.isInteger(def.help.less) && def.help.less > 0)) out.push('la ayuda debe quitar 1 de ruina o más');
  if (def.help?.stands && (!map.inBounds(def.help.stands.x, def.help.stands.y) || map.terrainAt(def.help.stands.x, def.help.stands.y).walk)) out.push('quien acude a ayudar espera dentro del mapa y fuera de las casillas por las que se anda');
  if (!map.def.rows.some((r) => r.includes('~'))) out.push('no hay agua donde llenar los cubos');
  return out;
}
