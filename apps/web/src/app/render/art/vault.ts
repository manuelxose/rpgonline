/**
 * The vault look (EnvironmentDef.look 'vault'): halls under the ground seen from above with their roof gone, on several heights.
 * This module raises the architecture from the map alone, with the masonry kit of art/scripts/masonry: walls two feet thick in
 * bonded ashlar, not cubes; piers where they meet, end or run long; an arch in every doorway; terraces on blind arcades with
 * parapet and coping; flights of single treads between raking walls; quays with their kerb; and living rock all round. Whatever
 * a map wants on a wall (shelves, windows, a hearth) is decor `bay_*`: it takes the place of two cells of it. Walls that would
 * hide a room from the camera go down and leave their cornice as a parapet.
 * The same masons built what stands above: `open`, a ruin under the sky (look 'twilight'). There the kit only takes the cells
 * laid in stone, their edges, flights and walls, fallen to half their height; the ground between them is the terrain's.
 */
import * as THREE from 'three';
import { sinkingOf, type GameMap } from '@aoth/game-core';
import { KIT, isKit, loadKit } from './kit-props';
import { heightFog, withHeightFog } from './height-fog';
import { bakeLamps, bedrockMaterial, falls, flames, lampField, lampLit, masonSlot, shafts, veiled, type Flame, type Lamp } from './masonry';
import { buildSculpted, sculptedPlan } from './sculpted';
import { buildPavement, quarterOwner } from './pavement';
import type { TerrainShape } from './terrain';

/** South, east, north, west: what a piece's front faces at each quarter turn. */
const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const FACE = { S: 0, E: 1, N: 2, W: 3 } as const;
/** How tall a wall is, and how far it goes down for the camera. */
const TALL = 3.1, SINK = 2.58;
/** The round floors of a map, with the height of the ground about them. */
const roundsOf = (map: GameMap) => map.def.decor.filter((d) => d.kind in ROUNDS).map((d) => ({ kind: d.kind, x: d.x + 0.5, z: d.y + 0.5, cell: d.y * map.width + d.x, h: Math.max(...DIRS.map(([dx, dy]) => map.inBounds(d.x + dx * 4, d.y + dy * 4) ? map.groundY(d.x + dx * 4, d.y + dy * 4) : -99)), ...ROUNDS[d.kind]! }));
/** Cells a wall hides behind it at the board's camera angles. */
const SHADE = 3;

/** One piece in its place. `fold`: height its wall goes down into, `sink` how far; `k`: stretch upwards, `wide` across. */
export interface Place { x: number; y: number; z: number; turn: number; cell: number; fold?: number; sink?: number; k?: number; wide?: [number, number]; /** How much of it still stands, 0 to 1. */ up?: number }

const isWall = (map: GameMap, x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).kind === 'wall';
export const isRoom = (map: GameMap, x: number, y: number) => map.inBounds(x, y) && !['wall', 'void'].includes(map.terrainAt(x, y).kind);
/** Nothing at all beside a floor, not even a wall: a terrace ends there, over the mist. */
export const isAir = (map: GameMap, x: number, y: number) => !map.inBounds(x, y) || map.terrainAt(x, y).kind === 'void';
/** How deep a terrace's own masonry goes below the lowest floor before the mist takes it. */
const ABYSS = 4.5;
/** Round floors, by decor: within `clear` of their middle the edges are theirs, not the cells'. `outer`: arches and railing round the outside,
 *  open where a way goes on; `inner`: the same about a well of `sides`, that far from the middle. */
const ROUNDS: Record<string, { clear: number; outer?: number; inner?: { a: number; sides: number }; /** The opening in its middle. */ hole: number }> = {
  round_ring: { clear: 8.6, outer: 8, inner: { a: 2.8, sides: 8 }, hole: 2.8 }, round_pit: { clear: 3.6, hole: 2.1 },
};
/** Floors of living rock (MapDef.ground): what stands or falls away beside them was never laid by anyone. */
export const isCave = (map: GameMap, x: number, y: number) => isRoom(map, x, y) && ['hewn', 'karst'].includes(map.groundAt(x, y) ?? '');
const isWet = (map: GameMap, x: number, y: number) => map.inBounds(x, y) && ['water', 'deep'].includes(map.terrainAt(x, y).kind);
const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Whether the wall at a cell stands between the camera (looking from sx, sz) and a room. */
export function hidesRoom(map: GameMap, x: number, y: number, sx: number, sz: number): boolean {
  if (sx > 0 && sz > 0 && sculptedPlan(map)?.stands?.some(([a, b]) => a === x && b === y)) return false;
  for (const [dx, dy] of [[-sx, 0], [0, -sz], [-sx, -sz]] as const) for (let i = 1; i <= SHADE; i++) if (isRoom(map, x + dx * i, y + dy * i)) return true;
  return false;
}

/** Under the sky: cells whose floor is still laid. */
export const isPaved = (map: GameMap, x: number, y: number) => map.inBounds(x, y) && map.groundAt(x, y) === 'stone' && !map.hasRoof(x, y) && !map.hasDeck(x, y) && !['wall', 'void', 'water', 'deep', 'falls', 'stairs', 'ramp'].includes(map.terrainAt(x, y).kind);
/** What is left of a ruin's floor: whole slabs in the middle, broken ones towards its edge, and at the edge itself quarters of a cell already gone. */
function ruinFloor(map: GameMap, x: number, y: number, qx: number, qy: number): string | null {
  if (!isPaved(map, x, y)) return map.terrainAt(x, y).kind === 'wall' && ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) => isPaved(map, x + dx, y + dy)) ? 'ruined' : null;
  const on = (dx: number, dy: number) => map.inBounds(x + dx, y + dy) && (isPaved(map, x + dx, y + dy) || ['wall', 'stairs'].includes(map.terrainAt(x + dx, y + dy).kind) || map.levelAt(x + dx, y + dy) !== map.levelAt(x, y));
  const gone = (on(qx ? 1 : -1, 0) ? 0 : 1) + (on(0, qy ? 1 : -1) ? 0 : 1);
  if (hash(x * 2 + qx, y * 2 + qy) < [0.03, 0.4, 0.75][gone]!) return null;
  return gone || hash(Math.floor(x / 3) + 7, Math.floor(y / 3)) < 0.35 ? 'ruined' : 'flagstone';
}

/** Where the highest water stands; far below everything in a dry map. */
function waterTop(map: GameMap) {
  let top = -1e3;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isWet(map, x, y)) top = Math.max(top, map.groundY(x, y));
  return top;
}
/** The level of the water a cell has near it: a map may hold pools at several heights, and each only damps what is about it. */
export function pools(map: GameMap): (x: number, y: number) => number {
  const wet: [number, number, number][] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isWet(map, x, y)) wet.push([x, y, map.groundY(x, y)]);
  const top = waterTop(map);
  if (wet.every((w) => w[2] === top)) return () => top;
  return (x, y) => { let best = 6, h = -60; for (const w of wet) { const d = Math.max(Math.abs(w[0] - x), Math.abs(w[1] - y)); if (d < best) { best = d; h = w[2]; } } return h; };
}

/** Everything the map's own shape asks for, by piece. */
export function vaultPlaces(map: GameMap, shape: Pick<TerrainShape, 'profile'>, open = false): Record<string, Place[]> {
  const out: Record<string, Place[]> = {}, W = map.width, H = map.height, pool = pools(map);
  const put = (kind: string, p: Place) => (out[kind] ??= []).push(p);
  const room = (x: number, y: number) => isRoom(map, x, y), wall = (x: number, y: number) => isWall(map, x, y);
  const deeps = map.minLevel * 0.5 - ABYSS, air = (x: number, y: number) => !open && isAir(map, x, y);
  const floor = (x: number, y: number) => { if (air(x, y)) return deeps; const p = shape.profile(x, y); return p ? p.lo * 0.5 : map.groundY(x, y); };
  const rails = map.def.environment?.rails === 'iron' ? ['railing_a', 'railing_b'] as const : ['parapet_a', 'parapet_b'] as const;
  const rounds = open ? [] : roundsOf(map);
  const inRound = (x: number, z: number) => rounds.some((r) => Math.hypot(x - r.x, z - r.z) < r.clear);
  /** Retaining wall in the plane z = -0.4 of a cell, from one height to another. */
  const stack = (x: number, z: number, turn: number, cell: number, from: number, to: number, wide?: [number, number], end = '', rock = false) => {
    const h = to - from;
    if (h < 0.05) return;
    put('core', { x, y: from, z, turn, cell, k: h, wide });
    if (rock) { const n = Math.max(1, Math.round(h)); for (let i = 0; i < n; i++) put(hash(x * 3 + i, z * 5) < 0.5 ? 'cave_cliff_a' : 'cave_cliff_b', { x, y: from + i * h / n, z, turn, cell, k: h / n, wide }); return; }
    // ivy grows in patches, no two strands of a length
    if (h > 1.6 && !wide && from < pool(Math.floor(x), Math.floor(z)) && hash(Math.floor(x / 3), Math.floor(z / 3)) < 0.6 && hash(x * 1.7, z * 2.3) < 0.55) {
      const off = (hash(z * 3.1, x) - 0.5) * 0.5, long = 0.45 + hash(x, z * 1.3) * 0.95;
      put(h > 2.8 && hash(z, x) < 0.5 ? 'ivy_b' : 'ivy_a', { x: x + Math.cos(turn) * off, y: to, z: z - Math.sin(turn) * off, turn, cell, k: long, wide: [0.7 + hash(z, x * 2.7) * 0.5, 1] });
    }
    if (h < 0.75) { put(`retain_half${end}`, { x, y: from, z, turn, cell, k: h / 0.5, wide }); return; }
    const n = Math.round(h), k = h / n;
    for (let i = 0; i < n; i++) put(`retain${end}`, { x, y: from + i * k, z, turn, cell, k, wide });
  };

  // ---- what each wall cell faces: the rooms beside it, or at a corner the one across
  const faces = new Map<number, Map<number, number>>(); // cell -> direction -> floor there
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!wall(x, y)) continue;
    const f = new Map<number, number>();
    DIRS.forEach(([dx, dy], d) => { if (room(x + dx, y + dy)) f.set(d, floor(x + dx, y + dy)); });
    if (!f.size) for (const [d, e] of [[0, 1], [2, 1], [2, 3], [0, 3]] as const) {
      const cx = x + DIRS[e]![0], cy = y + DIRS[d]![1];
      if (room(cx, cy)) { f.set(d, floor(cx, cy)); f.set(e, floor(cx, cy)); }
    }
    if (f.size) faces.set(y * W + x, f);
  }
  const built = (x: number, y: number) => map.inBounds(x, y) && faces.has(y * W + x);
  const cave = (x: number, y: number) => isCave(map, x, y), rough = (x: number, y: number) => ['cave_a', 'cave_b', 'cave_c', 'cave_d'][Math.floor(hash(x * 1.3, y * 2.1) * 4)]!;

  // ---- bays the map asks for: two cells of wall, the decor's own and the next to its right
  const taken = new Set<string>(), piers = new Map<string, { x: number; z: number; cell: number; grand: boolean }>();
  const pier = (x: number, z: number, cell: number, grand: boolean) => {
    for (const p of piers.values()) if (Math.hypot(p.x - x, p.z - z) < 0.8) { p.grand ||= grand; return; }
    piers.set(`${x},${z}`, { x, z, cell, grand });
  };
  for (const [key, f] of faces) {
    const x = key % W, y = (key - x) / W, link = DIRS.map(([dx, dy]) => built(x + dx, y + dy));
    const straight = (link[0] && link[2] && !link[1] && !link[3]) || (link[1] && link[3] && !link[0] && !link[2]);
    if (!straight) pier(x + 0.5, y + 0.5, key, [...f.keys()].length > 1);
  }
  for (const d of map.def.decor) {
    if (!d.kind.startsWith('bay_')) continue;
    const f = FACE[d.face], [dx, dy] = DIRS[f]!, rx = dy, ry = -dx, ax = d.x - dx, ay = d.y - dy, bx = ax + rx, by = ay + ry;
    const fits = [[ax, ay], [bx, by]].every(([x, y]) => wall(x!, y!) && faces.get(y! * W + x!)?.has(f) && !taken.has(`${x},${y},${f}`)) && room(d.x, d.y) && room(d.x + rx, d.y + ry) && map.levelAt(ax, ay) === map.levelAt(bx, by)
      && !room(ax - rx, ay - ry) && !room(bx + rx, by + ry); // not round a corner, where a pier stands
    if (!fits) continue;
    taken.add(`${ax},${ay},${f}`); taken.add(`${bx},${by},${f}`);
    const mx = ax + 0.5 + rx / 2, mz = ay + 0.5 + ry / 2, cell = ay * W + ax, y = map.groundY(ax, ay);
    put(d.kind, { x: mx, y, z: mz, turn: f * Math.PI / 2, cell, fold: y, sink: SINK });
    for (const s of [-1, 1]) pier(mx + rx * s, mz + ry * s, cell, false);
  }

  // ---- what the map opens in the face of a terrace or of a canal, two cells wide like the bays: rooms under it, or a culvert
  const mouths = new Map<string, { kind: string; first: boolean }>();
  /** The face at a cell's foot is an opening's: it takes the place of the masonry there. Returns how much of it, up from `from`, is still to be laid. */
  const mouth = (x: number, y: number, d: number, cell: number, from: number, to: number): number | null => {
    const m = mouths.get(`${x},${y},${d}`), [dx, dy] = DIRS[d]!;
    if (!m) return null;
    const base = m.kind === 'weir' ? to - 3.1 : from;
    if (m.first) put(m.kind, { x: x + 0.5 + dy / 2, y: base, z: y + 0.5 - dx / 2, turn: d * Math.PI / 2, cell, k: m.kind === 'weir' ? 1 : (to - from) / 2 });
    return base;
  };
  for (const o of map.def.decor) {
    if (o.kind !== 'weir' && !o.kind.startsWith('undercroft_')) continue;
    const d = FACE[o.face], [dx, dy] = DIRS[d]!, cells = [[o.x, o.y], [o.x + dy, o.y - dx]] as [number, number][];
    const drops = cells.map(([x, y]) => { const bx = x - dx, by = y - dy, up = map.inBounds(bx, by) && (room(bx, by) ? !shape.profile(bx, by) && !isWet(map, bx, by) : o.kind === 'weir' && built(bx, by)); return room(x, y) && !shape.profile(x, y) && up ? map.groundY(bx, by) - floor(x, y) : 0; });
    if (Math.abs(drops[0]! - drops[1]!) > 0.01 || (o.kind === 'weir' ? drops[0]! < 2.9 || !cells.every(([x, y]) => isWet(map, x, y)) : drops[0]! < 1.5 || drops[0]! > 2.6)) continue;
    if (cells.some(([x, y]) => mouths.has(`${x},${y},${d}`))) continue;
    cells.forEach(([x, y], i) => mouths.set(`${x},${y},${d}`, { kind: o.kind, first: !i }));
  }

  // ---- where a wall butts into another, half a cell of face either side of it
  for (const key of faces.keys()) {
    const x = key % W, y = (key - x) / W, top = map.groundY(x, y);
    if (!DIRS.some(([dx, dy]) => room(x + dx, y + dy))) continue; // plain corners have both their faces whole
    DIRS.forEach(([dx, dy], d) => [1, 3].forEach((q) => {
      const [ex, ey] = DIRS[(d + q) % 4]!, cx = x + dx + ex, cy = y + dy + ey;
      if (room(x + dx, y + dy) || room(x + ex, y + ey) || !room(cx, cy)) return;
      const px = x + 0.5 + ex * 0.25, pz = y + 0.5 + ey * 0.25, turn = d * Math.PI / 2;
      stack(px + dx * 0.64, pz + dy * 0.64, turn, key, floor(cx, cy) - (isWet(map, cx, cy) ? 0.5 : 0), top, [0.5, 1], '', cave(cx, cy));
      if (!open) put(cave(cx, cy) ? rough(px, pz) : 'wall_a', { x: px, y: top, z: pz, turn, cell: key, fold: top, sink: SINK, wide: [0.5, 1] });
    }));
  }

  /** Whether a wall cell shows its side d, whole or above something lower. */
  const bare = (x: number, y: number, d: number) => { const nx = x + DIRS[d]![0], ny = y + DIRS[d]![1]; return room(nx, ny) || (wall(nx, ny) && (!built(nx, ny) || map.groundY(nx, ny) < map.groundY(x, y) - 0.05)); };
  /** Round an outer corner a face stops where the next begins; towards a wall that only touches at the corner, or (inner) one that
   *  closes the corner in front, it runs on to it. */
  const fit = (x: number, y: number, d: number, inner = false, short = 0.13) => {
    const [dx, dy] = DIRS[d]!;
    let px = x + 0.5, pz = y + 0.5, span = 1, end = ''; // '_end': it stops at a corner on its right, where its courses run over
    for (const q of [1, 3]) {
      const e = (d + q) % 4, [ex, ey] = DIRS[e]!, cx = x + dx + ex, cy = y + dy + ey;
      if (!bare(x, y, e) && !(inner && built(cx, cy) && map.groundY(cx, cy) > map.groundY(x, y) - 0.05)) continue;
      const on = wall(cx, cy) && map.groundY(cx, cy) > map.groundY(x, y) - 0.05 ? 1 : -1;
      if (on < 0 && ex === dy && ey === -dx) end = '_end';
      if (on < 0 && built(x + ex, y + ey)) continue; // no corner: the same wall goes on, a step lower
      const by = on > 0 ? 0.13 : short;
      px += ex * by * on; pz += ey * by * on; span += 2 * by * on;
    }
    return { px, pz, wide: span === 1 ? undefined : [span, 1] as [number, number], end };
  };

  // ---- the walls themselves, and long plain runs broken by a pier
  for (const [key, f] of faces) {
    const x = key % W, y = (key - x) / W, top = map.groundY(x, y);
    let hewn = false; // some side of it is the wall of a cave
    for (const [d, low] of f) {
      const [dx, dy] = DIRS[d]!, turn = d * Math.PI / 2, wet = isWet(map, x + dx, y + dy);
      const rock = room(x + dx, y + dy) ? cave(x + dx, y + dy) : [...f.keys()].some((e) => e !== d && cave(x + dx + DIRS[e]![0], y + dy + DIRS[e]![1]));
      hewn ||= rock;
      const { px, pz, wide, end } = room(x + dx, y + dy) ? fit(x, y, d) : { px: x + 0.5, pz: y + 0.5, wide: undefined, end: '' };
      stack(px + dx * 0.64, pz + dy * 0.64, turn, key, low - (wet ? 0.5 : 0), mouth(x + dx, y + dy, d, key, low, top) ?? top, wide, end, rock);
      if (taken.has(`${x},${y},${d}`)) continue;
      const h = hash(x + d * 3, y), kind = rock ? rough(x + d * 5, y) : open ? (hash(x, y) < 0.55 ? 'ruin_a' : 'ruin_b') : h < 0.12 ? 'wall_d' : h < 0.4 ? 'wall_a' : h < 0.68 ? 'wall_b' : 'wall_c';
      // at a pier the teeth of its courses have to end inside it, and the end of a wall lies behind the pier's own face
      const at = piers.has(`${x + 0.5},${y + 0.5}`) && room(x + dx, y + dy) ? fit(x, y, d, false, 0.16) : { px, pz, wide }, back = at.wide && at.wide[0] < 0.7 ? 0.05 : 0;
      put(kind, { x: at.px - dx * back, y: top, z: at.pz - dy * back, turn, cell: key, ...(open ? {} : { fold: top, sink: SINK }), wide: at.wide });
    }
    DIRS.forEach(([dx, dy], d) => { if (!f.has(d) && !built(x + dx, y + dy)) put(hewn ? rough(x + d, y) : 'wall_back', { x: x + 0.5, y: top, z: y + 0.5, turn: d * Math.PI / 2, cell: key, fold: top, sink: SINK }); });
    // where the next stretch stands lower its end shows, and is closed with quoins
    if (!open && !hewn) DIRS.forEach(([dx, dy]) => { if (built(x + dx, y + dy) && map.groundY(x + dx, y + dy) < top - 0.2) put('wall_end', { x: x + 0.5 + dx * 0.3, y: top, z: y + 0.5 + dy * 0.3, turn: Math.atan2(-dy, dx), cell: key, fold: top, sink: SINK }); });
    // above lower ground, rock or another wall, it stands on masonry too
    DIRS.forEach(([dx, dy], d) => {
      const nx = x + dx, ny = y + dy;
      if (f.has(d) || room(nx, ny) || (built(nx, ny) && map.groundY(nx, ny) >= top - 0.05)) return;
      let low = top;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.inBounds(nx + i, ny + j)) low = Math.min(low, map.groundY(nx + i, ny + j));
      if (!wall(nx, ny)) low = Math.max(low, top - 2); // the rock comes up to there
      const { px, pz, wide, end } = fit(x, y, d, true), out = built(nx, ny) ? 0.9 : 0.64; // over a lower stretch its end comes out to where that begins
      stack(px + dx * out, pz + dy * out, d * Math.PI / 2, key, low, top, wide, end, hewn);
    });
    if (hewn) continue;
    // a joint three cells away from any pier gets one of its own
    for (const [jx, jy] of [[1, 0], [0, 1]] as const) {
      if (!built(x + jx, y + jy) || (jx ? x + y * 2 : y + x * 2) % 4 !== 1) continue;
      const px = x + 0.5 + jx / 2, pz = y + 0.5 + jy / 2;
      if (![...piers.values()].some((p) => Math.hypot(p.x - px, p.z - pz) < 1.6) && [...f.keys()].every((d) => !taken.has(`${x},${y},${d}`) || !taken.has(`${x + jx},${y + jy},${d}`))) pier(px, pz, key, false);
    }
  }
  for (const p of piers.values()) {
    const cx = Math.floor(p.x), cz = Math.floor(p.z), near = [[cx, cz], [Math.ceil(p.x) - 1, Math.ceil(p.z) - 1]].filter(([x, y]) => built(x!, y!));
    const top = Math.max(...near.map(([x, y]) => map.groundY(x!, y!)));
    let low = top;
    for (const [x, y] of near) for (const [d, h] of faces.get(y! * W + x!)!) low = Math.min(low, h - (isWet(map, x! + DIRS[d]![0], y! + DIRS[d]![1]) ? 0.5 : 0));
    const turn = Math.floor(hash(cx, cz) * 4) * Math.PI / 2;
    if ([-1, 0, 1].some((j) => [-1, 0, 1].some((i) => cave(cx + i, cz + j)))) {
      const w = 0.75 + hash(cz, cx) * 0.55, fat: [number, number] = [w, w], n = Math.max(1, Math.round(top - low));
      put('cave_pier', { x: p.x, y: top, z: p.z, turn: hash(cx, cz) * 6, cell: p.cell, fold: top, sink: SINK, wide: fat });
      if (top - low > 0.05) for (let i = 0; i < n; i++) put('cave_stump', { x: p.x, y: low + i * (top - low) / n, z: p.z, turn: hash(cx, cz) * 6, cell: p.cell, k: (top - low) / n, wide: fat });
      continue;
    }
    put(p.grand && hash(cx * 3, cz * 5) < 0.5 ? 'pier_b' : 'pier_a', { x: p.x, y: top, z: p.z, turn, cell: p.cell, fold: top, sink: SINK, up: open ? hash(cz, cx) * 0.55 : undefined });
    if (top - low > 0.05) { const n = Math.max(1, Math.round(top - low)); for (let i = 0; i < n; i++) put('pier_foot', { x: p.x, y: low + i * (top - low) / n, z: p.z, turn: turn + i * Math.PI / 2, cell: p.cell, k: (top - low) / n }); }
    if (!p.grand && !open) for (const d of faces.get(p.cell)!.keys()) if (near.length > 1 || p.x % 1 === 0 || p.z % 1 === 0) put('rib', { x: p.x, y: top, z: p.z, turn: d * Math.PI / 2, cell: p.cell, fold: top, sink: 4.5 });
  }

  // ---- doorways: an opening of up to four cells in a line of wall. Their arches stand when the walls about them go down,
  // until someone is behind one
  const spans = new Set<string>(); // a wall two cells thick has one arch, not two
  for (const along of [0, 1]) for (let b = 0; b < (along ? W : H); b++) for (let a = 1; a < (along ? H : W) - 1; a++) {
    const at = (i: number, s = 0): [number, number] => along ? [b + s, i] : [i, b + s];
    if (!built(...at(a - 1)) || !room(...at(a))) continue;
    let n = 1;
    while (n < 5 && room(...at(a + n))) n++;
    const through = Array.from({ length: n }, (_, i) => i).every((i) => room(...at(a + i, 1)) && room(...at(a + i, -1)));
    if (cave(...at(a, 1)) && cave(...at(a, -1))) continue; // no one ever set an arch in the middle of a cave
    if (n > 4 || !built(...at(a + n)) || !through || ![1, -1].some((s) => room(...at(a - 1, s)) && room(...at(a + n, s)))) continue;
    spans.add(`${along},${a},${n},${b}`); // a wide one (r) has often lost its crown
    const great = n === 1 && map.def.decor.some((d) => d.kind === 'great_door' && d.x === at(a)[0] && d.y === at(a)[1]);
    if (spans.has(`${along},${a},${n},${b - 1}`)) continue;
    const [ex, ey] = at(a - 1), [gx, gy] = at(a + n), y = Math.max(map.groundY(ex, ey), map.groundY(gx, gy)), mid = a + n / 2;
    put(`portal_${n}${great ? 'g' : n > 2 && hash(a + b * 3, b) < 0.5 ? 'r' : ''}`, { x: along ? b + 0.5 : mid, y, z: along ? mid : b + 0.5, turn: along * Math.PI / 2 + (hash(b, a) < 0.5 ? Math.PI : 0), cell: ey * W + ex, fold: y - 0.5, sink: 4.2 });
    a += n;
  }

  // a ruin's gateway stands where the map says, over four cells
  if (open) for (const d of map.def.decor) if (d.kind === 'portico') {
    const a = FACE[d.face] * Math.PI / 2, y = map.groundY(d.x, d.y);
    put('portal_4', { x: d.x + 0.5 + 1.5 * Math.cos(a) + 0.45 * Math.sin(a), y, z: d.y + 0.5 - 1.5 * Math.sin(a) + 0.45 * Math.cos(a), turn: a, cell: d.y * W + d.x, fold: y - 0.5, sink: 4.2 });
  }

  // ---- the rock they were cut in: crags close about the walls, on the side no one walks
  /** Where a crag that leans out as far as `r` sits: at the foot of the lowest wall it reaches, so that it hangs over no parapet. Null where it would come into a room. */
  const seat = (px: number, pz: number, r: number) => {
    let foot = built(Math.floor(px), Math.floor(pz)) ? null : Infinity;
    for (let cy = Math.floor(pz - r); foot !== null && cy <= pz + r; cy++) for (let cx = Math.floor(px - r); foot !== null && cx <= px + r; cx++) {
      if (Math.hypot(Math.max(cx - px, px - cx - 1, 0), Math.max(cy - pz, pz - cy - 1, 0)) >= r) continue;
      foot = room(cx, cy) ? null : built(cx, cy) ? Math.min(foot, map.groundY(cx, cy)) : foot;
    }
    return foot;
  };
  for (const key of faces.keys()) {
    const x = key % W, y = (key - x) / W;
    for (const [dx, dy] of DIRS) for (const out of [1.15, 2.2]) {
      const h = hash(x * 5 + dx * 3 + out, y * 7 + dy), a = hash(y + out, x) - 0.5, px = x + 0.5 + dx * (out + h * 0.5) + dy * a, pz = y + 0.5 + dy * (out + h * 0.5) + dx * a;
      const k = (out < 2 ? 0.6 : 0.85) + hash(px, pz) * 0.45;
      const foot = h > (out < 2 ? 0.85 : 0.7) ? null : seat(px, pz, k * 2.05); // the widest of them, crag_b
      if (foot === null) continue;
      put(h < 0.28 ? 'crag_a' : h < 0.56 ? 'crag_b' : 'crag_c', { x: px, y: Math.min(foot, map.groundY(x, y)) - 0.45 - (out - 1) * 0.35, z: pz, turn: h * 40, cell: key, k, wide: [k, k] });
    }
  }

  // what came off the walls lies at their foot
  for (const key of faces.keys()) {
    const x = key % W, y = (key - x) / W;
    for (const [dx, dy] of DIRS) for (const s of [-0.3, 0.25]) {
      const h = hash(x * 3 + dx * 7 + s, y * 11 + dy * 5), out = 0.72 + h * 0.55, px = x + 0.5 + dx * out + dy * (s + h * 0.2), pz = y + 0.5 + dy * out + dx * (s + h * 0.2);
      const k = 0.25 + hash(pz, px) * 0.25;
      const foot = h > 0.5 ? null : seat(px, pz, k * 2.05);
      if (foot === null) continue;
      put(h < 0.25 ? 'crag_b' : 'crag_a', { x: px, y: Math.min(foot, map.groundY(x, y)) - 0.05 - h * 0.3, z: pz, turn: h * 60, cell: key, k, wide: [k, k] });
    }
  }

  // ---- floors: edges, stairs, quays
  const posts = new Set<string>();
  const post = (kind: string, x: number, y: number, z: number, cell: number) => { const k = `${x.toFixed(1)},${z.toFixed(1)}`; if (!posts.has(k)) { posts.add(k); put(kind, { x, y, z, turn: 0, cell }); } };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!room(x, y)) continue;
    const cell = y * W + x, stair = shape.profile(x, y), h = floor(x, y);
    if (stair) {
      const { dx, dy } = stair, turn = Math.atan2(-dx, -dy), rx = -dy, rz = dx, rock = cave(x, y); // the climber's right
      const steps = rock ? 'cave_steps' : hash(x, y) < 0.5 ? 'steps_a' : 'steps_b';
      put(steps, { x: x + 0.5, y: h, z: y + 0.5, turn, cell, k: (stair.hi - stair.lo) / 2 });
      for (const s of [-1, 1]) {
        const lx = x + rx * s, ly = y + rz * s;
        // the treads run on to the face of a wall, half a cell further
        if (wall(lx, ly)) put(steps, { x: x + 0.5 + rx * s * 0.75, y: h, z: y + 0.5 + rz * s * 0.75, turn, cell, k: (stair.hi - stair.lo) / 2, wide: [0.5, 1] });
        // and stand on masonry where the flight below does not
        if (wall(lx, ly) && room(lx - dx, ly - dy) && !shape.profile(lx - dx, ly - dy)) stack(x + 0.5 + rx * s * 0.72 - dx * 0.95, y + 0.5 + rz * s * 0.72 - dy * 0.95, Math.atan2(-dx, -dy), cell, floor(lx - dx, ly - dy) - (isWet(map, lx - dx, ly - dy) ? 0.5 : 0), h, [0.64, 1], '', rock);
        if (!(room(lx, ly) || air(lx, ly)) || shape.profile(lx, ly) || floor(lx, ly) >= stair.hi * 0.5) continue;
        if (!rock) put('cheek', { x: x + 0.5 + (s < 0 ? -rx : 0), y: h, z: y + 0.5 + (s < 0 ? -rz : 0), turn, cell });
        const d = DIRS.findIndex(([ex, ey]) => ex === rx * s && ey === rz * s);
        stack(lx + 0.5, ly + 0.5, d * Math.PI / 2, cell, floor(lx, ly) - (isWet(map, lx, ly) ? 0.5 : 0), h, undefined, '', rock);
        if (rock) continue;
        const end = (e: number, py: number, kind: string) => post(kind, x + 0.5 + rx * s * 0.5 + dx * 0.66 * e, py, y + 0.5 + rz * s * 0.5 + dy * 0.66 * e, cell);
        // a great flight is lit at both ends, a short one only at its foot
        let drop = 0; for (let i = 0; shape.profile(x - dx * i, y - dy * i); i++) drop++;
        if (!shape.profile(x + dx, y + dy)) end(1, stair.hi * 0.5, drop > 2 ? 'newel_lamp' : 'newel');
        if (!shape.profile(x - dx, y - dy)) end(-1, h, 'newel_lamp');
      }
      continue;
    }
    if (isWet(map, x, y) || (open && !isPaved(map, x, y))) continue;
    const rock = cave(x, y);
    DIRS.forEach(([dx, dy], d) => {
      const nx = x + dx, ny = y + dy;
      const beyond = air(nx, ny);
      if (!(room(nx, ny) || beyond) || (open && map.hasRoof(nx, ny)) || inRound(x + 0.5 + dx / 2, y + 0.5 + dy / 2)) return;
      const q = beyond ? null : shape.profile(nx, ny), turn = d * Math.PI / 2;
      if (q && q.hi === map.levelAt(x, y) && q.dx === -dx && q.dy === -dy) { if (!rock) put('sill', { x: x + 0.5, y: h, z: y + 0.5, turn, cell }); return; } // a flight comes up here
      const low = floor(nx, ny), drop = h - low, wet = isWet(map, nx, ny), at = { x: x + 0.5, y: h, z: y + 0.5, turn, cell };
      if (drop < 0.05) {
        if (!open && Math.abs(drop) < 0.05 && !q && (d === 0 || d === 1) && map.groundAt(x, y) !== map.groundAt(nx, ny) && !(rock && cave(nx, ny))) put('sill', at);
        return;
      }
      if (rock) { put(wet && drop < 0.9 ? 'cave_shore' : 'cave_lip', at); if (!wet || drop >= 0.9) stack(nx + 0.5, ny + 0.5, turn, cell, low - (wet ? 0.5 : 0), h, undefined, '', true); return; }
      if (wet && drop < 0.9) { // two cells together where a flight goes on down, or where the edge has slid in
        const run = hash(Math.floor((dx ? y : x) / 2) * 7 + d, (dx ? x : y) * 3);
        put(run < 0.25 ? 'kerb_c' : run < 0.45 ? 'kerb_d' : hash(x + d, y * 3) < 0.2 ? 'kerb_b' : 'kerb_a', at); return;
      }
      put('edge', at);
      // the paving runs on under a wall beside it, and so does what carries it: also behind a wall that stands below, which is thinner than its cell
      for (const s of [-0.75, 0.75]) {
        const ex = dy * Math.sign(s), ey = -dx * Math.sign(s), beside = wall(x + ex, y + ey);
        if (beside || wall(nx + ex, ny + ey)) stack(nx + 0.5 + dy * s, ny + 0.5 - dx * s, turn, cell, low - (wet ? 0.5 : 0), h, [0.5, 1]);
        if (beside) put('edge', { ...at, x: at.x + dy * s, z: at.z - dx * s, wide: [0.5, 1] });
      }
      if (drop < 0.9) { stack(nx + 0.5, ny + 0.5, turn, cell, low, h); return; }
      const kept = hash(x * 3 + dx, y * 5 + dy), bridged = map.inBounds(nx, ny) && map.hasDeck(nx, ny) && map.surfaceLevel(nx, ny, 1) === map.levelAt(x, y);
      if (!bridged && (!open || kept < 0.6)) put(kept < (open ? 0.3 : 0.12) ? rails[1] : rails[0], at); // of a ruin's some are gone
      const upTo = mouth(nx, ny, d, cell, low, h);
      if (upTo !== null) stack(nx + 0.5, ny + 0.5, turn, cell, low - (wet ? 0.5 : 0), upTo);
      // where this stretch begins and ends: the arcade is laid out over the whole of it
      const same = (i: number) => {
        const ax = x + dy * i, ay = y - dx * i, bx = ax + dx, by = ay + dy;
        return room(ax, ay) && !shape.profile(ax, ay) && !isWet(map, ax, ay) && map.levelAt(ax, ay) === map.levelAt(x, y) && (beyond ? air(bx, by) : room(bx, by) && !shape.profile(bx, by)) && floor(bx, by) === low;
      };
      let before = 0, after = 0;
      while (same(-before - 1)) before++;
      while (same(after + 1)) after++;
      const n = before + after + 1, bed = beyond ? h - 3 : low - (wet ? 0.35 : 0), lead = n % 2, i = before - (lead && before >= n - 1 ? 0 : 0);
      const px = nx + 0.5, pz = ny + 0.5, lone = n < 2 || h - bed < 3 || (lead === 1 && before === n - 1);
      const gap = (s: number) => mouths.has(`${nx + dy * s},${ny - dx * s},${d}`); // an arch keeps clear of an opening, and leaves plain wall where only half of it would fit
      if (upTo !== null) { /* laid already */ }
      else if (lone || gap(i % 2 ? -1 : 1)) stack(px, pz, turn, cell, low - (wet ? 0.5 : 0), h);
      else {
        if (beyond) stack(px, pz, turn, cell, low, bed);
        if (i % 2 === 0) put(wet ? 'tunnel' : 'arcade', { x: px + dy / 2, y: bed, z: pz - dx / 2, turn, cell });
        stack(px, pz, turn, cell, bed + 3, h);
      }
      if (h - bed >= 2.9 && upTo === null) for (const [on, s] of [[before === 0, -0.5], [i % 2 === 1 || lone, 0.5]] as const) if (on) { const k = `b${(px + dy * s).toFixed(1)},${(pz - dx * s).toFixed(1)}`; if (!posts.has(k)) { posts.add(k); put('buttress', { x: px + dy * s, y: bed, z: pz - dx * s, turn, cell }); } }
      // a long low one gets its piers too, sunk to their shoulders, and an outfall in the middle
      if (h - bed < 2.9 && wet && n > 4) {
        if (i % 3 === 1) put('buttress', { x: px + dy * 0.5, y: h - 3.05, z: pz - dx * 0.5, turn, cell });
        if (i === Math.floor(n / 2)) put('spout', { x: px, y: low + 0.75, z: pz, turn, cell });
      }
      // posts at the ends and every other joint
      const edge = (s: number, kind: string) => bridged ? undefined : post(kind, x + 0.5 + dx * 0.4 + dy * s, h, y + 0.5 + dy * 0.4 - dx * s, cell);
      const steps = (s: number) => map.inBounds(x + dy * s + dx, y - dx * s + dy) && !!shape.profile(x + dy * s + dx, y - dx * s + dy);
      if (before === 0 && !steps(-1)) edge(-0.5, wall(x - dy, y + dx) ? 'post_plain' : 'post');
      if (after === 0 && !steps(1)) edge(0.5, wall(x + dy, y - dx) ? 'post_plain' : 'post');
      else if (i % 2 === 1 && after > 0) edge(0.5, 'post');
    });
  }

  // ---- a carpet, two cells across, over the flights it meets; its ends have a fringe
  const laid = new Set(map.def.decor.filter((d) => d.kind === 'runner').map((d) => `${d.x},${d.y}`));
  for (const d of map.def.decor) if (d.kind === 'runner' && room(d.x, d.y)) {
    const f = FACE[d.face], [dx, dy] = DIRS[f]!, stair = shape.profile(d.x, d.y), x = d.x + 0.5 + dy / 2, z = d.y + 0.5 - dx / 2, cell = d.y * W + d.x, h = floor(d.x, d.y);
    if (stair) { put('runner_step', { x, y: h, z, turn: Math.atan2(-stair.dx, -stair.dy), cell, k: (stair.hi - stair.lo) / 2 }); continue; }
    if (inRound(d.x + 0.5, d.y + 0.5)) continue; // the slabs of a round floor lie proud: over them it would hide the grid
    const front = laid.has(`${d.x + dx},${d.y + dy}`), back = laid.has(`${d.x - dx},${d.y - dy}`);
    put(front && back ? 'runner' : 'runner_end', { x, y: h, z, turn: (f + (front ? 2 : 0)) * Math.PI / 2, cell });
  }
  // ---- creeper over the edge of a terrace, or down from the head of a wall
  for (const d of map.def.decor) if (d.kind === 'creeper') {
    const f = FACE[d.face], [dx, dy] = DIRS[f]!, bx = d.x - dx, by = d.y - dy, high = wall(bx, by), h = high ? map.groundY(bx, by) : floor(bx, by), v = hash(d.x * 1.7, d.y * 2.3), off = high ? 0.36 : 0;
    if (!map.inBounds(bx, by) || h - floor(d.x, d.y) < (high ? -0.1 : 0.9)) continue;
    put(v < 0.5 ? 'creeper_a' : 'creeper_b', { x: d.x + 0.5 - dx * off, y: high ? h + 2.95 : h, z: d.y + 0.5 - dy * off, turn: f * Math.PI / 2, cell: high ? by * W + bx : d.y * W + d.x, ...(high ? { fold: h, sink: SINK } : { fold: -99, sink: 0 }), k: 0.65 + v * 0.6, wide: [0.6 + hash(d.y, d.x) * 0.25, 1] });
  }

  // ---- round floors: straight stretches of the same masonry, a couple of cells long, laid about a middle
  for (const r of rounds) {
    put(r.kind, { x: r.x, y: r.h, z: r.z, turn: 0, cell: r.cell });
    /** What lies past the rim at an angle: how far down, and whether it is water. */
    const past = (a: number, d: number) => { const x = Math.floor(r.x + Math.sin(a) * d), y = Math.floor(r.z + Math.cos(a) * d); return room(x, y) || air(x, y) ? { low: floor(x, y), wet: isWet(map, x, y) } : null; };
    const place = (a: number, d: number, y: number, back = false): Place => ({ x: r.x + Math.sin(a) * d, y, z: r.z + Math.cos(a) * d, turn: a + (back ? Math.PI : 0), cell: r.cell });
    const drum = (a: number, d: number, wide: number, back: boolean) => {
      const p = past(a, back ? r.inner!.a - 0.6 : d + 0.8);
      if (!p || r.h - p.low < 0.9) return;
      const bed = p.low - (p.wet ? 0.35 : 0), at = place(a, d, bed, back);
      put(p.wet && r.h - bed >= 3 ? 'tunnel' : 'arcade', { ...at, wide: [wide, 1] });
      stack(at.x, at.z, at.turn, r.cell, bed + 3, r.h - 0.1, [wide * 2, 1]);
    };
    if (r.inner) for (let i = 0, n = r.inner.sides; i < n; i++) {
      const a = i * 2 * Math.PI / n, side = 2 * r.inner.a * Math.tan(Math.PI / n), at = r.inner.a + 0.5;
      drum(a, r.inner.a - 0.5, side / 2, true);
      for (const s of [-0.25, 0.25]) { const p = place(a, at, r.h, true); put(rails[0], { ...p, x: p.x + Math.cos(a) * s * side, z: p.z - Math.sin(a) * s * side, wide: [side / 2, 1] }); }
      const b = a + Math.PI / n, d = (r.inner.a + 0.1) / Math.cos(Math.PI / n);
      put('post_plain', { x: r.x + Math.sin(b) * d, y: r.h, z: r.z + Math.cos(b) * d, turn: b, cell: r.cell });
    }
    if (r.outer) {
      const n = 24, m = n * 4, falls = (i: number) => { const p = past(i * 2 * Math.PI / m, r.outer! + 0.45); return !!p && r.h - p.low >= 0.9; };
      for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; drum(a, r.outer + 0.35, r.outer * Math.PI / n, false); const p = past(a + Math.PI / n, r.outer + 0.8); if (p && r.h - p.low >= 2.5) put('buttress', place(a + Math.PI / n, r.outer + 0.35, p.low - 0.35)); }
      const open_ = Array.from({ length: m }, (_, i) => falls(i) && falls(i + 1));
      open_.forEach((on, i) => {
        if (!on) return;
        put('railing_half', place((i + 0.5) * 2 * Math.PI / m, r.outer! - 0.62, r.h));
        for (const [j, at] of [[i - 1, i], [i + 1, i + 1]] as const) if (!open_[(j + m) % m]) put('newel_lamp', place(at * 2 * Math.PI / m, r.outer! - 0.24, r.h)); // a light on each side of a way
        if (i % 8 === 4 && open_[(i + m - 1) % m]) put('post_plain', place(i * 2 * Math.PI / m, r.outer! - 0.24, r.h));
      });
    }
  }

  // ---- decks: an iron footbridge. Its pieces are kept apart (`deck:`), to go with it when only the floor below is looked at
  if (!open) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!map.hasDeck(x, y) || map.hasRoof(x, y)) continue;
    const h = map.surfaceLevel(x, y, 1) * 0.5, cell = y * W + x, long = map.hasDeck(x, y + 1) || map.hasDeck(x, y - 1), low = isRoom(map, x, y) ? floor(x, y) : deeps;
    const wideX = [1, -1].map((s) => { let n = 0; while (map.hasDeck(x + s * (n + 1), y)) n++; return n; }), wideY = [1, -1].map((s) => { let n = 0; while (map.hasDeck(x, y + s * (n + 1))) n++; return n; });
    put('deck:catwalk', { x: x + 0.5, y: h, z: y + 0.5, turn: long && wideY[0]! + wideY[1]! > wideX[0]! + wideX[1]! ? Math.PI / 2 : 0, cell });
    DIRS.forEach(([dx, dy], d) => {
      const nx = x + dx, ny = y + dy;
      if (map.hasDeck(nx, ny) || (map.inBounds(nx, ny) && isRoom(map, nx, ny) && Math.abs(map.levelAt(nx, ny) - map.surfaceLevel(x, y, 1)) <= 2) || isWall(map, nx, ny)) return;
      const at = { x: x + 0.5, y: h, z: y + 0.5, turn: d * Math.PI / 2, cell };
      put('deck:catwalk_edge', at);
      if ((dx ? y : x) % 3 !== 1) return;
      put('deck:catwalk_head', at);
      const n = Math.max(1, Math.round(h - 0.35 - low));
      for (let i = 0; i < n; i++) put('deck:catwalk_leg', { ...at, y: low + i * (h - 0.35 - low) / n, k: (h - 0.35 - low) / n });
    });
  }

  // ---- far off: the viaduct a way out goes on to, and the teeth of the range
  for (const d of map.def.decor) if (d.kind === 'viaduct') {
    const f = FACE[d.face], a = (f - 1) * Math.PI / 2, [dx, dy] = DIRS[f]!, y = map.groundY(d.x, d.y), cell = d.y * W + d.x;
    for (let i = 0; i < 3; i++) put('viaduct', { x: d.x + 0.5 + dx * (0.6 + i * 6), y, z: d.y + 0.5 + dy * (0.6 + i * 6), turn: a, cell });
    put('viaduct_end', { x: d.x + 0.5 + dx * 18.6, y, z: d.y + 0.5 + dy * 18.6, turn: a, cell });
  }
  if (!open && map.def.environment?.surroundings.mountains) for (let i = 0; i < 16; i++) {
    const a = (i + hash(i, 3) * 0.7) * Math.PI / 8, far = 10 + hash(i, 7) * 13, x = W / 2 + Math.cos(a) * (W / 2 + far), z = H / 2 + Math.sin(a) * (H / 2 + far), k = 0.7 + hash(i, 11) * 0.9;
    if (map.def.decor.some((d) => d.kind === 'viaduct' && Math.abs(DIRS[FACE[d.face]]![0] ? z - d.y : x - d.x) < 6)) continue;
    put('spire', { x, y: deeps - 5 + hash(i, 5) * 3, z, turn: hash(i, 13) * 6, cell: 0, k, wide: [k * 1.2, k * 1.2] });
  }
  // towers no one mans any more, and yet
  if (!open && map.def.environment?.surroundings.mountains && map.def.environment.surroundings.ruins) for (let i = 0; i < 6; i++) {
    const a = (i + 0.2 + hash(i, 17) * 0.6) * Math.PI / 3, far = 9 + hash(i, 19) * 8, x = W / 2 + Math.cos(a) * (W / 2 + far), z = H / 2 + Math.sin(a) * (H / 2 + far);
    if (map.def.decor.some((d) => d.kind === 'viaduct' && Math.abs(DIRS[FACE[d.face]]![0] ? z - d.y : x - d.x) < 5)) continue;
    put('far_tower', { x, y: deeps - 6.5 + hash(i, 23) * 3.5, z, turn: hash(i, 29) * 6, cell: 0 });
  }
  return out;
}

/** The map's lights: what burns in its decor and its architecture, and the water's own. */
export function vaultLamps(map: GameMap, places: Record<string, Place[]>): Lamp[] {
  const out: Lamp[] = [], water = map.def.environment?.water?.shallow ?? '#2fb9ae', fires = map.def.environment?.fires;
  const from = (kind: string, at: [number, number, number], color: THREE.ColorRepresentation, power: number, reach: number) => {
    for (const p of places[kind] ?? []) { const c = Math.cos(p.turn), s = Math.sin(p.turn); out.push({ x: p.x + at[0] * c + at[2] * s, y: p.y + at[1], z: p.z - at[0] * s + at[2] * c, color, power, reach }); }
  };
  // pools of light with the dark between them: only the great fires reach far
  from('newel_lamp', [0, 1.45, 0], 0xff9640, 3.4, 4.6);
  from('bay_shelf', [0, 1.7, 0.8], 0xffa550, 1.25, 2.6); from('bay_window', [0, 1.6, 0.85], 0xffa550, 2.8, 4); from('bay_saint', [0, 0.95, 0.75], 0xffa040, 1.1, 2.4); from('bay_hearth', [0, 0.6, 0.85], 0xff9640, 5.5, 6); from('bay_arms', [0, 2.5, 0.9], 0xffa550, 1.3, 2.6);
  from('tunnel', [0, 0.8, -0.1], water, 3.4, 4.6); from('weir', [0, 0.9, 0.5], water, 4.2, 5);
  for (const k of ['a', 'b', 'c']) from(`undercroft_${k}`, [0, 0.75, -0.1], 0xffa550, k === 'c' ? 3.6 : 2.6, 3.8);
  for (const d of map.def.decor) {
    if (d.kind.startsWith('bay_') || !isKit(d.kind)) continue;
    const spec = KIT[d.kind], a = FACE[d.face] * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), y = map.groundY(Math.round(d.x), Math.round(d.y));
    for (const [at, color, power, reach] of [[spec.fire, 0xff9038, spec.blaze ?? 0.9, 2.2 + (spec.blaze ?? 0.6) * 0.75], [spec.warm, 0xffa550, spec.blaze ?? 2.8, 4], [spec.hue ? undefined : spec.rune, 0x4fdcff, 2, 5]] as const)
      if (at) out.push({ x: d.x + 0.5 + at[0] * c + at[2] * s, y: y + at[1] + 0.2, z: d.y + 0.5 - at[0] * s + at[2] * c, color, power, reach });
    // from up behind the halls, slanting towards whoever looks
    if (spec.beam) out.push({ x: d.x - 1.3, y: y + 4.6, z: d.y - 1.1, color: 0xa8cfe0, power: 5, reach: 9, beam: { to: [d.x + 0.5, y, d.y + 0.5], r: spec.beam } });
  }
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.char(x, y) === 'F') out.push({ x: x + 0.5, y: map.groundY(x, y) + 1.2, z: y + 0.5, color: 0xff9038, power: 4.5, reach: 8.5 });
  if (fires) for (const l of out) if (l.color !== water && !l.beam) { l.color = fires.color; l.power *= fires.power; }
  for (const d of map.def.decor) if (isKit(d.kind) && KIT[d.kind].hue) { const { rune, hue, blaze } = KIT[d.kind], a = FACE[d.face] * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); out.push({ x: d.x + 0.5 + rune![0] * c + rune![2] * s, y: map.groundY(d.x, d.y) + rune![1], z: d.y + 0.5 - rune![0] * s + rune![2] * c, color: hue!, power: blaze ?? 1.6, reach: 5.5 }); }
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isWet(map, x, y) && (x + y * 2) % 4 === 0) out.push({ x: x + 0.5, y: map.groundY(x, y) + 0.12, z: y + 0.5, color: water, power: 0.5, reach: 5, water: true });
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.terrainAt(x, y).kind === 'lava' && (x + y * 2) % 5 === 0) out.push({ x: x + 0.5, y: map.groundY(x, y) + 0.35, z: y + 0.5, color: 0xff6a22, power: 2.2, reach: 7 });
  return out;
}

/** What stops the light: floors, the thin walls, the rock behind them, and the bulk of what stands in the rooms. */
function solidity(map: GameMap, shape: Pick<TerrainShape, 'profile'>, tall = TALL) {
  const enc = map.def.mission?.encounter, stuff = new Map<number, [number, number, number, number, number][]>();
  const stand = (x: number, y: number, [w, d, h]: [number, number, number], side = false) => {
    const a = side ? d : w, b = side ? w : d, box: [number, number, number, number, number] = [x + 0.5 - a, x + 0.5 + a, y + 0.5 - b, y + 0.5 + b, map.groundY(x, y) + h];
    for (let j = Math.floor(box[2]); j <= Math.floor(box[3]); j++) for (let i = Math.floor(box[0]); i <= Math.floor(box[1]); i++) { const c = j * map.width + i; (stuff.get(c) ?? stuff.set(c, []).get(c)!).push(box); }
  };
  for (const d of map.def.decor) if (isKit(d.kind) && KIT[d.kind].bulk) stand(d.x, d.y, KIT[d.kind].bulk!, FACE[d.face] % 2 === 1);
  // shortcut: a pillar keeps its shadow after it falls, bake again on collapse if it ever shows
  for (const s of enc?.supports ?? []) stand(s.x, s.y, KIT.vault_support.bulk!);
  const floor = (x: number, y: number) => { const p = shape.profile(x, y); return p ? (p.lo + p.hi) / 4 : map.groundY(x, y); };
  const rounds = tall < TALL ? [] : roundsOf(map), slab = sinkingOf(map) ? 0.9 : Infinity; // under floors that may fall it is hollow, and what burns down there lights it
  return (x: number, y: number, z: number) => {
    const cx = Math.floor(x), cz = Math.floor(z);
    for (const r of rounds) { const d = Math.hypot(x - r.x, z - r.z); if (d < (r.outer ?? r.hole + 1)) return y < (d > r.hole ? r.h : map.groundY(Math.floor(r.x), Math.floor(r.z))); }
    if (isRoom(map, cx, cz)) return (y < floor(cx, cz) && y > floor(cx, cz) - slab) || !!stuff.get(cz * map.width + cx)?.some(([x0, x1, z0, z1, top]) => y < top && x > x0 && x < x1 && z > z0 && z < z1);
    const u = x - cx - 0.5, v = z - cz - 0.5, a = [cx + Math.sign(u), cz] as const, b = [cx, cz + Math.sign(v)] as const, c = [cx + Math.sign(u), cz + Math.sign(v)] as const;
    // off the wall's own two feet, a wall cell is the floor of the room beside it
    const mine = Math.abs(u) > 0.24 && isRoom(map, ...a) ? a : Math.abs(v) > 0.24 && isRoom(map, ...b) ? b : Math.abs(u) > 0.24 && Math.abs(v) > 0.24 && isRoom(map, ...c) ? c : null;
    if (mine) return y < floor(...mine) && y > floor(...mine) - slab;
    if (!isWall(map, cx, cz)) return false;
    const stands = [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => isRoom(map, cx + i, cz + j))); // the rest is rock, cut down to the walls' feet
    return y < map.groundY(cx, cz) + (stands ? tall : 0) && !(stands && y < map.groundY(cx, cz) - slab);
  };
}

/** What of it burns with a flame. */
function vaultFlames(map: GameMap, places: Record<string, Place[]>): Flame[] {
  const out: Flame[] = [];
  for (const [kind, y, z, size] of [['newel_lamp', 1.25, 0, 0.42], ['bay_hearth', 0.16, 0.3, 0.55]] as const)
    for (const p of places[kind] ?? []) out.push({ x: p.x + z * Math.sin(p.turn), y: p.y + y, z: p.z + z * Math.cos(p.turn), size, tongue: 1, cell: p.fold === undefined ? undefined : p.cell });
  for (const d of map.def.decor) {
    const fire = !d.kind.startsWith('bay_') && isKit(d.kind) ? KIT[d.kind].fire : undefined, basket = d.kind === 'fire_basket' || d.kind === 'camp_fire';
    if (fire) out.push({ x: d.x + 0.5, y: map.groundY(d.x, d.y) + fire[1], z: d.y + 0.5, size: basket ? 0.55 : 0.3, tongue: basket ? 1 : 0 });
  }
  return out;
}

/** The rock the halls were cut in: level with their folded walls, falling away into the mist. */
function bedrock(map: GameMap) {
  const M = 11, S = 4, W = map.width, H = map.height, nx = (W + 2 * M) * S + 1, nz = (H + 2 * M) * S + 1, pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [];
  const walls: [number, number, number][] = [], brink: [number, number, number][] = []; // floors that end over nothing: there the rock is a cliff under them
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isWall(map, x, y)) walls.push([x + 0.5, y + 0.5, map.groundY(x, y)]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isRoom(map, x, y) && [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => isAir(map, x + i, y + j)))) brink.push([x + 0.5, y + 0.5, map.groundY(x, y)]);
  const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = (t: number) => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), m = THREE.MathUtils.lerp; return m(m(hash(i, j), hash(i + 1, j), u), m(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const x = i / S - M, z = k / S - M;
    let sum = 0, all = 0, near = 99, foot = 99, under = 99; // between two walls of different height it lies at the foot of the higher
    for (const [wx, wz, h] of walls) { if (Math.max(Math.abs(wx - x), Math.abs(wz - z)) < 0.51) under = Math.min(under, h - 0.08); if (Math.max(Math.abs(wx - x), Math.abs(wz - z)) < 1.01) foot = Math.min(foot, h); const d2 = (wx - x) ** 2 + (wz - z) ** 2, w = 1 / (d2 + 0.15) ** 2; sum += w * h; all += w; near = Math.min(near, d2); }
    const d = Math.max(0, Math.sqrt(near) - 0.7), rough = noise(x * 0.42, z * 0.42) * 1.7 + noise(x * 1.1 + 5, z * 1.1) * 0.5 - 1.05;
    let y = Math.min(sum / (all || 1), foot) + 0.18 + (rough + noise(x * 2.6, z * 2.6 + 9) * 0.22 - 0.11) * Math.min(1.6, 0.12 + d * 0.95) - Math.max(0, d - 4.2) ** 1.5 * 0.5; // a shelf of it about the walls, wide enough to show behind them, then the drop
    let edge = 99, lip = 0;
    for (const [bx, bz, h] of brink) { const d2 = (bx - x) ** 2 + (bz - z) ** 2; if (d2 < edge) { edge = d2; lip = h; } }
    const cliff = brink.length ? THREE.MathUtils.smoothstep(Math.sqrt(near) - Math.sqrt(edge), -1.3, 0.7) : 0;
    // it lies in beds: flat ledges with a broken step between them
    if (cliff) y = THREE.MathUtils.lerp(y, Math.min(y, lip - 3.2 - Math.sqrt(edge) * 1.5 + rough * 1.3), cliff);
    const bed = 0.55, warp = noise(x * 0.5 + 3, z * 0.5) * 0.9, up = (y + warp) / bed, on = Math.floor(up), ledge = (on + THREE.MathUtils.smoothstep(up - on, 0.7, 0.96)) * bed - warp, top = Math.min(under, THREE.MathUtils.lerp(y, ledge, Math.min(1, d * 1.6))); // under a wall it keeps below the floor that shows when that wall goes down
    pos.push(x, top, z);
    const shade = (0.6 + noise(x * 1.3 + 9, z * 1.3) * 0.5) * Math.max(0.03, 1 / (1 + d * d * 0.1));
    col.push(shade, shade * 1.02, shade * 1.06); uv.push((x + top * 0.7) / 7, (z + top * 0.7) / 7);
  }
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const x = (i + 0.5) / S - M, z = (k + 0.5) / S - M, cx = Math.floor(x), cz = Math.floor(z);
    if (isRoom(map, cx, cz) || quarterOwner(map, cx, cz, x - cx > 0.5 ? 1 : 0, z - cz > 0.5 ? 1 : 0)) continue;
    const a = k * nx + i;
    idx.push(...((i + k) % 2 ? [a, a + nx, a + 1, a + 1, a + nx, a + nx + 1] : [a, a + nx, a + nx + 1, a, a + nx + 1, a + 1]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, bedrockMaterial());
  m.name = 'vault-rock'; m.receiveShadow = true; m.raycast = () => {};
  return m;
}

export function buildVault(map: GameMap, shape: TerrainShape, open = false) {
  const group = new THREE.Group(), W = map.width, owned: { dispose(): void }[] = [], up = new THREE.Vector3(0, 1, 0);
  group.name = 'vault';
  let gone = false, looked = -1;


  const work = open ? null : sculptedPlan(map), sculpted = work && buildSculpted(map, work);
  const decks = sculpted?.decks ?? new THREE.Group();
  group.add(decks);
  if (sculpted) { group.add(sculpted.group); owned.push(sculpted); }
  const all = work ? {} as Record<string, Place[]> : vaultPlaces(map, shape, open);
  const kinds = Object.entries(all).map(([kind, places]) => {
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 16), 16), folds = places[0]!.fold !== undefined;
    const fold = new THREE.InstancedBufferAttribute(Float32Array.from(places, (p) => (p.fold ?? -99) - 0.02), 1);
    const over = kind.startsWith('deck:');
    loadKit(`mason_${over ? kind.slice(5) : kind}`).then((parts) => {
      if (gone) return;
      for (const p of parts) {
        const g = new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(p.geometry.attributes)) g.setAttribute(name, a);
        g.setIndex(p.geometry.index);
        if (folds) g.setAttribute('fold', fold);
        const m = new THREE.InstancedMesh(g, folds ? masonSlot(p.slot, true) : p.material, places.length);
        m.instanceMatrix = pose; m.castShadow = p.slot !== 'glow'; m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; m.name = `vault-${kind}`;
        owned.push(m, g); (over ? decks : group).add(m);
      }
    }).catch((e) => console.error('[vault]', kind, e));
    return { kind, places, pose };
  });
  const byCell = new Map<number, { pose: THREE.InstancedBufferAttribute; p: Place; i: number }[]>();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), at = new THREE.Vector3(), size = new THREE.Vector3();
  /** `t`: 1 whole, 0 gone down. */
  const lay = (pose: THREE.InstancedBufferAttribute, i: number, p: Place, t: number) =>
    m4.compose(at.set(p.x, p.y - (p.sink ?? 0) * (1 - t), p.z), q.setFromAxisAngle(up, p.turn), size.set(p.wide?.[0] ?? 1, p.k ?? 1, p.wide?.[1] ?? 1)).toArray(pose.array, i * 16);
  const arches: { p: Place; i: number; pose: THREE.InstancedBufferAttribute; half: number; t: number }[] = [], ray = new THREE.Vector3();
  for (const { kind, places, pose } of kinds) places.forEach((p, i) => {
    lay(pose, i, p, p.up ?? 1);
    if (kind.startsWith('portal_')) arches.push({ p, i, pose, half: parseInt(kind.slice(7)) / 2 + 0.3, t: 1 });
    else if (p.fold !== undefined) (byCell.get(p.cell) ?? byCell.set(p.cell, []).get(p.cell)!).push({ pose, p, i });
  });

  // ---- floors, rock, light
  const pavement = work ? null : buildPavement(map, open ? (x, y, qx, qy) => ruinFloor(map, x, y, qx, qy) : undefined), rock = open || work ? null : bedrock(map);
  const burning: Flame[] = [...vaultFlames(map, all), ...(work?.fires ?? []).map(([x, y, z, size, cell]) => ({ x: x!, y: y!, z: z!, size: size!, tongue: 1, cell }))], fire = flames(burning, map.def.environment?.fires?.color), tongues = fire.geometry.getAttribute('at') as THREE.InstancedBufferAttribute;
  group.add(fire);
  if (pavement) { group.add(pavement.group); owned.push(pavement); }
  owned.push(fire.geometry, fire.material as THREE.Material);
  if (rock) { group.add(rock); owned.push(rock.geometry); }
  const pool = pools(map), rockHue = new THREE.Color(map.def.environment?.stone ?? '#ffffff').multiplyScalar(2);
  lampField.lmStone.value.set(rockHue.r, rockHue.g, rockHue.b, map.def.environment?.stone ? 1 : 0);
  lampField.lmWater.value = waterTop(map) > -100 ? (open ? -0.8 : 0) : -1e3; // on a river's banks the ground itself is as low as the water: only a little of its damp
  const lamps = [...vaultLamps(map, all), ...(work?.lamps ?? []).map(([x, y, z, color, power, reach]) => ({ x, y, z, color, power, reach }))], light = bakeLamps(map, lamps, solidity(map, shape, open ? 1.4 : TALL));
  owned.push(light);
  const beams = shafts(lamps), folded = new Float32Array(burning.length).fill(1), fallen = new Float32Array(burning.length).fill(1), burn = (i: number) => { tongues.setW(i, burning[i]!.size * folded[i]! * fallen[i]!); tongues.needsUpdate = true; };
  group.add(beams.group); owned.push(beams);
  const spills = [...(all['spout'] ?? []), ...(all['weir'] ?? []).map((p) => ({ ...p, x: p.x + Math.sin(p.turn) * 0.12, y: p.y + 1.66, z: p.z + Math.cos(p.turn) * 0.12, broad: 2.9 }))];
  if (spills.length) { const runs = falls(spills, (p) => pool(Math.floor(p.x + Math.sin(p.turn) * 0.5), Math.floor(p.z + Math.cos(p.turn) * 0.5)) + lampField.lmWater.value); group.add(runs.mesh); owned.push(runs); }
  // the fires nearest to water, for it to mirror
  const shore = (f: Flame) => { let d = 9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (isWet(map, Math.floor(f.x) + i, Math.floor(f.z) + j)) d = Math.min(d, Math.hypot(i, j)); return d; };
  const mirrored = burning.map((f) => ({ f, d: shore(f) })).filter((o) => o.d < 5).sort((a, b) => a.d - b.d);
  lampField.lmFire.value.forEach((v, i) => { const f = mirrored[i]?.f; v.set(f?.x ?? 0, (f?.y ?? 0) + (f?.size ?? 0) * 0.4, f?.z ?? 0, f?.size ?? 0); });
  // red: how well a cell is seen; green: its water's level, in halves from -64 (masonry.ts: lmPool)
  const dry = (x: number, y: number) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (isWet(map, x + i, y + j)) return false; return true; }; // a work may stand far below its one pool: only what is by it is damp
  const seen = new THREE.DataTexture(Uint8Array.from({ length: W * map.height * 2 }, (_, i) => (i % 2 ? work && dry((i >> 1) % W, Math.floor((i >> 1) / W)) ? 0 : Math.min(255, Math.max(0, (pool((i >> 1) % W, Math.floor((i >> 1) / W)) + 64) * 2)) : 255)), W, map.height, THREE.RGFormat);
  seen.minFilter = seen.magFilter = THREE.LinearFilter; seen.unpackAlignment = 1; seen.needsUpdate = true;
  lampField.lmSeen.value = seen;
  owned.push(seen);

  // the two cells a bay stands over go down together: either alone would leave the other's core bare
  const twins = new Map<number, number>(), stands = new Map<number, number>();
  for (const [kind, bays] of Object.entries(all)) if (kind.startsWith('bay_')) for (const p of bays) { const b = p.cell + Math.round(Math.cos(p.turn)) - Math.round(Math.sin(p.turn)) * W; twins.set(p.cell, b); twins.set(b, p.cell); }

  const built = {
    group, light, lamps, fires: burning, /** One modelled work and not the kit: it brings its own floors, pillars and lava. */ sculpted: !!work, /** What is hidden with the storey above. */ decks,
    raise: work?.lift && sculpted ? sculpted.raise : undefined,
    /** An explosion took the gateways: they go down and stay down. */
    blown: false,
    /** How far up a wall cell stands: 1 whole, 0 down to its parapet. */
    update(cell: number, t: number) {
      sculpted?.update(cell, t);
      stands.set(cell, t);
      const other = twins.get(cell), to = Math.min(t, stands.get(other ?? -1) ?? 1);
      for (const c of other === undefined ? [cell] : [cell, other]) {
        for (const { pose, p, i } of byCell.get(c) ?? []) lay(pose, i, p, to);
        burning.forEach((f, i) => { if (f.cell === c) { folded[i] = Math.max(0, to * 2 - 1); burn(i); } });
      }
    },
    /** A cell's floor falls (0 whole, 1 gone) and what burnt on it goes out. The light it gave stays baked. shortcut: bake again if a neighbour is ever seen lit by a room that is gone. */
    sink(cell: number, k: number) {
      const x = cell % W, z = Math.floor(cell / W), y = map.groundY(x, z) - 1;
      sculpted?.sink(cell, k);
      burning.forEach((f, i) => { if (f.y > y && (f.cell ?? Math.floor(f.z) * W + Math.floor(f.x)) === cell) { fallen[i] = Math.max(0, 1 - k * 3); burn(i); } });
    },
    flush() { sculpted?.flush(); for (const k of kinds) k.pose.needsUpdate = true; },
    /** Fog of war, a brightness per cell; it spreads softly between them. */
    setSeen(tint: Float32Array) { const d = seen.image.data as Uint8Array; for (let i = 0; i < tint.length; i++) d[i * 2] = Math.min(255, tint[i]! * 255); seen.needsUpdate = true; },
    /** `watch`: who and what must not be hidden from the `eye`: an arch in between goes down, and a pillar thins out. */
    animate(t: number, scene: THREE.Scene, eye: THREE.Vector3, watch: THREE.Vector3[], pillars: THREE.Object3D[]) {
      const dt = Math.min(0.1, Math.max(0, t - lampField.lmTime.value));
      lampField.lmTime.value = t;
      for (const a of arches) {
        const nx = Math.sin(a.p.turn), nz = Math.cos(a.p.turn), side = (v: THREE.Vector3) => (v.x - a.p.x) * nx + (v.z - a.p.z) * nz, e = side(eye);
        const hides = watch.some((v) => {
          const s = side(v);
          if (s * e > 0) return false;
          ray.lerpVectors(v, eye, s / (s - e));
          return Math.abs((ray.x - a.p.x) * nz - (ray.z - a.p.z) * nx) < a.half && ray.y > a.p.y - 0.2 && ray.y < a.p.y + TALL + 0.3;
        });
        const to = hides || built.blown ? 0 : 1;
        if (a.t === to) continue;
        a.t += THREE.MathUtils.clamp(to - a.t, -dt * 4, dt * 2.5);
        lay(a.pose, a.i, a.p, a.t); a.pose.needsUpdate = true;
      }
      for (const p of pillars) {
        const at = p.position, left = (p.userData['left'] ??= { value: new THREE.Vector2(1, at.y + 0.5) }) as { value: THREE.Vector2 };
        p.traverse((o) => { if (o instanceof THREE.Mesh && !o.material.userData['veil'] && o.material.isMeshStandardMaterial && o.material.userData['lamp']) { o.material = veiled(o.material as THREE.MeshStandardMaterial, left); owned.push(o.material as THREE.Material); } });
        const hides = watch.some((v) => { // nearer to it than half a cell somewhere along the look, below its head
          const dx = eye.x - v.x, dz = eye.z - v.z, k = THREE.MathUtils.clamp(((at.x - v.x) * dx + (at.z - v.z) * dz) / (dx * dx + dz * dz), 0, 1);
          return k > 0.01 && Math.hypot(v.x + dx * k - at.x, v.z + dz * k - at.z) < 0.62 && v.y + (eye.y - v.y) * k < at.y + 3.8;
        });
        left.value.x += THREE.MathUtils.clamp((hides ? 0.26 : 1) - left.value.x, -dt * 4, dt * 2.5);
      }
      if (t - looked > 0.5) { looked = t; lampLit(scene, !open); } // figures and props come in as they load
    },
    dispose() { gone = true; owned.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
  return built;
}

/** What lies round the halls: one sheet of mist far under them, that everything sinks into at the board's edge and below its floors. */
export function vaultMist(map: GameMap) {
  let x0 = Infinity, z0 = Infinity, x1 = 0, z1 = 0;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isRoom(map, x, y)) { x0 = Math.min(x0, x); z0 = Math.min(z0, y); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, y + 1); }
  heightFog.rooms.value.set(x0 - 1.5, z0 - 1.5, x1 + 1.5, z1 + 1.5);
  heightFog.under.value = 1; heightFog.ceiling.value = 1e3; heightFog.deep.value = map.minLevel * 0.5 - 0.6; const env = map.def.environment, sky = env?.surroundings.mountains || env?.stone ? new THREE.Color(env.heightFog?.color ?? env.fog.color) : null; // under a sky the mist has its colour, and in a rock of its own too
  heightFog.smoke.value.setRGB(0.008, 0.027, 0.033, THREE.LinearSRGBColorSpace); heightFog.smokeLit.value.setRGB(0.017, 0.055, 0.064, THREE.LinearSRGBColorSpace);
  if (sky) { heightFog.smoke.value.copy(sky).multiplyScalar(0.24); heightFog.smokeLit.value.copy(sky).multiplyScalar(0.62); }
  heightFog.spread.value = map.def.environment?.surroundings.mountains ? 14 : sculptedPlan(map) ? 10 : 4.5;
  const group = new THREE.Group(), geo = new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), mat = withHeightFog(new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  group.name = 'surroundings';
  const sheet = new THREE.Mesh(geo, mat);
  sheet.position.set(map.width / 2, map.minLevel * 0.5 - 4, map.height / 2);
  sheet.raycast = () => {};
  group.add(sheet);
  return { group, update() {}, dispose() { geo.dispose(); mat.dispose(); group.removeFromParent(); } };
}
