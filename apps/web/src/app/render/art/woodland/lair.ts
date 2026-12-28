/**
 * De entre los restos (docs/art/restos): a gorge with a stone bridge over it, and a crag that falls away to the valley with the
 * chapel of the Farrows standing in ruins on it, a cave behind and a chasm at its foot. The land here is not a slope from level to
 * level, so the map brings its own height field (Relief). What is built on it is made here, of scanned stone (art/scripts/wreckage):
 * one rock, one masonry and one old paved road from the bridge to the throne.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameMap } from '@aoth/game-core';
import type { Prop, Quality } from '../contracts';
import { buildCascade } from '../cascade';
import type { Scene } from './dress';
import type { Put } from './kit';
import { along, smooth, type Land, type Layer, type Relief, type XZ } from './land';
import { brookMaterial, living } from './living';

const PI = Math.PI, hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const RIVER = 0.02, POOL = -3.15, BED = -3.9, VALE = -2.3;
const bridge = (x: number, y: number) => x >= 8 && x <= 12 && y >= 26 && y <= 37;
const planks = (x: number, y: number) => x >= 39 && x <= 41 && (y === 35 || y === 36);
/** The roadway of the bridge, a little higher over the middle of its arch. */
const deck = (z: number) => 3.52 + 0.5 * Math.sin(PI * Math.max(0, Math.min(1, (z - 26) / 12)));
/** Middle of the river, from west to east. */
const RIVERBED = [31, 31, 31, 31, 31, 31, 31, 31, 31, 30, 30, 30, 29, 29, 29, 29, 29, 29, 29, 29, 29, 30, 30, 30, 31, 31, 31, 31, 31, 31];
/** The chapel's walls, along their middle: north side, apse, south side, and the front with the gate. */
const NAVE: readonly XZ[] = [[28.5, 13.5], [41.28, 13.5], [44.55, 16.77], [45.5, 18.9], [45.5, 22.1], [44.55, 24.23], [41.28, 27.5], [28.5, 27.5]];
/** How high the ruin still stands along its two tall sides, from the corner they share. */
const NORTH: readonly XZ[] = [[0, 8.6], [2.2, 8.9], [4.4, 7.6], [5.4, 5.6], [6.4, 5.9], [8.6, 5.9], [9.4, 4.9], [11, 5.2], [12.8, 4.6]], WEST: readonly XZ[] = [[0, 8.6], [2, 8.3], [4, 9], [6.5, 10.3], [8.6, 8.9], [10, 7.2], [11.6, 5.4], [14, 3.7]];
const at = (line: readonly XZ[], u: number) => { for (let i = 0; i + 1 < line.length; i++) if (u <= line[i + 1]![0]) return mix(line[i]![1], line[i + 1]![1], Math.max(0, u - line[i]![0]) / (line[i + 1]![0] - line[i]![0])); return line.at(-1)![1]; };
const inNave = (x: number, z: number) => { let on = false; for (let i = 0, j = NAVE.length - 1; i < NAVE.length; j = i++) { const [a, b] = NAVE[i]!, [c, d] = NAVE[j]!; if (b > z !== d > z && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; };
/** The paved road of the castle that was here: from the bridge to its chapel. */
const OLD_ROAD: readonly XZ[] = [[10.5, 40], [10.5, 25], [11.2, 22.8], [14, 21], [19, 20.3], [28.5, 20]];
/** The rocks the river breaks on, and how big. */
const STONES: readonly (readonly [number, number, number])[] = [[1.6, 31.7, 0.9], [4.4, 30.7, 0.7], [6.2, 32.5, 1], [14, 30, 0.9], [15.3, 31.3, 0.7], [17.6, 29.8, 1.1], [19.6, 31, 0.7], [21.4, 29.7, 0.8], [23.2, 31.4, 1.1], [25.6, 32.7, 0.8], [26.6, 31.1, 1]];
/** Where the stream leaves the chasm and winds away down the valley. */
const stream = (z: number) => 40.5 + Math.sin((z - 40) * 0.13) * 3 * smooth(40, 50, z);

/** What the letters of the map stand for on this land. */
function lie(map: GameMap) {
  const W = map.width, H = map.height, cx = (x: number) => Math.min(W - 1, Math.max(0, x)), cy = (y: number) => Math.min(H - 1, Math.max(0, y));
  const ch = (x: number, y: number) => map.char(cx(x), cy(y)), walk = (x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).walk;
  const low = (x: number, y: number) => { const h = map.levelAt(cx(x), cy(y)) * 0.5; return y > 37 && x > 15 && !walk(x, y) ? mix(h, VALE, smooth(15, 28, x) * smooth(37, 42, y)) : h; }; // south of the gorge the wood goes down to the valley too
  const hill = (x: number, y: number) => map.inBounds(x, y) && x >= 28 && ch(x, y) !== '&', hall = (x: number, y: number) => hill(x, y) && y >= 14 && y <= 26 && x < 44;
  /** A room under the hill, whatever stands in it; and one open to the chasm's water too. */
  const room = (x: number, y: number) => hill(x, y) && !'#w'.includes(ch(x, y)), hollow = (x: number, y: number) => hill(x, y) && ch(x, y) !== '#';
  const paved = (x: number, y: number) => room(x, y) && (hall(x, y) || 'GD'.includes(ch(x, y))), inPlay = (x: number, y: number) => walk(x, y) || (map.inBounds(x, y) && ',PKYob'.includes(ch(x, y)) && map.areasOver(x, y).length > 0);
  /** The floor under a pillar or a heap of stone, or beside a wall: that of the nearest cell somebody can stand on. */
  const beside = (x: number, y: number): number => { for (let k = 1; k < 4; k++) for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (walk(x + a, y + b)) return low(x + a, y + b); return low(x, y); };
  /** The crag: high behind the rooms, low where it would stand between one of them and an eye to the south-east, and from there down to the valley. */
  const crag = (x: number, y: number) => {
    let behind = false, top = x > 43 || y > 36 ? VALE : 7.4 + (hash(x >> 1, y >> 1) - 0.5) * 1.6;
    const ray = (k: number, f: (a: number, b: number) => void) => { const h = Math.ceil(k / 2); for (const [a, b] of [[0, k], [k, 0], [k, k], [k, h], [h, k]] as const) f(a, b); };
    for (let k = 1; k < 11; k++) ray(k, (a, b) => { if (hollow(x + a, y + b)) behind = true; });
    let near = 99;
    for (let k = 1; k < 11; k++) ray(k, (a, b) => { const u = x - a, v = y - b; if (!hollow(u, v)) return; const h = ch(u, v) === 'w' ? 2.2 : low(u, v); near = Math.min(near, h + (behind ? 0.5 + (k - 1) * 0.5 : (hall(u, v) ? -0.9 : 0.5) - (k - 1) * 1.3)); });
    return Math.max(VALE, near < 99 ? (behind ? Math.min(top, near) : near) : top);
  };
  const X0 = 26, Z0 = -12, MW = W + 40 - X0, MH = H + 40 - Z0;
  let mass = Float32Array.from({ length: MW * MH }, (_, i) => { const x = X0 + i % MW, y = Z0 + Math.floor(i / MW); return x < 28 ? low(x, y) : hollow(x, y) ? NaN : crag(x, y); });
  for (let pass = 0; pass < 5; pass++) mass = mass.map((v, i) => { // a room takes the height of the rock round it, then the whole is worn smooth
    if (pass < 3 && !Number.isNaN(v)) return v;
    const x = i % MW, y = Math.floor(i / MW); let n = 0, sum = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = mass[Math.min(MH - 1, Math.max(0, y + b)) * MW + Math.min(MW - 1, Math.max(0, x + a))]!; if (!Number.isNaN(q)) { n++; sum += q; } }
    return n ? sum / n : v;
  });
  const rock = (px: number, pz: number) => { const fx = Math.min(MW - 1.001, Math.max(0, px - X0 - 0.5)), fz = Math.min(MH - 1.001, Math.max(0, pz - Z0 - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, m = (a: number, b: number) => mass[b * MW + a] || 0; return mix(mix(m(i, j), m(i + 1, j), u), mix(m(i, j + 1), m(i + 1, j + 1), u), v); };
  const measure = (x: number, y: number) => {
    const c = ch(x, y);
    if (bridge(x, y)) return y >= 29 && y <= 33 ? -0.9 : y > 27 && y < 36 ? 0.5 : 2.6;
    if (planks(x, y)) return BED;
    if (c === 'w') return map.levelAt(cx(x), cy(y)) * 0.5 - 0.9;
    if (inPlay(x, y)) return walk(x, y) ? low(x, y) : beside(x, y);
    if (hill(x, y)) return hall(x, y) || inNave(x + 0.5, y + 0.5) ? beside(x, y) : rock(x + 0.5, y + 0.5);
    if (c === 'o' && y < 38) { const r = RIVERBED[Math.max(0, Math.min(RIVERBED.length - 1, x))]!; return 0.15 + Math.min(Math.abs(y - r), Math.abs(y - r - 2)) * 0.72; }
    return low(x, y);
  };
  const inner = Float32Array.from({ length: W * H }, (_, i) => measure(i % W, Math.floor(i / W)));
  const height = (x: number, y: number) => map.inBounds(x, y) ? inner[y * W + x]! : measure(x, y);
  /** How far the nearest cave cell is, and its floor. */
  const cave = (px: number, pz: number) => { let d = 9, h = 0; const x = Math.floor(px), y = Math.floor(pz); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const u = x + a, v = y + b; if (!hollow(u, v) || hall(u, v)) continue; const q = Math.hypot(Math.max(0, u - px, px - u - 1), Math.max(0, v - pz, pz - v - 1)); if (q < d) { d = q; h = height(u, v); } } return { d, h }; };
  return { ch, low, walk, hill, hall, room, hollow, paved, inPlay, height, rock, cave };
}

export function wreckRelief(map: GameMap): Relief {
  const L = lie(map);
  /** From cell to cell: a slope somebody climbs is a slope; a bank or a rock face is steep, and keeps off the cells at its foot. */
  const slope = (px: number, pz: number, high: (x: number, y: number) => number) => {
    const fx = px - 0.5, fz = pz - 0.5, i = Math.floor(fx), j = Math.floor(fz), a = high(i, j), b = high(i + 1, j), c = high(i, j + 1), d = high(i + 1, j + 1), fall = Math.max(a, b, c, d) - Math.min(a, b, c, d);
    const k = 0.18 * smooth(0.6, 1.6, fall), P = (x: number, y: number) => L.inPlay(x, y) && !bridge(x, y);
    const s = (t: number, here: boolean, there: boolean) => { const lean = fall > 1 ? (+here - +there) * 0.3 : 0; return smooth(k + Math.max(0, lean), 1 - k + Math.min(0, lean), t); };
    const p = P(i, j), q = P(i + 1, j), r = P(i, j + 1), w = P(i + 1, j + 1), u = s(fx - i, p, q), n = s(fx - i, r, w), m = fx - i, v = s(fz - j, p, r) * (1 - m) + s(fz - j, q, w) * m;
    return mix(mix(a, b, u), mix(c, d, n), v) + (noise(px * 2.1 + 9, pz * 2.1) - 0.5) * (L.inPlay(Math.floor(px), Math.floor(pz)) ? 0.15 : 0.9) * Math.min(1, fall / 2.2);
  };
  const rooms = (px: number, pz: number) => {
    const x = Math.floor(px), y = Math.floor(pz), own = L.height(x, y);
    if (L.paved(x, y) || inNave(px, pz)) return own - 0.2; // the paving lies over it
    if (L.hollow(x, y)) return slope(px, pz, (u, v) => L.hollow(u, v) ? L.height(u, v) : own);
    // outside them the rock climbs, or drops, in ledges, never with a cell's corners
    const { d, h } = L.cave(px, pz), m = L.rock(px, pz), rise = m - h, wander = noise(px * 1.3 + 4, pz * 1.3) * 0.6 + noise(px * 3.7, pz * 3.7 + 8) * 0.25;
    const t = smooth(0.03, 0.3 + 0.17 * Math.min(4, Math.abs(rise)), d - wander * 0.22), step = t * 3 + (noise(px * 0.8 + 20, pz * 0.8) - 0.5) * 1.2, ledge = Math.max(0, Math.min(1, (Math.floor(step) + smooth(0.35, 0.95, step - Math.floor(step))) / 3));
    let y1 = d > 2 ? m : mix(h, m, rise > 1 ? mix(t, ledge, 0.6 * smooth(0, 0.2, t) * smooth(1, 0.8, t)) : t);
    y1 += (noise(px * 0.9, pz * 0.9 + 3) - 0.5) * 1.1 * smooth(0.8, 2.4, d) + (noise(px * 2.6 + 7, pz * 2.6) - 0.5) * 0.45 * smooth(0.25, 1, d);
    if (pz > 39.4) y1 = Math.min(y1, BED + Math.max(0, Math.abs(px - stream(pz)) - 1.4 - noise(pz * 0.5, 3) * 0.8) * 1.2);
    return y1;
  };
  const y = (px: number, pz: number) => { const w = smooth(27.55, 28.15, px); return (w < 1 ? slope(px, pz, L.height) * (1 - w) : 0) + (w ? rooms(px, pz) * w : 0); };
  const gorge = (x: number, z: number) => x < 29 && z > 26.5 && z < 39;
  return {
    y,
    stand(x, z) {
      const cx = Math.floor(x), cz = Math.floor(z);
      if (bridge(cx, cz)) return deck(z);
      if (planks(cx, cz)) return 2.08;
      return L.paved(cx, cz) ? L.height(cx, cz) : null;
    },
    wild: (x, z) => {
      if (bridge(Math.floor(x), Math.floor(z)) || inNave(x, z)) return 0;
      if (z > 39 && x > 30) return smooth(1.8, 4.5, Math.abs(x - stream(z)));
      return x > 28 ? smooth(0.2, 1.3, L.cave(x, z).d) : gorge(x, z) ? smooth(5.5, 8.5, Math.abs(z - 32.4)) : 1;
    },
    layer(x, z): Layer | undefined {
      const c = L.ch(x, z), k = hash(x * 1.7, z * 2.3), road = along(OLD_ROAD, x + 0.5, z + 0.5).d;
      if (L.walk(x, z) && x < 28) return road < 1.3 && !bridge(x, z) ? (k < 1.02 - road * 0.3 ? 'clawed_soil' : 'mud_wet') : k > 0.62 && map.areasOver(x, z).some((a) => a.startsWith('emboscada')) ? 'grass' : undefined; // what is left of the paving shows through the mud
      if (L.room(x, z)) { const p = noise(x * 0.42 + 3, z * 0.42) + (k - 0.5) * 0.22; return p > 0.6 ? 'mud_wet' : p > 0.44 ? 'dirt_road' : p > 0.27 ? 'pebbles' : 'rock'; }
      if (c === 'w') return 'pebbles';
      if (c === 'o') return noise(x * 0.5, z * 0.5) > 0.62 ? 'moss' : 'rock';
      if (c === '#') return L.cave(x + 0.5, z + 0.5).d > 0.9 && k > 0.35 ? (['moss', 'leaf_litter', 'grass'] as const)[Math.floor(noise(x * 0.6, z * 0.6) * 2.99)]! : 'rock';
      return (['leaf_litter', 'leaf_litter', 'grass', 'moss'] as const)[Math.floor(noise(x * 0.4, z * 0.4) * 3.99)]!;
    },
  };
}

/** The pieces of the masonry kit that furnish it. */
export const WORKS = ['rubble_heap', 'brazier', 'portal_2', 'candelabrum', 'standard', 'votives', 'newel_lamp', 'dripstone', 'flotsam'].map((n) => `mason_${n}`).concat('raven_throne');

/** Early autumn: a green tree beside a gold one. */
const LEAF = [0xffffff, 0xf0f4d0, 0xffc878, 0xffb068, 0xff9a54];
const put = (p: string, x: number, z: number, more: Partial<Put> = {}): Put => ({ p, x, z, ...more });
/** The rock behind the caves, what grows on the crag and what climbs the ruin. */
export function lairPuts(map: GameMap): Put[] {
  const L = lie(map), out: Put[] = [], trees: XZ[] = [], some = <T,>(a: readonly T[], x: number, y: number) => a[Math.floor(hash(x + 0.3, y + 0.7) * a.length)]!, leaf = (k: number) => LEAF[Math.floor(k * 97) % LEAF.length]!;
  const under = (x: number, y: number, far: number) => { for (let k = 1; k < far; k++) for (const [a, b] of [[k, k], [k, k - 1], [k - 1, k]] as const) if (L.hollow(x - a, y - b) || (x - a < 28 && L.walk(x - a, y - b))) return true; return false; };
  for (let y = 0; y < map.height; y++) for (let x = 28; x < map.width; x++) {
    if (!L.hill(x, y) || L.ch(x, y) !== '#' || inNave(x + 0.5, y + 0.5) || (y === 13 || y === 27)) continue;
    const k = hash(x * 3.1, y * 1.7), d = L.cave(x + 0.5, y + 0.5).d, south = L.hollow(x, y + 1), east = L.hollow(x + 1, y);
    if ((south && (x + y) % 2 === 0) || (east && y % 3 === 0)) { // living rock stands out of the wall behind each cave
      const s = 0.72 + k * 0.3, tall = Math.max(0.5, (L.rock(x + 0.5, y + 0.5) - L.height(south ? x : x + 1, south ? y + 1 : y) + 0.5) / (3.6 * s));
      out.push(put(some(['cliff_a', 'cliff_b', 'cliff_c'], x, y), x + (south ? 0.5 : 0.35), y + (south ? 0.3 : 0.5), { on: L.height(south ? x : x + 1, south ? y + 1 : y) - 0.3, yaw: (south ? 0 : PI / 2) + (k - 0.5) * 0.5, s, tall })); continue;
    }
    if (d > 1.2 && !under(x, y, 8) && !trees.some(([a, b]) => Math.hypot(a - x, b - y) < 2.4)) { trees.push([x, y]); out.push(put(some(['fir_a', 'oak_a', 'fir_b', 'beech_a', 'snag_b'], x, y), x + 0.5, y + 0.5, { yaw: k * 40, s: 0.8 + k * 0.3, tint: leaf(k) })); continue; }
    if (d < 0.7 || k > 0.8) continue;
    out.push(put(some(k < 0.16 ? ['boulder_a', 'boulder_c', 'slab_a', 'outcrop_a'] : ['bush_bramble', 'fern_a', 'fern_b', 'weeds_b', 'bush_hazel_a', 'bush_hazel_b'], x, y), x + 0.2 + hash(y, x) * 0.6, y + 0.2 + hash(x, y * 7) * 0.6, { yaw: k * 40, s: 0.75 + k * 0.6, ...(k < 0.16 ? { y: -0.25 } : { tint: leaf(k) }) }));
  }
  // the wood has come in through the roof: grass in the joints, leaves blown into the corners, scree at the foot of the rock
  for (let y = 1; y < 39; y++) for (let x = 28; x < 47; x++) for (let i = 0; i < 2; i++) {
    const k = hash(x + i * 31, y * 1.3 + i), px = x + hash(y, x + i), pz = y + hash(x * 3, y + i); if (!L.room(x, y) || 'GD'.includes(L.ch(x, y))) continue;
    const wall = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => L.ch(x + a!, y + b!) === '#'), on = L.paved(x, y) ? { on: L.height(x, y) } : {};
    if (L.hall(x, y)) { if (k < (wall ? 0.5 : x < 36 ? 0.16 : 0.05) && Math.abs(pz - 20) > 1) out.push(put(some(wall ? ['grass_b', 'weeds_a', 'leaf_pile', 'fern_c', 'grass_a', 'leaf_pile'] : ['grass_a', 'weeds_a', 'grass_c', 'leaf_pile'], x + i, y), px, pz, { ...on, yaw: k * 50, s: 0.55 + k * 0.7, tint: leaf(k) })); }
    else if (wall && k < 0.42) out.push(put(some(['scree', 'scree', 'boulder_c', 'slab_b'], x + i, y), px, pz, { yaw: k * 50, s: 0.35 + k * 0.6, lay: true }));
  }
  STONES.forEach(([x, z, s], i) => out.push(put(['boulder_a', 'boulder_c', 'boulder_b', 'slab_a'][i % 4]!, x, z, { on: -0.55 * s, yaw: i * 2.3, s })));
  // the outer faces of the crag, under the caves' edge: rock with shoulders, not a cut
  for (let y = 1; y < map.height; y++) for (let x = 29; x < map.width; x++) {
    if (L.ch(x, y) !== '#' || inNave(x + 0.5, y + 0.5) || y === 13 || y === 27) continue;
    const south = L.room(x, y - 1), east = L.room(x - 1, y); if (!south && !east || (south && L.hall(x, y - 1)) || (east && L.hall(x - 1, y)) || (x + y * 2) % 2) continue;
    const h = L.height(south ? x : x - 1, south ? y - 1 : y), k = hash(x * 5.1, y * 2.9), s = 0.75 + k * 0.3; if (L.rock(x + (south ? 0.5 : 2), y + (south ? 2 : 0.5)) > h - 1.2) continue;
    out.push(put(some(['cliff_a', 'cliff_b', 'cliff_c', 'outcrop_a'], x, y * 3), x + (south ? 0.5 : 0.75), y + (south ? 0.75 : 0.5), { on: h - 3.4 * s + k * 0.55, yaw: (south ? 0 : PI / 2) + (k - 0.5) * 0.6, s }));
    if (k > 0.45) out.push(put(some(['bush_bramble', 'fern_b', 'fern_a', 'ivy_patch'], x, y), x + 0.6, y + 0.6, { on: h - 0.25, yaw: k * 40, s: 0.7 + k * 0.4, tint: leaf(k) }));
  }
  // ivy down the two tall walls, thickest where they have broken, and over the bridge
  for (let i = 0; i < 26; i++) { const n = i % 2 === 0, u = 0.9 + hash(i, 3) * (n ? 11.4 : 12), h = at(n ? NORTH : WEST, u); if ((n ? u > 5.6 && u < 9.4 : Math.abs(u - 6.5) < 2)) continue; out.push(put('ivy_patch', n ? 28.5 + u : 28.93, n ? 13.93 : 13.5 + u, { on: h - hash(i, 5) * 1.6, yaw: n ? 0 : PI / 2, s: 0.8 + hash(i, 7) * 0.8, tint: leaf(hash(i, 9)) })); }
  for (let i = 0; i < 7; i++) { const z = 26.6 + i * 1.75, east = i % 3 !== 0; if (east && z > 29.6 && z < 33.4) continue; out.push(put('ivy_patch', east ? 13.24 : 7.76, z, { on: deck(z) + 0.75, yaw: east ? PI / 2 : -PI / 2, s: 0.8 + hash(i, 2) * 0.7, tint: leaf(hash(i, 4)) })); }
  return out;
}

export const wreck: Scene = {
  lines: {
    // the cart road up from the south, over the bridge, through the glade to the crossroads and away west
    road: [[10.5, 74], [10.8, 52], [10.5, 42], [10.5, 34], [10.4, 26], [10.6, 22.6], [10.9, 18], [9.6, 15], [8.6, 12.8], [5, 12], [0, 12.4], [-9, 12], [-26, 9]],
    paths: [[[10, 12], [11, 9.6], [9.6, 7], [11.4, 5.4], [14.4, 4.8], [16.6, 2.6], [17, 0.4]], [[10, 12.2], [14, 12.6], [18, 13.4]]],
    brook: [],
  },
  relief: wreckRelief, soil: 'wreckage', works: WORKS, woods: true, tints: LEAF,
  taken: [[28, 0, 48, 39], [6, 19, 8, 20], [8, 26, 12, 37], [13, 21, 13, 21], [12, 18, 12, 18], [5, 23, 5, 23], [11, 24, 11, 24]],
  puts: [
    // what is left of the carriage: over on its side, and its load from the bridge's end to the glade
    put('wagon_covered', 7.5, 20.2, { y: 1, s: 1.55, yaw: 0.22, lean: [1.42, 0] }), put('wheel_broken', 9.7, 21.2, { s: 1.4, yaw: 0.6, lay: true }), put('wheel', 5.2, 23.4, { s: 1.4, yaw: 1.3, lay: true }), put('goods_a_looted', 11.6, 24.4, { yaw: 0.5, s: 1.1 }),
    put('crate_broken', 13.5, 21.4, { s: 1.2, yaw: 0.8 }), put('barrel_broken', 12.5, 18.4, { s: 1.1, yaw: 1.7, lay: true }), put('planks_scatter', 9.4, 23.6, { s: 1.4, yaw: 0.4, lay: true }), put('planks_scatter', 11.3, 21.4, { s: 1.2, yaw: 2.2, lay: true }),
    put('planks_scatter', 10.4, 27.6, { s: 1.3, yaw: 1.1, lay: true }), put('planks_scatter', 11.4, 30.5, { s: 1.2, yaw: 2.6, lay: true }), put('harness', 10.9, 28.9, { s: 1.4, yaw: 0.9, lay: true }), put('canvas_rag', 9.6, 19.2, { s: 1.5, yaw: 0.3, lay: true }), put('canvas_rag', 12.7, 22.7, { s: 1.2, yaw: 1.9, lay: true }),
    put('sack_open', 12.4, 25.2, { s: 1.2, yaw: 2.4, lay: true }), put('lantern_iron', 8.9, 23.2, { s: 1.2 }), put('blanket_heap', 8.4, 22.3, { yaw: 0.6, s: 0.9 }), put('spear_broken', 9.8, 33.4, { yaw: 0.7, lay: true }), put('shield_broken', 11, 35, { yaw: 1.4, lay: true }),
    put('arrows_volley', 9.6, 25, { s: 1.2, yaw: 0.4 }), put('arrows_volley', 14.4, 19.6, { s: 1.2, yaw: 1.6 }), put('arrows_volley', 7.2, 24, { s: 1.1, yaw: 2.7 }), put('goods_b_looted', 17.5, 23.5, { yaw: 1.2 }), put('banner_torn', 5.2, 21.6, { yaw: 0.5, s: 1.4 }), put('skull_horse', 12.2, 29.4, { yaw: 1.9, lay: true }),
    put('wagon_plank', 8, 17.4, { s: 1.35, yaw: 2.5, lean: [0.12, 0.5] }), put('goods_c_looted', 7.2, 16.5, { yaw: 2, s: 1.1 }), put('handcart', 16.5, 18.6, { s: 1.4, yaw: 1.9, lean: [0, 2.6], y: 0.7 }), put('goods_b_looted', 16.6, 24.6, { yaw: 2.6, s: 1.1 }), put('barrel', 6.4, 20.9, { s: 1.1 }), put('bale', 4.4, 17.4, { s: 1.1, yaw: 0.7 }),
    put('mason_newel_lamp', 7.92, 26.4, { on: 5.12, s: 0.8 }), put('mason_newel_lamp', 13.08, 26.4, { on: 5.12, s: 0.8 }), put('mason_newel_lamp', 7.92, 38.3, { on: 5.12, s: 0.8 }), put('mason_newel_lamp', 13.08, 38.3, { on: 5.12, s: 0.8 }),
    // the way in: her colours and her fires on both sides, roots round the gate, and the first sign of who lives there
    put('root_arch', 27.7, 20, { yaw: PI / 2, s: 1.25 }), put('skull_beast', 26.4, 18.7, { yaw: -1.2 }), put('bone_scatter', 25.6, 21.4, { yaw: 0.8, lay: true }), put('claw_post', 24.5, 23.4, { yaw: 0.4 }), put('mason_brazier', 25.5, 18.4), put('mason_brazier', 25.5, 22.6, { yaw: 1 }), put('mason_standard', 26.7, 18.5, { yaw: 0, s: 1.15 }), put('mason_standard', 26.7, 22.5, { yaw: 0, s: 1.15 }),
    // the hall
    put('mason_portal_2', 28.5, 20, { on: 2.5, yaw: -PI / 2 }), put('mason_portal_2', 36, 13.5, { on: 2.5 }), put('mason_portal_2', 36, 27.5, { on: 2.5, yaw: PI, tall: 0.8 }),
    put('sapling_b', 31.7, 23.6, { on: 2.3, s: 1.5, yaw: 1, tint: LEAF[0]! }), put('sapling_a', 31.2, 16.3, { on: 2.3, s: 1.1, yaw: 3, tint: LEAF[1]! }), put('mason_votives', 29.1, 22, { on: 2, yaw: PI / 2 }), put('mason_votives', 34, 14.1, { on: 2.5 }), put('mason_votives', 41, 14.1, { on: 2.5 }), put('root_surface_a', 30.3, 24.2, { on: 2.02, s: 0.9, yaw: 2 }), put('root_surface_b', 30.6, 15.6, { on: 2.5, s: 0.8, yaw: 4 }),
    put('mason_rubble_heap', 31.5, 23.5, { yaw: 1.1, s: 1.1 }), put('mason_rubble_heap', 32.5, 23.6, { yaw: 2.4 }), put('mason_rubble_heap', 31.4, 16.5, { yaw: 0.4, s: 1.1 }), put('mason_rubble_heap', 30.4, 24.6, { yaw: 3.2, s: 0.7 }), put('mason_rubble_heap', 33.4, 21.3, { yaw: 4, s: 0.5 }), put('mason_rubble_heap', 30.6, 17.4, { yaw: 5, s: 0.5 }),
    put('raven_throne', 43.4, 20, { yaw: -PI / 2, s: 1.89 }), put('mason_brazier', 44.15, 17.6, { yaw: 1 }), put('mason_brazier', 44.15, 22.4, { yaw: 2 }), put('mason_standard', 44.55, 18.6, { yaw: -PI / 2 }), put('mason_standard', 44.55, 21.4, { yaw: -PI / 2 }),
    put('mason_candelabrum', 39, 14.15), put('mason_candelabrum', 38, 26.85, { yaw: 1 }), put('mason_candelabrum', 31, 14.15, { yaw: 2 }), put('mason_candelabrum', 33, 26.85, { yaw: 3 }),
    // the cave of whatever eats what she leaves
    put('ribcage_large', 36, 6.6, { s: 3.7, yaw: 0.12 }), put('skull_beast', 40.6, 8.5, { s: 5.2, yaw: 2.1 }), put('bones_heap', 33.4, 6.5, { yaw: 1, s: 1.25 }), put('bones_heap', 38.4, 6.6, { yaw: 2, s: 1.25 }), put('bones_heap', 41, 4.2, { yaw: 3, s: 1.25 }), put('bone_scatter', 31, 9, { yaw: 1, s: 1.25, lay: true }), put('bone_scatter', 39.6, 10, { yaw: 2, s: 1.25, lay: true }), put('bone_scatter', 34.6, 3.4, { yaw: 3, s: 1.25, lay: true }), put('nest_hides', 37.6, 2.6, { yaw: 0.8 }),
    put('mason_dripstone', 31.5, 4.5, { yaw: 1, s: 1.25 }), put('mason_dripstone', 40.5, 4.5, { yaw: 2, s: 1.25 }), put('mason_dripstone', 28.85, 7.5, { yaw: 3, s: 0.9 }), put('campfire', 33, 9, { s: 0.8 }), put('campfire', 39, 3, { s: 0.8 }),
    put('root_cluster_a', 33.5, 2.5, { s: 1.3, yaw: 0.2 }), put('root_cluster_b', 28.75, 5.5, { s: 1.2, yaw: PI / 2 }), put('nest_hides', 41.4, 6.6, { yaw: 1, s: 1.2, lay: true }), put('mushrooms_a', 30.2, 10.4, { s: 1.4 }), put('mushrooms_b', 38.8, 11.6, { s: 1.4, yaw: 2 }), put('mason_dripstone', 34.4, 1.5, { yaw: 1, s: 1.5 }), put('mason_dripstone', 28.8, 3.6, { yaw: 2, s: 1.4 }),
    // the chasm
    put('root_cluster_a', 32.4, 28.6, { s: 1.2, yaw: 0.3 }), put('mushrooms_a', 31.4, 33.4, { s: 1.5 }), put('mushrooms_b', 44.8, 31.4, { s: 1.4, yaw: 1 }), put('mason_dripstone', 29.7, 32.4, { yaw: 1.4, s: 1.4 }), put('mason_dripstone', 42.7, 28.6, { yaw: 0.4, s: 1.4 }), put('mason_dripstone', 30.6, 37.3, { yaw: 2.4, s: 1.1 }),
    put('mason_dripstone', 32.5, 34.5, { yaw: 1.4, s: 1.25 }), put('mason_dripstone', 33.5, 35.5, { yaw: 2.4, s: 1.25 }), put('mason_dripstone', 43.5, 30.5, { yaw: 3.4, s: 1.25 }), put('mason_dripstone', 29.7, 30.4, { yaw: 4.4 }), put('mason_dripstone', 46.3, 37.3, { yaw: 5.4 }),
    put('bone_scatter', 33.2, 31.4, { yaw: 1, lay: true }), put('bone_scatter', 31, 36.4, { yaw: 2, lay: true }), put('bone_scatter', 35.5, 37, { yaw: 3, lay: true }), put('campfire', 34, 32, { s: 0.8 }), put('campfire', 46, 33, { s: 0.8 }),
    put('wheel_broken', 40.2, 33.8, { on: -3.08, s: 1.3 }), put('planks_scatter', 40.8, 30.4, { on: -3.05, s: 1.5, yaw: 1 }), put('mason_flotsam', 40.5, 38, { on: POOL, yaw: 1 }),
  ],
  fires: [
    { x: 44.15, z: 17.6, y: 0.8, size: 0.75, smoke: 0.2, power: 2.6 }, { x: 44.15, z: 22.4, y: 0.8, size: 0.75, smoke: 0.2, power: 2.6 }, { x: 33, z: 9, y: 0.08, size: 0.8, smoke: 0.4, power: 2.8 }, { x: 39, z: 3, y: 0.08, size: 0.8, smoke: 0.4, power: 2.6 },
    { x: 34, z: 32, y: 0.08, size: 0.8, smoke: 0.4, power: 2.8 }, { x: 46, z: 33, y: 0.08, size: 0.7, smoke: 0.4, power: 2.2 }, { x: 25.5, z: 18.4, y: 0.8, size: 0.7, smoke: 0.3, power: 2.4 }, { x: 25.5, z: 22.6, y: 0.8, size: 0.7, smoke: 0.3, power: 2.4 }, { x: 8.7, z: 19.3, y: 0.5, size: 0.8, smoke: 1.6, power: 2 },
  ],
  sounds: [{ kind: 'wreck', x: 8, z: 21, reach: 14 }, { kind: 'brook', x: 4, z: 32, reach: 15 }, { kind: 'brook', x: 17, z: 31, reach: 15 }, { kind: 'brook', x: 40.5, z: 32, reach: 13 }, { kind: 'lair', x: 36, z: 6, reach: 14 }, { kind: 'fire', x: 41.5, z: 20, reach: 10 }, { kind: 'birds', x: 14, z: 6, reach: 22 }],
};

export interface Lair { group: THREE.Group; /** Light without a flame of its own: candles, and the water's. */ lamps: Prop[]; /** The waterfall runs. */ update(t: number): void; dispose(): void }
/** A light for the board's pool. */
function lamp(x: number, y: number, z: number, color: number, power: number, reach: number): Prop {
  const root = new THREE.Group(), l = new THREE.PointLight(color, power, reach, 1.7); root.position.set(x, y, z); l.visible = false; root.add(l);
  return { kind: 'brazier', root, lights: [l], update: () => undefined, setState: async () => undefined, setHighlight: () => undefined, dispose: () => root.removeFromParent() };
}

const scans = new Map<string, { map: THREE.Texture; normalMap: THREE.Texture }>();
/** A scanned surface, loaded once per page. */
export function scan(name: 'rubble' | 'rock' | 'flags' | 'planks') {
  let o = scans.get(name); if (o) return o;
  const load = (k: string) => { const t = new THREE.TextureLoader().load(`/assets/textures/wreckage/${name}-${k}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  scans.set(name, o = { map: load('c'), normalMap: load('n') }); o.map.colorSpace = THREE.SRGBColorSpace; return o;
}
/** Red wool with a double border and the Farrows' lozenges, trodden bare along the middle. */
function weave(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d')!;
  g.fillStyle = '#4d100e'; g.fillRect(0, 0, 1024, 192); g.fillStyle = '#25090a'; for (const y of [0, 164]) g.fillRect(0, y, 1024, 28);
  g.fillStyle = '#8c6a35'; for (const y of [8, 22, 30, 158, 166, 180]) g.fillRect(0, y, 1024, y === 22 || y === 166 ? 2 : 3);
  for (let x = 32; x < 1024; x += 64) { g.fillStyle = '#7a1a14'; g.beginPath(); g.moveTo(x, 52); g.lineTo(x + 26, 96); g.lineTo(x, 140); g.lineTo(x - 26, 96); g.fill(); g.strokeStyle = '#8c6a35'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#8c6a35'; g.fillRect(x - 3, 78, 6, 36); g.fillRect(x - 10, 88, 20, 5); g.fillRect(x + 30, 94, 4, 4); }
  const d = g.getImageData(0, 0, 1024, 192), p = d.data;
  for (let i = 0; i < p.length; i += 4) { const x = (i / 4) % 1024, y = Math.floor(i / 4 / 1024), worn = noise(x / 46, y / 30) * 0.6 + noise(x / 13, y / 9) * 0.4, k = 0.62 + ((x ^ y) & 1) * 0.12 + hash(x, y) * 0.2, bare = smooth(0.55, 0.8, worn + 0.18 * (1 - Math.abs(y - 96) / 96)) * 0.55; for (let q = 0; q < 3; q++) p[i + q] = mix(p[i + q]! * k, [74, 60, 46][q]!, bare); p[i + 3] = Math.min(y, 191 - y) < 5 * hash(x >> 2, y > 96 ? 1 : 2) || worn > 0.86 ? 0 : 255; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
interface Hole { u: number; y: number; w: number; kind: 'lancet' | 'door' | 'rose' }
/** What is made for this one place: the bridge, the chapel, the planks over the chasm and the water. */
export function buildLair(map: GameMap, land: Land, quality: Quality, grid: { value: number }, sun: THREE.Vector3): Lair {
  const L = lie(map), group = new THREE.Group(), owned: { dispose(): void }[] = []; group.name = 'lair';
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; o.raycast = () => {}; o.frustumCulled = false; owned.push(g); group.add(o); return o; }; // a dozen meshes, always drawn: met for the first time in play their pictures would freeze it
  const own = <T extends THREE.Material>(m: T) => { owned.push(m); return m; };
  const stone = (name: Parameters<typeof scan>[0], tint: number, o: Parameters<typeof living>[1]) => living(own(new THREE.MeshStandardMaterial({ ...scan(name), color: tint, roughness: 0.9 })), { paint: true, ...o });
  /** Many small solids as one. */
  const join = (list: THREE.BufferGeometry[]) => { const flat = list.map((g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }), all = mergeGeometries(flat)!; list.forEach((g) => g.dispose()); flat.forEach((g) => g.dispose()); return all; };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  /** Rough work, dressed work, what is left of the glass. */
  const rough: THREE.BufferGeometry[] = [], dressed: THREE.BufferGeometry[] = [], panes: THREE.BufferGeometry[] = [];

  /** A length of ruined wall from `a` to `b`: its broken top follows `top`, with openings cut through and framed. */
  const wall = (a: XZ, b: XZ, foot: number, top: readonly XZ[], holes: readonly Hole[] = [], thick = 0.8, over = 0.28) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len, s = new THREE.Shape(), key = a[0] * 1.3 + b[1] * 2.7;
    const place = new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dz, 0, dx)).setPosition(a[0], 0, a[1]), set = (to: THREE.BufferGeometry[], g: THREE.BufferGeometry) => { to.push(g.applyMatrix4(place)); };
    s.moveTo(-over, foot);
    for (let u = -over, k = 0; u < len + over; k++) { // course by course: a stone gone here, two there
      const run = 0.32 + hash(k, key) * 0.55, end = Math.min(len + over, u + run), h = Math.round((at(top, (u + end) / 2) + (hash(k * 1.7, key + 3) - 0.5) * 0.75) / 0.27) * 0.27;
      s.lineTo(u, h); s.lineTo(end, h);
      if (hash(k, key + 9) > 0.45) set(dressed, box(Math.min(0.55, run), 0.25, thick * 0.62).rotateY((hash(k, key + 1) - 0.5) * 0.5).rotateZ((hash(k, key + 5) - 0.5) * 0.16).translate((u + end) / 2, h + 0.1, (hash(k, key + 7) - 0.5) * 0.24));
      u = end;
    }
    s.lineTo(len + over, foot);
    const framed = (u: number, y: number, turn: number, long = 0.4) => set(dressed, box(0.2, long, thick + 0.18).rotateZ(turn).translate(u, y, 0));
    for (const { u, y, w, kind } of holes) {
      const p = new THREE.Path(), r = w / 2;
      if (kind === 'rose') {
        p.absarc(u, y, r, 0, PI * 2, false);
        for (let i = 0; i < 26; i++) { const t = i / 26 * PI * 2; framed(u + Math.cos(t) * (r + 0.08), y + Math.sin(t) * (r + 0.08), t, w * 0.128); }
        for (const [q, t] of [[r * 0.36, 0.07], [r * 0.72, 0.045]] as const) set(dressed, new THREE.TorusGeometry(q, t, 6, 28).translate(u, y, 0));
        for (let i = 0; i < 12; i++) { const t = i / 12 * PI * 2; set(dressed, box(0.075, r * 0.64, 0.14).translate(0, r * 0.68, 0).rotateZ(t).translate(u, y, 0));
          for (const [q0, q1] of [[r * 0.36, r * 0.72], [r * 0.72, r]] as const) if (hash(i, q0 * 9) > 0.3) set(panes, new THREE.RingGeometry(q0, q1, 4, 1, t + PI / 2, PI / 6).translate(u, y, 0)); }
      } else if (kind === 'door') {
        const spring = y + 1.85; p.moveTo(u - r, y); p.lineTo(u + r, y); p.lineTo(u + r, spring); p.absarc(u, spring, r, 0, PI, false); p.lineTo(u - r, y);
      } else {
        const spring = y + w * 1.5; p.moveTo(u - r, y); p.lineTo(u + r, y); p.lineTo(u + r, spring); p.absarc(u - r, spring, w, 0, PI / 3, false); p.absarc(u + r, spring, w, PI * 2 / 3, PI, false); p.lineTo(u - r, y);
        for (const side of [-1, 1]) { for (let q = y + 0.18; q < spring; q += 0.36) framed(u + side * (r + 0.06), q, 0, 0.35); for (let q = 0.08; q < PI / 3; q += 0.27) framed(u - side * r + side * Math.cos(q) * (w + 0.06), spring + Math.sin(q) * (w + 0.06), side * q, 0.33); }
        set(dressed, box(w + 0.5, 0.16, thick + 0.34).translate(u, y - 0.05, 0)); set(dressed, box(0.09, w * 1.55, 0.16).translate(u, y + w * 0.76, 0)); set(dressed, new THREE.TorusGeometry(w * 0.2, 0.05, 6, 18).translate(u, spring + w * 0.36, 0));
      }
      s.holes.push(p);
    }
    set(rough, new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, -thick / 2));
    for (let u = 0; u < len; u += 0.8) if (!holes.some((q) => q.kind === 'door' && Math.abs(q.u - u - 0.4) < q.w / 2 + 0.5)) set(dressed, box(0.79, 0.34, thick + 0.2).translate(u + 0.4, L.height(Math.floor(a[0] + dx * (u + 0.4) + dz * 0.6), Math.floor(a[1] + dz * (u + 0.4) - dx * 0.6)) + 0.12, 0)); // a plinth at the floor's height
  };
  // the chapel: its front and north side still tall where they meet, the apse and the south side down to a few courses on their footings
  const floor = 2.5, door: Hole = { u: 7.5, y: floor, w: 2.1, kind: 'door' };
  wall(NAVE[0]!, NAVE[1]!, 1, NORTH, [{ u: 1.75, y: 4.9, w: 1.15, kind: 'lancet' }, { u: 3.75, y: 4.7, w: 1.05, kind: 'lancet' }, door]);
  wall(NAVE[0]!, NAVE[7]!, 1, WEST, [{ u: 6.5, y: floor, w: 2.1, kind: 'door' }, { u: 6.5, y: 7.55, w: 2.7, kind: 'rose' }, { u: 2.6, y: 4.8, w: 1.1, kind: 'lancet' }, { u: 10.3, y: 4.3, w: 0.95, kind: 'lancet' }]);
  wall(NAVE[6]!, NAVE[7]!, 0, [[0, 3.6], [3, 3.1], [4.2, 3.5], [6.9, 3.4], [9, 2.9], [12.8, 3.4]], [{ u: 5.28, y: floor, w: 2.1, kind: 'door' }]);
  for (const [i, h0, h1] of [[1, 4.9, 4.4], [2, 4.4, 4.2], [3, 4.2, 4], [4, 4, 4.2], [5, 4.1, 3.5]] as const) wall(NAVE[i]!, NAVE[i + 1]!, -3.2, [[0, h0], [2, (h0 + h1) / 2 - 0.2], [9, h1]]);
  for (let i = 1; i < 7; i++) { // buttresses down the crag
    const [x, z] = NAVE[i]!, out = Math.atan2(z - 20.5, x - 36), c = Math.cos(out), s = Math.sin(out);
    for (const [deep, wide, y0, y1] of [[1.7, 0.95, -3.4, 0.9], [1.15, 0.85, 0.9, 2.5], [0.75, 0.75, 2.5, 3.7]] as const) { rough.push(box(deep, y1 - y0, wide).translate(deep / 2, (y0 + y1) / 2, 0).rotateY(-out).translate(x, 0, z)); dressed.push(box(0.5, 0.14, wide + 0.12).rotateZ(-0.6).translate(deep - 0.05, y1 + 0.06, 0).rotateY(-out).translate(x, 0, z)); }
    dressed.push(box(0.7, 0.3, 0.7).rotateY(-out + 0.2).translate(x + c * 0.1, 4.1 + hash(i, 2) * 0.4, z + s * 0.1));
  }
  // half-shafts on the tall walls, pillars, and the ribs of the one bay whose vault has not come down
  const shaft = (x: number, z: number, y: number, top: number, r: number, whole = true) => {
    const s = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const t = i / 48 * PI * 2, q = r * (0.86 + 0.16 * Math.abs(Math.cos(t * 2)) ** 3); s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * q, Math.sin(t) * q); }
    for (let h = y + 0.4, k = 0; h < top - 0.02; k++) { const d = Math.min(top - h, 0.62 + hash(k, x) * 0.2); dressed.push(new THREE.ExtrudeGeometry(s, { depth: d - 0.02, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).rotateX(-PI / 2).rotateY((hash(k, z) - 0.5) * 0.05).translate(x + (hash(k, x + z) - 0.5) * 0.03, h, z)); h += d; }
    for (const [a, b, h0, d] of [[1.5, 1.62, 0, 0.2], [1.2, 1.42, 0.2, 0.2]] as const) dressed.push(new THREE.CylinderGeometry(r * a, r * b, d, 8).rotateY(PI / 8).translate(x, y + h0 + d / 2, z));
    if (whole) for (const [a, b, h0, d] of [[1.45, 1, 0, 0.32], [1.65, 1.55, 0.32, 0.16]] as const) dressed.push(new THREE.CylinderGeometry(r * a, r * b, d, 8).rotateY(PI / 8).translate(x, top + h0 + d / 2, z));
    else dressed.push(new THREE.CylinderGeometry(r * 0.5, r * 0.95, 0.4, 7).rotateZ(0.35).translate(x + 0.08, top + 0.08, z));
  };
  shaft(32.5, 17.5, 2, 6.1, 0.34); shaft(36.5, 17.5, 2, 5.7, 0.34); shaft(36.5, 22.5, 2, 4.9, 0.34, false); shaft(32.5, 22.5, 2, 3.3, 0.34, false);
  for (const [x, z] of [[32.5, 14], [29, 17.5], [29, 23], [29, 14]] as const) shaft(x, z, floor, 6.1, 0.2);
  for (const [x, z, t, y] of [[31.3, 23.4, 0.5, 2.3], [32.5, 23.75, 2.2, 2.28], [31.6, 16.7, 1.3, 2.3]] as const) dressed.push(new THREE.CylinderGeometry(0.33, 0.33, 0.7, 14).rotateZ(PI / 2).rotateY(t).translate(x, y, z)); // drums of the fallen one
  const rib = (a: XZ, b: XZ, y0: number, y1: number, rise: number, from = 0, to = 1, thick = 0.13) => { const pts = Array.from({ length: 15 }, (_, i) => { const t = mix(from, to, i / 14); return new THREE.Vector3(mix(a[0], b[0], t), mix(y0, y1, t) + rise * Math.sin(PI * t) ** 0.8, mix(a[1], b[1], t)); }); dressed.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, thick, 6)); };
  rib([29, 17.5], [32.5, 17.5], 6.4, 6.4, 1.5); rib([32.5, 14], [32.5, 17.5], 6.4, 6.4, 1.5); rib([29, 14], [32.5, 17.5], 6.4, 6.4, 1.9); rib([29, 17.5], [32.5, 14], 6.4, 6.4, 1.9);
  rib([32.5, 17.5], [36.5, 17.5], 6.4, 6, 1.6, 0, 0.42, 0.15); rib([32.5, 17.5], [36.5, 17.5], 6.4, 6, 1.6, 0.74, 1, 0.15); rib([29, 23], [32.5, 22.5], 6.4, 6.4, 1.5, 0, 0.34); rib([36.5, 17.5], [36.5, 22.5], 6, 6, 1.6, 0, 0.3, 0.15);
  dressed.push(new THREE.IcosahedronGeometry(0.26, 0).translate(30.75, 8.3, 15.75));

  // the Farrows lie under their own floor
  const graves: THREE.BufferGeometry[] = [];
  for (const [x, z, t] of [[30.6, 18, 0], [34.5, 17.7, 0.02], [34.5, 22.3, -0.02], [30.6, 21.95, 0.03], [34.5, 15, 0], [37.5, 15, 0.04], [34.5, 26, -0.03], [38.2, 25.95, 0.03], [39.6, 15, 0]] as const) {
    const y = L.height(Math.floor(x), Math.floor(z)) + 0.01, lie = (g: THREE.BufferGeometry, a: number, b: number, h: number) => graves.push(g.translate(a, h, b).rotateY(t).translate(x, y, z));
    lie(box(0.96, 0.05, 1.84), 0, 0, 0.02); for (const q of [-1, 1]) { lie(box(0.07, 0.03, 1.8), q * 0.43, 0, 0.055); lie(box(0.8, 0.03, 0.07), 0, q * 0.86, 0.055); }
    lie(box(0.09, 0.03, 1.2), 0, 0.08, 0.055); lie(box(0.56, 0.03, 0.09), 0, -0.26, 0.055); lie(new THREE.TorusGeometry(0.17, 0.028, 5, 20).rotateX(PI / 2).scale(1, 0.6, 1), 0, -0.26, 0.05);
  }

  // the bridge: one arch of dressed stone between two piers, a parapet broken through where they were caught, and a cobbled roadway
  const side = new THREE.Shape(), X0 = 7.8, X1 = 13.2; side.moveTo(25.4, deck(26) - 0.14); for (let z = 26; z <= 38; z += 0.5) side.lineTo(z, deck(z) - 0.14); side.lineTo(38.6, deck(38) - 0.14); side.lineTo(38.6, -1.5); side.lineTo(25.4, -1.5);
  const arch = new THREE.Path(); arch.absellipse(31.5, -0.7, 3.3, 3.7, 0, PI, false); side.holes.push(arch);
  rough.push(new THREE.ExtrudeGeometry(side, { depth: X1 - X0, bevelEnabled: false, curveSegments: 40 }).rotateY(-PI / 2).translate(X1, 0, 0));
  for (let i = 0; i <= 22; i++) for (const x of [X0 - 0.04, X1 + 0.04]) { const a = PI * i / 22; dressed.push(box(0.2, 0.62 + (i % 2) * 0.12, 0.45 - 0.03 * hash(i, x)).rotateX(Math.atan2(Math.cos(a) * 3.7, Math.sin(a) * 3.3)).translate(x, -0.7 + Math.sin(a) * 4, 31.5 + Math.cos(a) * 3.6)); }
  for (const x of [X0, X1]) for (let z = 26; z < 38.4; z += 0.8) dressed.push(box(0.26, 0.16, 0.78).translate(x, deck(z + 0.4) - 0.14, z + 0.4)); // a string course under the parapet
  for (const [x, out] of [[X0, -1], [X1, 1]] as const) for (const z of [27.2, 35.8]) { // cutwaters, up to the deck
    const s = new THREE.Shape(); s.moveTo(-0.95, 0); s.lineTo(0, 1.25); s.lineTo(0.95, 0); rough.push(new THREE.ExtrudeGeometry(s, { depth: 4.1, bevelEnabled: false }).rotateX(-PI / 2).rotateY(out > 0 ? -PI / 2 : PI / 2).translate(x, -1.4, z));
    dressed.push(new THREE.ConeGeometry(1.15, 0.75, 4).rotateY(PI / 4).scale(1, 1, 0.85).translate(x + out * 0.2, 3.05, z));
  }
  for (const [x, gaps] of [[X0 + 0.12, [[33.6, 34.5]]], [X1 - 0.12, [[29.5, 33.2]]]] as const) {
    const lengths: XZ[] = []; let from = 26; for (const [a, b] of gaps) { lengths.push([from, a]); from = b; } lengths.push([from, 38.5]);
    for (const [a, b] of lengths) { const n = b - a; wall([x, a], [x, b], 3.2, a > 26 ? [[0, 3.75], [0.8, 4.75], [n, 4.6]] : [[0, 4.5], [n * 0.5, 4.9], [n - 0.9, 4.8], [n, 3.7]], [], 0.36, 0); }
    for (const z of [26.4, 38.3]) { dressed.push(box(0.8, 1.9, 0.8).translate(x, 4.1, z), box(1, 0.16, 1).translate(x, 5.1, z), box(0.62, 0.1, 0.62).translate(x, 5.2, z)); }
  }
  const road = new THREE.PlaneGeometry(5, 12.8, 10, 40).rotateX(-PI / 2).translate(10.5, 0, 32), rp = road.getAttribute('position'), ruv = road.getAttribute('uv');
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i); rp.setY(i, deck(z) + 0.012 - 0.05 * Math.exp(-(((Math.abs(x - 10.5) - 0.8) / 0.25) ** 2)) + (noise(x * 2, z * 2) - 0.5) * 0.03); ruv.setXY(i, x * 0.42, z * 0.42); } // two ruts
  road.computeVertexNormals();
  add(road, stone('flags', 0xe8ddcc, { cells: grid, moss: 0.22 }), 'roadway').castShadow = false;

  add(join(rough), stone('rubble', 0xf2e6d2, { sides: 0.42, melt: true, moss: 0.6 }), 'walls'); add(join(dressed), stone('rock', 0xfff0dc, { sides: 0.5, melt: true, moss: 0.5 }), 'dressed');
  add(join(panes), living(own(new THREE.MeshStandardMaterial({ color: 0x5a0d0a, emissive: 0xc23a1a, emissiveIntensity: 0.55, roughness: 0.2, transparent: true, opacity: 0.82, side: THREE.DoubleSide })), { paint: true, melt: true }), 'glass').castShadow = false;

  // the chapel's paving, up to its walls, and a riser where it steps up
  const pos: number[] = [], idx: number[] = [], risers: THREE.BufferGeometry[] = [];
  for (let y = 13; y < 28; y++) for (let x = 28; x < 46; x++) {
    if (!L.paved(x, y) && !inNave(x + 0.5, y + 0.5) && ![0, 1].some((a) => [0, 1].some((b) => inNave(x + a, y + b)))) continue;
    const h = L.height(x, y) + 0.01, n = L.paved(x, y) ? 1 : 4;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const px = x + i / n, pz = y + j / n, q = 1 / n; if (n > 1 && !inNave(px + q / 2, pz + q / 2)) continue; const k = pos.length / 3; pos.push(px, h, pz, px + q, h, pz, px, h, pz + q, px + q, h, pz + q); idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    if (L.hall(x, y)) for (const [dx, dy] of [[0, -1], [-1, 0], [0, 1], [1, 0]] as const) { // a tread's nose stands a little over the riser under it
      const up = L.hall(x + dx, y + dy) && L.room(x + dx, y + dy) ? L.height(x + dx, y + dy) - h + 0.01 : 0; if (up < 0.2) continue;
      for (const [deep, tall, top] of [[0.12, up - 0.08, up - 0.08], [0.26, 0.09, up + 0.012]] as const) for (let k = 0; k < 2; k++) risers.push(box(dx ? deep : 0.49, tall, dx ? 0.49 : deep).translate(x + 0.5 + dx * (0.5 - deep / 2 + 0.06) + (dx ? 0 : k * 0.5 - 0.25), h + top - tall / 2 - 0.01, y + 0.5 + dy * (0.5 - deep / 2 + 0.06) + (dx ? k * 0.5 - 0.25 : 0)));
    }
  }
  const paving = new THREE.BufferGeometry(); paving.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); paving.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [pos[i]! * 0.36, pos[i + 2]! * 0.36]), 2)); paving.setIndex(idx); paving.computeVertexNormals();
  add(paving, stone('flags', 0xf4e8d6, { cells: grid, moss: 0.2 }), 'paving').castShadow = false; add(join(graves), stone('rock', 0x8d8a86, { sides: 0.9, moss: 0.3 }), 'graves'); add(join(risers), stone('rock', 0xf0e2cc, { sides: 0.6 }), 'risers');
  const cloth = new THREE.PlaneGeometry(13.2, 1.7, 264, 6).rotateX(-PI / 2).translate(36, 0, 20), cp = cloth.getAttribute('position'), cu = cloth.getAttribute('uv');
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i), z = cp.getZ(i); cp.setY(i, Math.max(L.height(Math.floor(x - 0.02), 19), L.height(Math.floor(x + 0.06), 19)) + 0.075 + Math.max(0, noise(x * 1.1, z * 1.7) - 0.62) * 0.13); cu.setX(i, x / 9); }
  cloth.computeVertexNormals();
  const wool = weave(); owned.push(wool);
  add(cloth, living(own(new THREE.MeshStandardMaterial({ map: wool, alphaTest: 0.5, roughness: 1, side: THREE.DoubleSide })), { paint: true }), 'carpet').castShadow = false;
  // her colours on the old walls, and a crown of candles under the vault that still stands
  const flag = (x: number, z: number, top: number, long: number, turn: number, wide = 0.95) => { const g = new THREE.PlaneGeometry(wide, long, 6, 14), p = g.getAttribute('position'), u = g.getAttribute('uv'); for (let i = 0; i < p.count; i++) { const v = u.getY(i), q = u.getX(i); p.setZ(i, 0.07 + Math.sin(q * 9 + x) * 0.045 * (1.1 - v) + (1 - v) * 0.05); u.setXY(i, v * long / 9 + x, q); } g.computeVertexNormals(); return g.rotateY(turn).translate(x, top - long / 2, z); };
  add(join([flag(28.95, 18.35, 6.5, 3.1, PI / 2), flag(28.95, 21.65, 6.5, 3.1, PI / 2), flag(31.6, 13.95, 6.9, 3.3, 0, 0.8), flag(34.2, 13.95, 5.2, 2.1, 0), flag(38.4, 13.95, 4.7, 1.7, 0)]), living(own(new THREE.MeshStandardMaterial({ map: wool, alphaTest: 0.5, roughness: 1, side: THREE.DoubleSide })), { paint: true, melt: true }), 'flags');
  const iron: THREE.BufferGeometry[] = [new THREE.TorusGeometry(0.72, 0.035, 6, 32).rotateX(PI / 2).translate(30.75, 5.5, 15.75), new THREE.TorusGeometry(0.4, 0.028, 6, 24).rotateX(PI / 2).translate(30.75, 5.85, 15.75), new THREE.CylinderGeometry(0.018, 0.018, 2.4, 5).translate(30.75, 7.1, 15.75)], wax: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 10; i++) { const t = i / 10 * PI * 2, x = 30.75 + Math.cos(t) * 0.72, z = 15.75 + Math.sin(t) * 0.72, h = 0.12 + hash(i, 4) * 0.14; iron.push(new THREE.CylinderGeometry(0.06, 0.04, 0.05, 7).translate(x, 5.54, z), new THREE.CylinderGeometry(0.012, 0.012, 1, 4).rotateX(-0.72 * Math.sin(t)).rotateZ(0.72 * Math.cos(t)).translate(30.75 + Math.cos(t) * 0.36, 5.9, 15.75 + Math.sin(t) * 0.36)); wax.push(new THREE.ConeGeometry(0.03, 0.13, 6).translate(x, 5.62 + h, z)); }
  add(join(iron), living(own(new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.6, metalness: 0.7 })), { paint: true, melt: true }), 'crown'); add(join(wax), living(own(new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffb45a, emissiveIntensity: 3 })), { paint: true, melt: true }), 'flames').castShadow = false;

  // two planks over the chasm
  const boards: THREE.BufferGeometry[] = [];
  for (const z of [35.5, 36.5]) for (let k = 0; k < 4; k++) boards.push(new THREE.BoxGeometry(3.9 + hash(z, k) * 0.3, 0.1, 0.23).rotateY((hash(k, z) - 0.5) * 0.05).translate(40.5, 2.02 + hash(k * 3, z) * 0.03, z - 0.37 + k * 0.25));
  add(join(boards), stone('planks', 0xffffff, { sides: 0.5 }), 'planks');

  // the river, on under the hill, and what it comes to there
  const xs: number[] = []; for (let x = -90; x < 28.5; x += x < -8 ? 2.5 : 0.35) xs.push(x); xs.push(28.6);
  const water = own(brookMaterial(0.93, 0.7)); water.color.set(0x24443f); water.roughness = 0.2;
  add(sheet(xs, range(25, 39, 0.3), RIVER, land, false, STONES), water, 'river').castShadow = false;
  add(sheet(range(35, 46, 0.25), range(27.8, 84, 0.3), POOL, land, true), water, 'pool').castShadow = false;
  let seed = 7;
  const fall = buildCascade({ lip: new THREE.Vector3(38.95, 0.1, 31.6), dir: new THREE.Vector3(1, 0, 0), width: 2.5, drop: 0.1 - POOL, reach: 0.8, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647, bare: true }, quality, 0.75, sun);
  owned.push(fall); group.add(fall.group); fall.group.traverse((o) => { o.frustumCulled = false; });

  const lamps = [
    ...[[39, 14.4], [38, 26.5], [33, 26.5], [31, 14.4]].map(([x, z]) => lamp(x!, land.stand(x!, z!) + 1.6, z!, 0xffb060, 9, 7)),
    lamp(30.75, 5.4, 15.75, 0xffb060, 16, 9), lamp(8.9, 6.4, 26.4, 0xffb060, 7, 7), lamp(12.1, 6.4, 26.4, 0xffb060, 7, 7), lamp(40.5, -1, 31, 0x5fd0c4, 22, 10), lamp(40.5, -1.6, 37.6, 0x5fd0c4, 8, 7),
  ];
  return { group, lamps, update: (t) => fall.update(t), dispose() { owned.forEach((o) => o.dispose()); lamps.forEach((l) => l.dispose()); } };
}
const range = (a: number, b: number, step: number) => { const o: number[] = []; for (let v = a; v < b; v += step) o.push(v); o.push(b); return o; };
/** A level sheet of water; `uv.y` runs with the stream and `deep` is what lies under each point. */
function sheet(xs: readonly number[], zs: readonly number[], y: number, land: Land, north: boolean, rocks: typeof STONES = []) {
  const pos: number[] = [], uv: number[] = [], deep: number[] = [], idx: number[] = [], n = xs.length;
  for (const z of zs) for (const x of xs) { pos.push(x, y, z); uv.push(...(north ? [x, z] : [z, x])); deep.push(rocks.reduce((d, [a, b, r]) => Math.min(d, 0.015 + Math.max(0, Math.hypot(x - a, z - b) - r * 0.6) * 0.09), y - land.y(x, z))); }
  for (let r = 0; r + 1 < zs.length; r++) for (let c = 0; c + 1 < n; c++) { const a = r * n + c; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('deep', new THREE.Float32BufferAttribute(deep, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
