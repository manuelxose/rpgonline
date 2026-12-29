/**
 * What stands where in the woodland maps. The set pieces of each map are placed by hand; every other blocked cell is dressed by
 * its letter, so nothing a figure cannot cross is ever invisible, and the forest goes on past the board. Pure data: no three.js scene.
 */
import type { GameMap } from '@aoth/game-core';
import type { SoundSource } from '../../../core/soundscape';
import VILLAGE from './caladen-1.json';
import BRIDGE from './caladen-2.json';
import type { Put } from './kit';
import { along, smooth, type Land, type Lines, type XZ } from './land';

/** Repeatable random numbers. */
export function dice(seed: number) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

interface Fire { x: number; z: number; y?: number; size: number; smoke?: number; power?: number; /** Lit once the raid counter reaches this. */ from?: number }
export interface Scene {
  lines: Lines;
  /** Cells the hand-placed pieces already fill: [x0, y0, x1, y1]. */
  taken: readonly (readonly [number, number, number, number])[];
  puts: Put[];
  fires: Fire[];
  sounds: SoundSource[];
  /** Its thickets are the edge of a forest: trees stand in them wherever they hide no play. */
  woods?: boolean;
  /** Cells where no tree may hide what stands behind. */
  low?: readonly (readonly [number, number, number, number])[];
  /** Village ground, on the board and past it: grass and what grows by itself, but neither bushes nor forest. */
  yards?: readonly (readonly [number, number, number, number])[];
  /** Where something modelled for the map stands: a blocked cell beside it needs no bush to say so. */
  stands?: readonly XZ[];
  /** Its water runs, and breaks on these stones: [x, z, radius] (living.ts). */
  stream?: readonly (readonly [number, number, number])[];
  /** A fall: its lip, which way it leaves it, how wide, how high and how far out it lands. */
  falls?: { lip: readonly [number, number, number]; dir: readonly [number, number]; width: number; drop: number; reach: number; channel: number };
}
const PI = Math.PI;
const arrow = (x: number, z: number, y = 0, yaw = 0, tip = 0.35): Put => ({ p: 'arrow', x, z, y, yaw, lean: [tip, 0.1] });


export const SCENES: Record<string, Scene> = {
  saradyn_escort: {
    lines: {
      road: [[38, 39], [33, 31.5], [29, 27.6], [25.4, 23], [21.4, 18.6], [18.2, 14.6], [17.1, 10.6], [16.4, 6.5], [15.4, 2.5], [14.6, -1], [16, -9], [13, -20]],
      paths: [[[17, 18.6], [13, 18.6], [9.6, 21], [5, 17.6], [4.5, 12], [5.5, 7]], [[16.4, 6.4], [11, 6.4], [7, 6]], [[16.4, 6.2], [21.5, 6.2], [25, 8]], [[19.6, 13], [22.4, 10.6], [25.4, 8.6]], [[27.4, 9], [29.4, 12.4], [29.8, 18], [28, 24.6]], [[23.6, 24.4], [18.6, 24.6], [12.4, 23.6]], [[14.6, 15.8], [12, 15.8], [10.6, 14.4], [10.4, 9.4]]],
      brook: [[22, -14], [19.6, -7], [20.5, 0.5], [20.5, 3.5], [21.5, 5.6], [21.5, 8.5], [22.4, 10], [22.5, 12.5], [23.5, 14], [23.5, 18], [22.5, 19.8], [21.4, 21.4], [20.4, 22.5], [19.4, 24], [18.4, 25.8], [17.5, 27.5], [17.5, 30], [15.5, 35], [17, 42], [14, 52]],
      hollows: [[3, 0, 6, 2], [8, 0, 10, 2]],
    },
    taken: [[2, 0, 11, 1], [3, 2, 6, 2], [8, 2, 10, 2], [15, 13, 16, 15], [18, 15, 19, 17], [17, 11, 19, 11], [20, 15, 20, 15], [13, 8, 16, 8], [6, 23, 8, 23], [10, 25, 11, 25], [26, 7, 26, 7], [28, 4, 29, 5], [23, 4, 24, 4], [30, 9, 30, 9], [24, 9, 24, 9], [27, 10, 27, 10], [13, 11, 13, 14], [3, 8, 3, 8], [11, 5, 11, 5]],
    puts: [
      // the caravan: one wagon run off the road under the crag, one sunk in the ruts on a broken axle, a handcart, and what they carried
      { p: 'wagon_covered', x: 16, z: 14, yaw: 0.28 }, { p: 'wagon_plank', x: 19, z: 16, yaw: PI - 0.3 }, { p: 'handcart', x: 19, z: 11.5, yaw: PI / 2 + 0.2 },
      { p: 'goods_a', x: 17.5, z: 11.5, yaw: 0.4, raid: [0, 2] }, { p: 'goods_a_looted', x: 17.5, z: 11.5, yaw: 0.4, raid: [2, 99] },
      { p: 'goods_b', x: 18.6, z: 17.6, yaw: 1.9, raid: [0, 4] }, { p: 'goods_b_looted', x: 18.6, z: 17.6, yaw: 1.9, raid: [4, 99] },
      { p: 'goods_c', x: 20.5, z: 15.5, yaw: -0.6, raid: [0, 6] }, { p: 'goods_c_looted', x: 20.5, z: 15.5, yaw: -0.6, raid: [6, 99] },
      { p: 'crate_broken', x: 16.4, z: 15.6, yaw: 0.9 }, { p: 'barrel', x: 15.5, z: 15.4, yaw: 0.3, s: 0.95 }, { p: 'sack', x: 16.9, z: 15.3, yaw: 2 },
      { p: 'wheel', x: 17.4, z: 16.3, yaw: 0.7, lay: true }, { p: 'wheel_broken', x: 20.6, z: 13.4, yaw: 2.2, lay: true }, { p: 'chest_saradyn', x: 14.6, z: 12.6, yaw: 0.8, raid: [0, 5] },
      { p: 'sack_open', x: 18.2, z: 13.4, yaw: 2.6, lay: true }, { p: 'canvas_rag', x: 14.6, z: 15.2, yaw: 1.2, lay: true }, { p: 'harness', x: 17.6, z: 18.4, yaw: 0.5, lay: true }, { p: 'planks_scatter', x: 18.1, z: 14.5, yaw: 1.1, lay: true },
      { p: 'rope_coil', x: 20.6, z: 17.2, yaw: 0.2, lay: true }, { p: 'banner_torn', x: 17.2, z: 12.4, yaw: 0.5 }, { p: 'lantern_iron', x: 17.9, z: 17.1, yaw: 0.4 }, { p: 'barrel_broken', x: 20.4, z: 11.9, yaw: 1.4, lay: true },
      { p: 'arrows_volley', x: 17.4, z: 15.2, yaw: 0.7 }, { p: 'arrows_volley', x: 19.4, z: 13.2, yaw: 2.1 }, { p: 'arrows_volley', x: 16.4, z: 17.6, yaw: 1.2 },
      // the way in: signs of the ambush before anyone says a word
      { p: 'shield_broken', x: 24.6, z: 24.3, yaw: 0.7, lay: true }, { p: 'spear_broken', x: 27.2, z: 24.2, yaw: 1.9, lay: true }, { p: 'arrows_volley', x: 26.2, z: 22.6, yaw: 2.6 }, { p: 'satchel', x: 23.9, z: 20.7, yaw: 0.4, lay: true }, { p: 'sword_dropped', x: 20.6, z: 20.3, yaw: 0.9, lay: true }, { p: 'log_a', x: 23.5, z: 22.5, yaw: 0.5, s: 0.8 },
      // the tree felled across the road, its stump and the axe
      { p: 'trunk_felled', x: 15, z: 8.5, yaw: 0.06 }, { p: 'stump_axe', x: 18.6, z: 7.5, yaw: 0.5 }, { p: 'log_b', x: 12.6, z: 8.2, yaw: 0.6 }, { p: 'stakes', x: 13.6, z: 10.4, yaw: 0.8, s: 0.8 },
      // the field: the fallen giant and what the escort dropped
      { p: 'trunk_great', x: 7.5, z: 23.5, yaw: 0.05, s: 0.8 }, { p: 'stump_a', x: 11.5, z: 25.5, yaw: 0.3 }, { p: 'boulder_c', x: 10.5, z: 25.4, yaw: 1.1 }, { p: 'stakes', x: 13.5, z: 20.6, yaw: 0.8 },
      { p: 'shield_round', x: 10.6, z: 22.3, yaw: 0.9, lay: true }, { p: 'shield_broken', x: 6.6, z: 20.4, yaw: 2.2, lay: true }, { p: 'spear_broken', x: 8.3, z: 21.3, yaw: 0.6, lay: true }, { p: 'sword_dropped', x: 12.6, z: 23.7, yaw: 2, lay: true },
      { p: 'arrows_volley', x: 9.3, z: 20.6, yaw: 0.2 }, { p: 'arrows_volley', x: 5.4, z: 22.4, yaw: 1.5 }, { p: 'arrows_volley', x: 13.4, z: 22.3, yaw: 2.5 }, { p: 'banner_torn', x: 4.4, z: 19.3, yaw: -0.4 },
      // where they made their stand: the standard down against the great trunk, stakes, a heap of shields, trampled mud
      { p: 'banner_torn', x: 7.9, z: 23.15, yaw: 0.35, s: 1.3, lean: [0.1, -0.3] }, { p: 'stakes', x: 6.5, z: 23.05, yaw: 0.15, s: 0.8 }, { p: 'shield_round', x: 7.3, z: 22.8, yaw: 0.4, lay: true, y: 0.03 }, { p: 'shield_broken', x: 7.75, z: 22.7, yaw: 1.7, lay: true }, { p: 'shield_round', x: 8.3, z: 22.75, yaw: 2.4, lay: true }, { p: 'spear_broken', x: 7.6, z: 22.2, yaw: 0.2, lay: true }, { p: 'barrel_broken', x: 8.95, z: 23.3, yaw: 0.8, s: 0.8 }, { p: 'arrows_volley', x: 7.2, z: 21.9, yaw: 0.9 }, { p: 'arrows_volley', x: 8.6, z: 22.2, yaw: 2.2 },
      { p: 'wheel_broken', x: 11.9, z: 21.2, yaw: 0.4, lay: true }, { p: 'planks_scatter', x: 10.4, z: 20.4, yaw: 2.3, lay: true }, { p: 'canvas_rag', x: 6.9, z: 21.8, yaw: 0.5, lay: true }, { p: 'spear_broken', x: 12.4, z: 19.4, yaw: 2.7, lay: true }, { p: 'spear_broken', x: 5.6, z: 20.9, yaw: 1.2, lay: true },
      { p: 'shield_round', x: 9.1, z: 19.4, yaw: 2.6, lay: true }, { p: 'sword_dropped', x: 9.5, z: 21.9, yaw: 0.3, lay: true }, { p: 'satchel', x: 12.9, z: 21.8, yaw: 1.1, lay: true }, { p: 'harness', x: 11.3, z: 22.7, yaw: 1.8, lay: true }, { p: 'arrows_volley', x: 11.4, z: 19.4, yaw: 1.1 }, { p: 'arrows_volley', x: 7.4, z: 20.3, yaw: 3.0 },
      arrow(10.45, 18.02, 1.05, 0.2, 1.4), arrow(10.65, 17.98, 1.3, -0.3, 1.5), arrow(10.5, 18.05, 0.7, 0.05, 1.35),
      // the lair: two mouths under one mass of strata, bones where they eat
      { p: 'den_mouth_a', x: 5, z: 1.15 }, { p: 'den_mouth_b', x: 9.5, z: 1.35, yaw: -0.08 },
      { p: 'cliff_a', x: 1.2, z: 4.6, yaw: PI / 2 }, { p: 'cliff_b', x: 1.1, z: 7.4, yaw: PI / 2 + 0.1, s: 0.95 }, { p: 'cliff_corner', x: 1.4, z: 2.2, yaw: PI / 4 }, { p: 'cliff_b', x: 12.3, z: 2.4, yaw: -PI / 2 + 0.35, s: 0.9 },
      { p: 'cliff_a', x: 7.4, z: -0.4 }, { p: 'cliff_c', x: 3.2, z: -1.1, s: 1.35, yaw: 0.1 }, { p: 'cliff_b', x: 7.6, z: -1.6, s: 1.5, yaw: -0.1 }, { p: 'cliff_a', x: 11.6, z: -0.6, s: 1.2, yaw: -0.3 },
      { p: 'root_arch', x: 7, z: 2.3, yaw: 0.1 }, { p: 'root_cluster_a', x: 2.4, z: 3.4, yaw: 1.2 }, { p: 'root_cluster_b', x: 11.2, z: 3.2, yaw: -0.6 }, { p: 'outcrop_b', x: 3.5, z: 8.5, yaw: 0.6, s: 0.7 },
      { p: 'bones_heap', x: 11.5, z: 5.5, yaw: 0.4 }, { p: 'ribcage_large', x: 5.4, z: 6.8, yaw: 1.1, lay: true }, { p: 'skull_beast', x: 6.6, z: 3.8, yaw: 0.6 }, { p: 'skull_horse', x: 9.2, z: 8.2, yaw: 2.1, lay: true }, { p: 'bone_scatter', x: 4.6, z: 5, yaw: 0.3, lay: true }, { p: 'bone_scatter', x: 8.7, z: 4.1, yaw: 1.9, lay: true }, { p: 'bone_scatter', x: 7.2, z: 9.1, yaw: 2.6, lay: true },
      { p: 'nest_hides', x: 2.6, z: 5.8, yaw: 0.8 }, { p: 'claw_post', x: 12.6, z: 6.2, yaw: 0.3 }, { p: 'claw_post', x: 6.5, z: 10.6, yaw: 1.4, s: 0.9 },
      // the crag: a broken rim over the wagons, rock under it
      { p: 'cliff_c', x: 13.9, z: 12.2, yaw: PI / 2 - 0.12, s: 0.62, y: -1.1 }, { p: 'cliff_a', x: 13.8, z: 14.3, yaw: PI / 2 + 0.2, s: 0.55, y: -1 }, { p: 'boulder_b', x: 13.4, z: 11.4, yaw: 0.4, s: 0.6 }, { p: 'boulder_d', x: 13.5, z: 12.5, yaw: 2.1, s: 0.55 }, { p: 'slab_a', x: 13.4, z: 13.5, yaw: 1.4, s: 0.6 }, { p: 'boulder_a', x: 13.5, z: 14.5, yaw: 0.9, s: 0.6 },
      { p: 'cliff_b', x: 12.7, z: 10.4, yaw: PI / 2 - 0.5, s: 0.6, y: -0.6 }, { p: 'cliff_a', x: 7.3, z: 11.4, yaw: -PI / 2 + 0.1, s: 0.6, y: -0.6 },
      // the camp: tents turned to the fire, a table of healers, a shrine of the candle
      { p: 'campfire', x: 26.5, z: 7.5 }, { p: 'tripod_pot', x: 26.5, z: 7.5, yaw: 0.5 }, { p: 'tent_a', x: 29.2, z: 4.8, yaw: 0.15 }, { p: 'tent_lean', x: 24, z: 4.6, yaw: 2 },
      { p: 'cot', x: 27.6, z: 5.3, yaw: 0.4 }, { p: 'bedroll', x: 24.6, z: 6.4, yaw: 0.9, lay: true }, { p: 'blanket_heap', x: 25.6, z: 5.3, yaw: 0.2 }, { p: 'healing_table', x: 30.5, z: 9.5, yaw: -0.9 }, { p: 'basin', x: 29.6, z: 9.9, yaw: 0.2 }, { p: 'stool', x: 29.7, z: 8.9, yaw: 0.5 },
      { p: 'medicine_chest', x: 30.75, z: 6.1, yaw: -0.8 }, { p: 'reliquary', x: 27.5, z: 10.5, yaw: PI - 0.2 }, { p: 'prayer_stakes', x: 27.65, z: 10.12, yaw: 0, s: 0.75 }, { p: 'firewood_stack', x: 24.5, z: 9.5, yaw: 0.3 }, { p: 'log_seat', x: 27.9, z: 8.2, yaw: 0.9 }, { p: 'crutch', x: 25.4, z: 6.9, yaw: 1.4, lay: true }, { p: 'canteens', x: 25.6, z: 8.4, yaw: 0.4 },
      { p: 'drying_rack', x: 31.4, z: 8, yaw: PI / 2 }, { p: 'satchel', x: 28.4, z: 6.5, yaw: 2.1, lay: true }, { p: 'lantern_iron', x: 30.4, z: 5.6, yaw: 0.7 },
    ],
    fires: [{ x: 26.5, z: 7.5, y: 0.08, size: 1, smoke: 1, power: 2.2 }, { x: 16.55, z: 15.75, y: 0.06, size: 0.6, smoke: 2, power: 1.25 }, { x: 8.75, z: 23.1, y: 0.05, size: 0.55, smoke: 2, power: 0.75 }, { x: 19.2, z: 15.8, y: 0.75, size: 0.9, smoke: 1.4, from: 5 }, { x: 20.4, z: 15.4, y: 0.15, size: 0.55, smoke: 1, from: 6 }],
    sounds: [{ kind: 'fire', x: 26.5, z: 7.5, reach: 13 }, { kind: 'camp', x: 27, z: 6, reach: 12 }, { kind: 'wreck', x: 17.5, z: 14, reach: 15 }, { kind: 'lair', x: 6, z: 3, reach: 19 }, { kind: 'brook', x: 21.5, z: 7, reach: 9 }, { kind: 'brook', x: 22.5, z: 18, reach: 10 }, { kind: 'brook', x: 18.5, z: 26, reach: 10 }, { kind: 'birds', x: 30, z: 17, reach: 24 }, { kind: 'birds', x: 6, z: 26, reach: 24 }],
  },
  // The village on fire (docs/art/cruce): the cart road down from the cottage, the green, the bare crag with its burnt crown, the lake.
  cruce_1: {
    lines: {
      road: [[-24, 47], [-12, 40], [-2, 33.5], [3.2, 30.6], [4.1, 27.5], [4, 24.5], [4.9, 21.6], [6, 19], [6, 15.5], [6, 12.4]],
      paths: [[[6.4, 20.6], [10, 20.8], [14, 19.6], [19, 19.4], [24, 20.4], [29, 21.4], [34, 21.6]], [[18.8, 19.4], [19, 17], [19.6, 14.6], [20.4, 13]], [[34.2, 21.4], [33.6, 17.4], [34, 14.6], [34, 12.4]], [[34.4, 22], [33.4, 25.4], [33.4, 28], [34.2, 30]], [[9, 3.4], [9, -0.6], [2, 0.6], [-7, 2.4]], [[9, -0.6], [17, -1.4]],
        // the square round its well, and the lanes behind the houses
        [[14.4, 21.2], [16, 22.8], [19, 22.9], [20.8, 21.4], [19, 20], [16, 20], [14.4, 21.2]], [[19, 22.6], [25, 22.2], [31.5, 22.8], [35, 22]], [[6, 15], [8.6, 15], [10.2, 16.2]], [[5.6, 12.9], [3.4, 12.4], [2, 10.6], [1.8, 8]], [[34.4, 21.4], [39, 21.4], [45.6, 21.4], [45.9, 15], [45, 11], [44.8, 2], [38, 0.6], [31, 1.6]], [[45.6, 21.4], [46.2, 27], [45, 30.6], [43, 31.4]], [[3, 29.4], [-3, 29.6], [-6.8, 26], [-6.6, 20], [-8.4, 15]]],
      brook: [], pads: [[3, 4, 14, 11], [30, 3, 43, 12]],
      lie: (x, y) => VILLAGE.lots.find(([a, b, c, d]) => x >= a! && x <= c! && y >= b! && y <= d!)?.[4] ?? null, wild: 'grass', lot: 12, clawed: [[20, 4, 27, 7], [37, 31, 39, 33]], bare: 'grass', fine: [15, 3, 29, 17],
      lake: (x, y) => y > 30 && x > 8 - (y - 35) * 0.75 && x < 28 + (y - 35) * 0.3 && y < 104,
    },
    woods: true, low: [[37, 19, 44, 27], [8, 15, 16, 18], [0, 18, 3, 27]], stands: Object.values(VILLAGE.moulds).flatMap((m) => m.at.map(([x, z]) => [x!, z!] as const)),
    yards: [[-14, -8, 3, 34], [4, -8, 16, 2], [8, 12, 15, 17], [21, 16, 31, 17], [28, 12, 30, 17], [31, -7, 55, 2], [44, -7, 55, 34], [38, 12, 55, 27], [36, 16, 38, 17]], taken: [...VILLAGE.lots.map(([a, b, c, d]) => [a!, b!, c!, d!] as const), [17, 21, 17, 21], [6, 23, 8, 27], [3, 4, 14, 11], [30, 3, 43, 12], [31, 21, 31, 21], [30, 31, 30, 31], [38, 32, 38, 32], [40, 29, 44, 34], [28, 26, 31, 27], [36, 26, 39, 26], [40, 26, 43, 29], [28, 33, 30, 34], [21, 2, 26, 3]],
    puts: [
      // the crown: a banner over a wall of stakes, and the pitch they light their bolts with
      { p: 'banner_torn', x: 25.9, z: 3.5, yaw: 0.5, s: 2.3 }, { p: 'campfire', x: 23.6, z: 3.5, s: 1.1 }, { p: 'boulder_a', x: 21.6, z: 3.2, yaw: 0.4, s: 1.2 }, { p: 'boulder_c', x: 22.4, z: 2.3, yaw: 1.4, s: 1.3 }, { p: 'boulder_b', x: 24.6, z: 2.2, yaw: 2.4, s: 1.3 }, { p: 'boulder_d', x: 26.4, z: 2.4, yaw: 0.9, s: 1.2 },
      { p: 'stakes', x: 19.5, z: 5.2, yaw: 1.2, s: 0.95 }, { p: 'stakes', x: 27.6, z: 4.6, yaw: -0.9, s: 0.95 }, { p: 'arrows_volley', x: 21.4, z: 9.4, yaw: 0.4 }, { p: 'shield_round', x: 26.2, z: 7.6, yaw: 1.2, lay: true },
      // the crag's broken foot
      { p: 'cliff_c', x: 29.4, z: 14.6, yaw: 1.5, s: 0.5, y: -1.2 }, { p: 'cliff_a', x: 29.2, z: 11.4, yaw: 1.62, s: 0.55, y: -1.5 }, { p: 'outcrop_a', x: 15.4, z: 12.4, yaw: 4.6, s: 0.8, y: -0.6 }, { p: 'boulder_c', x: 28.6, z: 16.4, yaw: 0.7, s: 1.2, y: -0.2 }, { p: 'boulder_a', x: 15.5, z: 15.3, yaw: 2.1, s: 1.1, y: -0.2 },
      // the war camp, its back to the trees
      { p: 'tent_a', x: 29.7, z: 26.9, yaw: 0.5, s: 1.4 }, { p: 'tent_a', x: 41.8, z: 28.2, yaw: 0.15, s: 1.45 }, { p: 'tent_a', x: 29.5, z: 33.5, yaw: 0.95, s: 1.4 }, { p: 'campfire', x: 38.5, z: 32.5, s: 1.3 }, { p: 'tripod_pot', x: 38.5, z: 32.5, yaw: 0.5, s: 1.1 }, { p: 'banner_torn', x: 31.8, z: 26.5, yaw: 0.6, s: 2.2 },
      { p: 'goods_b', x: 30.5, z: 31.5, yaw: 0.7 }, { p: 'bedroll', x: 40.3, z: 28.3, yaw: 0.4, lay: true }, { p: 'crate', x: 42.4, z: 34.5, yaw: 0.3, s: 1.1 }, { p: 'barrel', x: 41.2, z: 27.5, yaw: 0.3 }, { p: 'drying_rack', x: 30.4, z: 34.8, yaw: 0.2 }, { p: 'shield_round', x: 32.7, z: 27.3, yaw: 0.6, lay: true }, { p: 'spear_broken', x: 35.6, z: 33.6, yaw: 1.9, lay: true }, { p: 'bedroll', x: 34.6, z: 29.6, yaw: 2.2, lay: true }, { p: 'bedroll', x: 36.4, z: 30.3, yaw: 0.9, lay: true }, { p: 'shield_broken', x: 33.5, z: 31.4, yaw: 1.4, lay: true }, { p: 'arrows_volley', x: 32.4, z: 29.6, yaw: 0.8 }, { p: 'sword_dropped', x: 37.4, z: 29.4, yaw: 2.6, lay: true }, { p: 'bone_scatter', x: 34.5, z: 32.6, yaw: 0.7, lay: true }, { p: 'rope_coil', x: 39.5, z: 30.5, yaw: 0.2, lay: true },
      // the cart that never left
      { p: 'wagon_covered', x: 37.7, z: 26.6, yaw: PI / 2 + 0.12, s: 1.35 }, { p: 'wheel', x: 38.4, z: 23.6, yaw: 0.7, lay: true }, { p: 'goods_a_looted', x: 39.6, z: 24.9, yaw: 0.4 }, { p: 'barrel_broken', x: 37.7, z: 21.2, yaw: 1.4, lay: true }, { p: 'sack_open', x: 36.8, z: 23.9, yaw: 2.6, lay: true }, { p: 'canvas_rag', x: 34.6, z: 20.4, yaw: 1.2, lay: true }, { p: 'planks_scatter', x: 32.9, z: 23.4, yaw: 1.1, lay: true }, { p: 'wheel_broken', x: 32.6, z: 20.3, yaw: 2.2, lay: true }, { p: 'harness', x: 38.2, z: 22.2, yaw: 0.5, lay: true }, { p: 'arrows_volley', x: 34.8, z: 22.6, yaw: 0.7 }, { p: 'arrows_volley', x: 30.4, z: 23.6, yaw: 2.1 }, { p: 'rope_coil', x: 30.5, z: 22.3, yaw: 0.2, lay: true },
      // before the hovels: what was saved, and dropped
      { p: 'crate_broken', x: 8.7, z: 17.4, yaw: 0.7 }, { p: 'barrel_broken', x: 14.6, z: 17.3, yaw: 1.9, lay: true }, { p: 'handcart', x: 40.2, z: 22.5, yaw: 2.2, s: 1.05 }, { p: 'sack_open', x: 38.6, z: 18.7, yaw: 0.6, lay: true }, { p: 'wheel_broken', x: 2.7, z: 18.6, yaw: 0.8, lay: true }, { p: 'crate', x: 1.3, z: 24.6, yaw: 0.5, s: 0.9 }, { p: 'canvas_rag', x: 1.4, z: 28.4, yaw: 1.1, lay: true },
      // by the houses and the water: what they were carrying when they ran
      { p: 'barrel', x: 14.9, z: 11.9, yaw: 0.2, s: 1.05 }, { p: 'barrel', x: 35.3, z: 13.35, yaw: 0.6 }, { p: 'crate', x: 35.7, z: 13.7, yaw: 0.2, s: 0.8 }, { p: 'sack', x: 31.5, z: 13.35, yaw: 2 }, { p: 'basin', x: 14.4, z: 22.6, yaw: 0.4, lay: true }, { p: 'basin', x: 21.8, z: 23.2, yaw: 1.4, lay: true }, { p: 'satchel', x: 11.6, z: 19.6, yaw: 1.1, lay: true }, { p: 'canvas_rag', x: 25.6, z: 19.3, yaw: 0.5, lay: true }, { p: 'log_a', x: 8.3, z: 25.4, yaw: 0.5, s: 0.9 },
      // shade by the houses, and what stands in their yards
      ...([[-7.8, -2.4, 0.6], [-13, 11.8, 0.7], [6.8, -4.8, 0.62], [38.2, -2.2, 0.6], [49, 1.4, 0.58], [53.4, 9.8, 0.7], [46.8, 26.4, 0.5], [52.6, 29.4, 0.6], [-8.8, 28.2, 0.55], [-13.4, 20.4, 0.65], [27.6, -3.4, 0.66]] as const).map(([x, z, s], i) => ({ p: i % 3 ? 'oak_a' : 'beech_a', x, z, yaw: i * 1.7, s })),
      { p: 'firewood_stack', x: 1.9, z: 20.2, yaw: PI / 2 }, { p: 'firewood_stack', x: 46.4, z: 24.6, yaw: 0.4 }, { p: 'barrel', x: 1.0, z: 22.4, yaw: 0.4 }, { p: 'barrel', x: 1.1, z: 23.1, yaw: 2.2, s: 0.9 }, { p: 'handcart', x: 41.3, z: 24.4, yaw: 1.2, s: 1.05 }, { p: 'crate', x: 15.3, z: 18.6, yaw: 0.5, s: 0.85 }, { p: 'sack', x: 28.4, z: 18.6, yaw: 1.4 },
      // indoors
      { p: 'cot', x: 5.0, z: 4.72, yaw: PI / 2, y: 0.07 }, { p: 'barrel', x: 42.6, z: 4.6, yaw: 0.3, y: 0.07 }, { p: 'crate', x: 42.5, z: 5.5, yaw: 0.2, y: 0.07 }, { p: 'healing_table', x: 41.4, z: 11.5, yaw: PI, y: 0.07 }, { p: 'crate', x: 31.4, z: 10.5, yaw: 0.1, y: 0.07 }, { p: 'crate_broken', x: 31.5, z: 11.5, yaw: 0.8, y: 0.07 }, { p: 'barrel', x: 37.5, z: 11.6, yaw: 0.5, y: 0.07 }, { p: 'sack', x: 38.4, z: 11.6, yaw: 0.5, y: 0.07 },
    ],
    fires: [{ x: 23.6, z: 3.5, y: 0.2, size: 0.9, smoke: 0.6, power: 2.4 }, { x: 38.5, z: 32.5, y: 0.1, size: 0.8, smoke: 0.3, power: 2.8 }],
    sounds: [{ kind: 'fire', x: 9, z: 7, reach: 16 }, { kind: 'fire', x: 37, z: 7, reach: 18 }, { kind: 'fire', x: -1, z: 8.4, reach: 15 }, { kind: 'camp', x: 34.5, z: 30.5, reach: 12 }],
  },
  cruce_2: {
    lines: {
      // the carts' way from the gate to the war trail and down to the camp
      road: [[24.4, 7], [28, 6.8], [32.2, 7.5], [36.4, 7.7], [39.4, 8.7], [40.2, 12], [40, 16], [38.8, 19.5]],
      paths: [[[29.2, 8.4], [29.6, 12], [28.6, 15], [26, 17.6], [21, 18.4], [17.5, 17.4]]], brook: [], bare: 'grass', wild: 'rock', clawed: [], fine: [15, 2, 42, 20], hollows: [[17, 2, 24, 3], [17, 10, 24, 10]],
      // the stream boils up under the fall, runs through the great arch and off to the south-west
      lake: (x, y) => (y < 12 ? (y > 3 ? x > (y === 11 ? 9 : 8) && x < 13 : y > -4 && x > 7 && x < 14 && x + y > 7) : y > 31 && y < 100 && x > 14 - (y - 31) * 0.55 && x < 18 - (y - 31) * 0.42),
      // rock stands in faces (art/scripts/cruce/gorge.py): low before each, high behind it
      lie: (x, y) => {
        if (y < 4) return x < 6 || (x < 16 && x + y < 4) ? 13.2 : x < 16 && y > -7 ? 0 : y < 0 && x < 17 ? 14 : null;
        if (y < 10) return x < 5 ? 12.8 : null;
        if (y < 12 && x < 12) return x < 7 ? 3 - (y - 10) : 0;
        if (x > 13 && x < 27 && y < 16) return y + 0.5 < 10.4 + 0.36 * (x - 17) && x > 17 ? 10.8 : x > 19 && y < 15 ? 5.4 : y > 13 && x > 22 ? 4.4 : 1;
        if (x > 30 && x < 39 && y > 12 && y < 18) return y < 16 ? 9.8 : 6.2;
        return null;
      },
      craters: [[27.4, 10.4, 0.9], [31.3, 4.3, 1.1], [34.6, 9.9, 1.0], [29.2, 12.4, 0.8], [33.2, 12.6, 0.75], [27.2, 3.6, 0.7], [35.8, 5.3, 0.8], [38.9, 6.2, 0.7]],
      // the deck: level over the arches, climbing into the town
      deck: { at: [2, 4, 24, 9], y: (x) => 6.04 + Math.max(0, 5.5 - x) * 0.5, under: (x, y) => (x < 3 ? 13.6 : x === 3 ? 9 : x > 17 ? 11.4 : x === 4 ? 2 : x < 9 ? 0 : x < 13 ? -1 : x < 16 ? 0 : x === 16 ? 3 : 8) },
    },
    falls: { lip: [8.05, 7.75, -1.75], dir: [0.707, 0.707], width: 3.1, drop: 8.1, reach: 1.5, channel: 1.7 },
    woods: true, stream: BRIDGE.stones.map(([x, z, r]) => [x!, z!, r!] as const), low: [[0, 9, 43, 31]], taken: [...BRIDGE.rocks.map(([x, y]) => [x!, y!, x!, y!] as const), [-14, -17, 17, 3], [-10, 4, 1, 13], [0, 9, 9, 11], [14, 10, 26, 15], [31, 13, 37, 17], [25, -4, 43, 1], [24, 22, 29, 26], [43, 4, 45, 14], [0, 4, 24, 9], [17, 2, 24, 3], [17, 10, 24, 10], [37, 23, 37, 23], [25, 1, 28, 2], [25, 3, 25, 3], [28, 4, 28, 4], [30, 9, 30, 9], [33, 11, 33, 11], [34, 4, 34, 4], [37, 5, 37, 5], [37, 10, 37, 12], [38, 2, 38, 3], [36, 2, 36, 2], [24, 11, 24, 12], [25, 13, 25, 13], [26, 14, 26, 14], [42, 7, 42, 7], [42, 13, 42, 13], [31, 26, 31, 26], [32, 17, 35, 18], [42, 18, 43, 20], [33, 26, 35, 28], [38, 27, 41, 29], [43, 21, 43, 25]],
    puts: [
      // the war camp round its great fire
      { p: 'campfire', x: 37.5, z: 23.5, s: 1.5 }, { p: 'tripod_pot', x: 37.5, z: 23.5, yaw: 0.5, s: 1.15 }, { p: 'tent_a', x: 34.1, z: 18.1, yaw: 0.35, s: 1.45 }, { p: 'tent_a', x: 43.3, z: 19.2, yaw: -0.7, s: 1.4 }, { p: 'tent_a', x: 34.2, z: 27.6, yaw: 2.5, s: 1.45 }, { p: 'tent_a', x: 39.4, z: 28.4, yaw: 3.0, s: 1.4 }, { p: 'tent_a', x: 44.9, z: 24.2, yaw: -1.5, s: 1.45 },
      { p: 'log_a', x: 41.6, z: 27.4, yaw: 0.5, s: 0.8 }, { p: 'crate', x: 43.5, z: 22.4, yaw: 0.3, s: 1.1 }, { p: 'barrel', x: 43.5, z: 21.9, yaw: 0.9 }, { p: 'crate_broken', x: 32.5, z: 20.4, yaw: 0.8 }, { p: 'barrel', x: 32.5, z: 19.5, yaw: 0.3 }, { p: 'drying_rack', x: 36.4, z: 17.5, yaw: 0.1 }, { p: 'log_seat', x: 35.5, z: 26.4, yaw: 0.2, s: 1.1 }, { p: 'goods_b', x: 42.6, z: 27.5, yaw: 0.7 },
      { p: 'bedroll', x: 34.6, z: 20.4, yaw: 0.6, lay: true }, { p: 'bedroll', x: 40.6, z: 25.6, yaw: 1.9, lay: true }, { p: 'canvas_rag', x: 39.5, z: 20.5, yaw: 1.2, lay: true }, { p: 'shield_round', x: 36.4, z: 21.3, yaw: 0.4, lay: true }, { p: 'sack_open', x: 41.5, z: 22.4, yaw: 2.2, lay: true },
      // where they throw what is left of the dead
      { p: 'campfire', x: 31.4, z: 26.3, s: 1.1 }, { p: 'bones_heap', x: 32.4, z: 21.4, yaw: 0.6 }, { p: 'ribcage_large', x: 29.4, z: 23.5, yaw: 0.9, s: 0.8 }, { p: 'bones_heap', x: 29.4, z: 25.4, yaw: 2.4 }, { p: 'bone_scatter', x: 31.4, z: 23.4, yaw: 0.8, lay: true }, { p: 'bone_scatter', x: 30.6, z: 24.7, yaw: 2.6, lay: true }, { p: 'skull_horse', x: 31.6, z: 22.4, yaw: 1.2, lay: true },
      // the field before the gate
      { p: 'campfire', x: 34.5, z: 4.5, s: 1.2 }, { p: 'campfire', x: 37.5, z: 10.4, s: 1.1 }, { p: 'campfire', x: 42.5, z: 13.4, s: 1.15 }, { p: 'campfire', x: 38.5, z: 2.6, s: 1.1 },
      { p: 'arrows_volley', x: 26.4, z: 6.4, yaw: 1.4 }, { p: 'arrows_volley', x: 27.6, z: 8.7, yaw: 1.7 }, { p: 'arrows_volley', x: 30.4, z: 5.6, yaw: 1.5 }, { p: 'arrows_volley', x: 28.6, z: 11.4, yaw: 1.2 }, { p: 'arrows_volley', x: 32.6, z: 8.4, yaw: 1.9 }, { p: 'arrows_volley', x: 35.4, z: 7.6, yaw: 1.6 },
      { p: 'shield_round', x: 27.4, z: 5.5, yaw: 0.8, lay: true }, { p: 'shield_broken', x: 29.6, z: 7.6, yaw: 2.1, lay: true }, { p: 'shield_broken', x: 31.5, z: 12.4, yaw: 0.4, lay: true }, { p: 'shield_round', x: 34.4, z: 9.4, yaw: 1.4, lay: true }, { p: 'spear_broken', x: 28.4, z: 9.6, yaw: 0.5, lay: true }, { p: 'spear_broken', x: 33.4, z: 6.4, yaw: 2.3, lay: true }, { p: 'spear_broken', x: 26.5, z: 10.4, yaw: 1.3, lay: true }, { p: 'sword_dropped', x: 30.5, z: 10.6, yaw: 0.9, lay: true }, { p: 'sword_dropped', x: 26.5, z: 7.6, yaw: 2.4, lay: true },
      { p: 'planks_scatter', x: 26.4, z: 4.5, yaw: 0.3, lay: true }, { p: 'planks_scatter', x: 32.4, z: 10.5, yaw: 1.8, lay: true }, { p: 'wheel', x: 35.4, z: 11.5, yaw: 0.7, lay: true }, { p: 'wheel_broken', x: 29.5, z: 3.5, yaw: 2.2, lay: true }, { p: 'canvas_rag', x: 33.6, z: 3.4, yaw: 0.9, lay: true }, { p: 'harness', x: 35.6, z: 5.6, yaw: 1.1, lay: true }, { p: 'rope_coil', x: 34.6, z: 12.6, yaw: 0.2, lay: true },
      { p: 'crate', x: 37.4, z: 3.6, yaw: 0.4, s: 1.1 }, { p: 'barrel', x: 36.5, z: 14.4, yaw: 0.2 }, { p: 'crate_broken', x: 42.5, z: 10.4, yaw: 1.2 }, { p: 'handcart', x: 42.7, z: 5.6, yaw: 1.4 }, { p: 'stakes', x: 42.5, z: 15.5, yaw: 1.5 },
      // the bridge as the fighting left it: all of it lies flat, figures walk here
      { p: 'arrows_volley', x: 8.4, z: 5.6, yaw: 1.5 }, { p: 'arrows_volley', x: 14.6, z: 8.6, yaw: 1.7 }, { p: 'arrows_volley', x: 19.4, z: 6.6, yaw: 1.4 }, { p: 'shield_broken', x: 15.6, z: 5.3, yaw: 0.7, lay: true }, { p: 'spear_broken', x: 12.6, z: 8.9, yaw: 0.6, lay: true }, { p: 'spear_broken', x: 18.6, z: 8.4, yaw: 2.2, lay: true },
      { p: 'planks_scatter', x: 11.7, z: 9.7, yaw: 1.2, lay: true }, { p: 'canvas_rag', x: 17.3, z: 9.4, yaw: 0.8, lay: true }, { p: 'shield_round', x: 7.4, z: 9.3, yaw: 2.4, lay: true }, { p: 'rope_coil', x: 9.4, z: 9.6, yaw: 0.5, lay: true }, { p: 'sword_dropped', x: 16.6, z: 7.4, yaw: 1.2, lay: true }, { p: 'planks_scatter', x: 23.4, z: 8.4, yaw: 0.4, lay: true }, { p: 'shield_round', x: 23.6, z: 6.2, yaw: 1.1, lay: true },
      // rock under the towers' feet, and what fell from them
      { p: 'outcrop_a', x: 17.7, z: 12.2, yaw: 0.6, s: 0.8, y: -0.25 }, { p: 'outcrop_b', x: 19.5, z: 12.2, yaw: 2.1, s: 0.75, y: -0.3 }, { p: 'boulder_c', x: 17.4, z: 11.4, yaw: 1.2, s: 0.9 }, { p: 'scree', x: 16.7, z: 12.6, yaw: 0.8, lay: true, s: 0.8 }, { p: 'boulder_a', x: 8.2, z: 11.5, yaw: 0.4, s: 0.9 }, { p: 'scree', x: 25.7, z: 9.6, yaw: 0.4, lay: true, s: 0.7 }, { p: 'scree', x: 25.8, z: 5.3, yaw: 2.4, lay: true, s: 0.6 }, { p: 'log_a', x: 16.4, z: 19.6, yaw: 2.3, s: 1.1 },
      // the stream: the flat stone under the breach in the parapet, and what the water brought down
      { p: 'slab_a', x: 13.5, z: 11.5, yaw: 0.3, s: 0.62, y: -0.06 }, { p: 'log_a', x: 6.4, z: 13.4, yaw: 0.9, s: 0.9 }, { p: 'branch_b', x: 7.6, z: 20.5, yaw: 0.5, lay: true }, { p: 'branch_b', x: 14.6, z: 18.4, yaw: 2.1, lay: true }, { p: 'arrows_volley', x: 14.5, z: 13.6, yaw: 1.2 }, { p: 'shield_broken', x: 15.6, z: 15.4, yaw: 1.6, lay: true },
      { p: 'scree', x: 20.5, z: 18.4, yaw: 0.4, lay: true, s: 0.8 }, { p: 'scree', x: 25.4, z: 18.6, yaw: 1.9, lay: true, s: 0.8 }, { p: 'scree', x: 28.5, z: 16.5, yaw: 0.9, lay: true, s: 0.8 }, { p: 'spear_broken', x: 23.4, z: 18.4, yaw: 0.8, lay: true },
    ],
    fires: [
      { x: 37.5, z: 23.5, y: 0.1, size: 1, smoke: 0.4, power: 2.8 }, { x: 34.5, z: 4.5, y: 0.1, size: 0.7, smoke: 0.4, power: 2.2 }, { x: 37.5, z: 10.4, y: 0.1, size: 0.7, smoke: 0.3, power: 2.2 }, { x: 42.5, z: 13.4, y: 0.1, size: 0.7, smoke: 0.3, power: 2.2 }, { x: 38.5, z: 2.6, y: 0.1, size: 0.7, smoke: 0.3, power: 2.2 }, { x: 31.4, z: 26.3, y: 0.1, size: 0.6, smoke: 0.3, power: 2 },
      // the lights of the bridge: flames are the works' own (works.ts), these give their light to the figures
      { x: 9.75, z: 4.02, y: 1.9, size: 0.3, smoke: 0, power: 1.8 }, { x: 12.45, z: 4.02, y: 1.9, size: 0.3, smoke: 0, power: 1.8 }, { x: 16.35, z: 4.02, y: 1.5, size: 0.3, smoke: 0, power: 1.8 }, { x: 19.6, z: 5.2, y: 2.2, size: 0.3, smoke: 0, power: 2 }, { x: 23.4, z: 5.2, y: 2.1, size: 0.3, smoke: 0, power: 2 },
    ],
    sounds: [{ kind: 'camp', x: 37, z: 22, reach: 14 }, { kind: 'fire', x: 34.5, z: 4.5, reach: 9 }],
  },
};

/** A map without a scene of its own (the world creator's): its letters dress it, and its water cells are strung into one brook. */
export function plainScene(map: GameMap): Scene {
  const left: [number, number][] = [], brook: XZ[] = [], W = map.width, H = map.height;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.terrainAt(x, y).kind === 'water') left.push([x + 0.5, y + 0.5]);
  const edge = ([x, z]: XZ) => Math.min(x, z, W - x, H - z), out = ([x, z]: XZ): XZ => { const e = edge([x, z]); return e === x ? [-14, z] : e === W - x ? [W + 14, z] : e === z ? [x, -14] : [x, H + 14]; };
  left.sort((a, b) => edge(a) - edge(b));
  // shortcut: one brook per map, a cell wide; ponds and forks need water drawn from the cells themselves
  for (let at = left.shift(); at; ) { brook.push(at); const [x, z] = at, i = left.reduce((m, q, k) => (Math.hypot(q[0] - x, q[1] - z) < Math.hypot((left[m]?.[0] ?? 99) - x, (left[m]?.[1] ?? 99) - z) ? k : m), 0), q = left[i]; if (!q || Math.hypot(q[0] - x, q[1] - z) > 2.3) break; left.splice(i, 1); at = q; }
  if (brook.length > 1) { if (edge(brook[0]!) < 2) brook.unshift(out(brook[0]!)); if (edge(brook.at(-1)!) < 2) brook.push(out(brook.at(-1)!)); }
  return { lines: { road: [], paths: [], brook }, taken: [], puts: [], fires: [], sounds: [{ kind: 'birds', x: W / 2, z: H / 2, reach: W }] };
}

/** The hand-placed pieces, then the forest that fills every other blocked cell, the plants underfoot and the woods beyond. */
export function dressing(map: GameMap, land: Land, scene: Scene, rich: number): Put[] {
  const W = map.width, H = map.height, r = dice(41), out: Put[] = [...scene.puts], trees: XZ[] = [], pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  const taken = (x: number, y: number) => scene.taken.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  const low = (x: number, y: number) => !!scene.low?.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  const yard = (x: number, y: number) => !!scene.yards?.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d), stood = (x: number, y: number) => !!scene.stands?.some(([a, b]) => Math.hypot(a - x - 0.5, b - y - 0.5) < 1.3);
  const open = (x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).walk;
  const byOpen = (x: number, y: number) => [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => open(x + i, y + j)));
  const clearOf = (x: number, z: number, d: number) => !trees.some(([a, b]) => Math.hypot(a - x, b - z) < d);
  /** The lair's trees are dying; firs climb behind it, broad crowns keep to the road. */
  const den = scene.puts.find((p) => p.p.startsWith('den_mouth')), placed = scene.puts.filter((p) => !p.p.startsWith('arrow') && !p.p.startsWith('cliff')), fires = scene.fires.filter((f) => !f.from);
  /** Nothing grows through what was put down by hand, nor by a fire. */
  const wide = /wagon|handcart|goods|table|tent|cot|basin|rack|firewood|barrel|reliquary|chest|crate/, hurt = map.def.mission?.relief?.wounded ?? [];
  const trodden = (x: number, z: number) => placed.some((p) => Math.hypot(p.x - x, p.z - z) < (wide.test(p.p) ? 1.2 : 0.62)) || hurt.some((w) => Math.hypot(w.x + 0.5 - x, w.y + 0.5 - z) < 1.2) || fires.some((f) => Math.hypot(f.x - x, f.z - z) < 1.3);
  const tree = (x: number, z: number) => { const sick = den ? smooth(17, 8, Math.hypot(x - den.x - 1.5, z - den.z - 2)) : 0, high = smooth(6, -14, (z + x * 0.4) - 6); return r() < sick * 0.6 ? pick(['snag_a', 'snag_b'] as const) : r() < 0.18 + high * 0.6 ? pick(['fir_a', 'fir_b'] as const) : pick(['oak_a', 'oak_b', 'beech_a'] as const); };
  const pine = () => (r() < 0.96 ? pick(['fir_a', 'fir_b'] as const) : r() < 0.3 ? pick(['snag_a', 'snag_b'] as const) : pick(['beech_a', 'oak_a'] as const));
  /** Share of cells in play a crown here would stand in front of, from where the board is usually seen (south-east, looking down). */
  const hides = (x: number, z: number) => { let n = 0, all = 0; for (let d = 1.6; d < 5.2; d += 0.7) for (let w = -1.4; w <= 1.4; w += 0.7) { all++; if (open(Math.floor(x - (d - w) * 0.707), Math.floor(z - (d + w) * 0.707))) n++; } return n / all; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = map.char(x, y), cx = x + 0.5, cz = y + 0.5, jx = cx + (r() - 0.5) * 0.4, jz = cz + (r() - 0.5) * 0.4, yaw = r() * 2 * PI;
    if (taken(x, y) || (yard(x, y) && (!byOpen(x, y) || stood(x, y)))) continue;
    if (land.lake(cx, cz) > -0.12 && ch !== 'Y') continue; // the lake is what cannot be crossed
    if (ch === 'o' && scene.lines.wild === 'rock') { // a mountainside: boulders where figures come up to it, pines on what lies behind
      const near = byOpen(x, y), k = r(), alone = [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([i, j]) => open(x + i!, y + j!)).length > 2;
      if (!near && !low(x, y) && k < 0.62 && hides(cx, cz) < 0.16 && clearOf(cx, cz, 1.75)) { trees.push([cx, cz]); out.push({ p: pine(), x: jx, z: jz, yaw, s: 0.72 + r() * 0.42 }); }
      else if (alone || k < 0.07) out.push({ p: pick(['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d'] as const), x: cx, z: cz, yaw, s: near ? 0.95 + r() * 0.5 : 1.1 + r() * 0.9, y: -0.16 });
      else if (k < 0.13) out.push({ p: pick(['outcrop_a', 'outcrop_b'] as const), x: jx, z: jz, yaw, s: 0.45 + r() * 0.3, y: -0.2 });
      else if (near || k < 0.6) out.push({ p: pick(['bush_hazel_a', 'bush_hazel_b', 'bush_bramble'] as const), x: jx, z: jz, yaw, s: 0.7 + r() * 0.4 });
      else out.push({ p: pick(['fern_a', 'fern_b', 'fern_c'] as const), x: jx, z: jz, yaw, s: 0.7 + r() * 0.5 });
      if (near && r() < 0.5) out.push({ p: pick(['fern_a', 'fern_b', 'fern_c', 'boulder_b'] as const), x: cx + (r() - 0.5) * 0.8, z: cz + (r() - 0.5) * 0.8, yaw: yaw * 2, s: 0.4 + r() * 0.35, y: -0.05 });
      continue;
    }
    if (scene.woods && ch === '&' && !low(x, y) && !yard(x, y) && !byOpen(x, y) && hides(cx, cz) < 0.2 && clearOf(cx, cz, 2.1)) { trees.push([cx, cz]); out.push({ p: tree(x, y), x: jx, z: jz, yaw, s: 0.78 + r() * 0.34 }); continue; }
    if (ch === 'Y' && scene.woods) { trees.push([cx, cz]); out.push({ p: pick(['oak_a', 'beech_a'] as const), x: cx, z: cz, yaw, s: 0.62 + r() * 0.1 }); continue; } // a village keeps its shade trees
    if (ch === 'Y') {
      if (hides(cx, cz) > 0.24) { // nothing with a crown: a dead tree, a young one, a bush
        const k = r(), dead = k < 0.34 && clearOf(cx, cz, 3.2); if (dead) trees.push([cx, cz]);
        out.push({ p: dead ? pick(['snag_a', 'snag_b'] as const) : k < 0.55 ? pick(['sapling_a', 'sapling_b'] as const) : pick(['bush_hazel_a', 'bush_hazel_b', 'bush_bramble'] as const), x: dead ? cx : jx, z: dead ? cz : jz, yaw, s: dead ? 0.8 + r() * 0.2 : k < 0.55 ? 0.55 + r() * 0.15 : 0.95 + r() * 0.35 });
      } else if (clearOf(cx, cz, byOpen(x, y) ? 1.7 : 2.3)) { trees.push([cx, cz]); out.push({ p: tree(x, y), x: cx + (r() - 0.5) * 0.2, z: cz + (r() - 0.5) * 0.2, yaw, s: 0.82 + r() * 0.3 }); }
      else out.push({ p: r() < 0.42 ? pick(['sapling_a', 'sapling_b'] as const) : pick(['bush_hazel_a', 'bush_hazel_b'] as const), x: jx, z: jz, yaw, s: 0.8 + r() * 0.35 });
    } else if (ch === '&') { out.push({ p: pick(['bush_hazel_a', 'bush_hazel_b', 'bush_bramble', 'bush_bramble'] as const), x: jx, z: jz, yaw, s: 0.95 + r() * 0.35 }, { p: pick(['fern_a', 'fern_b', 'fern_c'] as const), x: jx + r() - 0.5, z: jz + r() - 0.5, yaw: yaw * 2, s: 0.8 + r() * 0.4 });
    } else if (ch === '#') {
      if (byOpen(x, y)) out.push({ p: pick(['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d'] as const), x: cx, z: cz, yaw, s: 1.15 + r() * 0.5, y: -0.12 });
      else if (r() < 0.3) out.push({ p: pick(['outcrop_a', 'outcrop_b', 'slab_b'] as const), x: jx, z: jz, yaw, s: 0.8 + r() * 0.4, y: -0.2 });
      else if (r() < 0.45 && clearOf(cx, cz, 2.6)) { trees.push([cx, cz]); out.push({ p: pick(['fir_a', 'fir_b', 'snag_a'] as const), x: cx, z: cz, yaw, s: 0.7 + r() * 0.35 }); }
      else out.push({ p: pick(['fern_a', 'fern_b', 'bush_bramble'] as const), x: jx, z: jz, yaw, s: 0.8 });
    } else if (ch === 'o') out.push({ p: pick(['boulder_a', 'boulder_b', 'boulder_c', 'boulder_d'] as const), x: cx, z: cz, yaw, s: 1.05, y: -0.16 }, { p: 'fern_c', x: cx + 0.42, z: cz + 0.38, yaw, s: 0.6 });
    else if (ch === 'b') { const p = pick(['stump_a', 'branch_c', 'log_b'] as const); out.push({ p: out.some((q) => /^(stump|log|trunk)/.test(q.p) && Math.hypot(q.x - cx, q.z - cz) < 1.7) ? 'branch_c' : p, x: cx, z: cz, yaw, s: 0.95 }); } // a log does not run through a stump
  }
  // underfoot: thick at the edges and in the clearings, never tall where figures stand, nothing on the road
  const step = (rich > 1 ? 0.55 : rich ? 0.75 : 1.4) * (scene.lines.wild === 'rock' ? 0.66 : 1);
  const rim = scene.lines.lot ?? 2.5;
  for (let z = -rim; z < H + rim; z += step) for (let x = -rim; x < W + rim; x += step) {
    const kept = yard(Math.floor(x), Math.floor(z)); if (!kept && (x < -2.5 || x > W + 2.5 || z < -2.5 || z > H + 2.5)) continue;
    const px = x + r() * step, pz = z + r() * step, k = r(), sz = r(), yaw = r() * 2 * PI, road = along(land.lines.road, px, pz).d;
    if (road < 1.5 || along(land.lines.brook, px, pz).d < 0.75 || land.lines.paths.some((q) => along(q, px, pz).d < 0.55) || land.lake(px, pz) > -0.08 || taken(Math.floor(px), Math.floor(pz)) || trodden(px, pz)) continue;
    const cx = Math.floor(px), cy = Math.floor(pz), foot = open(cx, cy), edge = !foot || !(open(Math.floor(px + 0.7), cy) && open(Math.floor(px - 0.7), cy) && open(cx, Math.floor(pz + 0.7)) && open(cx, Math.floor(pz - 0.7)));
    if (scene.lines.wild === 'rock' && !foot && r() > 0.3) continue; // little takes root on bare rock
    const w = land.weights(px, pz), green = w[2]! + w[3]! * 0.5, litter = w[4]!, claw = w[7]!;
    if (claw > 0.5 || (foot && !edge && k > green * 0.75 + litter * 0.22)) continue;
    const small = kept || (foot && !edge); if (kept && r() < 0.3) continue;
    const p = small ? (green > 0.35 ? (r() < 0.05 ? 'flowers_a' : pick(['grass_a', 'grass_b', 'grass_a', 'weeds_a'] as const)) : pick(['leaf_pile', 'grass_b', 'weeds_a'] as const))
      : k < green ? (r() < 0.05 ? 'flowers_a' : pick(['grass_a', 'grass_b', 'grass_c', 'weeds_b', 'fern_c'] as const)) : pick(['fern_a', 'fern_b', 'fern_c', 'leaf_pile', 'weeds_a', 'weeds_b', 'grass_c', 'mushrooms_a', 'leaf_pile', 'grass_b'] as const);
    out.push({ p, x: px, z: pz, yaw, s: (small ? 0.55 : 0.75) + sz * 0.45, lay: p === 'leaf_pile' || p.startsWith('branch') || p.startsWith('root') });
  }
  // beyond the board: the same forest
  const far = rich > 1 ? 46 : rich ? 38 : 26, want = (rich > 1 ? 620 : rich ? 420 : 160) * (scene.yards ? 0.75 : 1);
  for (let i = 0, n = 0; i < want * 6 && n < want; i++) {
    const a = r() * 2 * PI, d = 1.2 + Math.pow(r(), 1.5) * far, x = W / 2 + Math.cos(a) * (W / 2 + d) * 1.12, z = H / 2 + Math.sin(a) * (H / 2 + d) * 1.12, q = land.beyond(x, z);
    if (q < 1.4 || q > far + 4 || land.lake(x, z) > -0.35 || taken(Math.floor(x), Math.floor(z)) || yard(Math.floor(x), Math.floor(z))) continue;
    if (q < 9 && hides(x, z) > 0.1) continue;
    if (along(land.lines.road, x, z).d < 2.4 || along(land.lines.brook, x, z).d < 1.5 || !clearOf(x, z, q < 10 ? 2.4 : 3.1)) continue;
    // the usual eye hangs over the ground south and east of the board: felled and grown back low there, or crowns would fill the screen
    if ((x > W - 2 || z > H - 2) && q < 17 && r() < (scene.lines.wild === 'rock' ? 1 : 0.95)) { if (r() < 0.6) out.push({ p: pick(['bush_hazel_a', 'bush_hazel_b', 'bush_bramble', 'fern_a', 'fern_b', 'stump_a', 'log_a', 'sapling_a', 'boulder_c'] as const), x, z, yaw: r() * 2 * PI, s: 0.6 + r() * 0.4 }); continue; }
    trees.push([x, z]); n++; out.push({ p: scene.lines.wild === 'rock' ? pine() : tree(x, z), x, z, yaw: r() * 2 * PI, s: 0.95 + r() * 0.5 });
  }
  for (let i = 0; i < (rich > 1 ? 260 : rich ? 150 : 40); i++) { // and its floor, while it is near enough to see
    const a = r() * 2 * PI, d = 0.6 + r() * 9, x = W / 2 + Math.cos(a) * (W / 2 + d) * 1.1, z = H / 2 + Math.sin(a) * (H / 2 + d) * 1.1;
    if (land.beyond(x, z) < 1 || land.lake(x, z) > -0.2 || taken(Math.floor(x), Math.floor(z)) || yard(Math.floor(x), Math.floor(z)) || along(land.lines.road, x, z).d < 2 || along(land.lines.brook, x, z).d < 1.1) continue;
    out.push({ p: pick(['bush_hazel_a', 'bush_bramble', 'fern_a', 'fern_b', 'boulder_b', 'boulder_d', 'log_a', 'sapling_b', 'stump_a'] as const), x, z, yaw: r() * 2 * PI, s: 0.8 + r() * 0.6 });
  }
  // where the road leaves the board it is closed by fallen wood: nothing grows in its ruts
  for (const p of out.slice(scene.puts.length)) if (/^(oak|beech|fir|snag|sapling|bush)/.test(p.p) && along(land.lines.road, p.x, p.z).d < 1.6) Object.assign(p, { p: Math.floor(p.x) % 2 ? 'log_a' : 'branch_c', s: 0.9, y: 0 });
  for (const p of out) if (p.p.startsWith('root_surface') && !trees.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.5)) p.p = 'branch_b'; // roots belong to a tree
  // a gorge in autumn has no drifts of leaves nor garden weeds, but stones, dead wood and coarse grass
  const bare: Record<string, string> = { leaf_pile: 'scree', weeds_a: 'grass_c', weeds_b: 'grass_b', mushrooms_a: 'scree' };
  if (scene.lines.wild === 'rock') for (const p of out) { if (p.p === 'arrows_volley') p.tint = 0x8d8272; else if (/^(fern|bush|weeds|flowers)/.test(p.p)) p.tint = 0xcfc4ac; else if (p.p.startsWith('shield')) p.tint = 0xa89c8c; const q = bare[p.p]; if (!q) continue; if (q === 'scree') { p.s = (p.s ?? 1) * 0.34; p.lay = true; } else p.s = (p.s ?? 1) * 1.1; p.p = q; }
  // beyond the board pieces fall at random: of two solid ones in the same spot, one stays
  const solid: XZ[] = [];
  return out.filter((p) => {
    if (!/^(boulder|outcrop|slab|log|stump)/.test(p.p)) return true;
    const keep = land.beyond(p.x, p.z) <= 0 || !solid.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 1.7);
    if (keep) solid.push([p.x, p.z]);
    return keep;
  });
}
