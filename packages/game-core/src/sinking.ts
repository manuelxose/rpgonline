import type { Cell, GameState, MapObject, Unit } from './types';
import { cellsOf, isWalkable, terrainNow, type GameMap } from './map';
import {
  type Ctx, OFF_BOARD, bossFell, dealDamage, finishActivation, heroes, land, nearestFree, pushLog, revealArea, tailFor, unitAt,
} from './engine';
import { encounterOf } from './encounter';
import { isBoss, unitDef } from './stats';
import { UNIT_DEFS } from './content/units';
import { ref } from './i18n';

/**
 * Floors that give way behind a figure (EncounterDef.sinking): each time it leaves a room for another, the one it leaves comes down
 * whole. Whoever was on it is off the board until its turn comes, or until the end of the round if it has played already; then it
 * lands on the marked squares below, hurt. A figure beside a broken edge may also jump, and the one that brings the floors down
 * climbs back out.
 */
export interface SinkingDef {
  /** The figure it happens behind. */
  by: string;
  /** Rooms that never fall, by area: the ones underneath, and where they lead. */
  safe: string[];
  /** Where the fallen land (an id of `points`), in order. */
  landing: string;
  /** What the fall costs. */
  harm: number;
}

/** What is left of a floor that fell: open air (MapDef.rows character). */
const AIR = ' ';
const AROUND = [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => ({ x: dx, y: dy }))).filter((d) => d.x || d.y);
const around = (map: GameMap, c: Cell): Cell[] => AROUND.map((d) => ({ x: c.x + d.x, y: c.y + d.y })).filter((n) => map.inBounds(n.x, n.y));

export const sinkingOf = (map: GameMap): SinkingDef | undefined => encounterOf(map)?.sinking;
const landings = (map: GameMap): Cell[] => encounterOf(map)!.points![sinkingOf(map)!.landing]!;
/** Did the floor of this cell fall? */
export const hasSunk = (s: GameState, x: number, y: number): boolean => s.terrain?.[`${x},${y}`] === AIR;

/** Every cell that comes down with a room: its floor, and the walls that no other standing room leans on. */
export function sinkCells(s: GameState, map: GameMap, room: string): Cell[] {
  const out: Cell[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (terrainNow(s, map, x, y).kind === 'void') continue;
    const own = map.roomAt(x, y);
    if (own) { if (own === room) out.push({ x, y }); continue; }
    const by = around(map, { x, y }).filter((n) => map.roomAt(n.x, n.y));
    if (by.some((n) => map.roomAt(n.x, n.y) === room) && by.every((n) => map.roomAt(n.x, n.y) === room || hasSunk(s, n.x, n.y))) out.push({ x, y });
  }
  return out;
}

/** What the party came to find (the first of its pool), still shut: it gets to the bottom whole, or the mission could not be won. */
const prized = (map: GameMap, o: MapObject): boolean => !!o.pool && o.state === 'closed' && o.holds === encounterOf(map)!.pools?.[o.pool]?.[0];
function lower(ctx: Ctx, o: MapObject): void {
  const { map } = ctx, to = nearestFree(ctx, landings(map)[0]!) ?? landings(map)[0]!;
  Object.assign(o, { x: to.x, y: to.y });
  pushLog(ctx, 'landsWhole', { name: ref.text(map.def.id, encounterOf(map)!.props!.find((p) => p.id === o.id)!.name) }, 'loot');
}

function sink(ctx: Ctx, room: string): void {
  const { s, map } = ctx, down = sinkCells(s, map, room);
  if (!down.length) return; // it fell before
  for (const c of down) (s.terrain ??= {})[`${c.x},${c.y}`] = AIR;
  ctx.events.push({ type: 'terrain', cells: down, effect: 'sink' });
  pushLog(ctx, 'floorSinks', { area: ref.area(map.def.id, room) }, 'danger');
  for (const o of Object.values(s.objects)) if (!o.z && hasSunk(s, o.x, o.y)) { if (prized(map, o)) lower(ctx, o); else delete s.objects[o.id]; }
  for (const u of Object.values(s.units)) if (!u.dead && !u.hidden && !u.z && !unitDef(u).flying && cellsOf(u).some((c) => hasSunk(s, c.x, c.y))) plunge(ctx, u);
}

/** A figure has been along this path, by whatever means: if the floors fall behind it, the rooms it left come down. */
export function sinkBehind(ctx: Ctx, u: Unit, path: Cell[]): void {
  const def = sinkingOf(ctx.map);
  if (!def || u.defId !== def.by) return;
  const rooms = path.map((c) => ctx.map.roomAt(c.x, c.y, c.z)).filter((r) => r !== null);
  // a path that brushes a room and comes back out of it leaves only the one it brushed
  for (const [i, r] of rooms.entries()) if (rooms[i + 1] && rooms[i + 1] !== r && r !== rooms.at(-1) && !def.safe.includes(r)) sink(ctx, r);
}

/** Down through a broken floor. A hero's turn ends with it; one already knocked out simply lies below. */
export function plunge(ctx: Ctx, u: Unit): void {
  const { s, map } = ctx;
  ctx.events.push({ type: 'plunged', unitId: u.id });
  pushLog(ctx, 'plunges', { unit: ref.unit(u) }, 'danger');
  u.falling = true;
  u.hidden = { ...landings(map)[0]! };
  Object.assign(u, OFF_BOARD);
  if (u.downed || u.side === 'npc') { touchDown(ctx, u); return; }
  u.move = 0;
  if (s.activeHeroId === u.id) { s.activeHeroId = null; finishActivation(ctx, u); }
}

function touchDown(ctx: Ctx, u: Unit): void {
  const { s, map } = ctx, points = landings(map);
  const fits = (c: Cell) => !u.tail || !!tailFor(s, map, u, c);
  const c = points.find((p) => isWalkable(s, map, p.x, p.y) && !unitAt(s, p.x, p.y) && fits(p)) ?? nearestFree(ctx, points[0]!, fits) ?? points[0]!;
  delete u.hidden; delete u.falling;
  land(u, c);
  if (u.tail) u.tail = tailFor(s, map, u, c) ?? u.tail;
  ctx.events.push({ type: 'moved', unitId: u.id, path: [{ ...c }], mode: 'fall' });
  const area = map.areaAt(c.x, c.y);
  if (u.side === 'hero' && area) revealArea(ctx, area);
  // nobody can climb back for it
  if (u.side === 'hero' && heroes(s).every((h) => isBelow(map, h.hidden ?? h))) for (const o of Object.values(s.objects)) if (prized(map, o) && !isBelow(map, o)) lower(ctx, o);
}

/** Those who were falling land, heroes first: all of them, or only some. */
export function landFallen(ctx: Ctx, who: (u: Unit) => boolean = () => true): void {
  const fallen = Object.values(ctx.s.units).filter((u) => u.falling && who(u)).sort((a, b) => Number(b.side === 'hero') - Number(a.side === 'hero'));
  for (const u of fallen) {
    touchDown(ctx, u);
    pushLog(ctx, 'landsBelow', { unit: ref.unit(u) }, 'danger');
    dealDamage(ctx, u, sinkingOf(ctx.map)!.harm, 'fall', true);
    if (isBoss(u) && u.dead) bossFell(ctx, u);
  }
}

/** A square to stand on beside a floor that fell, at the height it had: where one jumps from, and climbs out to. */
export const onBrink = (s: GameState, map: GameMap, c: Cell): boolean => !c.z
  && around(map, c).some((n) => hasSunk(s, n.x, n.y) && Math.abs(map.levelAt(n.x, n.y) - map.levelAt(c.x, c.y)) <= map.rules.stairs);
/** Every free square on a broken edge. */
export function brinks(s: GameState, map: GameMap): Cell[] {
  const out: Cell[] = [];
  if (sinkingOf(map)) for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isWalkable(s, map, x, y) && !unitAt(s, x, y) && onBrink(s, map, { x, y })) out.push({ x, y });
  return out;
}
/** Is this figure in one of the rooms that never fall? */
export const isBelow = (map: GameMap, u: Cell): boolean => sinkingOf(map)?.safe.includes(map.roomAt(u.x, u.y, u.z) ?? '') ?? false;

export function sinkingProblems(map: GameMap, need: (ok: boolean, what: string) => void): void {
  const def = sinkingOf(map);
  if (!def) return;
  const land = encounterOf(map)!.points?.[def.landing];
  need(!!UNIT_DEFS[def.by], `quien hunde el suelo, «${def.by}», no existe`);
  need(def.safe.length > 0 && def.safe.every((r) => map.def.areas.some((a) => a.id === r && !a.of)), 'hace falta al menos una sala firme, y que exista');
  need(!!land?.length && land.every((c) => map.inBounds(c.x, c.y) && map.terrainAt(c.x, c.y).walk && isBelow(map, c)), 'los que caen necesitan casillas libres en una sala firme');
  need(Number.isFinite(def.harm) && def.harm >= 0, 'el daño de la caída debe ser un número');
}
