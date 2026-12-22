import { createGame } from './engine';
import { AUTO_GROUND, GameMap, MAPS, ROOF_CLEARANCE, levelChar, levelOf, registerMap, unregisterMap, type EnvironmentDef, type MapDef } from './map';
import { computeReach } from './pathfinding';
import { HERO_IDS } from './content/units';
import type { Cell } from './types';
import { RAVEN_PASS_MAP } from './content/raven-pass';

/**
 * World creator operations on a MapDef, shared by the dev editor and its tests. Every function edits the def in
 * place (the editor works on a clone per stroke), so a user map and a shipped scenario go through the same code.
 */
export type SculptOp = 'raise' | 'lower' | 'smooth' | 'flatten';
export interface Brush { /** cells from the centre; 0 paints one cell */ radius: number; /** levels per stroke (raise, lower) or how hard it pulls (smooth, flatten), 1–3 */ strength: number }
export type Layer = 'rows' | 'ground' | 'deck';

const fill = (def: MapDef, ch: string) => def.rows.map((r) => ch.repeat(r.length));
const setChar = (rows: string[], x: number, y: number, ch: string) => { const r = rows[y]!; rows[y] = r.slice(0, x) + ch + r.slice(x + 1); };

/** Gives the def the layers a world needs (heights, ground paint) so terrain brushes have something to edit. */
export function withLayers(def: MapDef, ground = 'g'): MapDef {
  def.elevation ??= fill(def, '0');
  def.ground ??= fill(def, ground);
  return def;
}

/** Cells under a round brush with their weight: 1 at the centre, fading to 0.35 at the rim. */
export function brushCells(def: MapDef, cx: number, cy: number, radius: number): { x: number; y: number; w: number }[] {
  const out: { x: number; y: number; w: number }[] = [], h = def.rows.length, wd = def.rows[0]!.length;
  for (let y = cy - radius; y <= cy + radius; y++) for (let x = cx - radius; x <= cx + radius; x++) {
    const d = Math.hypot(x - cx, y - cy);
    if (x < 0 || y < 0 || x >= wd || y >= h || d > radius + 0.35) continue;
    out.push({ x, y, w: radius ? 1 - 0.65 * Math.min(1, d / radius) : 1 });
  }
  return out;
}

/** Raises, lowers, smooths or flattens heights (0–35) under the brush; flatten pulls toward `target` (the level where the stroke began). */
export function sculpt(def: MapDef, cx: number, cy: number, op: SculptOp, brush: Brush, target?: number): void {
  withLayers(def);
  const rows = def.elevation!, lv = (x: number, y: number) => levelOf(rows[y]?.[x] ?? rows[cy]![cx]!) ?? 0;
  const before = rows.map((r) => r); // read old heights so the stroke does not feed on itself
  const old = (x: number, y: number) => levelOf(before[y]?.[x] ?? before[cy]![cx]!) ?? 0;
  const goal = target ?? lv(cx, cy);
  for (const { x, y, w } of brushCells(def, cx, cy, brush.radius)) {
    const v = old(x, y);
    let n = v;
    if (op === 'raise') n = v + Math.max(1, Math.round(brush.strength * w));
    else if (op === 'lower') n = v - Math.max(1, Math.round(brush.strength * w));
    else {
      let to = goal;
      if (op === 'smooth') { let s = 0, k = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (before[y + dy]?.[x + dx] !== undefined) { s += old(x + dx, y + dy); k++; } to = s / k; }
      n = Math.round(v + (to - v) * Math.min(1, w * brush.strength * 0.5));
    }
    setChar(rows, x, y, levelChar(Math.max(Math.min(0, v), Math.min(35, n)))); // never under 0 unless dug there (dig)
  }
}

/** Paints a layer under the brush: terrain characters (`rows`), ground materials (GROUNDS) or deck levels (a digit, '.' clears). */
export function paintLayer(def: MapDef, layer: Layer, cx: number, cy: number, radius: number, ch: string): void {
  if (layer === 'ground') withLayers(def);
  if (layer === 'deck') def.deck ??= fill(def, '.');
  const rows = def[layer]!;
  for (const { x, y } of brushCells(def, cx, cy, radius)) if (layer !== 'deck' || levelOf(def.roof?.[y]?.[x] ?? '.') === null) setChar(rows, x, y, ch); // a deck never over a lower level
  if (layer === 'deck' && def.deck!.every((r) => [...r].every((c) => levelOf(c) === null))) delete def.deck;
}

/** River brush: water under the brush, deep along the middle of a wide one; the ground around goes back to working itself out (banks, mud). */
export function paintRiver(def: MapDef, cx: number, cy: number, radius: number): void {
  withLayers(def);
  const h = def.rows.length, w = def.rows[0]!.length;
  for (const { x, y } of brushCells(def, cx, cy, radius)) {
    const ch = def.rows[y]![x]!, rim = !x || !y || x === w - 1 || y === h - 1; // the board's edge is never walkable: the river leaves it deep
    if ('.Y&o,~w'.includes(ch)) setChar(def.rows, x, y, rim || ch === 'w' || (radius >= 2 && Math.hypot(x - cx, y - cy) <= radius - 1) ? 'w' : '~');
  }
  for (const { x, y } of brushCells(def, cx, cy, radius + 2)) setChar(def.ground!, x, y, AUTO_GROUND);
}

/** Path brush: bare ground under the brush, cleared of what grew or lay on it; water is left for a bridge or stepping stones. */
export function paintPath(def: MapDef, cx: number, cy: number, radius: number, ground = 'd'): void {
  withLayers(def);
  for (const { x, y } of brushCells(def, cx, cy, radius)) {
    const ch = def.rows[y]![x]!;
    if ('Y&o,'.includes(ch)) setChar(def.rows, x, y, '.');
    if (!'~w$:|'.includes(ch)) setChar(def.ground!, x, y, ground);
  }
}

/**
 * Digs the lower floor (-1) under the brush, `depth` levels under the ground (at least ROOF_CLEARANCE, so a figure stands in it):
 * the ground there becomes the rock over it (MapDef.roof) and the cell's height drops below it, under 0 if need be (levelOf).
 * `null` fills it back in. Cells with a deck, or that would go deeper than -9, are left as they are.
 */
export function dig(def: MapDef, cx: number, cy: number, radius: number, depth: number | null): void {
  withLayers(def);
  def.roof ??= fill(def, '.');
  const rows = def.elevation!, roof = def.roof;
  for (const { x, y } of brushCells(def, cx, cy, radius)) {
    if (levelOf(def.deck?.[y]?.[x] ?? '.') !== null) continue;
    const top = levelOf(roof[y]![x]!), ground = levelOf(rows[y]![x]!) ?? 0;
    if (depth === null) { if (top !== null) { setChar(rows, x, y, levelChar(top)); setChar(roof, x, y, '.'); } continue; }
    const rock = top ?? ground, floor = rock - Math.max(depth, ROOF_CLEARANCE);
    if (floor < -9) continue;
    setChar(roof, x, y, levelChar(rock));
    setChar(rows, x, y, levelChar(floor));
  }
  if (roof.every((r) => [...r].every((c) => levelOf(c) === null))) delete def.roof;
}

/** A new storey (MapDef.upper) over what the map has, its floor at `level`; returns its index. */
export function addStorey(def: MapDef, level: number, name?: string): number {
  return (def.upper ??= []).push({ ...(name ? { name } : {}), level, rows: fill(def, '.') }) - 1;
}

/** Paints a storey: `+` floor at its level, a level character floor at another height, `#` masonry, `.` open air. */
export function paintStorey(def: MapDef, k: number, cx: number, cy: number, radius: number, ch: string): void {
  const rows = def.upper?.[k]?.rows;
  if (rows) for (const { x, y } of brushCells(def, cx, cy, radius)) setChar(rows, x, y, ch);
}

/** Takes a storey away with everything on it; what stood on the ones above keeps its floor, now one z lower. */
export function removeStorey(def: MapDef, k: number): void {
  if (!def.upper?.[k]) return;
  def.upper.splice(k, 1);
  if (!def.upper.length) delete def.upper;
  const z = k + 2, on = (v: unknown): v is Cell => !!v && typeof v === 'object' && 'x' in v && 'y' in v;
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) { for (let i = v.length - 1; i >= 0; i--) if (on(v[i]) && v[i].z === z) v.splice(i, 1); else walk(v[i]); return; }
    if (!v || typeof v !== 'object') return;
    if (on(v) && (v.z ?? 0) > z) v.z = v.z! - 1;
    Object.values(v).forEach(walk);
  };
  walk(def);
}

/** The keys that lead to a value of the definition: ['links', 0, 'cells']. */
export type DefPath = readonly (string | number)[];
export const readPath = (def: MapDef, path: DefPath): unknown => path.reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], def);
/** Writes a value of the definition, making the objects on the way; undefined takes it out. */
export function writePath(def: MapDef, path: DefPath, value: unknown): void {
  let at = def as unknown as Record<string, unknown>;
  path.slice(0, -1).forEach((k, i) => { at = (at[k] ??= typeof path[i + 1] === 'number' ? [] : {}) as Record<string, unknown>; });
  if (value === undefined) delete at[path.at(-1)!]; else at[path.at(-1)!] = value;
}
/** Adds a cell to the list at `path`, or takes it out if it was there: how links, landings, spawn points and cave-ins are drawn. */
export function toggleCell(def: MapDef, path: DefPath, c: Cell): void {
  const list = (readPath(def, path) as Cell[] | undefined) ?? [], i = list.findIndex((k) => k.x === c.x && k.y === c.y && (k.z ?? 0) === (c.z ?? 0));
  writePath(def, path, i < 0 ? [...list, { x: c.x, y: c.y, ...(c.z ? { z: c.z } : {}) }] : list.filter((_, n) => n !== i));
}

/**
 * Surfaces a hero can walk to from the first spawn with doors and gates open and no enemies in the way, as "x,y,z" keys
 * (z 1 = deck). The editor tints what stays out: a ledge without stairs, an island, a bridge nobody can climb onto.
 */
export function walkableFromStart(def: MapDef): Set<string> {
  const prev = MAPS[def.id];
  try {
    new GameMap(def);
    registerMap(def);
    const s = createGame({ seed: 1, owners: {}, mapId: def.id });
    const m = new GameMap(def), w = m.width, h = m.height;
    for (const o of Object.values(s.objects)) if (o.kind === 'door' || o.kind === 'gate') o.state = 'open';
    for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
    const out = new Set<string>();
    for (const k of computeReach(s, m, s.units[HERO_IDS[0]!]!, 999).keys()) out.add(`${k % w},${Math.floor(k / w) % h},${Math.floor(k / (w * h))}`);
    return out;
  } catch { return new Set(); }
  finally { if (prev) registerMap(prev); else unregisterMap(def.id); }
}

const forestDay = structuredClone(RAVEN_PASS_MAP.environment!);
/** Environment presets for the world creator; the forest day is the Raven Pass's own light. */
export const OUTDOOR_PRESETS: Record<string, { name: string; env: EnvironmentDef }> = {
  forest_day: { name: 'Bosque, tarde soleada', env: forestDay },
  forest_dusk: { name: 'Bosque, anochecer', env: { ...structuredClone(forestDay), timeOfDay: 20, backdrop: undefined, // the painting is lit for the afternoon
    sun: { azimuth: 250, elevation: 9, intensity: 2.2, color: '#ff9a5c' }, ambient: { sky: '#6f7fa8', ground: '#3a2c22', intensity: 0.8 },
    sky: { zenith: '#2d3c66', horizon: '#f0a070' }, fog: { color: '#a8908a', density: 0.011 },
    heightFog: { color: '#b49a94', height: 0, density: 0.35, falloff: 1.8 }, particles: ['leaves', 'fireflies', 'mist'],
    post: { bloom: 0.5, saturation: 1.05, contrast: 1.12, vignette: 0.38, lift: [0.03, 0.01, 0.04], gain: [1.06, 0.98, 0.92], dof: 0.7, shafts: 0.8 } } },
  forest_night: { name: 'Bosque, luna', env: { ...structuredClone(forestDay), timeOfDay: 1, backdrop: undefined,
    sun: { azimuth: 140, elevation: 38, intensity: 1.1, color: '#a8c0ff' }, ambient: { sky: '#3a4a78', ground: '#1a1c24', intensity: 0.75 },
    sky: { zenith: '#0b1230', horizon: '#33456e' }, fog: { color: '#2a3450', density: 0.012 },
    heightFog: { color: '#4a5878', height: 0, density: 0.4, falloff: 1.6 }, particles: ['fireflies', 'mist'], grading: { exposure: 1.15 },
    post: { bloom: 0.6, saturation: 0.85, contrast: 1.08, vignette: 0.4, lift: [0.01, 0.02, 0.05], gain: [0.95, 1.0, 1.08], dof: 0.6, shafts: 0.25 } } },
};

/** An empty outdoor map: grass ringed by thicket, flat, forest light; the starting point of a new world in the editor. */
export function outdoorBlank(w = 32, h = 24): MapDef {
  const rows = Array.from({ length: h }, (_, y) => (y === 0 || y === h - 1 ? '&'.repeat(w) : `&${'.'.repeat(w - 2)}&`));
  return withLayers({
    id: 'nuevo_mundo', name: 'Nuevo mundo', intro: 'El camino se adentra en tierras que nadie ha cartografiado.',
    rows, areas: [{ id: 'inicio', name: 'Claro', rect: { x0: 1, y0: 1, x1: w - 2, y1: h - 2 } }],
    startArea: 'inicio', keyArea: 'inicio', bossArea: 'inicio',
    heroSpawns: [{ x: 2, y: 2 }, { x: 3, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 3 }],
    enemies: [], reinforcementSpawns: [], loot: {}, decor: [],
    objectives: [{ id: 'explore', text: 'Explora el lugar', total: 1 }, { id: 'seals', text: 'Enciende las dos almenaras', total: 2 }, { id: 'boss', text: 'Derrota al guardián', total: 1 }],
    environment: structuredClone(forestDay),
  }, AUTO_GROUND);
}
