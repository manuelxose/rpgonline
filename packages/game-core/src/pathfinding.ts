import type { Cell, GameState, Unit } from './types';
import { hasTrait } from './stats';
import { levelGap, DECK_THICKNESS, EYE_HEIGHT, LEVEL_HEIGHT, FIGURE_HEIGHT, GameMap, cellCost, cellsOf, isHazard, isWalkable, objectBlocksMove, standable, terrainNow, type MapLink, type Spot } from './map';
import { UNIT_DEFS } from './content/units';
import { zoneDrag } from './specialization';
import { barred, isLeaf, seesThrough } from './bulwark';

const DIRS: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export interface ReachInfo { cost: number; hazards: number; prev: number }
export type ReachMap = Map<number, ReachInfo>;

/** One node per walkable surface: the ground grid first, then the deck grid (z 1). Flat maps only ever use the first. */
const key = (map: GameMap, x: number, y: number, z = 0) => (z * map.height + y) * map.width + x;
/** Key of a cell's surface in a ReachMap. */
export const reachKey = (map: GameMap, c: Cell) => key(map, c.x, c.y, c.z ?? 0);
export const keyToCell = (map: GameMap, k: number): Cell => {
  const n = map.width * map.height, r = k % n, z = Math.floor(k / n);
  const c: Cell = { x: r % map.width, y: Math.floor(r / map.width) };
  if (z) c.z = z;
  return c;
};

function livingUnitAt(state: GameState, x: number, y: number, z = 0): Unit | undefined {
  for (const u of Object.values(state.units)) if (!u.dead && (u.z ?? 0) === z && cellsOf(u).some((c) => c.x === x && c.y === y)) return u;
  return undefined;
}

/**
 * Can `mover` step from surface (x,y,z) to the neighbouring surface (nx,ny,nz)? Walls, objects, cliffs and enemy figures block;
 * diagonals are always allowed (§5); a pit is left only by a special action (§14). A deck joins only surfaces within a step of it.
 */
/** Who stands where and which ground cells objects block, taken once per search instead of scanning every figure and object per step. */
interface Occupancy { units: Map<number, Unit>; blocked: Set<number> }
function occupancy(state: GameState, map: GameMap, mover: Unit): Occupancy {
  const units = new Map<number, Unit>(), blocked = new Set<number>();
  for (const u of Object.values(state.units)) if (!u.dead) for (const c of cellsOf(u)) { const k = key(map, c.x, c.y, u.z ?? 0); if (!units.has(k)) units.set(k, u); }
  for (const o of Object.values(state.objects)) if (objectBlocksMove(o) && (mover.side === 'enemy' || !isLeaf(state, map, o.id))) blocked.add(key(map, o.x, o.y, o.z ?? 0));
  return { units, blocked };
}

/** Figures that let each other through: those of a side, and the heroes with whoever fights for them. */
const together = (a: Unit, b: Unit) => a.side === b.side || ((!!a.levy || !!b.levy) && a.side !== 'enemy' && b.side !== 'enemy');

function canStep(state: GameState, map: GameMap, mover: Unit, x: number, y: number, z: number, nx: number, ny: number, nz: number, occ = occupancy(state, map, mover)): boolean {
  if (map.def.holdBossArea && UNIT_DEFS[mover.defId]?.boss && map.areaAt(x, y) === map.def.bossArea && map.areaAt(nx, ny) !== map.def.bossArea) return false;
  if (mover.side === 'enemy' && state.bulwark?.hp && barred(state, map, { x: nx, y: ny, z: nz })) return false;
  // flyers cross anything but walls and closed doors, and pass over figures (MISIONES §5.1); they keep to the ground
  // surface unless the map opens every one to them (rules.flyers), and even then no flight goes through a floor
  if (UNIT_DEFS[mover.defId]?.flying) {
    if (map.rules.flyers === 'all' ? !clearFlight(state, map, x, y, z, nx, ny, nz) : !!nz) return false;
    if (nz) return standable(state, map, nx, ny, nz) && !occ.blocked.has(key(map, nx, ny, nz));
    return map.inBounds(nx, ny) && terrainNow(state, map, nx, ny).kind !== 'wall' && (isWalkable(state, map, nx, ny) || !terrainNow(state, map, nx, ny).walk);
  }
  if (nz) { if (mover.tail || !standable(state, map, nx, ny, nz) || occ.blocked.has(key(map, nx, ny, nz))) return false; } // large figures never fit on a deck
  else if (!(map.inBounds(nx, ny) && terrainNow(state, map, nx, ny).walk && !occ.blocked.has(key(map, nx, ny))) && !(UNIT_DEFS[mover.defId]?.phasing && throughDoors(state, map, nx, ny))) return false;
  if (!z && map.terrainAt(x, y).kind === 'pit') return false;
  if (!map.canClimb(x, y, nx, ny, z, nz) && !rides(state, map, { x, y, z }, { x: nx, y: ny, z: nz })) return false;
  const other = map.inBounds(nx, ny) ? occ.units.get(key(map, nx, ny, nz)) : undefined;
  if (other && !together(other, mover) && !other.downed && !(other.side === 'hero' && hasTrait(mover, 'slippery'))) return false; // the slippery run between heroes' legs (§15)
  return true;
}

/** A lift that runs takes a figure from one of its landings to the other as one step. */
const rides = (state: GameState, map: GameMap, a: Cell, b: Cell) => {
  const l = map.def.lifts && map.liftBetween(a, b);
  return !!l && (state.objects[l.id]?.state ?? 'closed') !== 'closed';
};
/** A flyer rises or dives beside a floor, never through one: over its own cell up to the higher end, and over the other cell likewise. */
function clearFlight(state: GameState, map: GameMap, x: number, y: number, z: number, nx: number, ny: number, nz: number): boolean {
  if (map.underground(x, y, z) !== map.underground(nx, ny, nz) && (z || nz)) return false;
  const a = map.surfaceLevel(x, y, z), b = map.surfaceLevel(nx, ny, nz);
  const [lx, ly, lo, hi] = a < b ? [x, y, a, b] : [nx, ny, b, a];
  return !map.surfaces(lx, ly).some((s) => { const l = map.surfaceLevel(lx, ly, s); return s && l > lo && l <= hi && standable(state, map, lx, ly, s); });
}

/** Can `mover` take a ladder, a jump or a tunnel now? Large figures never; a shut gate closes it, and so does a foe at the far end. */
function canTake(state: GameState, map: GameMap, mover: Unit, to: Cell, link: MapLink, occ: Occupancy): boolean {
  // who cannot pass a test never tries a jump that asks for one
  if (link.test && !UNIT_DEFS[mover.defId]?.attributes) return false;
  if (link.fall && (mover.side !== 'hero' || occ.units.has(reachKey(map, to)))) return false;
  if (mover.tail || !standable(state, map, to.x, to.y, to.z ?? 0) || occ.blocked.has(reachKey(map, to))) return false;
  const gate = link.gate ? state.objects[link.gate] : undefined;
  if (gate && gate.state !== 'open') return false;
  const other = occ.units.get(reachKey(map, to));
  return !other || together(other, mover) || other.downed;
}
/** The links `mover` can take from a cell. A tunnel whose far mouth is held by foes lets out on the free cells nearest to it, in the same room. */
function ways(state: GameState, map: GameMap, mover: Unit, from: Cell, occ: Occupancy): { to: Cell; link: MapLink }[] {
  const all = map.linksFrom(from), out = all.filter(({ to, link }) => canTake(state, map, mover, to, link, occ));
  const far = (w: { to: Cell; link: MapLink }) => w.link.kind === 'tunnel' && Math.max(Math.abs(w.to.x - from.x), Math.abs(w.to.y - from.y)) > 1;
  const mouth = out.some(far) ? undefined : all.find(far);
  for (let r = 1; mouth && r <= 3; r++) {
    const { to: m, link } = mouth, room = map.areaAt(m.x, m.y);
    for (let y = m.y - r; y <= m.y + r; y++) for (let x = m.x - r; x <= m.x + r; x++) {
      const to: Cell = { ...m, x, y };
      if (Math.max(Math.abs(x - m.x), Math.abs(y - m.y)) === r && map.areaAt(x, y) === room && map.surfaces(x, y).includes(m.z ?? 0) && !occ.units.has(reachKey(map, to)) && canTake(state, map, mover, to, link, occ)) out.push({ to, link });
    }
    if (out.some(far)) break;
  }
  return out;
}
export const linkCost = (l: MapLink) => l.cost ?? 2;
/** The link a path takes between two of its cells, or undefined for a plain step. */
export function linkBetween(map: GameMap, a: Cell, b: Cell): MapLink | undefined {
  if (Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 1 && map.canClimb(a.x, a.y, b.x, b.y, a.z, b.z) && (a.x !== b.x || a.y !== b.y)) return undefined;
  const all = map.linksFrom(a);
  return (all.find((l) => l.to.x === b.x && l.to.y === b.y && (l.to.z ?? 0) === (b.z ?? 0)) ?? all.find((l) => l.link.kind === 'tunnel'))?.link; // see `ways`
}
/** Movement one step of a path costs, by link or on foot. */
export function stepCost(state: GameState, map: GameMap, a: Cell, b: Cell, swims = false): number {
  const l = linkBetween(map, a, b);
  return l ? linkCost(l) : cellCost(state, map, b.x, b.y, map.surfaceLevel(a.x, a.y, a.z), b.z, swims);
}

/** Walkable but for closed doors and gates (Ilvar walks through them, MISIONES INT-A). */
const throughDoors = (state: GameState, map: GameMap, x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).walk
  && Object.values(state.objects).every((o) => o.x !== x || o.y !== y || !objectBlocksMove(o) || o.kind === 'door' || o.kind === 'gate');

/** Leaving through an exit with the Ember costs 1 more movement, unless the carrier holds the Seal of Passage (MISIONES INT-A). */
export const exitCost = (map: GameMap, mover: Unit, x: number, y: number) =>
  map.def.mission?.ember && map.isExit(x, y) && mover.inventory.includes('vault_ember') && !mover.inventory.includes('passage_seal') ? 1 : 0;

/**
 * Cost-aware reachability (Dijkstra) from the unit's position within `budget` movement points.
 * Ties are broken by fewer known hazards. Cells occupied by allies may be traversed but not ended on.
 */
export function computeReach(state: GameState, map: GameMap, mover: Unit, budget: number): ReachMap {
  const out: ReachMap = new Map();
  const flying = !!UNIT_DEFS[mover.defId]?.flying;
  const start = key(map, mover.x, mover.y, mover.z ?? 0);
  out.set(start, { cost: 0, hazards: 0, prev: -1 });
  const occ = occupancy(state, map, mover), drag = zoneDrag(state, map, mover);
  const open: number[] = [start];
  const relax = (k: number, cost: number, hazards: number, cur: number) => {
    const prev = out.get(k);
    if (prev && (cost > prev.cost || (cost === prev.cost && hazards >= prev.hazards))) return;
    out.set(k, { cost, hazards, prev: cur });
    if (!open.includes(k)) open.push(k);
  };
  while (open.length) {
    // small grids: linear extraction is fine
    let bi = 0;
    for (let i = 1; i < open.length; i++) {
      const a = out.get(open[i])!, b = out.get(open[bi])!;
      if (a.cost < b.cost || (a.cost === b.cost && a.hazards < b.hazards)) bi = i;
    }
    const cur = open.splice(bi, 1)[0];
    const ci = out.get(cur)!;
    const { x, y, z = 0 } = keyToCell(map, cur);
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      for (const nz of map.surfaces(nx, ny)) {
        if (!canStep(state, map, mover, x, y, z, nx, ny, nz, occ)) continue;
        const cost = ci.cost + (flying ? 1 : cellCost(state, map, nx, ny, map.surfaceLevel(x, y, z), nz, UNIT_DEFS[mover.defId]?.swims)) + exitCost(map, mover, nx, ny) + (drag?.({ x: nx, y: ny, z: nz }) ?? 0);
        if (cost > budget) continue;
        const hazards = ci.hazards + (!nz && isHazard(state, nx, ny, map) ? 1 : 0);
        const k = key(map, nx, ny, nz);
        relax(k, cost, hazards, cur);
      }
    }
    for (const { to, link } of ways(state, map, mover, { x, y, z }, occ)) {
      const cost = ci.cost + linkCost(link);
      if (cost <= budget) relax(reachKey(map, to), cost, ci.hazards + (link.test || link.fall ? 1 : 0), cur);
    }
  }
  return out;
}

/** Destinations from a reach map: excludes the start and occupied cells. */
export function reachableCells(state: GameState, map: GameMap, mover: Unit, reach: ReachMap): (Cell & { cost: number })[] {
  const out: (Cell & { cost: number })[] = [];
  for (const [k, info] of reach) {
    const c = keyToCell(map, k);
    if (c.x === mover.x && c.y === mover.y && (c.z ?? 0) === (mover.z ?? 0)) continue;
    if (livingUnitAt(state, c.x, c.y, c.z) || !isWalkable(state, map, c.x, c.y, c.z)) continue;
    out.push({ ...c, cost: info.cost });
  }
  return out;
}

export function pathFromReach(map: GameMap, reach: ReachMap, to: Cell): Cell[] | null {
  let k = key(map, to.x, to.y, to.z ?? 0);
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
  if (map.def.links?.length) { // no estimate to lose there: one search finds the nearest exit
    const all = new Set<number>();
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.isExit(x, y)) all.add(key(map, x, y));
    return findPathAStar(state, map, mover, { x: -1, y: -1 }, false, all);
  }
  let best: Cell[] | null = null;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (!map.isExit(x, y)) continue;
    const p = findPathAStar(state, map, mover, { x, y });
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best;
}

export function findPathAStar(state: GameState, map: GameMap, mover: Unit, to: Cell, goalAdjacent = false, anyOf?: Set<number>): Cell[] | null {
  const cheb = (x: number, y: number) => Math.max(Math.abs(x - to.x), Math.abs(y - to.y));
  // a tunnel may cover many cells for a few points: with links on the map the estimate would not be admissible
  const h = (x: number, y: number) => (map.def.links?.length ? 0 : cheb(x, y));
  const flying = map.rules.flyers === 'all' && !!UNIT_DEFS[mover.defId]?.flying;
  // next to the goal means within a blade's reach where floors are stacked, not under it, nor across the rock of a cave
  const beside = (c: Cell) => cheb(c.x, c.y) <= 1 && ((!map.def.upper && map.floorOf(c.x, c.y, c.z) === map.floorOf(to.x, to.y, to.z)) || levelGap(map, c, to) <= map.rules.meleeLevels);
  const start = key(map, mover.x, mover.y, mover.z ?? 0);
  const g = new Map<number, number>([[start, 0]]), drag = zoneDrag(state, map, mover);
  const prev = new Map<number, number>();
  // binary heap of [f, key]; stale entries (a better g was found later) are skipped when popped
  const heap: [number, number][] = [[h(mover.x, mover.y), start]];
  const push = (e: [number, number]) => {
    let i = heap.push(e) - 1;
    while (i > 0) { const up = (i - 1) >> 1; if (heap[up]![0] <= e[0]) break; heap[i] = heap[up]!; i = up; }
    heap[i] = e;
  };
  const pop = () => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i, mv = last[0];
        if (l < heap.length && heap[l]![0] < mv) { m = l; mv = heap[l]![0]; }
        if (r < heap.length && heap[r]![0] < mv) m = r;
        if (m === i) break;
        heap[i] = heap[m]!; i = m;
      }
      heap[i] = last;
    }
    return top;
  };
  const closed = new Set<number>(), occ = occupancy(state, map, mover);
  const relax = (nk: number, ng: number, cur: number, nx: number, ny: number) => {
    if (ng >= (g.get(nk) ?? Infinity)) return;
    g.set(nk, ng);
    prev.set(nk, cur);
    push([ng + h(nx, ny), nk]);
  };
  while (heap.length) {
    const cur = pop()[1];
    if (closed.has(cur)) continue;
    closed.add(cur);
    const c = keyToCell(map, cur);
    const done = anyOf ? anyOf.has(cur) : goalAdjacent ? beside(c) && !(livingUnitAt(state, c.x, c.y, c.z) && cur !== start) : c.x === to.x && c.y === to.y && (c.z ?? 0) === (to.z ?? 0);
    if (done) {
      const path: Cell[] = [c];
      let k = cur;
      while (prev.has(k)) { k = prev.get(k)!; path.unshift(keyToCell(map, k)); }
      return path;
    }
    for (const [dx, dy] of DIRS) {
      const nx = c.x + dx, ny = c.y + dy;
      for (const nz of map.surfaces(nx, ny)) {
        if (!canStep(state, map, mover, c.x, c.y, c.z ?? 0, nx, ny, nz, occ)) continue;
        relax(key(map, nx, ny, nz), g.get(cur)! + (flying ? 1 : cellCost(state, map, nx, ny, map.surfaceLevel(c.x, c.y, c.z), nz, UNIT_DEFS[mover.defId]?.swims)) + (drag?.({ x: nx, y: ny, z: nz }) ?? 0), cur, nx, ny);
      }
    }
    for (const { to: t, link } of ways(state, map, mover, c, occ)) relax(reachKey(map, t), g.get(cur)! + linkCost(link) + (link.test ? 2 : 0) + (link.fall ? 6 : 0), cur, t.x, t.y);
  }
  return null;
}

/** Positive-length overlap of segment p→q with the closed unit square of cell (cx,cy) (Liang–Barsky): its parameter range, or null. */
function crossesCell(px: number, py: number, qx: number, qy: number, cx: number, cy: number): [number, number] | null {
  let t0 = 0, t1 = 1;
  const dx = qx - px, dy = qy - py;
  for (const [p, q] of [[-dx, px - cx], [dx, cx + 1 - px], [-dy, py - cy], [dy, cy + 1 - py]]) {
    if (p === 0) { if (q < 0) return null; continue; }
    const t = q / p;
    if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return (t1 - t0) * Math.hypot(dx, dy) > 1e-9 ? [t0, t1] : null;
}

/**
 * Line of sight (§7.4): some segment from a corner of `a` to a corner of `b` crosses no wall, closed door,
 * obstacle or standing figure. Running along a blocker's edge cuts it; touching only its corner does not.
 * Adjacent cells always see each other; a figure in a pit sees and is seen only from adjacent cells.
 */
/** Two surfaces of the same or neighbouring cells far apart in height: does a floor close the way over the lower one? */
function openBetween(state: GameState, map: GameMap, a: Cell, b: Cell): boolean {
  const [lo, hi] = map.surfaceLevel(a.x, a.y, a.z) < map.surfaceLevel(b.x, b.y, b.z) ? [a, b] : [b, a];
  const from = map.surfaceLevel(lo.x, lo.y, lo.z), to = map.surfaceLevel(hi.x, hi.y, hi.z);
  return !map.surfaces(lo.x, lo.y).some((z) => { const l = map.surfaceLevel(lo.x, lo.y, z); return z && l > from && l <= to && standable(state, map, lo.x, lo.y, z); });
}
/** A large figure (§15) sees, and is seen, from any of its cells; its own cells never block its sight. */
export function hasLineOfSight(state: GameState, map: GameMap, a: Spot & { side?: Unit['side'] }, b: Spot): boolean {
  const through = !!state.bulwark?.hp && seesThrough(state, map, a);
  if (!a.tail && !b.tail) return sightBetween(state, map, a, b, [], through);
  const own = [...cellsOf(a), ...cellsOf(b)];
  return cellsOf(a).some((p) => cellsOf(b).some((q) => sightBetween(state, map, p, q, own, through)));
}

/** Rock parts them: one is in a cave, the other is not, and they cannot see each other. Nothing works across it: blow, aura, help or leap. */
export const rockBetween = (state: GameState, map: GameMap, a: Spot, b: Spot): boolean =>
  map.underground(a.x, a.y, a.z) !== map.underground(b.x, b.y, b.z) && !hasLineOfSight(state, map, a, b);

function sightBetween(state: GameState, map: GameMap, a: Cell, b: Cell, own: Cell[], through: boolean): boolean {
  const d = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  if ((map.surfaceLevel(a.x, a.y, a.z) < map.rules.haze) !== (map.surfaceLevel(b.x, b.y, b.z) < map.rules.haze)) return false;
  // a cave and the surfaces over the ground never see each other, not even next door through the roof
  if ((map.underground(a.x, a.y, a.z) && b.z) || (map.underground(b.x, b.y, b.z) && a.z)) return false;
  // from the open ground into a cave only through its mouth: the rock beside it and over it counts at both ends too
  const across = map.underground(a.x, a.y, a.z) !== map.underground(b.x, b.y, b.z);
  if (d <= 1 && across) return levelGap(map, a, b) <= map.rules.meleeLevels;
  // next door is always in view, but with stacked floors not through the one overhead
  if (d <= 1) return !map.def.upper || Math.abs(map.surfaceLevel(a.x, a.y, a.z) - map.surfaceLevel(b.x, b.y, b.z)) <= 2 || openBetween(state, map, a, b);
  if ((!a.z && map.terrainAt(a.x, a.y).kind === 'pit') || (!b.z && map.terrainAt(b.x, b.y).kind === 'pit')) return false;
  // one cell of margin: a segment along the box edge touches the neighbours' edges
  const x0 = Math.min(a.x, b.x) - 1, x1 = Math.max(a.x, b.x) + 1, y0 = Math.min(a.y, b.y) - 1, y1 = Math.max(a.y, b.y) + 1;
  // The sight line runs eye to eye above each end's surface. Every cell holds height bands that block it: its ground and what
  // stands on it (up to topAt), a deck slab, standing figures. High ground sees over heads and low obstacles; a cliff face
  // hides what stands below it; a figure under a bridge does not block the deck. On flat maps this is the old rule.
  const ha = map.surfaceY(a.x, a.y, a.z) + EYE_HEIGHT, hb = map.surfaceY(b.x, b.y, b.z) + EYE_HEIGHT;
  const lo = Math.min(ha, hb), hi = Math.max(ha, hb);
  const bands = new Map<number, [number, number][]>();
  const band = (x: number, y: number, bottom: number, top: number) => { // in-bounds cells only
    if (top <= lo || bottom >= hi) return; // never reaches the sight line
    const k = y * map.width + x;
    (bands.get(k) ?? bands.set(k, []).get(k)!).push([bottom, top]);
  };
  // figures and closed doors gathered once: this runs for every cell the AI weighs
  const mine = new Set(own.map((c) => `${c.x},${c.y},${c.z ?? 0}`));
  for (const u of Object.values(state.units)) if (!u.dead && !u.downed) for (const c of cellsOf(u)) {
    if (!mine.has(`${c.x},${c.y},${c.z ?? 0}`)) band(c.x, c.y, map.surfaceY(c.x, c.y, c.z), map.surfaceY(c.x, c.y, c.z) + FIGURE_HEIGHT);
  }
  for (const o of Object.values(state.objects)) if (((o.kind === 'door' || o.kind === 'gate') && o.state !== 'open' && !(through && isLeaf(state, map, o.id))) || o.kind === 'bramble' || o.kind === 'support') band(o.x, o.y, o.z ? map.surfaceY(o.x, o.y, o.z) : -Infinity, map.surfaceY(o.x, o.y, o.z) + 3);
  const blockers: (Cell & { bands: [number, number][] })[] = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!across && ((x === a.x && y === a.y) || (x === b.x && y === b.y))) {
      // with stacked floors the slabs over and under each end count too: nobody sees through the ceiling or the floor
      const slabs = map.def.upper ? map.surfaces(x, y).filter((z) => z && standable(state, map, x, y, z)).map((z): [number, number] => [map.surfaceY(x, y, z) - DECK_THICKNESS, map.surfaceY(x, y, z)]) : [];
      if (slabs.length) blockers.push({ x, y, bands: slabs });
      continue;
    }
    if (!map.inBounds(x, y)) { blockers.push({ x, y, bands: [[-Infinity, Infinity]] }); continue; }
    band(x, y, -Infinity, map.topAt(x, y, terrainNow(state, map, x, y).kind));
    if (map.def.storeyLevel != null && map.def.deck?.[y]?.[x] === '#') {
      band(x, y, map.def.storeyLevel * LEVEL_HEIGHT - DECK_THICKNESS, Infinity);
    }
    // a cave's roof is solid rock from just over a standing figure's head up to the ground on top
    if (map.hasRoof(x, y)) band(x, y, map.groundY(x, y) + FIGURE_HEIGHT, map.surfaceY(x, y, 1));
    else if (map.hasDeck(x, y) && standable(state, map, x, y, 1)) band(x, y, map.surfaceY(x, y, 1) - DECK_THICKNESS, map.surfaceY(x, y, 1));
    map.def.upper?.forEach((u, k) => {
      if (map.upperSolid(x, y, k + 2)) {
        const under = [...map.surfaces(x, y)].filter((z) => z < k + 2).pop() ?? 0;
        band(x, y, map.surfaceY(x, y, under), u.level * LEVEL_HEIGHT);
      } else if (standable(state, map, x, y, k + 2)) band(x, y, map.surfaceY(x, y, k + 2) - DECK_THICKNESS, map.surfaceY(x, y, k + 2));
    });
    const own = bands.get(y * map.width + x);
    if (own) blockers.push({ x, y, bands: own });
  }
  if (!blockers.length) return true;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const px = a.x + (i & 1), py = a.y + (i >> 1), qx = b.x + (j & 1), qy = b.y + (j >> 1);
    if (!blockers.some((c) => {
      const t = crossesCell(px, py, qx, qy, c.x, c.y);
      if (!t) return false;
      const h0 = ha + (hb - ha) * t[0], h1 = ha + (hb - ha) * t[1], low = Math.min(h0, h1) + 1e-6, high = Math.max(h0, h1) - 1e-6;
      return c.bands.some(([bottom, top]) => low < top && high > bottom);
    })) return true;
  }
  return false;
}
