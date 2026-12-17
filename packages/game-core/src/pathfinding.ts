import type { Cell, GameState, Unit } from './types';
import { GameMap, blocksLos, cellCost, isHazard, isWalkable } from './map';

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export interface ReachInfo { cost: number; hazards: number; prev: number }
export type ReachMap = Map<number, ReachInfo>;

const key = (map: GameMap, x: number, y: number) => y * map.width + x;
export const keyToCell = (map: GameMap, k: number): Cell => ({ x: k % map.width, y: Math.floor(k / map.width) });

function livingUnitAt(state: GameState, x: number, y: number): Unit | undefined {
  for (const u of Object.values(state.units)) if (!u.dead && u.x === x && u.y === y) return u;
  return undefined;
}

/** Can `mover` step from (x,y) by (dx,dy)? Enforces walls, objects, enemy units and no corner cutting. */
function canStep(state: GameState, map: GameMap, mover: Unit, x: number, y: number, dx: number, dy: number): boolean {
  const nx = x + dx, ny = y + dy;
  if (!isWalkable(state, map, nx, ny)) return false;
  if (dx !== 0 && dy !== 0) {
    if (!isWalkable(state, map, x + dx, y) || !isWalkable(state, map, x, y + dy)) return false;
  }
  const other = livingUnitAt(state, nx, ny);
  if (other && other.side !== mover.side && !other.downed) return false;
  return true;
}

/**
 * Cost-aware reachability (Dijkstra) from the unit's position within `budget` movement points.
 * Ties are broken by fewer known hazards. Cells occupied by allies may be traversed but not ended on.
 */
export function computeReach(state: GameState, map: GameMap, mover: Unit, budget: number): ReachMap {
  const out: ReachMap = new Map();
  const start = key(map, mover.x, mover.y);
  out.set(start, { cost: 0, hazards: 0, prev: -1 });
  const open: number[] = [start];
  while (open.length) {
    // small grids: linear extraction is fine
    let bi = 0;
    for (let i = 1; i < open.length; i++) {
      const a = out.get(open[i])!, b = out.get(open[bi])!;
      if (a.cost < b.cost || (a.cost === b.cost && a.hazards < b.hazards)) bi = i;
    }
    const cur = open.splice(bi, 1)[0];
    const ci = out.get(cur)!;
    const { x, y } = keyToCell(map, cur);
    for (const [dx, dy] of DIRS) {
      if (!canStep(state, map, mover, x, y, dx, dy)) continue;
      const nx = x + dx, ny = y + dy;
      const cost = ci.cost + cellCost(state, map, nx, ny);
      if (cost > budget) continue;
      const hazards = ci.hazards + (isHazard(state, nx, ny) ? 1 : 0);
      const k = key(map, nx, ny);
      const prev = out.get(k);
      if (!prev || cost < prev.cost || (cost === prev.cost && hazards < prev.hazards)) {
        out.set(k, { cost, hazards, prev: cur });
        if (!open.includes(k)) open.push(k);
      }
    }
  }
  return out;
}

/** Destinations from a reach map: excludes the start and occupied cells. */
export function reachableCells(state: GameState, map: GameMap, mover: Unit, reach: ReachMap): (Cell & { cost: number })[] {
  const out: (Cell & { cost: number })[] = [];
  for (const [k, info] of reach) {
    const c = keyToCell(map, k);
    if (c.x === mover.x && c.y === mover.y) continue;
    if (livingUnitAt(state, c.x, c.y)) continue;
    out.push({ ...c, cost: info.cost });
  }
  return out;
}

export function pathFromReach(map: GameMap, reach: ReachMap, to: Cell): Cell[] | null {
  let k = key(map, to.x, to.y);
  if (!reach.has(k)) return null;
  const path: Cell[] = [];
  while (k !== -1) {
    path.unshift(keyToCell(map, k));
    k = reach.get(k)!.prev;
  }
  return path;
}

/**
 * A* shortest path ignoring the movement budget (used by AI to approach distant targets).
 * `goalAdjacent` stops when adjacent (Chebyshev 1) to `to` instead of on it.
 */
export function findPathAStar(state: GameState, map: GameMap, mover: Unit, to: Cell, goalAdjacent = false): Cell[] | null {
  const h = (x: number, y: number) => Math.max(Math.abs(x - to.x), Math.abs(y - to.y));
  const start = key(map, mover.x, mover.y);
  const g = new Map<number, number>([[start, 0]]);
  const prev = new Map<number, number>();
  const open = new Set<number>([start]);
  while (open.size) {
    let cur = -1, best = Infinity;
    for (const k of open) {
      const c = keyToCell(map, k);
      const f = g.get(k)! + h(c.x, c.y);
      if (f < best) { best = f; cur = k; }
    }
    open.delete(cur);
    const c = keyToCell(map, cur);
    const done = goalAdjacent ? h(c.x, c.y) <= 1 && !(livingUnitAt(state, c.x, c.y) && cur !== start) : c.x === to.x && c.y === to.y;
    if (done) {
      const path: Cell[] = [c];
      let k = cur;
      while (prev.has(k)) { k = prev.get(k)!; path.unshift(keyToCell(map, k)); }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      if (!canStep(state, map, mover, c.x, c.y, dx, dy)) continue;
      const nk = key(map, c.x + dx, c.y + dy);
      const ng = g.get(cur)! + cellCost(state, map, c.x + dx, c.y + dy);
      if (ng < (g.get(nk) ?? Infinity)) {
        g.set(nk, ng);
        prev.set(nk, cur);
        open.add(nk);
      }
    }
  }
  return null;
}

/** Line of sight between cell centres; walls, closed doors, pillars, statues and the throne block it. */
export function hasLineOfSight(state: GameState, map: GameMap, a: Cell, b: Cell): boolean {
  const ax = a.x + 0.5, ay = a.y + 0.5, bx = b.x + 0.5, by = b.y + 0.5;
  const dist = Math.hypot(bx - ax, by - ay);
  const steps = Math.ceil(dist / 0.1);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + (bx - ax) * t, py = ay + (by - ay) * t;
    // test the cell plus a tiny lateral tolerance so lines cannot squeeze through wall corners
    for (const [ox, oy] of [[0, 0], [0.02, 0.02], [-0.02, -0.02], [0.02, -0.02], [-0.02, 0.02]]) {
      const cx = Math.floor(px + ox), cy = Math.floor(py + oy);
      if ((cx === a.x && cy === a.y) || (cx === b.x && cy === b.y)) continue;
      if (blocksLos(state, map, cx, cy)) return false;
    }
  }
  return true;
}
