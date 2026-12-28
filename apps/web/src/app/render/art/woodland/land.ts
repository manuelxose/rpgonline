/**
 * The lie of a woodland map (EnvironmentDef.surroundings.terrain 'woodland'): one continuous height field read from the MapDef's
 * levels, so slopes run where figures climb a level and no cell reads as a step. Figures, overlays, props and plants all stand
 * on this same function; the rules keep using the levels.
 */
import * as THREE from 'three';
import { AUTO_GROUND, type GameMap } from '@aoth/game-core';
import { fbm } from '../textures';

export type XZ = readonly [number, number];
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LEVEL = 0.5;

/** Ground materials in the order of the texture arrays (art/scripts/woodland_ground.py). */
export const LAYERS = ['mud_wet', 'dirt_road', 'grass', 'moss', 'leaf_litter', 'pebbles', 'rock', 'clawed_soil'] as const;
export type Layer = (typeof LAYERS)[number];
/** What each ground letter of the map is laid with here. */
const GROUND: Record<string, Layer> = { mud: 'mud_wet', dirt: 'dirt_road', grass: 'grass', forest_floor: 'leaf_litter', gravel: 'pebbles', rock: 'rock', stone: 'rock', wet: 'mud_wet' };

/** Lines the map's cells only hint at: the cart road, the footpaths and the brook, running on past the board. */
export interface Lines { road: XZ[]; paths: XZ[][]; brook: XZ[]; /** Rock cells that keep the level before them: the floor of a cave. [x0, y0, x1, y1] */ hollows?: readonly Rect[];
  /** Still water: the map's own water cells, and whether it goes on over a cell past the board. Without it, water is the brook. */
  lake?: (x: number, y: number) => boolean;
  /** Level ground under the houses. */ pads?: readonly Rect[];
  /** What lies where the map says nothing: leaves, or a meadow. */ bare?: 'forest_floor' | 'grass';
  /** What lies under the blocked cells where it says nothing: leaves, or bare rock. */ wild?: 'forest_floor' | 'rock' | 'grass';
  /** How far past the board the ground goes on as it is, before the hills and the forest: a village does not end where the board does. */ lot?: number;
  /** A floor modelled over the land (a bridge's deck): its cells, its height along x, and the level of the land under each. */
  deck?: { at: Rect; y: (x: number) => number; under: (x: number, y: number) => number };
  /** The level of cells nobody walks on, on the board and past it, where it is not the map's: high over a modelled rock face, low before it. */
  lie?: (x: number, y: number) => number | null;
  /** Shot and shell: [x, z, radius]. */ craters?: readonly (readonly [number, number, number])[];
  /** Cells whose relief is worth a finer mesh. */ fine?: Rect;
  /** Torn or burnt soil; the lair (bossArea) when nothing is said. */ clawed?: readonly Rect[] }
/** Cells, both ends included: [x0, y0, x1, y1]. */
export type Rect = readonly [number, number, number, number];
/** Where a lake's surface lies: a hand over its shallows, whose cells are one level down. */
export const LAKE = -0.3;

/** Distance to a polyline and how far along it the nearest point is. */
export function along(line: readonly XZ[], x: number, z: number) {
  let c = MEASURED.get(line);
  if (!c) {
    const seg = new Float64Array(Math.max(0, line.length - 1) * 7); let run = 0;
    for (let i = 0; i + 1 < line.length; i++) { const [ax, az] = line[i]!, dx = line[i + 1]![0] - ax, dz = line[i + 1]![1] - az, l = Math.hypot(dx, dz); seg.set([ax, az, dx, dz, l ? 1 / (l * l) : 0, l, run], i * 7); run += l; }
    MEASURED.set(line, c = { seg, x: NaN, z: NaN, d: Infinity, at: 0 });
  }
  if (c.x !== x || c.z !== z) { // height, material and wetness ask for the same point in turn
    const s = c.seg; let best = Infinity, at = 0;
    for (let i = 0; i < s.length; i += 7) {
      const px = x - s[i]!, pz = z - s[i + 1]!, dx = s[i + 2]!, dz = s[i + 3]!, t = Math.min(1, Math.max(0, (px * dx + pz * dz) * s[i + 4]!)), qx = px - t * dx, qz = pz - t * dz, q = qx * qx + qz * qz;
      if (q < best) { best = q; at = s[i + 6]! + t * s[i + 5]!; }
    }
    c.x = x; c.z = z; c.d = Math.sqrt(best); c.at = at;
  }
  return { d: c.d, at: c.at };
}
/** Each line's segments ready to measure against (start, run, 1/length², length, how far along it starts) and its last answer. */
const MEASURED = new WeakMap<readonly XZ[], { seg: Float64Array; x: number; z: number; d: number; at: number }>();
/** A rounded copy of a polyline. */
const soften = (line: XZ[]): XZ[] => line.length < 2 ? [] : new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getPoints(line.length * 5).map((p) => [p.x, p.z] as const);

export interface Land {
  lines: Lines;
  /** Height of what is stood on at a point of the world: the ground, brook bed included, or the deck over it. */
  y(x: number, z: number): number;
  /** The ground itself, under any deck. */
  bed(x: number, z: number): number;
  /** Depth of the lake at a point, below 0 on dry land; -9 on maps without one. */
  lake(x: number, z: number): number;
  /** Surface of the brook at a point, whether or not there is water there. */
  waterY(x: number, z: number): number;
  /** Share of each ground material, sharpened a little so one of them leads. */
  weights(x: number, z: number): number[];
  /** 0–1: ruts and hollows where rain stays. */
  wet(x: number, z: number): number;
  /** Distance outside the cells figures walk on. */
  beyond(x: number, z: number): number;
}

const within = (rects: readonly Rect[] | undefined, x: number, y: number) => !!rects?.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);

/** The lake cell by cell, `RIM` cells past the board on every side: what is water, what is deep, and how far each dry cell is from it. */
const RIM = 80;
function basin(map: GameMap, on: (x: number, y: number) => boolean, deck?: Rect) {
  const w = map.width + RIM * 2, h = map.height + RIM * 2, wet = new Uint8Array(w * h), far = new Float32Array(w * h).fill(1e3);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = i - RIM, y = j - RIM, k = map.inBounds(x, y) && !(deck && (within([deck], x, y) || (!map.terrainAt(x, y).walk && on(x, y)))) ? map.terrainAt(x, y).kind : on(x, y) ? 'deep' : ''; if (k === 'water' || k === 'deep') { wet[j * w + i] = k === 'deep' ? 2 : 1; far[j * w + i] = 0; } }
  const pull = (i: number, j: number, a: number, b: number, d: number) => { if (i + a >= 0 && i + a < w && j + b >= 0 && j + b < h) far[j * w + i] = Math.min(far[j * w + i]!, far[(j + b) * w + i + a]! + d); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { pull(i, j, -1, 0, 1); pull(i, j, 0, -1, 1); pull(i, j, -1, -1, 1.41); pull(i, j, 1, -1, 1.41); }
  for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { pull(i, j, 1, 0, 1); pull(i, j, 0, 1, 1); pull(i, j, 1, 1, 1.41); pull(i, j, -1, 1, 1.41); }
  const at = (x: number, y: number) => Math.min(h - 1, Math.max(0, y + RIM)) * w + Math.min(w - 1, Math.max(0, x + RIM));
  return { wet: (x: number, y: number) => wet[at(x, y)]!, far: (x: number, y: number) => far[at(x, y)]! };
}

export function layLand(map: GameMap, given: Lines): Land {
  const W = map.width, H = map.height;
  const lines: Lines = { ...given, road: soften(given.road), paths: given.paths.map(soften), brook: soften(given.brook) };
  const kind = (x: number, y: number) => map.terrainAt(x, y).kind;
  const cx = (v: number) => Math.min(W - 1, Math.max(0, v)), cy = (v: number) => Math.min(H - 1, Math.max(0, v));
  const deck = given.deck, onDeck = (x: number, y: number) => !!deck && within([deck.at], x, y);
  // rock cells rise with their distance to open ground, so the crags stand on a hill of their own
  const rock = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (kind(x, y) !== 'wall' || within(given.hollows, x, y) || within(given.pads, x, y) || onDeck(x, y)) continue;
    let d = 3;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (map.inBounds(x + i, y + j) && kind(x + i, y + j) !== 'wall') d = Math.min(d, Math.hypot(i, j));
    rock[y * W + x] = (d - 1) * 0.85 + 0.35;
  }
  const lake = given.lake ? basin(map, given.lake, deck?.at) : null;
  const shaped = (x: number, y: number) => (given.lie && !onDeck(x, y) && !(map.inBounds(x, y) && map.terrainAt(x, y).walk) ? given.lie(x, y) : null);
  const level = (x: number, y: number) => lake?.wet(x, y) ? -LEVEL : shaped(x, y) !== null ? shaped(x, y)! * LEVEL : Math.max(lake && !map.inBounds(x, y) ? 0 : -9, onDeck(x, y) ? deck!.under(x, y) : map.levelAt(cx(x), cy(y))) * LEVEL + rock[cy(y) * W + cx(x)]!;
  const beyond = (x: number, z: number) => Math.hypot(Math.max(0, 1 - x, x - (W - 1)), Math.max(0, 1 - z, z - (H - 1)));
  const n = (x: number, z: number, f: number, seed: number, oct = 3) => fbm(x * f + 300, z * f + 300, 4096, seed, oct) - 0.5;

  /** Levels through a cubic B-spline: smooth everywhere, a level a cell becomes a slope. */
  const spline = (x: number, z: number, of = level) => {
    const gx = x - 0.5, gz = z - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0;
    const b = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const bx = b(fx), bz = b(fz); let h = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) h += bx[i]! * bz[j]! * of(i0 - 1 + i, j0 - 1 + j);
    return h;
  };
  /** The ford is shallow: how much of the full channel is cut at a point. */
  const ford = (x: number, z: number) => {
    let near = 9;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const u = Math.floor(x) + i, v = Math.floor(z) + j;
      if (map.inBounds(u, v) && (kind(u, v) === 'water' || kind(u, v) === 'stepstone')) near = Math.min(near, Math.max(0, Math.abs(z - v - 0.5) - 0.5));
    }
    return 1 - smooth(1.1, 0.2, near) * 0.68;
  };
  const hills = (x: number, z: number) => {
    const d = Math.max(0, beyond(x, z) - (given.lot ?? 0)), away = Math.max(0, d - 1.5);
    // the land climbs behind the lair and the field and falls away toward the usual eye, so the forest closes the view without hiding play
    const high = smooth(-14, 14, (W / 2 - x) * 0.55 + (H / 2 - z));
    return away * (high * 0.3 - 0.035) * smooth(0, 9, away) + n(x, z, 0.055, 29, 4) * 6 * smooth(2, 22, d) * (0.35 + high * 0.65) + n(x, z, 0.35, 17) * 0.9 * smooth(0.4, 3, d);
  };
  /** 1 on a house's ground, falling to 0 a step outside it. */
  const pad = (x: number, z: number) => { let k = 0; for (const [a, b, c, d] of given.pads ?? []) k = Math.max(k, smooth(0.7, 0.1, Math.hypot(Math.max(0, a - x, x - c - 1), Math.max(0, b - z, z - d - 1)))); return k; };
  const padAt = (x: number, z: number) => { const c = given.pads!.reduce((m, q) => (Math.hypot((q[0] + q[2]) / 2 - x, (q[1] + q[3]) / 2 - z) < Math.hypot((m[0] + m[2]) / 2 - x, (m[1] + m[3]) / 2 - z) ? q : m)); return map.levelAt(Math.floor((c[0] + c[2]) / 2), Math.floor((c[1] + c[3]) / 2)) * LEVEL; };
  const deepAt = (x: number, y: number) => lake!.wet(x, y) === 2 ? 1 : 0, farAt = (x: number, y: number) => Math.min(9, lake!.far(x, y));
  /** The lake's own cut: its bed goes down past the shallows, and the hills keep back from its shores. */
  const shore = (x: number, z: number) => lake ? smooth(1, 8, spline(x, z, farAt)) : 1;
  const base = (x: number, z: number) => {
    let h = spline(x, z) + Math.min(22, hills(x, z)) * (lake ? shore(x, z) : 1);
    if (lake && lake.far(Math.floor(x), Math.floor(z)) < 2) h -= 1.9 * smooth(0.35, 1, spline(x, z, deepAt));
    const k = given.pads ? pad(x, z) : 0;
    return k ? h * (1 - k) + padAt(x, z) * k : h;
  };
  /** Bare rock is cracked and stepped by a finger or two. */
  const said = (x: number, y: number) => map.def.ground?.[cy(y)]?.[cx(x)] ?? 'a';
  const bare = (x: number, y: number) => map.groundAt(cx(x), cy(y)) === 'rock' || (given.wild === 'rock' && said(x, y) === 'a' && !map.terrainAt(cx(x), cy(y)).walk && !lake?.wet(x, y)) ? 1 : 0;
  /** Beds of rock: the slope of a crag goes up in ledges, each with its lip. `h`: the slope there. */
  const crag = (x: number, z: number, h: number) => { const k = lake && z > 1 && z < H && x > 1 && x < W ? spline(x, z, bare) : 0; if (k < 0.02) return 0; const w = n(x, z, 0.33, 139, 3) * 1.1 + n(x, z, 1.4, 141, 2) * 0.16, q = (h + w) / 0.42, f = q - Math.floor(q); return smooth(0.1, 0.6, k) * ((Math.floor(q) + 0.12 * f + 0.88 * smooth(0.62, 0.95, f)) * 0.42 - w - h) * 0.6; };
  /** Everything but the brook's cut. */
  const dry = (x: number, z: number) => {
    const r = along(lines.road, x, z).d, trod = smooth(2.4, 1.2, r);
    const rut = Math.exp(-(((r - 0.46) / 0.13) ** 2)) * 0.07 * (0.55 + n(x, z, 0.5, 71, 2) * 1.6), verge = Math.exp(-(((r - 2.15) / 0.45) ** 2)) * 0.09;
    if (given.pads && pad(x, z) > 0.98) return base(x, z);
    let h = base(x, z);
    for (const [cx0, cz0, r0] of given.craters ?? []) { const q = Math.hypot(x - cx0, z - cz0) / r0 + n(x, z, 1.3, 211, 2) * 0.35; if (q < 1.9) h += Math.min(0.17, r0 * 0.14) * (0.62 * Math.exp(-(((q - 1.12) / 0.26) ** 2)) - smooth(1, 0.35, q)); } // a hollow and the earth it threw up
    return h + crag(x, z, h) + n(x, z, 0.9, 3) * 0.11 * (1 - trod * 0.6) + n(x, z, 3.1, 5, 2) * 0.035 - Math.max(0, rut) + verge * smooth(-0.2, 0.15, n(x, z, 0.4, 13)) - trod * 0.05;
  };
  const cut = (x: number, z: number) => {
    const b = along(lines.brook, x, z), w = 0.5 + n(b.at, 3, 0.5, 47, 2) * 0.35;
    return { bed: smooth(w + 0.62, w - 0.12, b.d + n(x, z, 1.7, 83, 2) * 0.3), d: b.d };
  };
  const waterY = (x: number, z: number) => base(x, z) - 0.2 * ford(x, z) - 0.01;
  const bed = (x: number, z: number) => { const h = dry(x, z), c = cut(x, z).bed; return c > 0 ? h - c * (0.44 + n(x, z, 1.1, 19, 2) * 0.16) * ford(x, z) : h; };
  const y = (x: number, z: number) => deck && x >= deck.at[0] && x <= deck.at[2] + 1 && z >= deck.at[1] && z <= deck.at[3] + 1 ? deck.y(x) : bed(x, z);
  const depth = (x: number, z: number) => lake ? LAKE - bed(x, z) : -9;
  const LAYER = (g: Layer) => LAYERS.indexOf(g);
  const letter = (x: number, y: number) => { const g = given.bare && said(x, y) === 'a' ? AUTO_GROUND : map.groundAt(cx(x), cy(y)); return LAYER(GROUND[g && g !== AUTO_GROUND ? g : (given.bare && !map.terrainAt(cx(x), cy(y)).walk ? given.wild ?? 'forest_floor' : given.bare) ?? 'forest_floor'] ?? 'leaf_litter'); };
  const wet = (x: number, z: number) => {
    for (const [cx0, cz0, r0] of given.craters ?? []) { const q = Math.hypot(x - cx0, z - cz0) / r0 + n(x, z, 1.3, 211, 2) * 0.35 + n(x, z, 3.1, 57, 2) * 0.3; if (q < 0.8) return smooth(0.8, 0.42, q); }
    const r = along(lines.road, x, z).d, b = cut(x, z);
    return Math.min(1, Math.exp(-(((r - 0.46) / 0.2) ** 2)) * (given.wild === 'rock' ? 0.8 * smooth(0.02, 0.26, n(x, z, 0.8, 91)) : smooth(-0.12, 0.2, n(x, z, 0.42, 91))) + smooth(1.5, 0.5, b.d) * 0.7 + smooth(0.13, 0.3, n(x, z, 0.3, 63)) * smooth(2.6, 0.6, r) + (lake ? smooth(-0.22, 0.02, depth(x, z)) * 0.8 : 0) + (given.wild === 'rock' && letter(Math.floor(x), Math.floor(z)) === LAYER('mud_wet') ? 0.3 + smooth(0.15, 0.3, n(x, z, 0.8, 197, 2)) * 0.55 : 0));
  };

  const boss = map.def.areas.find((a) => a.id === map.def.bossArea)?.rect, clawed: readonly Rect[] = given.clawed ?? (boss ? [[boss.x0, boss.y0, boss.x1, boss.y1]] : []);
  const weights = (x: number, z: number) => {
    const w = new Array<number>(8).fill(0), out = smooth(0.2, 2.6, beyond(x, z) - (given.lot ?? 0)), town = !!given.lot && beyond(x, z) < given.lot;
    const gx = x + n(x, z, 0.9, 21) * 1.9 - 0.5, gz = z + n(x, z, 0.9, 37) * 1.9 - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0;
    for (const [i, j, k] of [[0, 0, (1 - fx) * (1 - fz)], [1, 0, fx * (1 - fz)], [0, 1, (1 - fx) * fz], [1, 1, fx * fz]] as const) w[letter(i0 + i, j0 + j)]! += k * (1 - out);
    const wild = n(x, z, 0.16, 61);
    w[LAYER('leaf_litter')]! += out * smooth(0.1, -0.06, wild); w[LAYER('moss')]! += out * smooth(-0.06, 0.1, wild) * 0.6; w[LAYER('grass')]! += out * smooth(0.02, 0.16, wild); if (given.wild === 'rock') w[LAYER('rock')]! += out * 1.6 * smooth(-0.12, 0.1, n(x, z, 0.11, 191));
    /** Lays a material over the rest. */
    const over = (g: Layer, k: number) => { if (k <= 0) return; for (let i = 0; i < 8; i++) w[i]! *= 1 - k; w[LAYER(g)]! += k; };
    const wander = n(x, z, 0.7, 7) * 1.1;
    const hard = lake && map.inBounds(Math.floor(x), Math.floor(z)) ? spline(x, z, bare) : 0;
    if (given.bare === 'grass' && (town || map.inBounds(Math.floor(x), Math.floor(z))) && !within(given.pads, Math.floor(x), Math.floor(z))) { const tuft = n(x, z, 0.34, 163, 3); over('grass', smooth(0.05, 0.17, tuft) * 0.85 * (1 - spline(x, z, bare)) * (given.wild ? Math.max(0, 1 - 0.8 * w[LAYER('mud_wet')]! - 0.7 * w[LAYER('dirt_road')]!) : 1)); over('mud_wet', smooth(0.09, 0.2, n(x, z, 0.28, 167, 3)) * w[LAYER('dirt_road')]! * 0.8); over('pebbles', smooth(0.14, 0.24, n(x, z, 0.5, 173, 2)) * w[LAYER('dirt_road')]! * 0.6); }
    for (const p of lines.paths) over('dirt_road', smooth(1.0, 0.45, along(p, x, z).d + wander * 0.6) * (given.bare ? 0.62 : 0.9) * (1 - hard));
    const r = along(lines.road, x, z).d;
    over('dirt_road', smooth(2.5, 1.6, r + wander)); over('mud_wet', smooth(1.5, 0.75, r + wander * 0.8) * 0.95);
    over('grass', Math.exp(-((r / 0.16) ** 2)) * smooth(0.02, 0.2, n(x, z, 0.6, 77)) * 0.7); // what survives between the wheels
    // moss creeps under rock and in the damp of the banks; claws have opened the lair's floor
    const c = Math.floor(x), v = Math.floor(z);
    let stone = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.inBounds(c + i, v + j) && kind(c + i, v + j) === 'wall') stone = Math.max(stone, 1 - Math.hypot(Math.max(0, c + i - x, x - c - i - 1), Math.max(0, v + j - z, z - v - j - 1)));
    if (within(given.pads, c, v) || given.wild === 'rock') stone = 0;
    over('moss', smooth(0.25, 0.85, stone + wander * 0.4) * 0.62);
    for (const [x0, y0, x1, y1] of clawed) { const inside = Math.min(x - x0, x1 + 1 - x, z - y0, y1 + 1 - z); over('clawed_soil', given.bare ? smooth(-0.1, 0.5, inside + wander * 1.6) : smooth(0.4, 1.6, inside + wander) * (1 - stone * 0.6) * smooth(-0.16, 0.1, n(x, z, 0.33, 55) + 0.08)); }
    if (map.inBounds(c, v) && kind(c, v) === 'wall' && !within(given.pads, c, v)) over('rock', 0.55);
    if (lake) { const d = depth(x, z) + n(x, z, 1.3, 151, 2) * 0.12; over('moss', smooth(-0.55, -0.3, d) * 0.35); over('pebbles', smooth(-0.24, -0.1, d) * 0.92); over('mud_wet', smooth(0.05, 0.5, d) * 0.8); }
    const b = cut(x, z);
    over('moss', smooth(2.1, 1.3, b.d + wander) * 0.5); over('pebbles', smooth(1.25, 0.8, b.d + wander * 0.5)); over('mud_wet', smooth(1.1, 0.85, b.d + wander) * 0.35);
    const s = w.reduce((a, q) => a + q ** 1.3, 0) || 1;
    return w.map((q) => q ** 1.3 / s);
  };
  return { lines, y, bed, lake: depth, waterY, weights, wet, beyond };
}

/** The ground's mesh: fine over the board, widening away from it, with material weights and wetness per vertex. */
export function landGeometry(map: GameMap, land: Land, step: number, reach: number, y = land.bed): THREE.BufferGeometry {
  const axis = (size: number, lo0 = 0, hi0 = 0) => {
    const rim = land.lines.lot ? 9 : 3, a: number[] = []; for (let v = -rim; v <= size + rim + 1e-6; v += v >= lo0 && v < hi0 ? step * 0.55 : step) a.push(v);
    const lo: number[] = [], hi: number[] = [];
    for (let d = step, v = 0; v < reach; ) { d *= 1.14; v += d; lo.unshift(-rim - v); hi.push(a[a.length - 1]! + v); }
    return [...lo, ...a, ...hi];
  };
  const f = step < 0.3 ? land.lines.fine : undefined, xs = axis(map.width, f?.[0], f && f[2] + 1), zs = axis(map.height, f?.[1], f && f[3] + 1), nx = xs.length, count = nx * zs.length;
  const pos = new Float32Array(count * 3), w0 = new Uint8Array(count * 4), w1 = new Uint8Array(count * 4), wet = new Uint8Array(count), idx = new Uint32Array((nx - 1) * (zs.length - 1) * 6);
  let i = 0;
  for (const z of zs) for (const x of xs) {
    pos.set([x, y(x, z), z], i * 3);
    const w = land.weights(x, z);
    for (let k = 0; k < 4; k++) { w0[i * 4 + k] = w[k]! * 255; w1[i * 4 + k] = w[k + 4]! * 255; }
    wet[i++] = land.wet(x, z) * 255;
  }
  i = 0;
  for (let r = 0; r + 1 < zs.length; r++) for (let c = 0; c + 1 < nx; c++) { const a = r * nx + c, b = a + 1, d = a + nx, e = d + 1; idx.set((r + c) % 2 ? [a, d, b, b, d, e] : [a, d, e, a, e, b], i); i += 6; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('gw0', new THREE.BufferAttribute(w0, 4, true)); g.setAttribute('gw1', new THREE.BufferAttribute(w1, 4, true)); g.setAttribute('gwet', new THREE.BufferAttribute(wet, 1, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  return g;
}

/** The brook's surface: a ribbon that follows its bed, `uv.y` running with the stream, `deep` the water under each vertex. */
export function brookGeometry(land: Land): THREE.BufferGeometry {
  const line = land.lines.brook, pos: number[] = [], uv: number[] = [], idx: number[] = [], deep: number[] = [], ACROSS = [-1.3, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 1.3];
  let run = 0;
  line.forEach(([x, z], i) => {
    const [ax, az] = line[Math.max(0, i - 1)]!, [bx, bz] = line[Math.min(line.length - 1, i + 1)]!, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    if (i) run += Math.hypot(x - line[i - 1]![0], z - line[i - 1]![1]);
    const y = land.waterY(x, z);
    for (const a of ACROSS) { pos.push(x + nx * a, y, z + nz * a); uv.push(a, run); deep.push(y - land.y(x + nx * a, z + nz * a)); }
    if (i) for (let k = 0; k + 1 < ACROSS.length; k++) { const c = i * ACROSS.length + k, p = c - ACROSS.length; idx.push(p, p + 1, c, p + 1, c + 1, c); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('deep', new THREE.Float32BufferAttribute(deep, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The lake's surface: a level sheet over its cells, `deep` the water under each corner. Fine by the board, coarse far out. */
export function lakeGeometry(map: GameMap, land: Land): THREE.BufferGeometry | null {
  if (!land.lines.lake) return null;
  const axis = (size: number) => { const a: number[] = []; for (let v = -RIM; v < size + RIM; v += v < -4 || v > size + 6 ? 2 : 0.4) a.push(v); return a; };
  const xs = axis(map.width), zs = axis(map.height), deep = new Float32Array(xs.length * zs.length), pos = new Float32Array(deep.length * 3), idx: number[] = [], nx = xs.length;
  zs.forEach((z, j) => xs.forEach((x, i) => { const k = j * nx + i; pos.set([x, LAKE, z], k * 3); deep[k] = land.lake(x, z); }));
  for (let j = 0; j + 1 < zs.length; j++) for (let i = 0; i + 1 < nx; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; if (Math.max(deep[a]!, deep[b]!, deep[c]!, deep[d]!) > 0) idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('deep', new THREE.BufferAttribute(deep, 1)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: pos.length }, (_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx);
  return g;
}
