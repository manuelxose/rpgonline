/**
 * Loads to be carried by hand (EncounterDef.cargo): each is one object of the board from beginning to end, so it is never in two
 * places. Where it lies (on the board, on somebody, handed in, lost) and whether it has been settled are kept apart.
 */
import type { Cell, GameState, MapObject, Unit } from './types';
import { type GameMap } from './map';
import { type Ctx, fail, heroes, pushLog, spendAp } from './engine';
import { dropLoad, encounterOf, fire } from './encounter';
import { randomInt } from './rng';
import { ref } from './i18n';

export interface CargoDef {
  id: string;
  /** Text id of what each one is called. */
  name: string;
  /** One entry per load, with the cells it may lie on; the game deals which. */
  at: Cell[][];
  /** Props where a load is settled; with none, they are handed in as found. */
  stations: string[];
  /** How each one is drawn (kit-props.ts: `cache_…`); a core of the crucible unless it says so. */
  look?: 'core' | 'record';
  /** Prop where they are handed in, and any others that take them too. */
  terminal: string;
  exits?: string[];
}
/** 'closed' on the board, 'carried', 'out' once handed in, 'lost' when the enemy got away with it. */
export type CargoPlace = 'closed' | 'carried' | 'out' | 'lost';

export const cargoOf = (map: GameMap): CargoDef | undefined => encounterOf(map)?.cargo;
export const handIns = (def: CargoDef): string[] => [def.terminal, ...(def.exits ?? [])];
export const loadsOf = (s: GameState): MapObject[] => Object.values(s.objects).filter((o) => o.kind === 'load');
/** Loads handed in, lost, or still to be settled one way or the other. */
export const cargoCount = (s: GameState, is: 'out' | 'lost' | 'left'): number =>
  loadsOf(s).filter((o) => (is === 'left' ? o.state === 'closed' || o.state === 'carried' : o.state === is)).length;

export function setupCargo(s: GameState, map: GameMap): void {
  const def = cargoOf(map);
  def?.at.forEach((cells, i) => {
    const c = cells[cells.length > 1 ? randomInt(s, cells.length) : 0]!;
    s.objects[`${def.id}_${i + 1}`] = { id: `${def.id}_${i + 1}`, kind: 'load', x: c.x, y: c.y, state: 'closed', pool: def.id };
  });
}

const tell = (ctx: Ctx, o: MapObject, by?: Unit) => ctx.events.push({ type: 'object', objectId: o.id, state: o.state, ...(by ? { byId: by.id } : {}) });
export const named = (ctx: Ctx) => ref.text(ctx.map.def.id, cargoOf(ctx.map)!.name);

/** A hero lifts a load beside them, one at a time. */
export function liftLoad(ctx: Ctx, hero: Unit, o: MapObject): void {
  if (o.state !== 'closed') fail(o.state === 'carried' ? 'cacheTaken' : 'cacheDone');
  if (hero.carries) fail('handsFull');
  spendAp(hero);
  o.state = 'carried'; o.x = hero.x; o.y = hero.y;
  delete o.scorched;
  hero.carries = o.id;
  tell(ctx, o, hero);
  pushLog(ctx, 'loadLifted', { hero: ref.unit(hero), name: named(ctx) }, 'loot');
}

/** What a hero does at a station or at the terminal with the load they carry. False: the prop is neither. */
export function workCargo(ctx: Ctx, hero: Unit, prop: MapObject): boolean {
  const def = cargoOf(ctx.map);
  if (!def || (!handIns(def).includes(prop.id) && !def.stations.includes(prop.id))) return false;
  const o = hero.carries ? ctx.s.objects[hero.carries] : undefined, total = def.at.length;
  if (o?.kind !== 'load') fail('handsEmpty', { name: named(ctx) });
  if (!handIns(def).includes(prop.id)) {
    if (o!.stable) fail('loadSettled');
    spendAp(hero);
    o!.stable = true;
    ctx.events.push({ type: 'object', objectId: prop.id, state: 'works', byId: hero.id });
    tell(ctx, o!, hero);
    pushLog(ctx, 'loadSettles', { hero: ref.unit(hero), name: named(ctx) }, 'loot');
    return true;
  }
  if (def.stations.length && !o!.stable) fail('loadRaw');
  spendAp(hero);
  delete hero.carries;
  o!.state = 'out'; o!.x = prop.x; o!.y = prop.y;
  ctx.events.push({ type: 'object', objectId: prop.id, state: 'works', byId: hero.id });
  tell(ctx, o!, hero);
  pushLog(ctx, 'loadOut', { hero: ref.unit(hero), name: named(ctx), n: cargoCount(ctx.s, 'out'), total }, 'loot');
  fire(ctx, { type: 'delivered', pool: def.id }, hero);
  return true;
}
/** Whoever falls lets go of what they carry. */
export function letGo(ctx: Ctx, u: Unit): void {
  const o = u.carries ? ctx.s.objects[u.carries] : undefined;
  dropLoad(ctx, u);
  if (o) pushLog(ctx, o.kind === 'load' ? 'loadDropped' : 'bearerDrops', { unit: ref.unit(u), ...(o.kind === 'load' ? { name: named(ctx) } : {}) }, 'loot');
}
/** An enemy got one to where it was taking it. */
export function loseLoad(ctx: Ctx, u: Unit): boolean {
  const o = u.carries ? ctx.s.objects[u.carries] : undefined;
  if (o?.kind !== 'load') return false;
  delete u.carries;
  o.state = 'lost'; o.x = u.x; o.y = u.y;
  tell(ctx, o, u);
  pushLog(ctx, 'loadLost', { unit: ref.unit(u), name: named(ctx) }, 'danger');
  return true;
}
/** Fire reaches the loads lying in an area: the first time it only marks them, the next one it takes them. In somebody's arms they are safe. */
export function scorchLoads(ctx: Ctx, area: string): void {
  for (const o of loadsOf(ctx.s)) {
    if (o.state !== 'closed' || ctx.map.areaAt(o.x, o.y) !== area) continue;
    if (!o.scorched) o.scorched = true;
    else { o.state = 'lost'; delete o.scorched; }
    tell(ctx, o);
    pushLog(ctx, o.scorched ? 'loadScorched' : 'loadBurnt', { name: named(ctx) }, 'danger');
    if (o.state === 'lost') fire(ctx, { type: 'delivered', pool: cargoOf(ctx.map)!.id, lost: true });
  }
}
/** Where a hero who carries one has to go next. */
export function cargoGoal(s: GameState, map: GameMap, hero: Unit): string[] {
  const def = cargoOf(map), o = hero.carries ? s.objects[hero.carries] : undefined;
  return !def || o?.kind !== 'load' ? [] : def.stations.length && !o.stable ? def.stations : handIns(def);
}
export const carriers = (s: GameState): Unit[] => heroes(s).filter((h) => !h.downed && h.carries);
