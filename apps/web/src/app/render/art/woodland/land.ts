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
export interface Lines { road: XZ[]; paths: XZ[][]; brook: XZ[]; /** Rock cells that keep the level before them: the floor of a cave. [x0, y0, x1, y1] */ hollows?: readonly (readonly [number, number, number, number])[] }

/** Land that is not a slope from level to level: a gorge, built floors, rooms under a hill (lair.ts). */
export interface Relief {
  /** Height of the ground's own surface. */
  y(x: number, z: number): number;
  /** Where feet go when it is not on the ground: a deck, a paved floor. */
  stand(x: number, z: number): number | null;
  /** What a cell is laid with, where it is not what the map says; cells past the edge are asked for as the last one. */
  layer(x: number, y: number): Layer | undefined;
  /** 0-1: how far nature has its way at a point. Nothing grows and no hill rises on a floor or in a river. */
  wild(x: number, z: number): number;
}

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
  /** Height of the ground at a point of the world, brook bed included. */
  y(x: number, z: number): number;
  /** Height figures and things stand at there: the ground's, but on a deck or a paved floor. */
  stand(x: number, z: number): number;
  /** 0-1: how far nature has its way there. */
  wild(x: number, z: number): number;
  /** Surface of the brook at a point, whether or not there is water there. */
  waterY(x: number, z: number): number;
  /** Share of each ground material, sharpened a little so one of them leads. */
  weights(x: number, z: number): number[];
  /** 0–1: ruts and hollows where rain stays. */
  wet(x: number, z: number): number;
  /** Distance outside the cells figures walk on. */
  beyond(x: number, z: number): number;
}

export function layLand(map: GameMap, given: Lines, relief?: Relief): Land {
  const W = map.width, H = map.height;
  const lines: Lines = { road: soften(given.road), paths: given.paths.map(soften), brook: soften(given.brook) };
  const kind = (x: number, y: number) => map.terrainAt(x, y).kind;
  const cx = (v: number) => Math.min(W - 1, Math.max(0, v)), cy = (v: number) => Math.min(H - 1, Math.max(0, v));
  // rock cells rise with their distance to open ground, so the crags stand on a hill of their own
  const rock = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (kind(x, y) !== 'wall' || given.hollows?.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d)) continue;
    let d = 3;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (map.inBounds(x + i, y + j) && kind(x + i, y + j) !== 'wall') d = Math.min(d, Math.hypot(i, j));
    rock[y * W + x] = (d - 1) * 0.85 + 0.35;
  }
  const level = (x: number, y: number) => map.levelAt(cx(x), cy(y)) * LEVEL + rock[cy(y) * W + cx(x)]!;
  const beyond = (x: number, z: number) => Math.hypot(Math.max(0, 1 - x, x - (W - 1)), Math.max(0, 1 - z, z - (H - 1)));
  const n = (x: number, z: number, f: number, seed: number, oct = 3) => fbm(x * f + 300, z * f + 300, 4096, seed, oct) - 0.5;

  /** Levels through a cubic B-spline: smooth everywhere, a level a cell becomes a slope. */
  const spline = (x: number, z: number) => {
    const gx = x - 0.5, gz = z - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0;
    const b = (t: number) => [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    const bx = b(fx), bz = b(fz); let h = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) h += bx[i]! * bz[j]! * level(i0 - 1 + i, j0 - 1 + j);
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
    const d = beyond(x, z), away = Math.max(0, d - 1.5);
    // the land climbs behind the lair and the field and falls away toward the usual eye, so the forest closes the view without hiding play
    const high = smooth(-14, 14, (W / 2 - x) * 0.55 + (H / 2 - z));
    return away * (high * 0.3 - 0.035) * smooth(0, 9, away) + n(x, z, 0.055, 29, 4) * 6 * smooth(2, 22, d) * (0.35 + high * 0.65) + n(x, z, 0.35, 17) * 0.9 * smooth(0.4, 3, d);
  };
  const base = (x: number, z: number) => relief ? relief.y(x, z) + Math.min(22, hills(x, z)) * relief.wild(x, z) : spline(x, z) + Math.min(22, hills(x, z));
  /** Everything but the brook's cut. */
  const dry = (x: number, z: number) => {
    const r = along(lines.road, x, z).d, trod = smooth(2.4, 1.2, r);
    const rut = Math.exp(-(((r - 0.46) / 0.13) ** 2)) * 0.07 * (0.55 + n(x, z, 0.5, 71, 2) * 1.6), verge = Math.exp(-(((r - 2.15) / 0.45) ** 2)) * 0.09;
    return base(x, z) + (n(x, z, 0.9, 3) * 0.11 * (1 - trod * 0.6) + n(x, z, 3.1, 5, 2) * 0.035) * (relief ? Math.max(0.3, relief.wild(x, z)) : 1) - Math.max(0, rut) + verge * smooth(-0.2, 0.15, n(x, z, 0.4, 13)) - trod * 0.05;
  };
  const cut = (x: number, z: number) => {
    const b = along(lines.brook, x, z), w = 0.5 + n(b.at, 3, 0.5, 47, 2) * 0.35;
    return { bed: smooth(w + 0.62, w - 0.12, b.d + n(x, z, 1.7, 83, 2) * 0.3), d: b.d };
  };
  const waterY = (x: number, z: number) => base(x, z) - 0.2 * ford(x, z) - 0.01;
  const y = (x: number, z: number) => { const h = dry(x, z), c = cut(x, z).bed; return c > 0 ? h - c * (0.44 + n(x, z, 1.1, 19, 2) * 0.16) * ford(x, z) : h; };
  const wet = (x: number, z: number) => {
    const r = along(lines.road, x, z).d, b = cut(x, z);
    return Math.min(1, Math.exp(-(((r - 0.46) / 0.2) ** 2)) * smooth(-0.12, 0.2, n(x, z, 0.42, 91)) + smooth(1.5, 0.5, b.d) * 0.7 + smooth(0.13, 0.3, n(x, z, 0.3, 63)) * smooth(2.6, 0.6, r));
  };

  const LAYER = (g: Layer) => LAYERS.indexOf(g);
  const letter = (x: number, y: number) => { const g = map.groundAt(cx(x), cy(y)); return LAYER(relief?.layer(cx(x), cy(y)) ?? GROUND[g && g !== AUTO_GROUND ? g : 'forest_floor'] ?? 'leaf_litter'); };
  const lair = map.def.areas.find((a) => a.id === map.def.bossArea)?.rect;
  const weights = (x: number, z: number) => {
    const w = new Array<number>(8).fill(0), out = smooth(0.2, 2.6, beyond(x, z)) * (relief?.wild(x, z) ?? 1);
    const gx = x + n(x, z, 0.9, 21) * 1.9 - 0.5, gz = z + n(x, z, 0.9, 37) * 1.9 - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0;
    for (const [i, j, k] of [[0, 0, (1 - fx) * (1 - fz)], [1, 0, fx * (1 - fz)], [0, 1, (1 - fx) * fz], [1, 1, fx * fz]] as const) w[letter(i0 + i, j0 + j)]! += k * (1 - out);
    const wild = n(x, z, 0.16, 61);
    w[LAYER('leaf_litter')]! += out * smooth(0.1, -0.06, wild); w[LAYER('moss')]! += out * smooth(-0.06, 0.1, wild) * 0.6; w[LAYER('grass')]! += out * smooth(0.02, 0.16, wild);
    /** Lays a material over the rest. */
    const over = (g: Layer, k: number) => { if (k <= 0) return; for (let i = 0; i < 8; i++) w[i]! *= 1 - k; w[LAYER(g)]! += k; };
    const wander = n(x, z, 0.7, 7) * 1.1;
    for (const p of lines.paths) over('dirt_road', smooth(1.0, 0.45, along(p, x, z).d + wander * 0.6) * 0.9);
    const r = along(lines.road, x, z).d;
    over('dirt_road', smooth(2.5, 1.6, r + wander)); over('mud_wet', smooth(1.5, 0.75, r + wander * 0.8) * 0.95);
    over('grass', Math.exp(-((r / 0.16) ** 2)) * smooth(0.02, 0.2, n(x, z, 0.6, 77)) * 0.7); // what survives between the wheels
    // moss creeps under rock and in the damp of the banks; claws have opened the lair's floor
    const c = Math.floor(x), v = Math.floor(z);
    let stone = 0;
    if (!relief) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (map.inBounds(c + i, v + j) && kind(c + i, v + j) === 'wall') stone = Math.max(stone, 1 - Math.hypot(Math.max(0, c + i - x, x - c - i - 1), Math.max(0, v + j - z, z - v - j - 1)));
    over('moss', smooth(0.25, 0.85, stone + wander * 0.4) * 0.62);
    if (lair) { const inside = Math.min(x - lair.x0, lair.x1 + 1 - x, z - lair.y0, lair.y1 + 1 - z); over('clawed_soil', smooth(0.4, 1.6, inside + wander) * (1 - stone * 0.6) * smooth(-0.16, 0.1, n(x, z, 0.33, 55) + 0.08)); }
    if (!relief && map.inBounds(c, v) && kind(c, v) === 'wall') over('rock', 0.55);
    const b = cut(x, z);
    over('moss', smooth(2.1, 1.3, b.d + wander) * 0.5); over('pebbles', smooth(1.25, 0.8, b.d + wander * 0.5)); over('mud_wet', smooth(1.1, 0.85, b.d + wander) * 0.35);
    const s = w.reduce((a, q) => a + q ** 1.3, 0) || 1;
    return w.map((q) => q ** 1.3 / s);
  };
  return { lines, y, stand: (x, z) => relief?.stand(x, z) ?? y(x, z), wild: (x, z) => relief?.wild(x, z) ?? 1, waterY, weights, wet, beyond };
}

/** The ground's mesh: fine over the board, widening away from it, with material weights and wetness per vertex. */
export function landGeometry(map: GameMap, land: Land, step: number, reach: number): THREE.BufferGeometry {
  const axis = (size: number) => {
    const a: number[] = []; for (let v = -3; v <= size + 3 + 1e-6; v += step) a.push(v);
    const lo: number[] = [], hi: number[] = [];
    for (let d = step, v = 0; v < reach; ) { d *= 1.14; v += d; lo.unshift(-3 - v); hi.push(a[a.length - 1]! + v); }
    return [...lo, ...a, ...hi];
  };
  const xs = axis(map.width), zs = axis(map.height), nx = xs.length, count = nx * zs.length;
  const pos = new Float32Array(count * 3), w0 = new Uint8Array(count * 4), w1 = new Uint8Array(count * 4), wet = new Uint8Array(count), idx = new Uint32Array((nx - 1) * (zs.length - 1) * 6);
  let i = 0;
  for (const z of zs) for (const x of xs) {
    pos.set([x, land.y(x, z), z], i * 3);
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
