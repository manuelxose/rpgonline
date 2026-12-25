// Defence of a stronghold (SiegeDef), reinforcements on a calendar (SpawnerDef) and one-off changes to the board (BoardEvent).
// Everything is data on the map: any level made in the world creator can use each part on its own.
import type { Cell, GameState, MapObject, Unit } from './types';
import { cellsOf, chebyshev, isWalkable, levelGap, type GameMap } from './map';
import { computeReach, findPathAStar, pathToExit, stepCost } from './pathfinding';
import { isBoss, unitDef } from './stats';
import { randomInt } from './rng';
import { ref } from './i18n';
import { nameFor } from './content/chapters';
import {
  addStatus, collapse, dealDamage, enemies, fail, freeSpots, heroes, hollowWins, land, pushLog, reshape, spawnAt, spendAp, unitAt, type Ctx,
} from './engine';

const U = (u: Unit) => ref.unit(u);
const over = (s: GameState) => s.phase === 'victory' || s.phase === 'defeat';

/** Called once the board is filled: gates start open, the levers are dealt, the wounded lie where the map says. */
export function setupSiege(s: GameState, map: GameMap): void {
  const m = map.def.mission;
  if (m?.open) {
    s.revealedAreas = map.def.areas.map((a) => a.id);
    for (const u of enemies(s)) u.awake = true;
  }
  const siege = m?.siege;
  if (!siege) return;
  if (siege.gates) {
    const g = siege.gates, order = g.groups.map((_, i) => i);
    if (g.hidden) for (let i = order.length - 1; i > 0; i--) { const j = randomInt(s, i + 1); [order[i], order[j]] = [order[j]!, order[i]!]; }
    s.siege = { levers: Object.fromEntries(g.levers.map((id, i) => [id, order[i % order.length]!])), known: g.hidden ? [] : [...g.levers] };
    for (const id of g.groups.flatMap((x) => x.objects)) if (s.objects[id]) s.objects[id].state = 'open';
  }
  siege.rescue?.forEach((c, i) => (s.objects[`wounded_${i}`] = { id: `wounded_${i}`, kind: 'wounded', x: c.x, y: c.y, ...(c.z ? { z: c.z } : {}), state: 'waiting' }));
}

/** Pulling a lever of a siege: its gate comes down and, where only one may be shut, the others go up. False on other levers. */
export function pullSiegeLever(ctx: Ctx, hero: Unit, o: MapObject): boolean {
  const { s, map } = ctx, g = map.def.mission?.siege?.gates, state = s.siege;
  const group = state?.levers[o.id];
  if (!g || !state || group === undefined) return false;
  if (o.state === 'pulled' && g.exclusive) fail('cannotInteract'); // only another lever lifts that gate
  spendAp(hero);
  if (o.state === 'pulled') { // the same lever again winds the chain back up
    setGate(ctx, group, true, hero.id);
    o.state = 'idle';
    ctx.events.push({ type: 'object', objectId: o.id, state: 'idle', byId: hero.id });
    pushLog(ctx, 'siegeOpens', {}, 'info');
    return true;
  }
  if (!state.known.includes(o.id)) state.known.push(o.id);
  if (g.exclusive) {
    for (const [id, k] of Object.entries(state.levers)) if (id !== o.id) {
      const other = s.objects[id];
      if (other?.state === 'pulled') { other.state = 'idle'; ctx.events.push({ type: 'object', objectId: id, state: 'idle', byId: hero.id }); }
      if (k !== group) setGate(ctx, k, true, hero.id);
    }
  }
  o.state = 'pulled';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'pulled', byId: hero.id });
  pushLog(ctx, 'siegeLever', { hero: U(hero), gate: ref.gate(map.def.id, group) }, 'system');
  setGate(ctx, group, false, hero.id);
  return true;
}

function setGate(ctx: Ctx, group: number, open: boolean, byId: string): void {
  const { s, map } = ctx, g = map.def.mission!.siege!.gates!;
  for (const id of g.groups[group]!.objects) {
    const o = s.objects[id];
    if (!o || (o.state === 'open') === open || o.state === 'broken') continue;
    if (!open) {
      const under = unitAt(s, o.x, o.y, o.z ?? 0);
      if (under && g.crush && under.tail && under.side === 'enemy' && !isBoss(under)) {
        pushLog(ctx, 'gateCrushes', { unit: U(under) }, 'system');
        dealDamage(ctx, under, under.hp + 99, 'gate', true);
      } else if (under) shove(ctx, under, o); // the portcullis pushes a smaller figure out of its way
    }
    o.state = open ? 'open' : 'closed';
    ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId });
  }
}

function shove(ctx: Ctx, u: Unit, from: Cell): void {
  const gates = new Set(ctx.map.def.mission!.siege!.gates!.groups.flatMap((g) => g.objects));
  const taken = (c: Cell) => Object.values(ctx.s.objects).some((o) => gates.has(o.id) && o.x === c.x && o.y === c.y);
  for (let r = 1; r < 4; r++) {
    const to = freeSpots(ctx.s, ctx.map, from, r).find((c) => chebyshev(c, from) === r && !taken(c));
    if (!to) continue;
    ctx.events.push({ type: 'moved', unitId: u.id, path: [{ x: u.x, y: u.y, ...(u.z ? { z: u.z } : {}) }, to], mode: 'knockback' });
    land(u, to);
    return;
  }
}

/** A foe on an exit leaves the board and scores (SiegeDef.breach). True on maps with that rule. */
export function breakThrough(ctx: Ctx, u: Unit): boolean {
  const b = ctx.map.def.mission?.siege?.breach;
  if (!b) return false;
  if (u.side !== 'enemy' || u.dead || (b.runners && !b.runners.includes(u.defId)) || !cellsOf(u).some((c) => !c.z && ctx.map.isExit(c.x, c.y))) return true;
  const points = b.leaders[u.defId] ?? (u.captain ? b.captain : b.common);
  u.dead = true;
  u.escaped = true;
  ctx.s.escaped = (ctx.s.escaped ?? 0) + points;
  if (b.leaders[u.defId]) ctx.s.flags[`out_${u.defId}`] = true;
  pushLog(ctx, 'siegeEscapes', { unit: U(u), points, n: Math.min(ctx.s.escaped, b.limit), total: b.limit }, 'danger');
  if (ctx.s.escaped >= b.limit) hollowWins(ctx, 'siegeLost');
  return true;
}

/** A leader felled in a siege does not end it, but the campaign will remember. */
export function siegeFelled(ctx: Ctx, boss: Unit): boolean {
  if (!ctx.map.def.mission?.siege) return false;
  ctx.s.flags[`felled_${boss.defId}`] = true;
  pushLog(ctx, 'bossLine', { text: ref.boss(boss.defId, 'defeated') }, 'system');
  boardEvents(ctx);
  return true;
}

export function rescueWounded(ctx: Ctx, hero: Unit, o: MapObject): void {
  spendAp(hero);
  o.state = 'taken';
  const n = (Number(ctx.s.flags['rescued']) || 0) + 1;
  ctx.s.flags['rescued'] = n;
  ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
  delete ctx.s.objects[o.id];
  pushLog(ctx, 'siegeRescued', { hero: U(hero), n, total: ctx.map.def.mission!.siege!.rescue!.length }, 'system');
}

export function runSpawners(ctx: Ctx, at: 'start' | 'end'): void {
  const { s, map } = ctx, all = map.def.mission?.spawners ?? [];
  let stopped = false;
  for (const sp of all) {
    if (sp.at !== at || over(s)) continue;
    if (sp.atClock !== undefined) {
      if ((s.clock?.progress ?? 0) < sp.atClock || s.fired?.includes(sp.id)) continue;
      (s.fired ??= []).push(sp.id);
    } else if (s.round < (sp.from ?? 1) || s.round > (sp.until ?? Infinity) || (s.round - (sp.from ?? 1)) % (sp.every ?? 1)) continue;
    if (s.held?.includes(sp.id)) stopped = true;
    else bring(ctx, sp.kinds, sp.count === 'heroes' ? heroes(s).length : sp.count, sp.points);
  }
  if (stopped) pushLog(ctx, 'heldOff', {}, 'system');
  if (s.held) s.held = s.held.filter((id) => all.some((sp) => sp.id === id && sp.at !== at));
}

/** Brings `count` figures in, taking turns between the kinds; a kind whose group is complete leaves its place to the next. */
function bring(ctx: Ctx, kinds: string[], count: number, points: Cell[]): void {
  const came: Record<string, number> = {};
  for (let i = 0, misses = 0; i < count && misses < kinds.length;) {
    const kind = kinds[(i + misses + ctx.s.round) % kinds.length]!;
    if (spawnAt(ctx, kind, 1, points)) { came[kind] = (came[kind] ?? 0) + 1; i++; misses = 0; } else misses++;
  }
  for (const [kind, n] of Object.entries(came)) pushLog(ctx, 'reinforcements', { n, unit: ref.unit({ defId: kind, name: nameFor(ctx.s, ctx.map.def, kind) }) }, 'danger');
}

/** Fires every board event whose moment has come, each one once. */
export function boardEvents(ctx: Ctx): void {
  const { s, map } = ctx;
  for (const e of map.def.mission?.events ?? []) {
    if (over(s)) return;
    const w = e.when;
    if (s.fired?.includes(e.id) || (w.clock !== undefined && (s.clock?.progress ?? 0) < w.clock) || (w.round !== undefined && s.round < w.round)
      || (w.object && s.objects[w.object.id]?.state !== w.object.state) || (w.felled && !s.flags[`felled_${w.felled}`])) continue;
    (s.fired ??= []).push(e.id);
    if (e.text) pushLog(ctx, 'boardEvent', { text: ref.event(map.def.id, e.id) }, 'danger');
    for (const f of e.effects) {
      if (f.type === 'collapse') collapse(ctx, f.cells);
      else if (f.type === 'terrain') reshape(ctx, f.cells, f.char);
      else if (f.type === 'spawn') bring(ctx, f.kinds, f.count, f.points);
      else if (f.type === 'flag') s.flags[f.id] = true;
      else if (f.type === 'hold') s.held = [...s.held ?? [], ...f.spawners];
      else if (f.type === 'stun') { for (const u of enemies(s)) if (f.kinds.includes(u.defId)) addStatus(ctx, u, 'stunned', 1); }
      else if (s.objects[f.id]) { s.objects[f.id].state = f.state; ctx.events.push({ type: 'object', objectId: f.id, state: f.state }); }
    }
  }
}

// ---------------------------------------------------------------- the attackers' decisions

/** Movement left from a cell to the nearest exit. */
function wayOut(ctx: Ctx, u: Unit, from: Cell = u): number {
  const ghost = { ...u, x: from.x, y: from.y, z: from.z };
  const path = pathToExit(ctx.s, ctx.map, ghost);
  if (!path) return Infinity;
  let cost = 0;
  for (let i = 1; i < path.length; i++) cost += stepCost(ctx.s, ctx.map, path[i - 1]!, path[i]!);
  return cost;
}

/** The winged leader's own action: with a foot soldier beside it whom the flight saves a long way, it carries it over the walls. */
export function siegeTurn(ctx: Ctx, e: Unit, budget: number, oneAction: boolean): boolean {
  const { s, map } = ctx, w = map.def.mission?.siege?.wings;
  if (w?.defId !== e.defId) return false;
  const spot = (c: Cell, r = 1): Cell | undefined => {
    if (isWalkable(s, map, c.x, c.y, c.z) && [undefined, e].includes(unitAt(s, c.x, c.y, c.z ?? 0)) && r === 1) return c;
    for (let k = 1; k <= 3; k++) { const f = freeSpots(s, map, c, k).find((p) => chebyshev(p, c) === k); if (f) return f; }
    return undefined;
  };
  // in no need of a lift: whoever has already been set down inside
  const near = enemies(s).filter((x) => !x.dead && x.id !== e.id && !x.tail && !isBoss(x) && unitDef(x).movement > 0 && chebyshev(x, e) <= 1 && levelGap(map, x, e) <= map.rules.meleeLevels);
  let best: { x: Unit; c: Cell; gain: number } | undefined;
  for (const x of near) {
    const now = wayOut(ctx, x);
    for (const c of w.landings) {
      if (chebyshev(c, e) <= 3) continue;
      const gain = Math.min(now, 99) - wayOut(ctx, x, c) + (x.captain ? 2 : 0);
      if (gain >= 10 && (!best || gain > best.gain)) best = { x, c, gain };
    }
  }
  if (best) {
    const to = spot(best.c);
    if (!to) return false;
    ctx.events.push({ type: 'moved', unitId: e.id, path: [{ x: e.x, y: e.y, ...(e.z ? { z: e.z } : {}) }, to], mode: 'fly' });
    land(e, to);
    const beside = freeSpots(s, map, to, 1)[0] ?? spot(to, 0);
    if (beside) {
      const x = best.x;
      ctx.events.push({ type: 'moved', unitId: x.id, path: [{ x: x.x, y: x.y, ...(x.z ? { z: x.z } : {}) }, beside], mode: 'fly' });
      land(x, beside);
      addStatus(ctx, x, 'stunned', 2);
    }
    pushLog(ctx, 'warWings', { unit: U(e), target: U(best.x) }, 'danger');
    addStatus(ctx, e, 'stunned', 2);
    return true;
  }
  // nobody at hand and no hero in reach: it goes to whoever has the longest way still to walk
  if (oneAction || heroes(s).some((h) => !h.downed && chebyshev(h, e) <= budget + 1)) return false;
  const waiting = enemies(s).filter((x) => !x.dead && x.id !== e.id && !x.tail && !isBoss(x) && unitDef(x).movement > 0 && wayOut(ctx, x) > 24).sort((a, b) => chebyshev(a, e) - chebyshev(b, e))[0];
  const path = waiting && findPathAStar(s, map, e, waiting, true);
  if (!path || path.length < 2) return false;
  const reach = computeReach(s, map, e, budget * 2);
  for (let i = path.length - 1; i > 0; i--) {
    const c = path[i]!, k = ((c.z ?? 0) * map.height + c.y) * map.width + c.x;
    if (!reach.has(k) || !isWalkable(s, map, c.x, c.y, c.z) || unitAt(s, c.x, c.y, c.z ?? 0)) continue;
    ctx.events.push({ type: 'moved', unitId: e.id, path: path.slice(0, i + 1), mode: 'walk' });
    land(e, c);
    return true;
  }
  return false;
}

/** Whether a cell is off limits to this foe because it is guarding its area (SiegeDef.garrison). */
export function holdsPost(ctx: Pick<Ctx, 's' | 'map'>, e: Unit): ((c: Cell) => boolean) | undefined {
  const { s, map } = ctx, g = map.def.mission?.siege?.garrison;
  const inside = (c: Cell) => map.areaAt(c.x, c.y) === g!.area;
  if (g?.defId !== e.defId || !inside(e) || heroes(s).some((h) => !h.downed && inside(h))) return undefined;
  return (c) => !inside(c);
}

/** Where a runner gets to this activation: out, if two moves are enough, or as far along the way as one move takes it. */
export function runnerGoal(ctx: Ctx, e: Unit, budget: number, cells: (Cell & { cost: number })[]): { path: Cell[]; cell: Cell; exit: boolean } | undefined {
  const { s, map } = ctx, b = map.def.mission?.siege?.breach;
  if (!b || (b.runners && !b.runners.includes(e.defId))) return undefined; // the rest stay to fight
  const path = pathToExit(s, map, e);
  if (!path || path.length < 2) return undefined;
  let cost = 0, last: Cell = path[0]!;
  for (let i = 1; i < path.length; i++) {
    cost += stepCost(s, map, path[i - 1]!, path[i]!);
    if (cost > budget) continue;
    const c = cells.find((k) => k.x === path[i]!.x && k.y === path[i]!.y && (k.z ?? 0) === (path[i]!.z ?? 0));
    if (c) last = c;
  }
  const exit = cost <= budget * 2;
  return { path, cell: last, exit };
}
