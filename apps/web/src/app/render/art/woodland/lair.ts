/**
 * De entre los restos (docs/art/restos): a gorge with a stone bridge over it, and a hill cut open over the hall, the cave and the
 * chasm under it. The land here is not a slope from level to level, so the map brings its own height field (Relief); what is
 * built on it are pieces of the masonry kit in the woodland's materials, which dim with what the party has not seen and give way
 * to whoever stands behind them.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameMap } from '@aoth/game-core';
import type { Prop, Quality } from '../contracts';
import { buildCascade } from '../cascade';
import { pavingMaterial } from '../masonry';
import type { Scene } from './dress';
import type { Put } from './kit';
import { smooth, type Land, type Layer, type Relief } from './land';
import { brookMaterial, living } from './living';

const PI = Math.PI, hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
const RIVER = 0.02, POOL = -3.15, BED = -3.9;
const bridge = (x: number, y: number) => x >= 8 && x <= 12 && y >= 26 && y <= 37;
const planks = (x: number, y: number) => x >= 39 && x <= 41 && (y === 35 || y === 36);
/** The roadway of the bridge, a little higher over the middle of its arch. */
const deck = (z: number) => 3.52 + 0.5 * Math.sin(PI * Math.max(0, Math.min(1, (z - 26) / 12)));
/** Middle of the river, from west to east. */
const RIVERBED = [31, 31, 31, 31, 31, 31, 31, 31, 31, 30, 30, 30, 29, 29, 29, 29, 29, 29, 29, 29, 29, 30, 30, 30, 31, 31, 31, 31, 31, 31];

/** What the letters of the map stand for on this land. */
function lie(map: GameMap) {
  const W = map.width, H = map.height, cx = (x: number) => Math.min(W - 1, Math.max(0, x)), cy = (y: number) => Math.min(H - 1, Math.max(0, y));
  const ch = (x: number, y: number) => map.char(cx(x), cy(y)), low = (x: number, y: number) => map.levelAt(cx(x), cy(y)) * 0.5, walk = (x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).walk;
  const hill = (x: number, y: number) => map.inBounds(x, y) && x >= 28 && ch(x, y) !== '&', hall = (x: number, y: number) => hill(x, y) && y >= 14 && y <= 26 && x < 44;
  /** A room under the hill, whatever stands in it. */
  const room = (x: number, y: number) => hill(x, y) && !'#w'.includes(ch(x, y)), inPlay = (x: number, y: number) => walk(x, y) || (map.inBounds(x, y) && ',PKYob'.includes(ch(x, y)) && map.areasOver(x, y).length > 0);
  /** The floor under a pillar or a heap of stone: that of the nearest cell somebody can stand on. */
  const beside = (x: number, y: number): number => { for (let k = 1; k < 4; k++) for (let b = -k; b <= k; b++) for (let a = -k; a <= k; a++) if (walk(x + a, y + b)) return low(x + a, y + b); return low(x, y); };
  /** How high the hill is left: low where it would stand between a room and an eye to the south-east of it. */
  const crest = (x: number, y: number) => {
    let top = 5.6 + 1.6 * Math.max(0, (12 - y) / 12);
    for (let k = 1; k < 9; k++) for (const [dx, dy] of [[0, -k], [-k, 0], [-k, -k], [-k, -Math.ceil(k / 2)], [-Math.ceil(k / 2), -k]] as const) if (room(x + dx, y + dy)) top = Math.min(top, low(x + dx, y + dy) + 0.55 + (k - 1) * 0.5);
    return top;
  };
  const measure = (x: number, y: number) => {
    const c = ch(x, y);
    if (bridge(x, y)) return y >= 29 && y <= 33 ? -0.9 : y > 27 && y < 36 ? 0.5 : 2.6;
    if (planks(x, y)) return BED;
    if (c === 'w') return low(x, y) - 0.9;
    if (inPlay(x, y)) return walk(x, y) ? low(x, y) : beside(x, y);
    if (hill(x, y) && c === '#') return crest(x, y);
    if (c === 'o') { const r = RIVERBED[Math.max(0, Math.min(RIVERBED.length - 1, x))]!; return 0.15 + Math.min(Math.abs(y - r), Math.abs(y - r - 2)) * 0.72; }
    return low(x, y);
  };
  const inner = Float32Array.from({ length: W * H }, (_, i) => measure(i % W, Math.floor(i / W)));
  const height = (x: number, y: number) => map.inBounds(x, y) ? inner[y * W + x]! : measure(x, y);
  /** Whether a room lies within so many cells. */
  const shell = (x: number, y: number, d: number) => { for (let b = -d; b <= d; b++) for (let a = -d; a <= d; a++) if (room(x + a, y + b) || (hill(x + a, y + b) && ch(x + a, y + b) === 'w')) return true; return false; };
  return { ch, low, walk, hill, hall, room, inPlay, height, shell };
}

export function wreckRelief(map: GameMap): Relief {
  const L = lie(map), sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const built = (x: number, y: number) => L.hall(x, y) || (L.hill(x, y) && L.ch(x, y) === '#' && sides.some(([a, b]) => L.hall(x + a, y + b)));
  const y = (px: number, pz: number) => {
    const cx = Math.floor(px), cz = Math.floor(pz);
    if (built(cx, cz)) return L.height(cx, cz) - (L.room(cx, cz) ? 0.2 : 0); // the paving lies over it
    const fx = px - 0.5, fz = pz - 0.5, i = Math.floor(fx), j = Math.floor(fz), a = L.height(i, j), b = L.height(i + 1, j), c = L.height(i, j + 1), d = L.height(i + 1, j + 1), fall = Math.max(a, b, c, d) - Math.min(a, b, c, d);
    // a slope somebody climbs is a slope; a bank or a rock face is steep, and keeps off the cells at its foot
    const k = 0.18 * smooth(0.6, 1.6, fall), P = (x: number, y: number) => L.inPlay(x, y) && !bridge(x, y);
    const s = (t: number, here: boolean, there: boolean) => { const lean = fall > 1 ? (+here - +there) * 0.3 : 0; return smooth(k + Math.max(0, lean), 1 - k + Math.min(0, lean), t); };
    const p = P(i, j), q = P(i + 1, j), r = P(i, j + 1), w = P(i + 1, j + 1), u = s(fx - i, p, q), n = s(fx - i, r, w), m = fx - i, v = s(fz - j, p, r) * (1 - m) + s(fz - j, q, w) * m;
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - n) + d * n) * v + (noise(px * 2.1 + 9, pz * 2.1) - 0.5) * (L.inPlay(cx, cz) ? 0.15 : 0.9) * Math.min(1, fall / 2.2);
  };
  const gorge = (x: number, z: number) => x < 29 && z > 26.5 && z < 39;
  return {
    y,
    stand(x, z) {
      const cx = Math.floor(x), cz = Math.floor(z);
      if (bridge(cx, cz)) return deck(z);
      if (planks(cx, cz)) return 2.08;
      return L.hall(cx, cz) && L.room(cx, cz) ? L.height(cx, cz) : null;
    },
    wild: (x, z) => {
      const cx = Math.min(map.width - 1, Math.max(0, Math.floor(x))), cz = Math.min(map.height - 1, Math.max(0, Math.floor(z)));
      if (L.room(cx, cz) || L.ch(cx, cz) === 'w' || bridge(cx, cz)) return 0;
      return gorge(x, z) ? smooth(5.5, 8.5, Math.abs(z - 32.4)) : 1;
    },
    layer(x, z): Layer | undefined {
      const c = L.ch(x, z), k = hash(x * 1.7, z * 2.3);
      if (L.walk(x, z) && x < 28) return k > 0.62 && map.areasOver(x, z).some((a) => a.startsWith('emboscada')) ? 'grass' : undefined;
      if (L.room(x, z)) return k < 0.2 ? 'mud_wet' : k < 0.34 ? 'pebbles' : 'rock';
      if (c === 'w') return 'pebbles';
      if (c === 'o') return noise(x * 0.5, z * 0.5) > 0.62 ? 'moss' : 'rock';
      if (c === '#') return L.height(x, z) > 4.2 || (noise(x * 0.7, z * 0.7) > 0.4 && !L.shell(x, z, 2)) ? (['moss', 'leaf_litter', 'grass'] as const)[Math.floor(k * 3)]! : 'rock';
      return (['leaf_litter', 'leaf_litter', 'grass', 'moss'] as const)[Math.floor(noise(x * 0.4, z * 0.4) * 3.99)]!;
    },
  };
}

/** The pieces of the masonry kit this land is built with. */
export const WORKS = ['pillar_whole', 'pillar_cracked', 'pillar_fallen', 'rubble_heap', 'brazier', 'portal_2', 'wall_a', 'wall_b', 'wall_c', 'wall_d', 'parapet_a', 'parapet_b', 'candelabrum', 'standard', 'cave_a', 'cave_b', 'cave_c', 'cave_d', 'dripstone', 'flotsam', 'ossuary', 'bay_window', 'bay_saint'].map((n) => `mason_${n}`).concat('raven_throne');

/** Early autumn: a green tree beside a gold one. */
const LEAF = [0xffffff, 0xf0f4d0, 0xffc878, 0xffb068, 0xff9a54];
const put = (p: string, x: number, z: number, more: Partial<Put> = {}): Put => ({ p, x, z, ...more });
/** Walls where a room meets the rock, and the bridge's parapets. */
export function lairPuts(map: GameMap): Put[] {
  const L = lie(map), out: Put[] = [], some = <T,>(a: readonly T[], x: number, y: number) => a[Math.floor(hash(x + 0.3, y + 0.7) * a.length)]!;
  for (let y = 0; y < map.height; y++) for (let x = 28; x < map.width; x++) {
    const water = L.ch(x, y) === 'w';
    if ((!L.room(x, y) && !water) || 'GD'.includes(L.ch(x, y))) continue;
    const hall = L.hall(x, y), floor = water ? 2 : L.height(x, y);
    for (const [dx, dy] of [[0, -1], [-1, 0], [0, 1], [1, 0]] as const) {
      const yaw = Math.atan2(-dx, -dy);
      if (!map.inBounds(x + dx, y + dy) || L.ch(x + dx, y + dy) !== '#') continue;
      const h = Math.max(0.35, L.height(x + dx, y + dy) - floor), bay = hall && dy === -1 && x % 4 === 1 && h > 3;
      out.push(put(`mason_${bay ? some(['bay_window', 'bay_saint'], x, y) : hall ? some(['wall_a', 'wall_b', 'wall_c', 'wall_d'], x, y) : some(['cave_a', 'cave_b', 'cave_c', 'cave_d'], x, y)}`, x + 0.5 + dx * 0.5, y + 0.5 + dy * 0.5, { on: floor - 0.05, yaw, tall: bay ? 1 : h / (hall ? 3.05 : 3.25) }));
    }
  }
  for (let y = 0; y < map.height; y++) for (let x = 28; x < map.width; x++) { // brush over the hill, never high enough to hide what is under it
    if (!L.hill(x, y) || L.ch(x, y) !== '#' || L.shell(x, y, 1)) continue;
    const k = hash(x * 3.1, y * 1.7), at = { yaw: k * 40, s: 0.75 + k * 0.6 }; if (k > 0.72) continue;
    out.push(put(some(k < 0.12 ? ['boulder_a', 'boulder_c', 'slab_a'] : ['bush_bramble', 'fern_a', 'fern_b', 'grass_c', 'weeds_b', 'bush_hazel_a'], x, y), x + 0.2 + hash(y, x) * 0.6, y + 0.2 + hash(x, y * 7) * 0.6, k < 0.12 ? { ...at, y: -0.2 } : { ...at, tint: LEAF[Math.floor(k * 97) % LEAF.length] }));
  }
  for (let z = 26; z < 38; z++) for (const [x, yaw, gap] of [[8, -PI / 2, []], [13, PI / 2, [30, 31, 32]]] as const) // broken through where they were caught
    if (!(gap as readonly number[]).includes(z)) out.push(put(`mason_parapet_${z % 2 ? 'a' : 'b'}`, x + (yaw < 0 ? 0.4 : -0.4), z + 0.5, { on: deck(z + 0.5) - 0.06, yaw }));
  return out;
}

export const wreck: Scene = {
  lines: {
    // the cart road up from the south, over the bridge, through the glade to the crossroads and away west
    road: [[10.5, 74], [10.8, 52], [10.5, 42], [10.5, 34], [10.4, 26], [10.6, 22.6], [10.9, 18], [9.6, 15], [8.6, 12.8], [5, 12], [0, 12.4], [-9, 12], [-26, 9]],
    paths: [[[10, 12], [11, 9.6], [9.6, 7], [11.4, 5.4], [14.4, 4.8], [16.6, 2.6], [17, 0.4]], [[10, 12.2], [14, 12.6], [18, 13.4]], [[11, 21], [15, 20.4], [20, 20], [27.6, 20]]],
    brook: [],
  },
  relief: wreckRelief, works: WORKS, woods: true, tints: LEAF,
  taken: [[28, 0, 48, 39], [6, 19, 8, 20], [8, 26, 12, 37], [13, 21, 13, 21], [12, 18, 12, 18], [5, 23, 5, 23], [11, 24, 11, 24]],
  puts: [
    // what is left of the carriage: over on its side, and its load from the bridge's end to the glade
    put('wagon_covered', 7.5, 20.2, { y: 1, s: 1.55, yaw: 0.22, lean: [1.42, 0] }), put('wheel_broken', 9.7, 21.2, { s: 1.4, yaw: 0.6, lay: true }), put('wheel', 5.2, 23.4, { s: 1.4, yaw: 1.3, lay: true }), put('goods_a_looted', 11.6, 24.4, { yaw: 0.5, s: 1.1 }),
    put('crate_broken', 13.5, 21.4, { s: 1.2, yaw: 0.8 }), put('barrel_broken', 12.5, 18.4, { s: 1.1, yaw: 1.7, lay: true }), put('planks_scatter', 9.4, 23.6, { s: 1.4, yaw: 0.4, lay: true }), put('planks_scatter', 11.3, 21.4, { s: 1.2, yaw: 2.2, lay: true }),
    put('planks_scatter', 10.4, 27.6, { s: 1.3, yaw: 1.1, lay: true }), put('planks_scatter', 11.4, 30.5, { s: 1.2, yaw: 2.6, lay: true }), put('harness', 10.9, 28.9, { s: 1.4, yaw: 0.9, lay: true }), put('canvas_rag', 9.6, 19.2, { s: 1.5, yaw: 0.3, lay: true }), put('canvas_rag', 12.7, 22.7, { s: 1.2, yaw: 1.9, lay: true }),
    put('sack_open', 12.4, 25.2, { s: 1.2, yaw: 2.4, lay: true }), put('lantern_iron', 8.9, 23.2, { s: 1.2 }), put('blanket_heap', 8.4, 22.3, { yaw: 0.6, s: 0.9 }), put('spear_broken', 9.8, 33.4, { yaw: 0.7, lay: true }), put('shield_broken', 11, 35, { yaw: 1.4, lay: true }),
    put('arrows_volley', 9.6, 25, { s: 1.2, yaw: 0.4 }), put('arrows_volley', 14.4, 19.6, { s: 1.2, yaw: 1.6 }), put('arrows_volley', 7.2, 24, { s: 1.1, yaw: 2.7 }), put('goods_b_looted', 14.4, 24, { yaw: 1.2 }), put('banner_torn', 5.2, 21.6, { yaw: 0.5, s: 1.4 }), put('skull_horse', 12.2, 29.4, { yaw: 1.9, lay: true }),
    // the way in: roots round the gate, and the first sign of who lives there
    put('root_arch', 27.7, 20, { yaw: PI / 2, s: 1.25 }), put('skull_beast', 26.4, 18.7, { yaw: -1.2 }), put('bone_scatter', 25.6, 21.4, { yaw: 0.8, lay: true }), put('claw_post', 24.6, 22.4, { yaw: 0.4 }), put('campfire', 25.7, 18.3, { s: 0.7 }),
    // the hall
    put('mason_portal_2', 28.5, 20, { on: 2.5, yaw: -PI / 2 }), put('mason_portal_2', 36, 13.5, { on: 2.5 }), put('mason_portal_2', 36, 27.5, { on: 2.5, yaw: PI, tall: 0.8 }),
    put('mason_pillar_whole', 36.5, 17.5), put('mason_pillar_whole', 36.5, 22.5), put('mason_pillar_cracked', 32.5, 17.5, { yaw: 1 }), put('mason_pillar_fallen', 32.5, 22.5, { yaw: 2 }),
    put('mason_rubble_heap', 31.5, 23.5, { yaw: 1.1, s: 1.1 }), put('mason_rubble_heap', 32.5, 23.6, { yaw: 2.4 }), put('mason_rubble_heap', 31.4, 16.5, { yaw: 0.4, s: 1.1 }), put('mason_rubble_heap', 30.4, 24.6, { yaw: 3.2, s: 0.7 }), put('mason_rubble_heap', 33.4, 21.3, { yaw: 4, s: 0.5 }), put('mason_rubble_heap', 30.6, 17.4, { yaw: 5, s: 0.5 }),
    put('raven_throne', 43.4, 20, { yaw: -PI / 2, s: 1.89 }), put('mason_brazier', 41.5, 17.6, { yaw: 1 }), put('mason_brazier', 41.5, 22.4, { yaw: 2 }), put('mason_standard', 42.6, 18.4, { yaw: -PI / 2 }), put('mason_standard', 42.6, 21.6, { yaw: -PI / 2 }),
    put('mason_candelabrum', 38.5, 14.7), put('mason_candelabrum', 38.4, 25.7, { yaw: 1 }), put('mason_candelabrum', 30.2, 14.6, { yaw: 2 }), put('mason_candelabrum', 33.6, 26.3, { yaw: 3 }),
    // the cave of whatever eats what she leaves
    put('ribcage_large', 36, 6.6, { s: 3.7, yaw: 0.12 }), put('skull_beast', 40.6, 8.5, { s: 5.2, yaw: 2.1 }), put('bones_heap', 33.4, 6.5, { yaw: 1, s: 1.25 }), put('bones_heap', 38.4, 6.6, { yaw: 2, s: 1.25 }), put('bones_heap', 41, 4.2, { yaw: 3, s: 1.25 }), put('bone_scatter', 31, 9, { yaw: 1, s: 1.25, lay: true }), put('bone_scatter', 39.6, 10, { yaw: 2, s: 1.25, lay: true }), put('bone_scatter', 34.6, 3.4, { yaw: 3, s: 1.25, lay: true }), put('mason_ossuary', 31.2, 10.2, { yaw: 2.2 }), put('nest_hides', 37.6, 2.6, { yaw: 0.8 }),
    put('mason_dripstone', 31.5, 4.5, { yaw: 1, s: 1.25 }), put('mason_dripstone', 40.5, 4.5, { yaw: 2, s: 1.25 }), put('mason_dripstone', 29.6, 7.4, { yaw: 3, s: 0.9 }), put('campfire', 33.4, 8.8, { s: 0.8 }), put('campfire', 39.4, 3.4, { s: 0.8 }),
    // the chasm
    put('mason_dripstone', 32.5, 34.5, { yaw: 1.4, s: 1.25 }), put('mason_dripstone', 33.5, 35.5, { yaw: 2.4, s: 1.25 }), put('mason_dripstone', 43.5, 30.5, { yaw: 3.4, s: 1.25 }), put('mason_dripstone', 30.5, 30.3, { yaw: 4.4 }), put('mason_dripstone', 45.4, 37.3, { yaw: 5.4 }),
    put('bone_scatter', 33.2, 31.4, { yaw: 1, lay: true }), put('bone_scatter', 31, 36.4, { yaw: 2, lay: true }), put('bone_scatter', 35.5, 37, { yaw: 3, lay: true }), put('campfire', 34, 32.4, { s: 0.8 }), put('campfire', 45.6, 33.2, { s: 0.8 }),
    put('wheel_broken', 40.2, 33.8, { on: -3.08, s: 1.3 }), put('planks_scatter', 40.8, 30.4, { on: -3.05, s: 1.5, yaw: 1 }), put('mason_flotsam', 40.5, 38, { on: POOL, yaw: 1 }),
  ],
  fires: [
    { x: 41.5, z: 17.6, y: 0.8, size: 0.75, smoke: 0.2, power: 2.6 }, { x: 41.5, z: 22.4, y: 0.8, size: 0.75, smoke: 0.2, power: 2.6 }, { x: 33.4, z: 8.8, y: 0.08, size: 0.8, smoke: 0.4, power: 2.8 }, { x: 39.4, z: 3.4, y: 0.08, size: 0.8, smoke: 0.4, power: 2.6 },
    { x: 34, z: 32.4, y: 0.08, size: 0.8, smoke: 0.4, power: 2.8 }, { x: 45.6, z: 33.2, y: 0.08, size: 0.7, smoke: 0.4, power: 2.2 }, { x: 25.7, z: 18.3, y: 0.06, size: 0.65, smoke: 0.5, power: 2 },
  ],
  sounds: [{ kind: 'wreck', x: 8, z: 21, reach: 14 }, { kind: 'brook', x: 4, z: 32, reach: 15 }, { kind: 'brook', x: 17, z: 31, reach: 15 }, { kind: 'brook', x: 40.5, z: 32, reach: 13 }, { kind: 'lair', x: 36, z: 6, reach: 14 }, { kind: 'fire', x: 41.5, z: 20, reach: 10 }, { kind: 'birds', x: 14, z: 6, reach: 22 }],
};

export interface Lair { group: THREE.Group; /** Light without a flame of its own: candles, and the water's. */ lamps: Prop[]; /** The waterfall runs. */ update(t: number): void; dispose(): void }
/** A light for the board's pool. */
function lamp(x: number, y: number, z: number, color: number, power: number, reach: number): Prop {
  const root = new THREE.Group(), l = new THREE.PointLight(color, power, reach, 1.7); root.position.set(x, y, z); l.visible = false; root.add(l);
  return { kind: 'brazier', root, lights: [l], update: () => undefined, setState: async () => undefined, setHighlight: () => undefined, dispose: () => root.removeFromParent() };
}

/** How much of a paving's picture a cell takes. */
const PACE = 0.34;
const TONE: Record<string, number> = { ceremonial: 0xa79f94, flagstone: 0xd8ccb8, hewn: 0xcfb79c, karst: 0xffe6c8 };
/** What is made for this one place: the bridge, the hall's paving and carpet, the planks over the chasm and the water. */
export function buildLair(map: GameMap, land: Land, quality: Quality, grid: { value: number }, sun: THREE.Vector3): Lair {
  const L = lie(map), group = new THREE.Group(), owned: { dispose(): void }[] = []; group.name = 'lair';
  const add = (g: THREE.BufferGeometry, m: THREE.Material, name: string) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; o.raycast = () => {}; o.frustumCulled = false; owned.push(g); group.add(o); return o; }; // a dozen meshes, always drawn: met for the first time in play their pictures would freeze it
  const own = <T extends THREE.Material>(m: T) => { owned.push(m); return m; };
  /** A paving in its own tint; the chasm's is all but black in its picture. */
  const set = (kind: string, tint: number) => { const m = pavingMaterial(kind).clone(); m.color.set(tint); if (kind === 'karst') { m.color.multiplyScalar(1.7); m.roughnessMap = null; m.roughness = 0.85; } return own(m); };

  // the bridge: one arch of dressed stone, its voussoirs proud of it, and a cobbled roadway
  const side = new THREE.Shape(), X0 = 7.8, X1 = 13.2; side.moveTo(25.4, deck(26)); for (let z = 26; z <= 38; z += 0.5) side.lineTo(z, deck(z)); side.lineTo(38.6, deck(38)); side.lineTo(38.6, -1.5); side.lineTo(25.4, -1.5);
  const arch = new THREE.Path(); arch.absellipse(31.5, -0.7, 3.3, 3.7, 0, PI, false); side.holes.push(arch);
  const body = new THREE.ExtrudeGeometry(side, { depth: X1 - X0, bevelEnabled: false, curveSegments: 40 }); body.rotateY(-PI / 2); body.translate(X1, 0, 0);
  const ring: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= 22; i++) for (const x of [X0 - 0.04, X1 + 0.04]) { const a = PI * i / 22; ring.push(new THREE.BoxGeometry(0.16, 0.62, 0.45 - 0.03 * hash(i, x)).rotateX(Math.atan2(Math.cos(a) * 3.7, Math.sin(a) * 3.3)).translate(x, -0.7 + Math.sin(a) * 4, 31.5 + Math.cos(a) * 3.6)); }
  const ashlar = living(set('flagstone', 0xb3a894), { paint: true, sides: 0.3 }), voussoirs = mergeGeometries(ring)!; ring.forEach((g) => g.dispose());
  add(body, ashlar, 'bridge'); add(voussoirs, ashlar, 'voussoirs');
  const road = new THREE.PlaneGeometry(5, 12, 5, 24).rotateX(-PI / 2).translate(10.5, 0, 32), rp = road.getAttribute('position'), ruv = road.getAttribute('uv');
  for (let i = 0; i < rp.count; i++) { rp.setY(i, deck(rp.getZ(i)) + 0.012); ruv.setXY(i, rp.getX(i) * 0.36, rp.getZ(i) * 0.36); }
  road.computeVertexNormals();
  add(road, living(set('cobble', 0xe6dccb), { paint: true, cells: grid }), 'roadway').castShadow = false;

  // the hall's paving, a riser where it steps up, and the bare rock the caves are cut from, which rises and falls with the land
  const laid = new Map<string, { pos: number[]; uv: number[]; idx: number[] }>(), risers: THREE.BufferGeometry[] = [];
  const lay = (kind: string, x: number, y: number, n: number, high: (px: number, pz: number) => number) => {
    const o = laid.get(kind) ?? { pos: [], uv: [], idx: [] }, at = o.pos.length / 3; laid.set(kind, o);
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const px = x + i / n, pz = y + j / n; o.pos.push(px, high(Math.min(x + 0.999, px), Math.min(y + 0.999, pz)), pz); o.uv.push(px * PACE, pz * PACE); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = at + j * (n + 1) + i; o.idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  };
  for (let y = 0; y < map.height; y++) for (let x = 28; x < map.width; x++) {
    if (!L.room(x, y) || planks(x, y)) continue;
    const door = 'GD'.includes(L.ch(x, y)), h = L.height(x, y);
    if (!L.hall(x, y) && !door) { lay(y < 14 ? 'hewn' : 'karst', x, y, 5, (px, pz) => land.y(px, pz) + 0.03); continue; }
    lay(map.groundAt(x, y) === 'ceremonial' ? 'ceremonial' : 'flagstone', x, y, 1, () => h + 0.01);
    for (const [dx, dy] of [[0, -1], [-1, 0], [0, 1], [1, 0]] as const) { // a tread's nose stands a little over the riser under it
      const up = L.hall(x + dx, y + dy) && L.room(x + dx, y + dy) ? L.height(x + dx, y + dy) - h : 0; if (up < 0.2) continue;
      for (const [deep, tall, top] of [[0.12, up - 0.08, up - 0.08], [0.2, 0.085, up + 0.006]] as const) risers.push(new THREE.BoxGeometry(dx ? deep : 1, tall, dx ? 1 : deep).translate(x + 0.5 + dx * (0.5 - deep / 2 + 0.06), h + top - tall / 2, y + 0.5 + dy * (0.5 - deep / 2 + 0.06)));
    }
  }
  for (const [kind, o] of laid) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2)); g.setIndex(o.idx); g.computeVertexNormals();
    add(g, living(set(kind, TONE[kind]!), { paint: true, cells: grid }), `floor-${kind}`).castShadow = false;
  }
  add(mergeGeometries(risers)!, living(set('flagstone', 0xb9ab94), { paint: true, sides: 0.34 }), 'risers'); risers.forEach((g) => g.dispose());
  const cloth = new THREE.PlaneGeometry(13.4, 1.5, 134, 1).rotateX(-PI / 2).translate(35.9, 0, 20), cp = cloth.getAttribute('position');
  for (let i = 0; i < cp.count; i++) { const x = cp.getX(i); cp.setY(i, Math.max(L.height(Math.floor(x - 0.02), 19), L.height(Math.floor(x + 0.06), 19)) + 0.075); }
  cloth.computeVertexNormals();
  add(cloth, living(own(new THREE.MeshStandardMaterial({ color: 0x560f0c, roughness: 1, side: THREE.DoubleSide })), { paint: true }), 'carpet').castShadow = false;
  // the vault itself is not drawn, but it keeps the sun out: only the west of the hall, where it fell in, sees the sky
  const shade = own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  for (const [x0, z0, x1, z1, y] of [[35, 13, 60, 28, 7.4], [28, -6, 60, 13, 7.4], [28, 28, 60, 50, 7.4]] as const) add(new THREE.BoxGeometry(x1 - x0, 0.2, z1 - z0).translate((x0 + x1) / 2, y, (z0 + z1) / 2), shade, 'vault').receiveShadow = false;

  // two planks over the chasm
  const boards: THREE.BufferGeometry[] = [];
  for (const z of [35.5, 36.5]) for (let k = 0; k < 4; k++) boards.push(new THREE.BoxGeometry(3.9 + hash(z, k) * 0.3, 0.1, 0.23).rotateY((hash(k, z) - 0.5) * 0.05).translate(40.5, 2.02 + hash(k * 3, z) * 0.03, z - 0.37 + k * 0.25));
  const grain = pavingWood(), wood = own(new THREE.MeshStandardMaterial({ map: grain, roughness: 0.85, color: 0xc9b8a2 }));
  owned.push(grain); add(mergeGeometries(boards)!, living(wood, { paint: true, sides: 0.5 }), 'planks'); boards.forEach((g) => g.dispose());

  // the river, on under the hill, and what it comes to there
  const xs: number[] = []; for (let x = -90; x < 28.5; x += x < -8 ? 2.5 : 0.35) xs.push(x); xs.push(28.6);
  const water = own(brookMaterial(0.93)); water.color.set(0x123a40); water.roughness = 0.2;
  add(sheet(xs, range(25, 39, 0.3), RIVER, land, false), water, 'river').castShadow = false;
  add(sheet(range(38.7, 42.4, 0.2), range(27.8, 39.8, 0.25), POOL, land, true), water, 'pool').castShadow = false;
  let seed = 7;
  const fall = buildCascade({ lip: new THREE.Vector3(38.95, 0.1, 31.6), dir: new THREE.Vector3(1, 0, 0), width: 1.7, drop: 0.1 - POOL, reach: 0.8, rand: () => (seed = (seed * 16807) % 2147483647) / 2147483647, bare: true }, quality, 0.75, sun);
  owned.push(fall); group.add(fall.group); fall.group.traverse((o) => { o.frustumCulled = false; });

  const lamps = [
    ...[[38.5, 14.9], [38.4, 25.5], [33.6, 26.1], [30.2, 14.9]].map(([x, z]) => lamp(x!, land.stand(x!, z!) + 1.6, z!, 0xffb060, 9, 7)),
    lamp(40.5, -1.4, 31, 0x5fd0c4, 14, 9), lamp(40.5, -1.6, 37.6, 0x5fd0c4, 8, 7),
  ];
  return { group, lamps, update: (t) => fall.update(t), dispose() { owned.forEach((o) => o.dispose()); lamps.forEach((l) => l.dispose()); } };
}
const range = (a: number, b: number, step: number) => { const o: number[] = []; for (let v = a; v < b; v += step) o.push(v); o.push(b); return o; };
const pavingWood = () => { const t = new THREE.TextureLoader().load('/assets/textures/castle/timber-color.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
/** A level sheet of water; `uv.y` runs with the stream and `deep` is what lies under each point. */
function sheet(xs: readonly number[], zs: readonly number[], y: number, land: Land, north: boolean) {
  const pos: number[] = [], uv: number[] = [], deep: number[] = [], idx: number[] = [], n = xs.length;
  for (const z of zs) for (const x of xs) { pos.push(x, y, z); uv.push(...(north ? [x, z] : [z, x])); deep.push(y - land.y(x, z)); }
  for (let r = 0; r + 1 < zs.length; r++) for (let c = 0; c + 1 < n; c++) { const a = r * n + c; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('deep', new THREE.Float32BufferAttribute(deep, 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
