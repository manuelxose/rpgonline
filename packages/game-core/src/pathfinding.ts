import type { Cell, GameState, Unit } from './types';
import { GameMap, cellCost, cellsOf, isHazard, isWalkable, objectBlocksMove, type Spot } from './map';
import { UNIT_DEFS } from './content/units';

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export interface ReachInfo { cost: number; hazards: number; prev: number }
export type ReachMap = Map<number, ReachInfo>;

const key = (map: GameMap, x: number, y: number) => y * map.width + x;
export const keyToCell = (map: GameMap, k: number): Cell => ({ x: k % map.width, y: Math.floor(k / map.width) });

function livingUnitAt(state: GameState, x: number, y: number): Unit | undefined {
  for (const u of Object.values(state.units)) if (!u.dead && cellsOf(u).some((c) => c.x === x && c.y === y)) return u;
  return undefined;
}

/** Can `mover` step from (x,y) by (dx,dy)? Walls, objects and enemy figures block; diagonals are always allowed (§5); a pit is left only by a special action (§14). */
function canStep(state: GameState, map: GameMap, mover: Unit, x: number, y: number, dx: number, dy: number): boolean {
  const nx = x + dx, ny = y + dy;
  // flyers cross anything but walls and closed doors, and pass over figures (MISIONES §5.1)
  if (UNIT_DEFS[mover.defId]?.flying) return map.inBounds(nx, ny) && map.terrainAt(nx, ny).kind !== 'wall' && (isWalkable(state, map, nx, ny) || !map.terrainAt(nx, ny).walk);
  if (!isWalkable(state, map, nx, ny) && !(UNIT_DEFS[mover.defId]?.phasing && throughDoors(state, map, nx, ny))) return false;
  if (map.terrainAt(x, y).kind === 'pit') return false;
  const other = livingUnitAt(state, nx, ny);
  if (other && other.side !== mover.side && !other.downed) return false;
  return true;
}

/** Walkable but for closed doors and gates (Ilvar walks through them, MISIONES INT-A). */
const throughDoors = (state: GameState, map: GameMap, x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).walk
  && Object.values(state.objects).every((o) => o.x !== x || o.y !== y || !objectBlocksMove(o) || o.kind === 'door' || o.kind === 'gate');

/** Leaving through an exit with the Ember costs 1 more movement, unless the carrier holds the Seal of Passage (MISIONES INT-A). */
export const exitCost = (map: GameMap, mover: Unit, x: number, y: number) =>
  map.def.mission?.ember && map.char(x, y) === 'Z' && mover.inventory.includes('vault_ember') && !mover.inventory.includes('passage_seal') ? 1 : 0;

/**
 * Cost-aware reachability (Dijkstra) from the unit's position within `budget` movement points.
 * Ties are broken by fewer known hazards. Cells occupied by allies may be traversed but not ended on.
 */
export function computeReach(state: GameState, map: GameMap, mover: Unit, budget: number): ReachMap {
  const out: ReachMap = new Map();
  const flying = !!UNIT_DEFS[mover.defId]?.flying;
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
      const cost = ci.cost + (flying ? 1 : cellCost(state, map, nx, ny)) + exitCost(map, mover, nx, ny);
      if (cost > budget) continue;
      const hazards = ci.hazards + (isHazard(state, nx, ny, map) ? 1 : 0);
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
    if (livingUnitAt(state, c.x, c.y) || !isWalkable(state, map, c.x, c.y)) continue;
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
/** Shortest A* path to any exit `Z`, or null. */
export function pathToExit(state: GameState, map: GameMap, mover: Unit): Cell[] | null {
  let best: Cell[] | null = null;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.char(x, y) !== 'Z') continue;
    const p = findPathAStar(state, map, mover, { x, y });
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best;
}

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

/** Positive-length overlap of segment p→q with the closed unit square of cell (cx,cy) (Liang–Barsky). */
function crossesCell(px: number, py: number, qx: number, qy: number, cx: number, cy: number): boolean {
  let t0 = 0, t1 = 1;
  const dx = qx - px, dy = qy - py;
  for (const [p, q] of [[-dx, px - cx], [dx, cx + 1 - px], [-dy, py - cy], [dy, cy + 1 - py]]) {
    if (p === 0) { if (q < 0) return false; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return false;
  }
  return (t1 - t0) * Math.hypot(dx, dy) > 1e-9;
}

/**
 * Line of sight (§7.4): some segment from a corner of `a` to a corner of `b` crosses no wall, closed door,
 * obstacle or standing figure. Running along a blocker's edge cuts it; touching only its corner does not.
 * Adjacent cells always see each other; a figure in a pit sees and is seen only from adjacent cells.
 */
/** A large figure (§15) sees, and is seen, from any of its cells; its own cells never block its sight. */
export function hasLineOfSight(state: GameState, map: GameMap, a: Spot, b: Spot): boolean {
  if (!a.tail && !b.tail) return sightBetween(state, map, a, b, []);
  const own = [...cellsOf(a), ...cellsOf(b)];
  return cellsOf(a).some((p) => cellsOf(b).some((q) => sightBetween(state, map, p, q, own)));
}

function sightBetween(state: GameState, map: GameMap, a: Cell, b: Cell, own: Cell[]): boolean {
  const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  if (d <= 1) return true;
  if (map.terrainAt(a.x, a.y).kind === 'pit' || map.terrainAt(b.x, b.y).kind === 'pit') return false;
  // one cell of margin: a segment along the box edge touches the neighbours' edges
  const x0 = Math.min(a.x, b.x) - 1, x1 = Math.max(a.x, b.x) + 1, y0 = Math.min(a.y, b.y) - 1, y1 = Math.max(a.y, b.y) + 1;
  // figures and closed doors gathered once: this runs for every cell the AI weighs
  const solid = new Set<number>();
  for (const u of Object.values(state.units)) if (!u.dead && !u.downed) for (const c of cellsOf(u)) solid.add(c.y * map.width + c.x);
  for (const c of own) solid.delete(c.y * map.width + c.x);
  for (const o of Object.values(state.objects)) if (((o.kind === 'door' || o.kind === 'gate') && o.state !== 'open') || o.kind === 'bramble') solid.add(o.y * map.width + o.x);
  const blockers: Cell[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
    if (!map.inBounds(x, y) || map.terrainAt(x, y).los || solid.has(y * map.width + x)) blockers.push({ x, y });
  }
  if (!blockers.length) return true;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const px = a.x + (i & 1), py = a.y + (i >> 1), qx = b.x + (j & 1), qy = b.y + (j >> 1);
    if (!blockers.some((c) => crossesCell(px, py, qx, qy, c.x, c.y))) return true;
  }
  return false;
}
