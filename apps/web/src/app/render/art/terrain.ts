/**
 * Outdoor terrain for maps with heights (Hito 06): the playfield's ground, cliffs, stairs, ramps, river, decks and
 * vegetation, built from the MapDef (elevation, deck, ground). Pure presentation: walkability, heights and sight are
 * decided by game-core; this only draws them so that what looks like a cliff is a cliff.
 * Everything is procedural and original (no external assets): tileable canvas textures, merged and instanced geometry.
 */
import * as THREE from 'three';
import { UNDER_GLSL, underUniforms } from './height-fog';
import { loadKit, stoodOn } from './kit-props';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LEVEL_HEIGHT, type GameMap } from '@aoth/game-core';
import { sculptedPlan } from './sculpted';
import { rendererKind } from '../renderer-kind';
import type { Quality } from './contracts';
import { cached, fbm, mix, paint, woodTextures, type RGB } from './textures';
import { buildWaterfalls, riverSource } from './waterfall';
import { castlePlan } from './modelled-castle';
import { DESCENT_STEPS, buildDescents, descentRuns, descentTread } from './descent';
import { waterEnds } from './outflows';
import { rockSurface, sliced, stoneDecks } from './fortress';
import { buildBridges } from './bridges';
import { ashlarMaterial, PLANK_WIDTH, ropeSpan, stoneBox } from './sky-tower';
import { hasIsletProp } from './islet-props';
import { dressedCells } from './siege';
import { towerDrum } from './tower-drum';
import { flagstones, stoneAt, tileGeometry } from './stone';
import { palaceFloor } from './palace-floor';
import { buildWaterDressing, riverCells, riverTint, waterTint, wetness } from './water-dressing';
import { LAMP_GLSL, lampField, lit } from './masonry';
import { isPaved } from './vault';

// ---------------------------------------------------------------- palette (golden-hour dark forest, muted)
const GROUND_RGB: Record<string, RGB> = {
  grass: [86, 98, 50], dirt: [112, 92, 64], mud: [74, 60, 44], rock: [116, 112, 102], gravel: [106, 98, 82],
  stone: [138, 132, 118], forest_floor: [76, 66, 46], wet: [60, 64, 50], bed: [70, 70, 56],
};
const ROCK: RGB = [138, 130, 118], ASHLAR: RGB = [158, 148, 130];
const lin = (c: RGB) => new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);

// ---------------------------------------------------------------- tileable detail textures
/** Ground grain: soil, needles and blades, neutral grey so the vertex colours carry the hue. */
export function groundDetail() {
  return cached('terrain-ground', () => paint(256, (x, y) => {
    const u = x / 256, v = y / 256;
    const n = fbm(u * 6, v * 6, 6, 41, 5), m = fbm(u * 24, v * 24, 24, 7, 3);
    const blade = Math.max(0, fbm(u * 64, v * 8, 64, 13, 2) - 0.55) * 2.4;
    const g = 0.72 + n * 0.28 + blade * 0.22 - (m < 0.32 ? 0.12 : 0);
    const c: RGB = [g * 236, g * 236, g * 228];
    return { c, h: n * 0.6 + blade * 0.4, r: 0.95 };
  }, 3, true));
}
/** Cliff rock: horizontal strata and vertical cracks. */
export function rockDetail() {
  return cached('terrain-rock', () => paint(256, (x, y) => {
    const u = x / 256, v = y / 256;
    const strata = Math.sin((v * 7 + fbm(u * 2, v * 3, 2, 5) * 1.6) * Math.PI * 2) * 0.5 + 0.5;
    const n = fbm(u * 8, v * 8, 8, 19, 5);
    const crack = Math.abs(fbm(u * 3, v * 3, 3, 23, 3) - 0.5) < 0.01 ? 0.6 : 1;
    const ledge = Math.pow(Math.sin(v * Math.PI * 2 * 3.5 + fbm(u * 4, v, 4, 8) * 3) * 0.5 + 0.5, 6);
    const g = (0.6 + strata * 0.22 + n * 0.28 - ledge * 0.2) * crack;
    return { c: [g * 240, g * 234, g * 226], h: strata * 0.5 + n * 0.5 - (crack < 1 ? 0.4 : 0), r: 0.92 };
  }, 3, true));
}
/** Fortress masonry: coursed ashlar blocks with recessed mortar. */
export function ashlarDetail() {
  return cached('terrain-ashlar', () => paint(256, (x, y) => {
    const u = x / 256, v = y / 256;
    const row = Math.floor(v * 4), off = row % 2 ? 0.5 : 0;
    const bu = (u * 2 + off) % 1, bv = (v * 4) % 1;
    const mortar = bu < 0.04 || bu > 0.96 || bv < 0.07 || bv > 0.93;
    const n = fbm(u * 10, v * 10, 10, 31 + row, 4);
    const g = mortar ? 0.42 : 0.7 + n * 0.3 - (Math.floor(u * 2 + off) * 7 + row * 3) % 5 * 0.025;
    return { c: [g * 240, g * 232, g * 220], h: mortar ? 0 : 0.6 + n * 0.3, r: 0.9 };
  }, 4, true));
}
/** Grass blades for the tufts: alpha-cut strokes. */
export function bladeTexture() {
  return cached('terrain-blades', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    for (let i = 0; i < 18; i++) {
      const x = 6 + (i * 37) % 52, h = 30 + (i * 13) % 30, lean = ((i * 7) % 9 - 4) * 1.6;
      g.strokeStyle = `rgb(${200 + (i * 11) % 50},${215 + (i * 5) % 40},${150 + (i * 3) % 40})`;
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, 64); g.quadraticCurveTo(x + lean * 0.4, 64 - h * 0.6, x + lean, 64 - h); g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

// ---------------------------------------------------------------- cell height model (mirrors game-core, adds the shape of stairs and ramps)
interface Profile { dx: number; dy: number; lo: number; hi: number }
export interface TerrainShape {
  /** How a stair or ramp cell climbs; null elsewhere. */
  profile(x: number, y: number): Profile | null;
  ropeDeck: Map<number, { height: number; dx: number; dz: number; alongX: boolean }>;
  /** World height of a cell's ground at local (u, v) in [0, 1]; the visual surface figures stand on. */
  heightAt(x: number, y: number, u?: number, v?: number): number;
  /** Where a figure stands: ground (z 0) or deck (z 1). Under a cave's roof the ground is the cave floor. */
  standY(x: number, y: number, z?: number): number;
  /** Floor of a cave cell (MapDef.roof) at local (u, v): flat, or the treads of a stair inside the cave. */
  caveFloor(x: number, y: number, u?: number, v?: number): number;
}

const SUNK: Record<string, number> = { water: -0.14, deep: -0.45, falls: -0.45, stepstone: -0.45 };
/** Height of a cave's ceiling over a cell (MapDef.roof): headroom over the floor, under a crust of rock at least 0.3 thick. */
export function caveCeiling(map: GameMap, x: number, y: number) {
  const floor = map.groundY(x, y), top = map.surfaceY(x, y, 1);
  return Math.min(floor + 1.75, top - 0.3);
}
/** Top of a stepping stone above its river's surface: where a figure stands on it. */
const STONE_TOP = 0.06;
export const NATURAL = new Set(['grass', 'dirt', 'mud', 'forest_floor', 'wet', 'gravel', 'rock']);
/** Rubble lying on natural ground is a heap of mossy stones among the plants (vegetation), not the dungeon's masonry prop. */
export const wildRubble = (map: GameMap, x: number, y: number) => map.terrainAt(x, y).kind === 'rubble' && NATURAL.has(map.groundAt(x, y) ?? '');

/** `edge`: how far the board's outer rim drops (deeper when it floats over a painted backdrop) */
export function terrainShape(map: GameMap, edge = -1.2): TerrainShape & { groundName(x: number, y: number): string; banked(x: number, y: number): boolean } {
  const W = map.width, H = map.height;
  edge = Math.min(edge, map.minLevel * LEVEL_HEIGHT - 1.2); // the rim and the islets' cliffs drop below a floor dug under 0
  const profiles = new Map<number, Profile>();
  // rim vegetation between water and the end of the board is drawn as the water running on to fall (outflows.ts)
  const wet = waterEnds(map, riverSource(map)?.edge).spill;
  const groundName = (x: number, y: number) => {
    const k = map.terrainAt(x, y).kind;
    if (k === 'water' || k === 'deep' || k === 'falls' || k === 'stepstone' || wet.has(y * W + x)) return 'bed';
    return map.def.ground ? map.groundAt(x, y) ?? 'grass' : 'stone';
  };
  // a stair walled up until the siege breaks the wall is already the stair it will be
  const bared = new Set((map.def.mission?.events ?? []).flatMap((e) => e.effects).flatMap((f) => (f.type === 'terrain' && f.char === 's' ? f.cells.map((c) => c.y * W + c.x) : [])));
  const walks = (x: number, y: number) => map.terrainAt(x, y).walk || bared.has(y * W + x);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = map.terrainAt(x, y).kind;
    if (k !== 'stairs' && k !== 'ramp' && !bared.has(y * W + x)) continue;
    const own = map.levelAt(x, y), cave = map.hasRoof(x, y);
    let best: Profile | null = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (!map.inBounds(nx, ny)) continue;
      const cands = cave ? (map.terrainAt(nx, ny).walk && map.canClimb(x, y, nx, ny) ? [map.levelAt(nx, ny)] : [])
        : [...(walks(nx, ny) ? [map.levelAt(nx, ny)] : []), ...(map.hasDeck(nx, ny) ? [map.surfaceLevel(nx, ny, 1)] : [])];
      for (const hi of cands) {
        const ox = x - dx, oy = y - dy;
        const lo = Math.min(own, map.inBounds(ox, oy) && walks(ox, oy) ? map.levelAt(ox, oy) : own);
        // between two landings as high, the one straight up from the flight the breach bares
        if (hi <= own || (best && (hi < best.hi || (hi === best.hi && !bared.has(oy * W + ox))))) continue;
        // A gallery passing overhead is not a landing for the stair below.
        if (map.hasDeck(nx, ny) && hi === map.surfaceLevel(nx, ny, 1) && !map.canClimb(x, y, nx, ny, 0, 1)) continue;
        // from the floor behind it; in a longer flight, from where the cell below ends (a castle's meet halfway, below)
        best = { dx, dy, lo: map.def.upper || !map.inBounds(ox, oy) || !['stairs', 'ramp'].includes(map.terrainAt(ox, oy).kind) ? lo : own, hi };
      }
    }
    if (best) profiles.set(y * W + x, best);
  }
  // shared lattice noise (0.5 spacing) so neighbouring tops meet without cracks
  const bump = (wx: number, wz: number) => {
    const ix = Math.round(wx * 2), iz = Math.round(wz * 2);
    return (fbm(ix * 0.23, iz * 0.23, 256, 3, 3) - 0.5) * 0.09;
  };
  const latticeBump = (wx: number, wz: number) => {
    const fx = wx * 2, fz = wz * 2, x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0;
    const b = (i: number, j: number) => bump(i / 2, j / 2);
    return (b(x0, z0) * (1 - tx) + b(x0 + 1, z0) * tx) * (1 - tz) + (b(x0, z0 + 1) * (1 - tx) + b(x0 + 1, z0 + 1) * tx) * tz;
  };
  // a flight several cells long climbs evenly: two stairs in a row meet halfway between their levels
  const single = new Map([...profiles].map(([i, p]) => [i, { ...p }] as const));
  if (map.def.upper) for (const [i, p] of profiles) for (const s of [1, -1]) {
    const q = single.get(i + s * (p.dy * W + p.dx)), x = i % W, y = (i - x) / W;
    if (!q || q.dx !== p.dx || q.dy !== p.dy || map.hasRoof(x, y)) continue;
    const meet = (map.levelAt(x, y) + map.levelAt(x + s * p.dx, y + s * p.dy)) / 2;
    if (s > 0) p.hi = meet; else p.lo = meet;
  }
  const profile = (x: number, y: number) => profiles.get(y * W + x) ?? null;
  const { cells: descent, runs } = descentRuns(map);
  const ropeDeck: TerrainShape['ropeDeck'] = new Map();
  for (const run of runs) {
    if (!run.edge) continue;
    const span = ropeSpan(map, run);
    if (!span) continue;
    for (let s = -1; s < span.length; s++) {
      const p = span.a.clone().addScaledVector(span.d, s + .5);
      const slope = span.height(s + 1) - span.height(s);
      ropeDeck.set(Math.floor(p.z) * W + Math.floor(p.x), {
        height: span.height(s + .5), dx: slope * run.dx, dz: slope * run.dy, alongX: !!run.dx,
      });
    }
  }
  const stairTread = (p: Profile, x: number, y: number, u: number, v: number) => {
    // t runs from the low edge (0) to the edge facing the high side (1)
    const t = p.dx ? (p.dx > 0 ? u : 1 - u) : (p.dy > 0 ? v : 1 - v);
    const k = map.terrainAt(x, y).kind !== 'ramp' ? (Math.min(3, Math.floor(t * 4)) + 1) / 4 : t;
    return (p.lo + (p.hi - p.lo) * k) * LEVEL_HEIGHT;
  };
  const caveFloor = (x: number, y: number, u = 0.5, v = 0.5) => { const p = profile(x, y); return p ? stairTread(p, x, y, u, v) : map.groundY(x, y) + (SUNK[map.terrainAt(x, y).kind] ?? 0); };
  // How far a point lies under its cell's level. Water sinks its bed; between water and natural ground at the same level the
  // drop is a slope across the two cells instead of a step along the grid, so the waterline curves and rounds its corners.
  const sunkOf = (x: number, y: number) => SUNK[wet.has(y * W + x) ? 'deep' : map.terrainAt(x, y).kind] ?? 0;
  const banked = (x: number, y: number) => {
    if (!map.inBounds(x, y) || map.hasRoof(x, y) || descent.has(y * W + x) || profile(x, y)) return false;
    const k = map.terrainAt(x, y).kind, g = groundName(x, y);
    return k !== 'falls' && k !== 'void' && (g === 'bed' || (NATURAL.has(g) && map.terrainAt(x, y).walk));
  };
  const wild = map.def.environment?.look === 'twilight';
  const sunkAt = (x: number, y: number, u: number, v: number) => {
    const own = sunkOf(x, y);
    if (!banked(x, y)) return own;
    // the valley's river has bays and spits of its own: the shore strays up to a third of a cell from the grid
    const stray = (k: number) => (wild ? (fbm((x + u) * 0.8 + k, (y + v) * 0.8 - k, 256, 5, 2) - 0.5) * 1.3 : 0);
    const gx = x + u - 0.5 + THREE.MathUtils.clamp(stray(0), -0.35, 0.35), gz = y + v - 0.5 + THREE.MathUtils.clamp(stray(40), -0.35, 0.35), i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0, lv = map.levelAt(x, y);
    const at = (cx: number, cy: number) => Math.abs(cx - x) <= 1 && Math.abs(cy - y) <= 1 && banked(cx, cy) && map.levelAt(cx, cy) === lv ? sunkOf(cx, cy) : own;
    return (at(i0, j0) * (1 - fx) + at(i0 + 1, j0) * fx) * (1 - fz) + (at(i0, j0 + 1) * (1 - fx) + at(i0 + 1, j0 + 1) * fx) * fz;
  };
  const heightAt = (x: number, y: number, u = 0.5, v = 0.5) => {
    if (!map.inBounds(x, y) || map.terrainAt(x, y).kind === 'void') return edge; // open air between islets drops like the rim
    // over a cave the ground is its rock roof; the cave itself is drawn apart (cave.ts)
    if (map.hasRoof(x, y)) return map.surfaceY(x, y, 1) + (NATURAL.has(groundName(x, y)) ? latticeBump(x + u, y + v) : 0);
    const dc = descent.get(y * W + x);
    if (dc) return descentTread(dc, dc.dx ? (dc.dx > 0 ? u : 1 - u) : (dc.dy > 0 ? v : 1 - v)); // a way down: treads sinking away from its entry
    const p = profile(x, y);
    if (p) return stairTread(p, x, y, u, v);
    const kind = map.terrainAt(x, y).kind;
    const base = map.groundY(x, y) + sunkAt(x, y, u, v);
    return NATURAL.has(groundName(x, y)) ? base + latticeBump(x + u, y + v) : base;
  };
  const standY = (x: number, y: number, z = 0) => {
    const deck = ropeDeck.get(y * W + x);
    if (deck) return deck.height;
    if (z) return map.surfaceY(x, y, z);
    const p = profile(x, y);
    if (map.hasRoof(x, y)) return p ? (p.lo + p.hi) / 2 * LEVEL_HEIGHT : map.groundY(x, y) + (SUNK[map.terrainAt(x, y).kind] ?? 0);
    if (p) return (p.lo + (p.hi - p.lo) * (map.def.environment?.look === 'vault' ? 0.6 : 0.5)) * LEVEL_HEIGHT; // the vault's flights have five treads: the middle one
    return map.inBounds(x, y) && map.terrainAt(x, y).kind === 'stepstone' ? map.groundY(x, y) + STONE_TOP : heightAt(x, y);
  };
  return { heightAt, standY, caveFloor, profile, groundName, ropeDeck, banked };
}

// ---------------------------------------------------------------- painted grounds
/** Grounds with a painted material of their own (assets/textures/ground), in the order of the texture's layers. */
export const GROUND_LAYERS = ['grass', 'dirt', 'mud', 'rock', 'gravel', 'forest_floor', 'wet', 'bed'];
const NO_GROUND = [0, 0, 0, 0, 0, 0, 0, 0];
/** Painted file and darkening of each layer: the wet bank is the mud again, the riverbed the gravel under water. */
const GROUND_FILES: [string, number][] = [['grass', 1], ['dirt', 1], ['mud', 1], ['rock', 1], ['gravel', 1], ['forest_floor', 1], ['mud', 0.72], ['gravel', 0.6]];
let groundArray: THREE.DataArrayTexture | undefined;
/** One texture with a layer per painted ground. It starts as flat colours and takes the paintings as they load; it lives as long as the page. */
export function groundLayers(): THREE.DataArrayTexture {
  if (groundArray) return groundArray;
  const S = 512, data = new Uint8Array(S * S * 4 * GROUND_LAYERS.length);
  GROUND_LAYERS.forEach((g, l) => { const [r, gr, b] = GROUND_RGB[g]!; for (let i = 0; i < S * S; i++) data.set([r, gr, b, 255], (l * S * S + i) * 4); });
  const t = new THREE.DataArrayTexture(data, S, S, GROUND_LAYERS.length);
  groundArray = t;
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  if (typeof document === 'undefined') return t;
  GROUND_FILES.forEach(([file, dark], l) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = S;
      const x = c.getContext('2d')!; x.drawImage(img, 0, 0, S, S);
      const px = x.getImageData(0, 0, S, S).data;
      for (let i = 0; i < px.length; i++) data[l * S * S * 4 + i] = i % 4 === 3 ? 255 : px[i]! * dark;
      t.needsUpdate = true;
    };
    img.src = `assets/textures/ground/${file}.webp`;
  });
  return t;
}
/** The twilight look's grounds, modelled and seen from above (art/scripts/valley_ground.py), five cells to a tile, and which of them
 *  stands for each of GROUND_LAYERS: under the paving lies broken stone. */
const VALLEY = ['meadow', 'trail', 'mud', 'scree', 'woodland', 'bed'], VALLEY_OF = [0, 1, 2, 3, 3, 4, 3, 5];
const VALLEY_FLAT = [[47, 62, 28], [75, 61, 46], [42, 37, 28], [70, 66, 58], [42, 43, 20], [51, 51, 41]] as const;
/** Colour with its height, and relief: which way it faces (x, y), how open it is, how rough. Flat until the files are in; they live as long as the page. */
let valleyMaps: { colour: THREE.DataArrayTexture; relief: THREE.DataArrayTexture } | undefined;
function valleyLayers(quality: Quality) {
  if (valleyMaps) return valleyMaps;
  const S = quality === 'low' ? 512 : 1024, N = S * S * 4, colour = new Uint8Array(N * VALLEY.length), relief = new Uint8Array(N * VALLEY.length);
  VALLEY_FLAT.forEach(([r, g, b], l) => { for (let i = l * N; i < (l + 1) * N; i += 4) { colour.set([r, g, b, 80], i); relief.set([128, 128, 220, 230], i); } });
  const array = (data: Uint8Array<ArrayBuffer>, space: string) => {
    const t = new THREE.DataArrayTexture(data, S, S, VALLEY.length);
    t.colorSpace = space; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
  const maps = valleyMaps = { colour: array(colour, THREE.SRGBColorSpace), relief: array(relief, THREE.NoColorSpace) };
  if (typeof document === 'undefined') return maps;
  const pixels = async (file: string) => {
    const img = new Image(); img.src = `/assets/textures/valley/${file}.webp`; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(img, 0, 0, S, S);
    return x.getImageData(0, 0, S, S).data;
  };
  // all of them go up together: each upload is of the whole array
  Promise.all(VALLEY.map(async (name, l) => {
    const [c, n, o] = await Promise.all(['color', 'normal', 'orm'].map((k) => pixels(`${name}-${k}`)));
    for (let i = 0, q = l * N; i < N; i += 4, q += 4) {
      colour[q] = c![i]!; colour[q + 1] = c![i + 1]!; colour[q + 2] = c![i + 2]!; colour[q + 3] = o![i + 2]!;
      relief[q] = n![i]!; relief[q + 1] = n![i + 1]!; relief[q + 2] = o![i]!; relief[q + 3] = o![i + 1]!;
    }
  })).then(() => { maps.colour.needsUpdate = maps.relief.needsUpdate = true; }).catch((e) => console.error('[valley]', e));
  return maps;
}
/** The twilight look's ground, by the same weights as paintedGround: where two grounds meet the higher one wins, so grass closes
 *  over the edge of a trail blade by blade; no tile shows twice alike; its relief takes the light. */
function valleyGround<T extends THREE.MeshStandardMaterial>(m: T, quality: Quality): T {
  m.onBeforeCompile = (sh) => {
    const maps = valleyLayers(quality);
    sh.uniforms['uGround'] = { value: maps.colour }; sh.uniforms['uRelief'] = { value: maps.relief };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gw0; attribute vec4 gw1; varying vec4 vGw0; varying vec4 vGw1; varying vec2 vGuv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw0 = gw0; vGw1 = gw1; vGuv = position.xz * .2;');
    const weight = VALLEY.map((_, v) => VALLEY_OF.flatMap((to, i) => (to === v ? [`vGw${i < 4 ? 0 : 1}.${'xyzw'[i % 4]}`] : [])).join(' + '));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform mediump sampler2DArray uGround; uniform mediump sampler2DArray uRelief; varying vec4 vGw0; varying vec4 vGw1; varying vec2 vGuv;
      float vgHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vgNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(vgHash(i), vgHash(i + vec2(1, 0)), f.x), mix(vgHash(i + vec2(0, 1)), vgHash(i + 1.), f.x), f.y); }
      vec4 vgCol = vec4(0.), vgRel = vec4(0.); float vgAll = 0.;
      void vgLay(float w, float layer, vec4 at, float turn, vec2 dx, vec2 dy) {
        vec4 a = textureGrad(uGround, vec3(at.xy, layer), dx, dy), b = textureGrad(uGround, vec3(at.zw, layer), dx, dy);
        float t = smoothstep(.35, .65, turn + (b.a - a.a) * .5), k;
        vec4 c = mix(a, b, t), r = mix(textureGrad(uRelief, vec3(at.xy, layer), dx, dy), textureGrad(uRelief, vec3(at.zw, layer), dx, dy), t);
        k = w * w * exp2(c.a * 8.); vgCol += c * k; vgRel += r * k; vgAll += k;
      }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gwAll = min(1., dot(vGw0, vec4(1.)) + dot(vGw1, vec4(1.)));
        if (gwAll > .001) {
          float vgT = vgNoise(vGuv * 1.7 + 3.) * 6., vgI = floor(vgT); vec2 vgX = dFdx(vGuv), vgY = dFdy(vGuv);
          vec4 vgAt = vGuv.xyxy + vec4(vgHash(vec2(vgI, 1.)), vgHash(vec2(vgI, 2.)), vgHash(vec2(vgI + 1., 1.)), vgHash(vec2(vgI + 1., 2.)));
          vec2 vgA = vec2(0.), vgB = vec2(0.); float vgW; // the two that weigh most here
          ${weight.map((w, i) => `vgW = ${w}; if (vgW > vgA.x) { vgB = vgA; vgA = vec2(vgW, ${i}.); } else if (vgW > vgB.x) vgB = vec2(vgW, ${i}.);`).join('\n          ')}
          vgLay(vgA.x, vgA.y, vgAt, vgT - vgI, vgX, vgY); vgLay(vgB.x, vgB.y, vgAt, vgT - vgI, vgX, vgY);
          vgCol /= max(vgAll, 1e-5); vgRel /= max(vgAll, 1e-5);
          diffuseColor.rgb = mix(diffuseColor.rgb, vgCol.rgb, gwAll);
        } else vgRel = vec4(.5, .5, 1., 1.);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, vgRel.a, gwAll);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (gwAll > .001) { vec3 g = inverseTransformDirection(normalize(vNormal), viewMatrix); vec2 r = (vgRel.xy * 2. - 1.) * 1.15;
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(g.x + r.x, g.y * sqrt(max(.08, 1. - dot(r, r))), g.z - r.y, 0.)).xyz), gwAll)); }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float vgOpen = mix(1., vgRel.b, gwAll); reflectedLight.indirectDiffuse *= vgOpen; reflectedLight.directDiffuse *= .5 + .5 * vgOpen;`);
  };
  m.customProgramCacheKey = () => 'valley-ground';
  return m;
}
/** Under the masonry kit only the water's bed is this terrain's to show; the rest of it is there for the pointer. */
function onlyBed(m: THREE.MeshStandardMaterial) {
  const own = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    Object.assign(sh.uniforms, { bedTop: lampField.lmWater, bedPool: lampField.lmSeen, bedSize: lampField.lmS });
    sh.vertexShader = 'varying vec3 vBed;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvBed = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = 'varying vec3 vBed; uniform float bedTop; uniform sampler2D bedPool; uniform vec3 bedSize;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'if (vBed.y > bedTop + texture2D(bedPool, vBed.xz / bedSize.xz).g * 127.5 - 64.01) discard;\n#include <map_fragment>');
  };
  m.customProgramCacheKey = () => key + '-bed';
}

/** The ground material shows, per point, its painted grounds by weight (attributes gw0, gw1) and the plain detail under the rest. */
function paintedGround<T extends THREE.MeshStandardMaterial>(m: T): T {
  // shortcut: a WebGL shader patch, the WebGPU A/B keeps the flat colours (buildTerrain); port it as a node material if WebGPU ships
  m.onBeforeCompile = (sh) => {
    sh.uniforms['uGround'] = { value: groundLayers() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gw0; attribute vec4 gw1; varying vec4 vGw0; varying vec4 vGw1; varying vec2 vGuv;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvGw0 = gw0; vGw1 = gw1; vGuv = position.xz * 0.27;`);
    const layer = (i: number) => `vGw${i < 4 ? 0 : 1}.${'xyzw'[i % 4]} * texture(uGround, vec3(vGuv, ${i}.0)).rgb`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform mediump sampler2DArray uGround; varying vec4 vGw0; varying vec4 vGw1; varying vec2 vGuv;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float gwAll = dot(vGw0, vec4(1.0)) + dot(vGw1, vec4(1.0));
        if (gwAll > 0.001) {
          vec3 gwCol = ${GROUND_LAYERS.map((_, i) => layer(i)).join(' + ')};
          // the detail texture was multiplied in above: take it back out of the painted share
          diffuseColor.rgb = diffuseColor.rgb * (1.0 - gwAll) + gwCol;
        }`);
  };
  m.customProgramCacheKey = () => 'painted-ground';
  return m;
}

// ---------------------------------------------------------------- mesh builder
class Builder {
  pos: number[] = []; nor: number[] = []; uv: number[] = []; col: number[] = []; cell: number[] = []; gw: number[] = [];
  /** `gw`: per corner, how much of each painted ground (GROUND_LAYERS) shows there; none = the plain detail texture. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, uvs: number[], cols: THREE.Color[], cell: number, gw?: number[][]) {
    // a-b-c-d counter-clockwise seen from the front
    // normal from the diagonals: still right when one edge collapses (a cliff face tapering to a point); a quad with no area is
    // dropped, its zero normal would turn into NaN light that bloom smears over the whole screen
    const n = new THREE.Vector3().subVectors(c, a).cross(new THREE.Vector3().subVectors(d, b));
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = [a, b, c, d][i]!;
      this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z);
      this.uv.push(uvs[i * 2]!, uvs[i * 2 + 1]!);
      const k = cols[i]!; this.col.push(k.r, k.g, k.b);
      this.gw.push(...(gw?.[i] ?? NO_GROUND));
      this.cell.push(cell);
    }
  }
  /** Rounds the shading over faces that meet at less than 60 degrees, so displaced rock does not read as facets. */
  soften() {
    const sums = new Map<string, number[][]>(), key = (i: number) => `${Math.round(this.pos[i]! * 500)},${Math.round(this.pos[i + 1]! * 500)},${Math.round(this.pos[i + 2]! * 500)}`;
    for (let i = 0; i < this.pos.length; i += 3) { const k = key(i), l = sums.get(k), n = this.nor.slice(i, i + 3); if (l) l.push(n); else sums.set(k, [n]); }
    const out = this.nor.slice();
    for (let i = 0; i < this.pos.length; i += 3) {
      const [a, b, c] = this.nor.slice(i, i + 3) as [number, number, number], s = [0, 0, 0];
      for (const n of sums.get(key(i))!) if (n[0]! * a + n[1]! * b + n[2]! * c > 0.5) for (let k = 0; k < 3; k++) s[k]! += n[k]!;
      const len = Math.hypot(...s);
      for (let k = 0; k < 3; k++) out[i + k] = s[k]! / len;
    }
    this.nor = out;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('gw0', new THREE.Float32BufferAttribute(this.gw.filter((_, i) => i % 8 < 4), 4));
    g.setAttribute('gw1', new THREE.Float32BufferAttribute(this.gw.filter((_, i) => i % 8 >= 4), 4));
    return g;
  }
}

export interface Terrain {
  group: THREE.Group;
  shape: TerrainShape;
  /** Ground and decks, for picking: a hit on `deck` is the deck surface (z 1), and so is a hit on `roof`, the rock over caves. */
  ground: THREE.Mesh;
  deck: THREE.Mesh | null;
  roof: THREE.Mesh | null;
  /** Per-cell brightness (fog of war): 1 seen and lit, lower for remembered or unseen ground. Never black. */
  setTint(tint: Float32Array): void;
  /** Trees between the camera and what it looks at (view centre, heroes, selection) fold down so figures stay visible, and so
   *  do those standing where `clear` (cell x, y) says, such as round the lower floor on view. */
  occlude(eye: THREE.Vector3, targets: THREE.Vector3[], clear?: (x: number, y: number) => boolean): boolean;
  /** Thins the waterfalls' curtains, 1 as painted: they hang over the lower floor when it is on view. */
  cutDrum(sx: number, sz: number): void;
  fadeFalls(k: number): void;
  /** Parts the water before a gate behind a fall (waterfall.ts, fallGates): 0 whole, 1 clear. */
  partFalls?(gate: string, k: number): void;
  /** Loudness 0–1 of the map's waterfalls for a view centred on `at` from `dist` away. */
  roarAt(at: THREE.Vector3, dist: number, yaw?: number): { level: number; pan: number };
  update(dt: number, t: number): void;
  dispose(): void;
}

/** Follow the stone brush on exposed, flat ground, including paths painted in the world editor. */
export function paintedPaving(map: GameMap, shape: ReturnType<typeof terrainShape>) {
  const cells: number[] = [];
  if (!map.def.ground) return cells;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.def.ground[y]![x] === 's' && map.terrainAt(x, y).walk && shape.groundName(x, y) === 'stone' && !shape.profile(x, y) && !map.hasDeck(x, y))
      cells.push(y * map.width + x);
  }
  return cells;
}

/** How much of a trail lies on a point, 0–1: dirt cells are joined centre to centre, corner to corner too, so a line of them one
 *  cell wide winds like a footpath, and a block of them fills. */
function trailField(map: GameMap, groundName: (x: number, y: number) => string) {
  const on = (x: number, y: number) => map.inBounds(x, y) && groundName(x, y) === 'dirt';
  return (px: number, pz: number) => {
    // the line itself wanders, so no leg of it runs straight along the board
    const wx = px + (fbm(px * 0.45, pz * 0.45, 64, 71, 2) - 0.5) * 1.1, wz = pz + (fbm(px * 0.45, pz * 0.45, 64, 72, 2) - 0.5) * 1.1;
    const cx = Math.floor(wx), cz = Math.floor(wz);
    let best = 9;
    for (let y = cz - 1; y <= cz + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (!on(x, y)) continue;
      const ax = x + 0.5, az = y + 0.5;
      best = Math.min(best, Math.hypot(wx - ax, wz - az));
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) {
        if (!on(x + dx, y + dy) || (dx && dy && (on(x + dx, y) || on(x, y + dy)))) continue;
        const t = Math.min(1, Math.max(0, ((wx - ax) * dx + (wz - az) * dy) / (dx * dx + dy * dy)));
        best = Math.min(best, Math.hypot(wx - ax - dx * t, wz - az - dy * t));
      }
      if (on(x + 1, y) && on(x, y + 1) && on(x + 1, y + 1) && wx >= ax && wx <= ax + 1 && wz >= az && wz <= az + 1) best = 0;
    }
    return 1 - THREE.MathUtils.smoothstep(best + (fbm(wx * 1.3, wz * 1.3, 64, 61, 3) - 0.5) * 0.34, 0.2, 0.46);
  };
}
/** Swaps a wall's detail for one of the twilight paintings. */
function twilightWall(m: THREE.MeshStandardMaterial, file: 'cliff' | 'ashlar') {
  m.map = cached(`twilight-${file}`, () => {
    const t = new THREE.TextureLoader().load(`/assets/textures/twilight/${file}.webp`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  });
  m.color.setScalar(file === 'cliff' ? 1.9 : 1.7); // the vertex tints were made for the pale procedural detail
}

export function buildTerrain(map: GameMap, quality: Quality, edge?: number): Terrain & { shape: ReturnType<typeof terrainShape> } {
  const W = map.width, H = map.height;
  const shape = terrainShape(map, edge);
  const { profile, groundName } = shape, masonry = map.def.environment?.look === 'vault';
  // under the masonry kit (vault.ts) this mesh is only what the pointer hits and the water's bed: it lies a hand below the
  // paving and the treads, and a wall's cell is as low as the lowest room beside it, for its walls are thinner than the cell
  const under = masonry || map.def.environment?.look === 'twilight' ? 0.22 : 0;
  // and a ruin's floor and flights are the kit's too: the ground shows between its slabs
  const ruin = map.def.environment?.look === 'twilight';
  const heightAt: typeof shape.heightAt = ruin ? (x, y, u, v) => shape.heightAt(x, y, u, v) - (isPaved(map, x, y) ? 0.075 : map.inBounds(x, y) && map.terrainAt(x, y).kind === 'stairs' ? 0.22 : 0) : !masonry ? shape.heightAt : (x, y, u, v) => {
    if (!map.inBounds(x, y) || shape.groundName(x, y) === 'bed') return shape.heightAt(x, y, u, v);
    if (map.terrainAt(x, y).kind !== 'wall') return shape.heightAt(x, y, u, v) - (profile(x, y) ? under : 0.075);
    let low = Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (map.inBounds(x + dx, y + dy) && !['wall', 'void'].includes(map.terrainAt(x + dx, y + dy).kind)) low = Math.min(low, map.groundY(x + dx, y + dy));
    return (low === Infinity ? map.groundY(x, y) - 1 : low) - 0.6;
  };
  const tops = new Builder(), rock = new Builder(), ashlar = new Builder(), castle = castlePlan(map);
  // the rock over caves, top and faces, is a mesh of its own: the view of a lower level hides it (cave.ts)
  const roofTops = new Builder(), roofRock = new Builder();
  const group = new THREE.Group();
  group.name = 'terrain';
  // Ground types meet along lines of their own, not along the grid: each point weighs the four cells around it (those at its
  // own height), the weights of a same ground add up and are sharpened, and a slow noise bends where the point looks from.
  // So a path three cells wide reads as one path, its corners rounded and its edge wandering.
  const painted = rendererKind() === 'webgl', look = map.def.environment?.look ?? '', trail = look ? trailField(map, groundName) : null;
  const layerOf = (g: string) => GROUND_LAYERS.indexOf(look && g === 'wet' ? 'mud' : look && g === 'stone' ? 'wet' : g);
  const lie = (x: number, y: number) => { const g = groundName(x, y); return trail && g === 'dirt' ? 'grass' : g; };
  const blend = (wx: number, wz: number, x: number, y: number) => {
    const own = map.levelAt(x, y), mine = lie(x, y), out = new THREE.Color(0, 0, 0);
    const gx = wx + (fbm(wx * 0.8, wz * 0.8, 64, 21, 2) - 0.5) * 0.9 - 0.5, gz = wz + (fbm(wx * 0.8, wz * 0.8, 64, 37, 2) - 0.5) * 0.9 - 0.5;
    const i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0, sum = new Map<string, number>();
    for (const [cx, cy, w] of [[i0, j0, (1 - fx) * (1 - fz)], [i0 + 1, j0, fx * (1 - fz)], [i0, j0 + 1, (1 - fx) * fz], [i0 + 1, j0 + 1, fx * fz]] as const) {
      const g = map.inBounds(cx, cy) && map.levelAt(cx, cy) === own && Math.abs(cx - x) <= 1 && Math.abs(cy - y) <= 1 ? lie(cx, cy) : mine;
      sum.set(g, (sum.get(g) ?? 0) + w);
    }
    let tot = 0;
    for (const w of sum.values()) tot += w * w * w;
    // a painted ground brings its own colour (its share goes to the weights, its tint stays white); the others keep their flat one
    const gw = [...NO_GROUND];
    for (const [g, w] of sum) {
      const k = w * w * w / tot, l = painted ? layerOf(g) : -1;
      if (l < 0) out.add(lin(GROUND_RGB[g] ?? GROUND_RGB['grass']!).multiplyScalar(k)); else { gw[l] = k; out.addScalar(k); }
    }
    const n = 0.86 + fbm(wx * 0.35, wz * 0.35, 128, 9, 3) * 0.28;
    const walked = trail && mine !== 'stone' && mine !== 'bed' ? trail(wx, wz) : 0;
    if (walked > 0) { out.lerp(new THREE.Color(1, 1, 1), walked); gw.forEach((w, l) => (gw[l] = w * (1 - walked) + (l === 1 ? walked : 0))); }
    return { c: out.multiplyScalar(n), gw };
  };
  // cells where two grounds meet are cut finer, so the line between them can curve
  const mixed = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      if (map.inBounds(x + dx, y + dy) && map.levelAt(x + dx, y + dy) === map.levelAt(x, y) && groundName(x + dx, y + dy) !== groundName(x, y)) return true;
    return false;
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const tower = map.def.id.startsWith('raven_tower_');
  const raven = tower || map.def.id === 'raven_pass' || !!map.def.upper, stone = stoneDecks(map), craggy = !!map.def.upper && quality !== 'low';
  const rockCol = craggy ? new THREE.Color(0xd8d8d4) : lin(ROCK), ashCol = raven ? new THREE.Color(0xd0cec6) : lin(ASHLAR);
  const spilled = waterEnds(map, riverSource(map)?.edge).spill, MUD = lin(GROUND_RGB['mud']!);
  const isWater = (x: number, y: number) => { const k = map.terrainAt(x, y).kind; return k === 'water' || k === 'deep' || k === 'falls' || k === 'stepstone' || spilled.has(y * W + x); };
  const descent = descentRuns(map).cells;
  const tint = (c: THREE.Color, wy: number, wx: number) => c.clone().multiplyScalar(0.78 + fbm(wx * 0.5, wy * 0.7, 64, 51, 3) * 0.4);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ci = y * W + x;
    if (map.terrainAt(x, y).kind === 'void') continue; // nothing there: the walls of the cells around it are the islets' cliffs
    // the model's own crag, with the ledges its trees stand on, and its masonry (celestial_crags.py: WILD, soft)
    const ledge = () => 'Y&'.includes(map.char(x, y)) && ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) => map.inBounds(x + dx, y + dy) && map.levelAt(x, y) - map.levelAt(x + dx, y + dy) >= 2);
    if (castle && (map.terrainAt(x, y).kind === 'boulder' || map.hasRoof(x, y) || ledge() || (castle.within(x, y) && map.terrainAt(x, y).kind === 'wall'))) continue;
    const p = profile(x, y), dc = descent.get(ci), roofed = map.hasRoof(x, y), T = roofed ? roofTops : tops;
    if (dc) {
      // a way down: three treads per cell, each a step lower, with a riser where it drops from the one before
      const st = lin(GROUND_RGB['stone']!).multiplyScalar(0.9);
      const at = (t: number, s: number) => dc.dx ? V(x + (dc.dx > 0 ? t : 1 - t), 0, y + s) : V(x + s, 0, y + (dc.dy > 0 ? t : 1 - t));
      for (let k = 0; k < DESCENT_STEPS; k++) {
        const t0 = k / DESCENT_STEPS, t1 = (k + 1) / DESCENT_STEPS, h = descentTread(dc, (t0 + t1) / 2), above = descentTread(dc, t0 - 0.001 / dc.n);
        const q = [at(t0, 0), at(t0, 1), at(t1, 1), at(t1, 0)].map((v) => v.setY(h));
        const ord = q[1]!.clone().sub(q[0]!).cross(q[3]!.clone().sub(q[0]!)).y > 0 ? q : [q[0]!, q[3]!, q[2]!, q[1]!];
        tops.quad(ord[0]!, ord[1]!, ord[2]!, ord[3]!, ord.flatMap((v) => [v.x * 0.5, v.z * 0.5]), [st, st, st, st].map((c, i) => tint(c, h, x + i)), ci);
        const lo = Math.min(h, above), hi = Math.max(h, above); // a way down drops from the tread before, a way up climbs from it
        if (hi - lo < 0.005) continue;
        const r0 = at(t0, 0), r1 = at(t0, 1);
        ashlar.quad(r0.clone().setY(lo), r1.clone().setY(lo), r1.clone().setY(hi), r0.clone().setY(hi), [0, lo, 1, lo, 1, hi, 0, hi], [st, st, st, st].map((c) => c.clone().multiplyScalar(0.62)), ci);
      }
    } else if (p && !roofed && map.terrainAt(x, y).kind === 'stairs') {
      // four treads with risers, rising from the low edge toward the high side
      const st = tower ? new THREE.Color(0x706557) : lin(GROUND_RGB['gravel']!).multiplyScalar(1.08), own = castle?.within(x, y); // under the model's treads, only to be pointed at
      for (let k = 0; k < 4; k++) {
        const t0 = k / 4, t1 = (k + 1) / 4;
        const yTop = (p.lo + (p.hi - p.lo) * (k + 1) / 4) * LEVEL_HEIGHT - under, yLow = (p.lo + (p.hi - p.lo) * k / 4) * LEVEL_HEIGHT - under;
        const at = (t: number, s: number) => p.dx ? V(x + (p.dx > 0 ? t : 1 - t), 0, y + s) : V(x + s, 0, y + (p.dy > 0 ? t : 1 - t));
        const q = [at(t0, 0), at(t0, 1), at(t1, 1), at(t1, 0)].map((v) => v.setY(own ? yTop - 0.03 : yTop));
        const up = q[1]!.clone().sub(q[0]!).cross(q[3]!.clone().sub(q[0]!)).y > 0;
        const ord = up ? q : [q[0]!, q[3]!, q[2]!, q[1]!];
        tops.quad(ord[0]!, ord[1]!, ord[2]!, ord[3]!, ord.flatMap((v) => [v.x * 0.5, v.z * 0.5]), [st, st, st, st].map((c, i) => tint(c, yTop, x + i)), ci);
        if (own) continue;
        // riser facing the low side
        const r0 = at(t0, 0), r1 = at(t0, 1);
        const face = [r0.clone().setY(yLow), r1.clone().setY(yLow), r1.clone().setY(yTop), r0.clone().setY(yTop)];
        const out = new THREE.Vector3(p.dx ? -p.dx : 0, 0, p.dy ? -p.dy : 0);
        const fwd = face[1]!.clone().sub(face[0]!).cross(face[3]!.clone().sub(face[0]!)).dot(out) > 0;
        const f = fwd ? face : [face[1]!, face[0]!, face[3]!, face[2]!];
        rock.quad(f[0]!, f[1]!, f[2]!, f[3]!, [0, yLow, 1, yLow, 1, yTop, 0, yTop], [st, st, st, st].map((c) => c.clone().multiplyScalar(0.7)), ci);
      }
    } else {
      // flat or sloped top, 2 x 2 quads (4 x 4 where grounds meet) with blended corner colours
      const N = mixed(x, y) ? (look ? 6 : 4) : 2;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
        const pts = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(([u, v]) => V(x + u!, heightAt(x, y, u!, v!), y + v!));
        const mix = pts.map((q) => blend(q.x, q.z, x, y)), cols = mix.map((m) => m.c);
        if (!isWater(x, y)) cols.forEach((c, i) => { const w = wetness(map, isWater, pts[i]!.x, pts[i]!.z); if (w > 0) c.multiplyScalar(1 - w * 0.5).lerp(MUD, w * 0.35); }); // wet mud at the waterline
        T.quad(pts[0]!, pts[1]!, pts[2]!, pts[3]!, pts.flatMap((q) => [q.x * 0.5, q.z * 0.5]), cols, ci, mix.map((m) => m.gw));
      }
    }
    // walls toward every lower neighbour (or the board's edge): rock, or masonry under stone ground
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (castle?.within(x, y) && castle.within(nx, ny)) continue; // the model has walls and rock of its own
      const SEG = 4;
      // edge endpoints in local coords of this cell and of the neighbour
      const edge = (s: number): [number, number, number, number] => dx === 1 ? [1, s, 0, s] : dx === -1 ? [0, 1 - s, 1, 1 - s] : dy === 1 ? [1 - s, 1, 1 - s, 0] : [s, 0, s, 1];
      let higher = 0;
      for (let k = 0; k <= SEG; k++) { const [u, v, nu, nv] = edge(k / SEG); higher += heightAt(x, y, u, v) - heightAt(nx, ny, nu, nv); }
      if (higher <= 0.02 * (SEG + 1)) continue;
      const mason = !roofed && (groundName(x, y) === 'stone' || map.terrainAt(x, y).kind === 'wall' || descent.has(ci) || descent.has(ny * W + nx)); // a stairwell is lined with ashlar
      const b = roofed ? roofRock : mason ? ashlar : rock, base = mason ? ashCol : rockCol;
      // a cave's mouth: the face over open ground the cave floor steps onto keeps only its lintel, from the cave's ceiling up
      const lintel = roofed && !map.hasRoof(nx, ny) && map.inBounds(nx, ny) && map.terrainAt(nx, ny).walk && map.canClimb(x, y, nx, ny) ? caveCeiling(map, x, y) : -Infinity;
      for (let k = 0; k < SEG; k++) {
        const [u0, v0, nu0, nv0] = edge(k / SEG), [u1, v1, nu1, nv1] = edge((k + 1) / SEG);
        const t0 = heightAt(x, y, u0, v0), t1 = heightAt(x, y, u1, v1);
        const b0 = Math.max(lintel, Math.min(t0, heightAt(nx, ny, nu0, nv0))), b1 = Math.max(lintel, Math.min(t1, heightAt(nx, ny, nu1, nv1)));
        if (t0 - b0 < 0.005 && t1 - b1 < 0.005) continue;
        const p0x = x + u0, p0z = y + v0, p1x = x + u1, p1z = y + v1;
        const along0 = dx ? p0z : p0x, along1 = dx ? p1z : p1x;
        if (craggy && b === rock && Math.max(t0 - b0, t1 - b1) < 0.62 && NATURAL.has(groundName(x, y)) && !isWater(nx, ny)) {
          // a low step in open country is a bank of its own earth, leaning out, not a plank of rock
          const q = [V(p0x + dx * 0.2, b0, p0z + dy * 0.2), V(p1x + dx * 0.2, b1, p1z + dy * 0.2), V(p1x, t1, p1z), V(p0x, t0, p0z)] as const, g = q.map((v) => blend(v.x, v.z, x, y));
          // wound to face out: this material, unlike the rock's, has only one side
          const out = q[1].clone().sub(q[0]).cross(q[3].clone().sub(q[0])), o = out.x * dx + out.z * dy > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
          tops.quad(q[o[0]!]!, q[o[1]!]!, q[o[2]!]!, q[o[3]!]!, o.flatMap((i) => [q[i]!.x * 0.5, q[i]!.z * 0.5 + q[i]!.y * 0.5]), o.map((i) => g[i]!.c), ci, o.map((i) => g[i]!.gw));
          continue;
        }
        if (craggy && b === rock && Math.max(t0 - b0, t1 - b1) > 0.4) {
          // a real crag: rows of half a unit pushed about by a field that depends only on the place, so neighbours stay joined
          // a plain face set back in the rock closes the cracks between walls of different height
          const ix = dx * 0.34, iz = dy * 0.34;
          b.quad(V(p0x - ix, b0, p0z - iz), V(p1x - ix, b1, p1z - iz), V(p1x - ix, t1 - 0.02, p1z - iz), V(p0x - ix, t0 - 0.02, p0z - iz), [along0, b0, along1, b1, along1, t1, along0, t0].map((v) => v * 0.2), Array(4).fill(tint(base, b0, along0).multiplyScalar(0.5)), ci);
          const rows = Math.max(2, Math.round(Math.max(t0 - b0, t1 - b1) / 0.5));
          const at = (px: number, pz: number, lo: number, hi: number, r: number) => {
            const py = lo + (hi - lo) * r / rows, f = 0.62 * Math.min(1, (hi - py) / 0.45) * Math.min(1, (py - lo) / 0.3);
            const ledge = Math.round(py * 0.9) * 3.1;
            return V(px + (fbm(px * 0.7 + ledge, pz * 0.7 + py * 0.45, 64, 71, 3) - 0.5 + dx * 0.16) * f, py, pz + (fbm(px * 0.7 + py * 0.45, pz * 0.7 + ledge, 64, 83, 3) - 0.5 + dy * 0.16) * f);
          };
          for (let r = 0; r < rows; r++) {
            const q = [at(p0x, p0z, b0, t0, r), at(p1x, p1z, b1, t1, r), at(p1x, p1z, b1, t1, r + 1), at(p0x, p0z, b0, t0, r + 1)] as const, al = [along0, along1, along1, along0];
            b.quad(...q, q.flatMap((v, i) => [al[i]! * 0.2, v.y * 0.2]), q.map((v, i) => tint(base, v.y, al[i]!)), ci);
          }
          continue;
        }
        b.quad(V(p0x, b0, p0z), V(p1x, b1, p1z), V(p1x, t1, p1z), V(p0x, t0, p0z),
          [along0, b0, along1, b1, along1, t1, along0, t0].map(v => v * (raven && mason ? .25 : .5)),
          [tint(base, b0, along0), tint(base, b1, along1), tint(base, t1, along1), tint(base, t0, along0)], ci);
      }
    }
  }
  // walls are double-sided: their winding depends on which side of the edge is higher
  const drum = tower ? towerDrum(map, shape) : null;
  if (drum) group.add(drum.group);
  const gd = groundDetail(), rd = rockDetail(), ad = ashlarDetail();
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, map: gd.map, normalMap: quality === 'low' ? null : gd.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.96, metalness: 0 });
  const topMat = look ? valleyGround(plain, quality) : paintedGround(plain);
  const rockMat = craggy ? rockSurface(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })) : new THREE.MeshStandardMaterial({ vertexColors: true, map: rd.map, normalMap: quality === 'low' ? null : rd.normalMap, roughness: 0.93, side: THREE.DoubleSide });
  const ashMat = raven ? ashlarMaterial() : new THREE.MeshStandardMaterial({ map: ad.map, normalMap: quality === 'low' ? null : ad.normalMap, roughness: 0.9 });
  ashMat.vertexColors = true;
  if (look) { twilightWall(rockMat, 'cliff'); twilightWall(ashMat, 'ashlar'); }
  if (ruin) { lit(topMat, 'valley', 0.5); lit(rockMat, 'cliff', 0.8); lit(ashMat, 'ashlar', 0.8); }
  ashMat.side = THREE.DoubleSide;
  if (craggy) { rock.soften(); [topMat, rockMat, ashMat].forEach(sliced); }
  const parts = [tops, rock, ashlar];
  const geos = parts.map((p) => p.geometry());
  const cells = parts.flatMap((p) => p.cell);
  const groundGeo = mergeGeometries(geos, true)!;
  geos.forEach((g) => g.dispose());
  const baseCol = Float32Array.from(groundGeo.getAttribute('color').array as Float32Array);
  const ground = new THREE.Mesh(groundGeo, [topMat, rockMat, ashMat]);
  ground.receiveShadow = true;
  ground.castShadow = !masonry;
  if (masonry) [topMat, rockMat, ashMat].forEach(onlyBed);
  if (masonry && sculptedPlan(map)) topMat.visible = rockMat.visible = ashMat.visible = false; // it brings its own beds and its own rock, open below the water's level; still there for the pointer
  ground.name = 'terrain-ground';
  group.add(ground);
  // Preserve the terrain for picking. The bevelled tops sit below the tactical overlays.
  const paving = tower || look ? [] : paintedPaving(map, shape);
  if (tower) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!descent.has(y * W + x) && !profile(x, y) && !['wall', 'void'].includes(map.terrainAt(x, y).kind))
        paving.push(y * W + x);
    }
  }
  const road = paving.length ? new THREE.InstancedMesh(tileGeometry(paving.length), tower ? palaceFloor() : flagstones('limestone', quality !== 'low'), paving.length) : null;
  const tones: THREE.Color[] = [];
  if (road) {
    road.name = 'tower-causeway';
    if (map.def.upper) sliced(road.material as THREE.Material);
    road.receiveShadow = true;
    const pose = new THREE.Matrix4();
    paving.forEach((cell, i) => {
      const x = cell % W, y = Math.floor(cell / W);
      const { column, row, turn } = stoneAt(x, y);
      const verge = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) =>
        map.inBounds(x + dx, y + dy) && ['void', 'wall'].includes(map.terrainAt(x + dx, y + dy).kind) && !map.hasDeck(x + dx, y + dy));
      const damp = fbm(x * .37, y * .37, 32, 113);
      const chipped = verge && damp > .62 && turn % 2 === 0;
      road.geometry.getAttribute('slab').setXY(i, chipped ? 2 : column, chipped ? 0 : 3 - row);
      tones.push(new THREE.Color(0xb9cfe5).lerp(new THREE.Color(0x87a069), verge ? damp : 0));
      road.setMatrixAt(i, pose.makeRotationY(turn * Math.PI / 2).setPosition(x + .5, heightAt(x, y) - .095, y + .5));
    });
    group.add(road);
  }
  let roof: THREE.Mesh | null = null, roofCells: number[] = [], roofBase: Float32Array | null = null;
  if (roofTops.pos.length) {
    const rg = [roofTops.geometry(), roofRock.geometry()];
    roof = new THREE.Mesh(mergeGeometries(rg, true)!, [topMat, rockMat]);
    rg.forEach((g) => g.dispose());
    roofCells = [...roofTops.cell, ...roofRock.cell];
    roofBase = Float32Array.from(roof.geometry.getAttribute('color').array as Float32Array);
    roof.receiveShadow = roof.castShadow = true;
    roof.name = 'terrain-roof';
    group.add(roof);
  }

  // ---- river surface: one sheet over every water cell, at the shallow water's surface, 2 x 2 per cell so the shallows can
  // clear toward the shore (waterTint)
  const floods = new Map(sculptedPlan(map)?.floods?.map(([x, y, level]) => [y! * W + x!, level!])), runs = (x: number, y: number) => isWater(x, y) || floods.has(y * W + x);
  const wb: number[] = [], wc: number[] = [], wf: number[] = [], rivers = riverCells(map, runs);
  const flow = flowField(map, runs);
  if (!castle?.land) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // the sheet runs a cell past the water over sloping banks: where the ground rises through it is the waterline
    let src = runs(x, y) ? y * W + x : -1;
    if (src < 0 && NATURAL.has(groundName(x, y)) && !map.hasRoof(x, y) && map.terrainAt(x, y).kind !== 'void')
      for (let dy = -1; dy <= 1 && src < 0; dy++) for (let dx = -1; dx <= 1; dx++)
        if (map.inBounds(x + dx, y + dy) && isWater(x + dx, y + dy) && map.levelAt(x + dx, y + dy) === map.levelAt(x, y)) { src = (y + dy) * W + x + dx; break; }
    // a kit wall stands back in its cell: the water goes on under its near half
    const lap = src < 0 && masonry && map.terrainAt(x, y).kind === 'wall' ? ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).filter(([dx, dy]) => map.inBounds(x + dx, y + dy) && isWater(x + dx, y + dy)) : [];
    if (lap.length) src = (y + lap[0]![1]) * W + x + lap[0]![0];
    if (src < 0) continue;
    const s = (floods.get(src) ?? map.levelAt(src % W, Math.floor(src / W))) * LEVEL_HEIGHT - 0.05; const dim = !!map.def.upper && map.hasRoof(x, y); // no sky to mirror under the rock
    // under the open sky it is as clear as its bed is near: the waterline follows the ground, not the grid
    const deepAt = (vx: number, vz: number) => { const cx = Math.min(x, W - 1), cz = Math.min(y, H - 1); return s - heightAt(cx, cz, vx - cx, vz - cz); };
    const fine = ruin ? 4 : 2;
    for (let j = 0; j < fine; j++) for (let i = 0; i < fine; i++) {
      if (lap.length && !lap.some(([dx, dy]) => (dx ? i === (dx + 1) / 2 : j === (dy + 1) / 2))) continue;
      const x0 = x + i / fine, x1 = x0 + 1 / fine, z0 = y + j / fine, z1 = z0 + 1 / fine;
      for (const [vx, vz] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) { wb.push(vx, s, vz); wc.push(...(ruin ? riverTint(map, deepAt(vx, vz)) : waterTint(map, runs, vx, vz, rivers.has(src), !shape.banked(src % W, Math.floor(src / W)))).map((c, i) => (dim && i < 3 ? c * 0.22 : c))); wf.push(...flow(vx, vz)); }
    }
  }
  let water: THREE.Mesh | null = null;
  if (wb.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(wb, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(wc, 4));
    g.setAttribute('flow', new THREE.Float32BufferAttribute(wf, 2));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(wb.flatMap((v, i) => (i % 3 === 1 ? [] : [v * 0.25])), 2));
    g.computeVertexNormals();
    const river = riverMaterial(!!map.def.environment?.water, !!look);
    river.color.set(map.def.upper ? 0xa9c7bd : 0xffffff); // mountain water is grey and green, not blue
    water = new THREE.Mesh(g, river);
    water.receiveShadow = true;
    water.renderOrder = 2;
    group.add(water);
  }

  // ---- decks: bridges one cell wide are Blender trestle bridges (bridges.ts) over an invisible slab for picking; wider decks
  // are planks, stringers, posts down to the ground and rails where nobody steps on or off
  const bridges = buildBridges(map, (x, y) => heightAt(x, y));
  group.add(bridges.group);
  const deckGeos: THREE.BufferGeometry[] = [], postGeos: THREE.BufferGeometry[] = [], pickGeos: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    return g;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!map.hasDeck(x, y) || map.hasRoof(x, y) || stone.has(y * W + x)) continue; // a cave's roof is rock, not planks; a castle's floors are fortress.ts's
    const top = shape.standY(x, y, 1);
    if (tower) {
      const slab = stoneBox(.998, .32, .998);
      const uv = slab.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + x / 4, uv.getY(i) - y / 4);
      deckGeos.push(slab.translate(x + .5, top - .16, y + .5));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (map.def.deck?.[ny]?.[nx] !== ' ' || map.terrainAt(nx, ny).kind === 'void') continue;
        if (map.terrainAt(nx, ny).walk && map.canClimb(x, y, nx, ny, 1, 0)) continue;
        const edge = (length: number, height: number, depth: number, rise: number, offset = 0) => {
          const g = stoneBox(dx ? depth : length, height, dy ? depth : length);
          postGeos.push(g.translate(x + .5 + dx * .46 + dy * offset, top + rise, y + .5 + dy * .46 + dx * offset));
        };
        edge(1, .22, .21, -.09);
        edge(.96, .1, .29, -.25);
        if ((x * 7 + y * 3 + dx + dy) % 5 !== 0) {
          edge(.99, .09, .16, .43);
          for (const t of [-.38, 0, .38]) edge(.095, .38, .11, .2, t);
        } else edge(.23, .16, .2, .095, -.32);
      }
      continue;
    }
    const span = shape.ropeDeck.get(y * W + x);
    if (span) {
      const slab = new THREE.BoxGeometry(span.alongX ? 1 : PLANK_WIDTH, .07, span.alongX ? PLANK_WIDTH : 1);
      slab.applyMatrix4(new THREE.Matrix4().makeShear(span.dx, 0, 0, 0, 0, span.dz));
      pickGeos.push(slab.translate(x + .5, top - .035, y + .5));
      continue;
    }
    // trestle bridges (bridges.ts) and rope bridges over the void (sky-tower.ts) draw themselves: only the slab for picking
    if (masonry || bridges.cells.has(y * W + x) || map.terrainAt(x, y).kind === 'void') { pickGeos.push(box(1, 0.07, 1, x + 0.5, top - 0.035, y + 0.5)); continue; }
    const along = map.hasDeck(x + 1, y) || map.hasDeck(x - 1, y) ? 'x' : 'z';
    for (let i = 0; i < 5; i++) {
      const o = -0.4 + i * 0.2 + ((x * 3 + y * 5 + i) % 3 - 1) * 0.004;
      deckGeos.push(along === 'x' ? box(0.98, 0.07, 0.18, x + 0.5, top - 0.035, y + 0.5 + o) : box(0.18, 0.07, 0.98, x + 0.5 + o, top - 0.035, y + 0.5));
    }
    for (const s of [-0.32, 0.32]) postGeos.push(along === 'x' ? box(1, 0.16, 0.12, x + 0.5, top - 0.15, y + 0.5 + s) : box(0.12, 0.16, 1, x + 0.5 + s, top - 0.15, y + 0.5));
    // posts to the ground below (riverbed included); none on the abutments
    const below = heightAt(x, y);
    if (top - below > 0.6 && (x + y) % 2 === 0) for (const s of [-0.38, 0.38]) {
      const h = top - 0.2 - below + 0.1;
      postGeos.push(along === 'x' ? box(0.13, h, 0.13, x + 0.5, below - 0.1 + h / 2, y + 0.5 + s) : box(0.13, h, 0.13, x + 0.5 + s, below - 0.1 + h / 2, y + 0.5));
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (map.hasDeck(nx, ny)) continue;
      const step = map.inBounds(nx, ny) && map.terrainAt(nx, ny).walk && Math.abs(map.levelAt(nx, ny) - map.surfaceLevel(x, y, 1)) <= 2;
      if (step) continue;
      // rail: two posts and a top rail along this edge
      const ex = x + 0.5 + dx * 0.45, ez = y + 0.5 + dy * 0.45;
      const len = 1, horiz = dy !== 0;
      for (const s of [-0.45, 0.45]) postGeos.push(box(0.08, 0.62, 0.08, horiz ? ex + s : ex, top + 0.31, horiz ? ez : ez + s));
      postGeos.push(horiz ? box(len, 0.06, 0.07, ex, top + 0.6, ez) : box(0.07, 0.06, len, ex, top + 0.6, ez));
      postGeos.push(horiz ? box(len, 0.04, 0.05, ex, top + 0.32, ez) : box(0.05, 0.04, len, ex, top + 0.32, ez));
    }
  }
  let deck: THREE.Mesh | null = null;
  const woodMats: THREE.Material[] = [];
  if (deckGeos.length || pickGeos.length) {
    const planks = tower ? ashlarMaterial() : new THREE.MeshStandardMaterial({ map: woodTextures('warm').map, normalMap: woodTextures('warm').normalMap, roughness: 0.85, color: 0xc8b49a });
    const beams = tower ? ashlarMaterial() : new THREE.MeshStandardMaterial({ map: woodTextures('dark').map, roughness: 0.9, color: 0xa08c78 });
    woodMats.push(planks, beams);
    const slab = new THREE.MeshBasicMaterial({ visible: false });
    woodMats.push(slab);
    const deckGeo = mergeGeometries([...deckGeos, ...pickGeos], !tower)!;
    deckGeo.groups.forEach((g, i) => (g.materialIndex = i < deckGeos.length ? 0 : 1));
    deck = new THREE.Mesh(deckGeo, tower ? planks : [planks, slab]);
    deck.castShadow = deck.receiveShadow = true;
    deck.name = 'terrain-deck';
    group.add(deck);
    if (drum) deck.add(drum.arcade);
    if (postGeos.length) {
      const frame = new THREE.Mesh(mergeGeometries(postGeos)!, beams);
      frame.castShadow = frame.receiveShadow = true;
      deck.add(frame); // hidden with its planks (Board.setFloorView); both meshes sit at the origin
    }
    [...deckGeos, ...postGeos, ...pickGeos].forEach((g) => g.dispose());
  }

  // ---- vegetation and rocks on their cells
  const veg = vegetation(map, shape, quality);
  veg.group.name = 'vegetation';
  group.add(veg.group);

  const falls = buildWaterfalls(map, quality);
  group.add(falls.group);
  const descents = buildDescents(map);
  group.add(descents.group);
  const dressing = buildWaterDressing(map, shape, quality, isWater, { pebble: boulderGeometry(9), blades: bladeTexture() });
  group.add(dressing.group);

  const colAttr = groundGeo.getAttribute('color') as THREE.BufferAttribute;
  return {
    group, shape, ground, deck, roof,
    setTint(t) {
      const tintMesh = (attr: THREE.BufferAttribute, base: Float32Array, ids: number[]) => {
        const a = attr.array as Float32Array;
        for (let i = 0; i < ids.length; i++) { const k = t[ids[i]!] ?? 1; a[i * 3] = base[i * 3]! * k; a[i * 3 + 1] = base[i * 3 + 1]! * k; a[i * 3 + 2] = base[i * 3 + 2]! * k; }
        attr.needsUpdate = true;
      };
      tintMesh(colAttr, baseCol, cells);
      if (road) {
        const color = new THREE.Color();
        paving.forEach((cell, i) => road.setColorAt(i, color.copy(tones[i]!).multiplyScalar(t[cell]!)));
        road.instanceColor!.needsUpdate = true;
      }
      if (roof) tintMesh(roof.geometry.getAttribute('color') as THREE.BufferAttribute, roofBase!, roofCells);
      veg.setTint(t);
    },
    occlude: (eye, targets, clear) => veg.occlude(eye, targets, clear),
    cutDrum(sx, sz) { drum?.cutaway(sx, sz); },
    roarAt: falls.roarAt,
    fadeFalls: falls.fade,
    partFalls: falls.part,
    update(dt, t) {
      if (drum) drum.downstairs.visible = !deck?.visible;
      veg.update(dt, t); falls.update(t); FLOW_TIME.value = t;
    },
    dispose() {
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose(); });
      [topMat, rockMat, ashMat, ...woodMats].forEach((m) => m.dispose());
      drum?.dispose();
      road?.material.dispose();
      road?.dispose();
      veg.dispose();
      falls.dispose();
      descents.dispose();
      bridges.dispose();
      dressing.dispose();
      group.removeFromParent();
    },
  };
}

/** `calm`: a sheltered valley's water, its glints spread wide so a low sun does not burn a whole pond out. `own`: a fresh one, for water that is dressed further (river-model.ts). */
export function riverMaterial(calm = false, glow = false, own = false) {
  const make = () => {
    const n = cached('terrain-river-normal', () => paint(128, (x, y) => {
      const u = x / 128, v = y / 128;
      return { c: [128, 128, 255], h: fbm(u * 4, v * 4, 4, 77, 4) };
    }, 6, true).normalMap);
    const m = new THREE.MeshStandardMaterial({
      // not mirror-smooth: pin-point glints of the sun and torches turn into discs under bloom and the diorama blur
      vertexColors: true, transparent: true, opacity: 1, // colour and alpha per vertex: clear shallows, dark deeps (waterTint)
      roughness: calm ? 0.55 : 0.24, metalness: calm ? 0 : 0.1, normalMap: n,
      normalScale: new THREE.Vector2(0.45, 0.45), depthWrite: false,
    });
    // flow map: the ripples run along each vertex's `flow` (downstream, cells per second), two phases cross-faded so the
    // stretch never shows
    m.onBeforeCompile = (sh) => {
      sh.uniforms['uFlowTime'] = FLOW_TIME;
      sh.vertexShader = 'attribute vec2 flow;\nvarying vec2 vFlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = flow;');
      sh.fragmentShader = 'uniform float uFlowTime;\nvarying vec2 vFlow;\n' + sh.fragmentShader.replace(
        'vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;',
        `float fp0 = fract(uFlowTime * 0.5), fp1 = fract(uFlowTime * 0.5 + 0.5);
        vec2 fd = vFlow * vec2(1.0, -1.0) * 0.5; // world z runs against the texture's v
        vec3 mapN = mix(texture2D(normalMap, vNormalMapUv - fd * fp0).xyz, texture2D(normalMap, vNormalMapUv - fd * fp1 + 0.37).xyz, abs(1.0 - 2.0 * fp0)) * 2.0 - 1.0;`);
    };
    if (glow) twilightWater(m);
    return m;
  };
  return own ? make() : cached(`terrain-river${calm ? '-calm' : ''}${glow ? '-glow' : ''}`, make);
}
const FLOW_TIME = { value: 0 };

/** Water with a light of its own: pale clouds turning slowly under the surface and foam along the banks (the shallows are the
 *  sheet's most transparent part, waterTint), and the dark of the lower floor like everything else outdoors. */
function twilightWater(m: THREE.MeshStandardMaterial) {
  const own = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    Object.assign(sh.uniforms, underUniforms, lampField);
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform vec4 lmFire[12];' + UNDER_GLSL + LAMP_GLSL).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec2 wp = vWp.xz - vec2(.11, .05) * uFlowTime; // one drift for all: the flow turns, and following it would tear the clouds
      vec2 warp = vec2(hfNoise(wp * .9 + uFlowTime * .05), hfNoise(wp * .9 + 9. - uFlowTime * .04));
      float cloud = hfNoise(wp * 1.5 + warp * 2.2) * .62 + hfNoise(wp * 3.7 + warp * 3.) * .38;
      bool open = hfSpread <= 1. && hfUnder <= 0.;
      float lit = open ? .42 : 1. + hfUnder * (hfSpread > 1. ? 1.1 : 2.2); // under the vault the canal is a lamp
      if (hfSpread > 1.) cloud = mix(.34, cloud, .62) + smoothstep(.3, .75, hfNoise(wp * .3 + 4.)) * .34 - .13 + (hfNoise(wp * 9. + warp * 4.) - .5) * .16; // an open pool: banks of milk over dark water, and ripples
      if (hfSpread > 1.) { // under a roof the light comes up in places, and the rest is deep and black: it stays put while the clouds go by
        lit *= mix(.42, .8, smoothstep(.36, .74, hfNoise(vWp.xz * .31 + 21.) * .7 + hfNoise(vWp.xz * .83 + 5.) * .3));
        diffuseColor.rgb *= .5;
      }
      float vein = pow(1. - abs(2. * hfNoise(wp * 2.1 + warp * 1.7) - 1.), 9.);
      float bank = open ? smoothstep(.0, .06, vColor.a) * (1. - smoothstep(.06, .34, vColor.a)) * .72 : 1. - smoothstep(.5, .6, vColor.a);
      totalEmissiveRadiance += (mix(vec3(.008, .085, .12), vec3(.006, .15, .14), hfUnder) * smoothstep(.34, .78, cloud) + vec3(.03, .12, .14) * vein * .3 * (1. - hfUnder)) * lit;
      if (hfSpread > 1.) totalEmissiveRadiance += vec3(.002, .042, .041) * hfUnder * (.6 + .8 * cloud); // even its dark is water, never a hole
      float foam = bank * smoothstep(.62, .85, hfNoise(wp * 6. + warp * 2.) * .65 + bank * .35);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.6, .85, .88), foam * .8) * (1. - hfUnder * .7);
      diffuseColor.a = max(diffuseColor.a, foam * .85);
      if (lmOn > 0.) { // the fires on the quays, each drawn out towards the eye over the ripples
        vec3 toW = normalize(vWp - cameraPosition); vec2 far = normalize(toW.xz), side = vec2(-far.y, far.x);
        float a1 = hfNoise(wp * 7. + uFlowTime * .8) + hfNoise(wp * 17. - uFlowTime * 1.1) * .6 - .8, a2 = hfNoise(wp * 7. + 31. - uFlowTime * .7) - .5;
        vec2 slope = far * a1 * .2 + side * a2 * .07;
        vec3 way = reflect(toW, normalize(vec3(slope.x, 1., slope.y)));
        float seenFire = 0.;
        for (int i = 0; i < 12; i++) { vec3 L = lmFire[i].xyz - vWp; float d2 = dot(L, L), c = max(dot(way, L) * inversesqrt(d2), 0.); seenFire += lmFire[i].w * (pow(c, 110.) * 1.6 + pow(c, 26.) * .05) / (1. + d2 * .05); }
        totalEmissiveRadiance += vec3(1., .47, .14) * seenFire * .62;
      }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      if (hfUnder > 0.) { float k = hfDark(vWp); gl_FragColor = vec4(mix(gl_FragColor.rgb, hfMist(vWp), k), mix(gl_FragColor.a, 1., k)); }`);
  };
  m.customProgramCacheKey = () => 'twilight-water';
}

/** Downstream direction at any point of the water: away from the waterfalls along the water cells (breadth-first distance),
 *  averaged over the cells round the point. Water with no falls drifts gently one way, as it always did. */
function flowField(map: GameMap, isWater: (x: number, y: number) => boolean) {
  const W = map.width, H = map.height, dist = new Int32Array(W * H).fill(-1), queue: number[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!isWater(x, y) || map.terrainAt(x, y).kind === 'falls') continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => map.inBounds(x + dx!, y + dy!) && map.terrainAt(x + dx!, y + dy!).kind === 'falls')) { dist[y * W + x] = 0; queue.push(y * W + x); }
  }
  for (let h = 0; h < queue.length; h++) {
    const c = queue[h]!, x = c % W, y = (c - x) / W;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy, n = ny * W + nx;
      if (!map.inBounds(nx, ny) || dist[n] !== -1 || !isWater(nx, ny) || map.terrainAt(nx, ny).kind === 'falls') continue;
      dist[n] = dist[c]! + 1; queue.push(n);
    }
  }
  const cell = new Float32Array(W * H * 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = y * W + x;
    let fx = 0.6, fz = 0.25; // no falls upstream: the old drift
    if (dist[c]! >= 0) {
      fx = 0; fz = 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const n = (y + dy) * W + x + dx; if (map.inBounds(x + dx, y + dy) && dist[n]! >= 0) { fx += dx * (dist[n]! - dist[c]!); fz += dy * (dist[n]! - dist[c]!); } }
      const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
    }
    cell[c * 2] = fx; cell[c * 2 + 1] = fz;
  }
  return (px: number, pz: number): [number, number] => {
    let fx = 0, fz = 0, k = 0;
    for (const cx of [Math.floor(px - 0.5), Math.floor(px + 0.5)]) for (const cz of [Math.floor(pz - 0.5), Math.floor(pz + 0.5)]) {
      if (!map.inBounds(cx, cz) || !isWater(cx, cz)) continue;
      fx += cell[(cz * W + cx) * 2]!; fz += cell[(cz * W + cx) * 2 + 1]!; k++;
    }
    return k ? [fx / k, fz / k] : [0, 0];
  };
}

// ---------------------------------------------------------------- trees, thickets, boulders, tents and carts
/**
 * Conifer: a trunk and six tiers of branches. Each tier is a cone whose skirt is cut into drooping branch tips
 * (alternate rim vertices pushed out and down), soft-shaded, darker at the core and lighter at the tips.
 */
/** detail 0: far forest (cheap), 1: board at low quality, 2: board. */
export function coniferGeometry(seed: number, detail: 0 | 1 | 2 = 2): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.05, 0.12, 1.3, detail ? 7 : 4);
  trunk.translate(0, 0.65, 0);
  paintGeo(trunk, (p) => [0.3 + p.y * 0.03, 0.22, 0.15]);
  parts.push(trunk.toNonIndexed());
  const tiers = [3, 4, 6][detail]!, spokes = [5, 7, 9][detail]!, rows = [1, 2, 3][detail]!;
  for (let i = 0; i < tiers; i++) {
    const f = i / (tiers - 1);
    const r = 0.92 - f * 0.72, h = 0.78 - f * 0.22, y0 = 0.42 + i * (2.5 / tiers);
    const cone = new THREE.ConeGeometry(r, h, spokes * 2, rows, true);
    const pos = cone.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const t = Math.min(1, Math.max(0, (h / 2 - y) / h)); // 0 at the apex, 1 at the skirt (clamped: a hair below 0 makes ** NaN)
      const ang = Math.atan2(z, x), step = (Math.PI * 2) / (spokes * 2);
      const tip = Math.round(ang / step + i * 0.5) % 2 === 0 ? 1 : -1;
      const n = fbm(x * 3 + seed, z * 3 + i * 1.7, 64, seed + i, 2) - 0.5;
      const out = 1 + tip * 0.2 * t ** 1.5 + n * 0.25;
      pos.setXYZ(k, x * out, y - (tip > 0 ? 0.16 : 0.02) * t ** 2 + n * 0.06, z * out);
    }
    cone.computeVertexNormals();
    cone.translate(0, y0 + h / 2, 0);
    const shade = 1.3 + ((seed * 7 + i * 3) % 5) * 0.05;
    paintGeo(cone, (p) => {
      const tipness = Math.min(1, Math.hypot(p.x, p.z) / r);
      return [(0.1 + tipness * 0.09) * shade, (0.18 + tipness * 0.13 + f * 0.02) * shade, (0.11 + tipness * 0.04) * shade];
    });
    parts.push(cone.toNonIndexed());
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}
/** Dead or broadleaf tree: crooked trunk, a few limbs and sparse crowns of leaves. */
function broadleafGeometry(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.07, 0.14, 1.6, 6, 3);
  const tp = trunk.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < tp.count; k++) tp.setX(k, tp.getX(k) + Math.sin(tp.getY(k) * 2 + seed) * 0.06);
  trunk.translate(0, 0.8, 0);
  paintGeo(trunk, () => [0.22, 0.16, 0.11]);
  parts.push(trunk.toNonIndexed());
  for (let i = 0; i < 4; i++) {
    const a = seed + i * 1.7, crown = new THREE.IcosahedronGeometry(0.42 + (i % 2) * 0.12, 1);
    const cp = crown.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < cp.count; k++) { const n = fbm(cp.getX(k) * 4 + a, cp.getZ(k) * 4, 64, i + 3, 2); cp.setXYZ(k, cp.getX(k) * (0.8 + n * 0.5), cp.getY(k) * (0.7 + n * 0.4), cp.getZ(k) * (0.8 + n * 0.5)); }
    crown.computeVertexNormals();
    crown.translate(Math.cos(a) * 0.38, 1.5 + (i % 3) * 0.28, Math.sin(a) * 0.38);
    paintGeo(crown, (p) => [0.2 + (p.y - 1.4) * 0.05, 0.24 + (p.y - 1.4) * 0.06, 0.11]);
    parts.push(crown.toNonIndexed());
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}
function bushGeometry(seed: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = seed + i * 2.3, b = new THREE.IcosahedronGeometry(0.3 + (i % 3) * 0.08, 1);
    const bp = b.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < bp.count; k++) { const n = fbm(bp.getX(k) * 5 + a, bp.getZ(k) * 5, 64, i, 2); bp.setXYZ(k, bp.getX(k) * (0.8 + n * 0.5), bp.getY(k) * (0.75 + n * 0.4), bp.getZ(k) * (0.8 + n * 0.5)); }
    b.computeVertexNormals();
    b.translate(Math.cos(a) * 0.28, 0.25 + (i % 2) * 0.16, Math.sin(a) * 0.28);
    paintGeo(b, (p) => [0.14 + p.y * 0.08, 0.2 + p.y * 0.1, 0.09]);
    parts.push(b.toNonIndexed());
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}
/** Height of a stone's flat top: the usual one over its middle, so that a fern growing on it does not count. */
function flatTop(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), b = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute), tops = new Map<number, number>(), N = 10;
  for (let i = 0; i < p.count; i++) {
    const u = Math.floor((p.getX(i) - b.min.x) / (b.max.x - b.min.x) * N), v = Math.floor((p.getZ(i) - b.min.z) / (b.max.z - b.min.z) * N);
    if (u < 2 || v < 2 || u > N - 3 || v > N - 3) continue;
    tops.set(v * N + u, Math.max(tops.get(v * N + u) ?? -Infinity, p.getY(i)));
  }
  return [...tops.values()].sort((a, c) => a - c)[tops.size >> 1] ?? b.max.y;
}
/** A stepping stone: a boulder about a cell wide, sheared flat where a figure stands (at scale 1.15 the top is STONE_TOP over the water). */
function stoneGeometry(): THREE.BufferGeometry {
  const g = boulderGeometry(12), p = g.getAttribute('position') as THREE.BufferAttribute;
  const top = (0.45 + 0.03 + STONE_TOP) / 1.15; // from the sunk bed (SUNK.stepstone, planted 0.03 low) up to the stone's top
  for (let k = 0; k < p.count; k++) p.setY(k, Math.min(p.getY(k), top));
  g.computeVertexNormals();
  return g;
}

export function boulderGeometry(seed: number): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(0.45, 1);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), y = p.getY(k), z = p.getZ(k), n = fbm(x * 2.5 + seed, y * 2.5 + z * 2.5, 64, seed, 3);
    p.setXYZ(k, x * (0.75 + n * 0.5), Math.max(-0.12, y * (0.6 + n * 0.4)), z * (0.75 + n * 0.5));
  }
  g.computeVertexNormals();
  g.translate(0, 0.2, 0);
  const ng = g.toNonIndexed();
  g.dispose();
  ng.computeVertexNormals();
  const nr = ng.getAttribute('normal') as THREE.BufferAttribute;
  paintGeo(ng, (q, i) => { const moss = Math.max(0, nr.getY(i)) ** 2; return mix([0.34, 0.32, 0.29], [0.2, 0.26, 0.12], moss * 0.8) as RGB; });
  return ng;
}
function tentGeometry(): THREE.BufferGeometry {
  // Canvas sags between ridge and hem. A pair of oxblood bands follows the creases.
  const parts: THREE.BufferGeometry[] = [];
  const cloth = new THREE.PlaneGeometry(.96, 1, 24, 16);
  const pos = cloth.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getX(i), t = pos.getY(i) * 2, sag = Math.sin(Math.abs(t) * Math.PI);
    const fold = sag * (.054 + .014 * Math.cos(z * 32 + t * 3));
    pos.setXYZ(i, t * .46, .71 * (1 - Math.abs(t)) - fold, z);
  }
  cloth.computeVertexNormals();
  paintGeo(cloth, p => {
    const light = .61 + p.y * .6 + .06 * Math.sin(43 * p.z);
    const dye = Math.abs(Math.abs(p.z) - .36) < .025 ? [.48, .16, .08] : [.65, .53, .34];
    return dye.map(c => c * light);
  });
  parts.push(cloth.toNonIndexed());
  for (const side of [-1, 1]) {
    const flap = new THREE.Shape([new THREE.Vector2(-.43, 0), new THREE.Vector2(0, .69), new THREE.Vector2(.43, 0),
      new THREE.Vector2(.2, 0), new THREE.Vector2(0, .52), new THREE.Vector2(-.2, 0)]);
    const end = new THREE.ShapeGeometry(flap).rotateY(side < 0 ? Math.PI : 0).translate(0, 0, side * .43);
    paintGeo(end, p => [.45 + p.y * .24, .33 + p.y * .21, .19 + p.y * .18]);
    const pole = new THREE.CylinderGeometry(.017, .024, .79, 6).translate(0, .395, side * .46);
    paintGeo(pole, () => [.25, .16, .08]);
    parts.push(end.toNonIndexed(), pole.toNonIndexed());
  }
  const lining = new THREE.ConeGeometry(.39, .62, 4).translate(0, .28, 0);
  paintGeo(lining, () => [.15, .09, .04]);
  parts.push(lining.toNonIndexed());
  const g = mergeGeometries(parts)!;
  parts.forEach((q) => q.dispose());
  return g;
}
function cartGeometry(): THREE.BufferGeometry {
  // an abandoned handcart: bed, sideboards, one wheel off
  const parts: THREE.BufferGeometry[] = [];
  const wood = (g: THREE.BufferGeometry, k = 1) => { paintGeo(g, () => [0.3 * k, 0.21 * k, 0.13 * k]); parts.push(g.index ? g.toNonIndexed() : g); };
  wood(new THREE.BoxGeometry(0.8, 0.06, 0.5).translate(0, 0.32, 0));
  wood(new THREE.BoxGeometry(0.8, 0.18, 0.04).translate(0, 0.43, 0.24), 0.9);
  wood(new THREE.BoxGeometry(0.04, 0.18, 0.5).translate(-0.38, 0.43, 0), 0.9);
  wood(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10).rotateX(Math.PI / 2).translate(0.15, 0.22, -0.28), 0.7);
  wood(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10).rotateZ(Math.PI / 2.3).translate(-0.5, 0.06, 0.38), 0.7);
  wood(new THREE.BoxGeometry(0.9, 0.04, 0.04).rotateZ(-0.35).translate(0.65, 0.2, 0), 0.8);
  const g = mergeGeometries(parts)!;
  parts.forEach((q) => q.dispose());
  return g;
}
function paintGeo(g: THREE.BufferGeometry, fn: (p: THREE.Vector3, i: number) => number[]) {
  const p = g.getAttribute('position') as THREE.BufferAttribute, out = new Float32Array(p.count * 3), v = new THREE.Vector3();
  // authored in sRGB (what the eye sees); vertex colours are linear
  const L = (c: number) => Math.pow(Math.max(0, c), 2.2);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = fn(v, i); out.set([L(c[0]!), L(c[1]!), L(c[2]!)], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
}

interface Planted { mesh: THREE.InstancedMesh; cells: number[]; scales: number[]; base: THREE.Matrix4[]; tall: boolean; shrink: Float32Array }

/** Small things lying about (art/scripts/forest-props.sh): they dress a cell and block nothing. */
/** The twilight look's plants (art/scripts/twilight_forest.py), shared by every board that grows them. */
const TWILIGHT_MODELS: Record<string, string> = { tree_a: 'rellegar_tree_a', tree_b: 'rellegar_tree_b', tree_c: 'rellegar_tree_c', tree_d: 'rellegar_tree_d', bloom: 'rellegar_tree_bloom', bush_a: 'rellegar_bush_a', bush_c: 'rellegar_bush_b', under_a: 'rellegar_under_a', under_b: 'rellegar_under_b', vine: 'rellegar_vine' };
const LITTER = ['stump', 'log', 'roots', 'fern', 'deadwood', 'mushrooms', 'rubble_pile', 'rock_slab'];
const MODELS: Record<string, string> = { conifer: 'conifer_a', conifer_b: 'conifer_b', broadleaf: 'broadleaf_a', broadleaf_b: 'broadleaf_b', broadleaf_c: 'broadleaf_c', bush: 'bush_a', bush_b: 'bush_b', stone: 'stone_1', stone_b: 'stone_2', stone_c: 'stone_3',
  boulder: 'boulder_a', boulder_b: 'boulder_fern', boulder_c: 'rock_pair', boulder_d: 'rock_tall',
  ...Object.fromEntries(LITTER.map((k) => [k, k])) };

/** Lights a light crown as one soft mass: its few faces lean their normals out from the middle, so they stop reading as facets. */
function roundCrown(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const b = g.boundingBox!, mid = b.getCenter(new THREE.Vector3()).setY(b.min.y + (b.max.y - b.min.y) * 0.45), p = g.getAttribute('position'), n = g.getAttribute('normal');
  const out = new Float32Array(p.count * 3), v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).sub(mid).normalize().multiplyScalar(1.6).add(w.fromBufferAttribute(n, i)).normalize().toArray(out, i * 3);
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

/** Plants on a castle's board from which their light versions are used. */
const CROWD = 400;

const forestLoader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
/** One mesh of assets/models/environment/forest with its geometry in real size. The caller owns and disposes it. */
export async function forestModel(file: string): Promise<THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>> {
  const gltf = await forestLoader.loadAsync(`/assets/models/environment/forest/${file}.glb`);
  let src: THREE.Mesh | undefined;
  gltf.scene.traverse((o) => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
  if (!src) throw Error('No mesh in ' + file);
  gltf.scene.updateMatrixWorld(true);
  // meshopt quantisation keeps the real size in the node's transform; positions are normalised ints, so go through floats first
  const pa = src.geometry.getAttribute('position'), fp = new Float32Array(pa.count * 3);
  for (let i = 0; i < pa.count; i++) { fp[i * 3] = pa.getX(i); fp[i * 3 + 1] = pa.getY(i); fp[i * 3 + 2] = pa.getZ(i); }
  src.geometry.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  src.geometry.applyMatrix4(src.matrixWorld);
  const m = src.material as THREE.MeshStandardMaterial;
  m.roughness = 0.95; m.metalness = 0;
  return src as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

function vegetation(map: GameMap, shape: TerrainShape, quality: Quality) {
  const W = map.width, group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  if (map.def.upper) sliced(mat);
  const hash = (x: number, y: number, k = 0) => { let h = (x * 73856093) ^ (y * 19349663) ^ (k * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** Each plant kind is drawn as several species; the first is the procedural stand-in until its model (MODELS) has loaded. */
  const VARIANTS: Record<string, string[]> = { conifer: ['conifer', 'conifer_b'], broadleaf: ['broadleaf', 'broadleaf_b', 'broadleaf_c'], bush: ['bush', 'bush_b'], stone: ['stone', 'stone_b', 'stone_c'], boulder: ['boulder', 'boulder_b', 'boulder_c', 'boulder_d'] };
  const twilight = map.def.environment?.look === 'twilight';
  if (twilight) Object.assign(VARIANTS, { conifer: ['tree_a', 'tree_b', 'tree_c'], broadleaf: ['tree_d', 'tree_d', 'bloom'], bush: ['bush_a', 'bush_c'], under: ['under_a', 'under_a', 'under_b'] });
  const kinds: Record<string, { geo: THREE.BufferGeometry; list: { x: number; y: number; s: number; r: number; dx: number; dz: number }[]; tall: boolean }> = {
    conifer: { geo: coniferGeometry(1, quality === 'low' ? 1 : 2), list: [], tall: true },
    conifer_b: { geo: coniferGeometry(5, quality === 'low' ? 1 : 2), list: [], tall: true },
    broadleaf: { geo: broadleafGeometry(2), list: [], tall: true },
    broadleaf_b: { geo: broadleafGeometry(6), list: [], tall: true },
    broadleaf_c: { geo: broadleafGeometry(7), list: [], tall: true },
    bush: { geo: bushGeometry(3), list: [], tall: false },
    bush_b: { geo: bushGeometry(9), list: [], tall: false },
    boulder: { geo: boulderGeometry(4), list: [], tall: false },
    boulder_b: { geo: boulderGeometry(11), list: [], tall: false },
    boulder_c: { geo: boulderGeometry(12), list: [], tall: false },
    boulder_d: { geo: boulderGeometry(13), list: [], tall: false },
    // nothing to show for these until their model loads: a pebble too small to notice
    ...Object.fromEntries(LITTER.map((k) => [k, { geo: stoneGeometry().scale(0.05, 0.05, 0.05), list: [], tall: false }])),
    stone: { geo: stoneGeometry(), list: [], tall: false },
    stone_b: { geo: stoneGeometry(), list: [], tall: false },
    stone_c: { geo: stoneGeometry(), list: [], tall: false },
    tent: { geo: tentGeometry(), list: [], tall: false },
    ...(twilight ? Object.fromEntries(Object.keys(TWILIGHT_MODELS).map((k) => [k, { geo: stoneGeometry().scale(0.05, 0.05, 0.05), list: [], tall: k.startsWith('tree') || k === 'bloom' }])) : {}),
    cart: { geo: cartGeometry(), list: [], tall: false },
  };
  const dressed = dressedCells(map);
  const carved = !!sculptedPlan(map); // what stands in the way there is part of the work
  const { banks, spill } = waterEnds(map, riverSource(map)?.edge); // the source edge is the headwall's
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    const k = map.terrainAt(x, y).kind, h = hash(x, y);
    const put = (kind: string, s: number, n = 0, spread = 0.12) => kinds[VARIANTS[kind] ? VARIANTS[kind]![Math.floor(hash(x, y, 90 + n) * VARIANTS[kind]!.length)]! : kind]!.list.push({ x, y, s, r: hash(x, y, 9 + n) * Math.PI * 2, dx: (hash(x, y, 3 + n) - 0.5) * spread, dz: (hash(x, y, 5 + n) - 0.5) * spread });
    // water falling off the board runs between rocks, never into trees (outflows.ts)
    if (spill.has(y * W + x) || dressed.has(y * W + x)) continue; // drawn as water, or under a siege piece
    if (banks.has(y * W + x)) { put('boulder', 1.1 + hash(x, y, 1) * 0.4, 0, 0.15); put('boulder', 0.6 + hash(x, y, 2) * 0.3, 1, 0.6); continue; }
    if (k === 'tree') put(h < 0.78 ? 'conifer' : 'broadleaf', 1.0 + hash(x, y, 1) * 0.35);
    else if (k === 'thicket') {
      put('bush', 1.1 + hash(x, y, 1) * 0.5, 0, 0.3);
      if (quality === 'high' || quality === 'ultra') put('bush', 0.8 + hash(x, y, 2) * 0.4, 1, 0.5);
      if (h < 0.4) put('conifer', 0.55 + hash(x, y, 4) * 0.2, 2, 0.4);
    }
    else if (k === 'stepstone') put('stone', 1.15, 0, 0.03); // one boulder filling the cell, its flat top at STONE_TOP
    else if (k === 'boulder' && map.def.upper) continue; // a castle's crags are the kit's (fortress.ts)
    else if (k === 'boulder') { put('boulder', 1.25 + hash(x, y, 1) * 0.4, 0, 0.1); if (h < 0.5) put('boulder', 0.55, 1, 0.6); }
    else if (k === 'obstacle' && !carved && !hasIsletProp(map, x, y) && !map.def.decor.some((d) => stoodOn(d, x, y))) put(map.areaAt(x, y) === 'camp' ? 'tent' : 'cart', 1.0, 0, 0.04);
    else if (wildRubble(map, x, y)) { put('rubble_pile', 1.7 + hash(x, y, 1) * 0.4, 0, 0.1); if (h < 0.5) put('rock_slab', 0.7, 1, 0.5); }
    if (twilight) {
      const covered = map.hasRoof(x, y), open = k === 'floor' || covered, soft = map.groundAt(x, y) !== 'stone' && map.groundAt(x, y) !== 'dirt';
      if ((open || k === 'tree') && soft) for (let i = 0; i < (quality === 'low' ? 1 : 3); i++) { // round the figure's spot, never on it
        const a = hash(x, y, 50 + i) * Math.PI * 2, r = 0.4 + hash(x, y, 60 + i) * 0.14;
        if (hash(x, y, 70 + i) < 0.55) kinds[VARIANTS['under']![i]!]!.list.push({ x, y, s: 0.75 + hash(x, y, 80 + i) * 0.6, r: a * 3, dx: Math.cos(a) * r, dz: Math.sin(a) * r });
      }
      // a ledge is never a clean cut: leaves hang over it, fallen rock lies at its foot
      if (!covered && (NATURAL.has(map.groundAt(x, y) ?? '') || map.groundAt(x, y) === 'stone')) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy;
        if (!map.inBounds(nx, ny) || map.hasRoof(nx, ny) || map.levelAt(x, y) - map.levelAt(nx, ny) < 2 || map.canClimb(x, y, nx, ny)) continue;
        const o = hash(x * 5 + dx, y * 5 + dy, 30);
        if (o < 0.7) kinds['vine']!.list.push({ x, y, s: 0.8 + o * 0.5, r: Math.atan2(dx, dy), dx: dx * 0.46 + dy * (o - 0.35) * 0.4, dz: dy * 0.46 + dx * (o - 0.35) * 0.4 });
        if (o > 0.35) kinds[VARIANTS['boulder']![Math.floor(o * 40) % 4]!]!.list.push({ x: nx, y: ny, s: 0.5 + o * 0.5, r: o * 40, dx: -dx * 0.5 + dy * (o - 0.6), dz: -dy * 0.5 + dx * (o - 0.6) });
        if (o < 0.5) kinds[VARIANTS['bush']![Math.floor(o * 40) % 2]!]!.list.push({ x: nx, y: ny, s: 0.7 + o * 0.6, r: o * 50, dx: -dx * 0.42 - dy * 0.3, dz: -dy * 0.42 - dx * 0.3 });
      }
    }
    // the forest's litter: old wood and ferns where it is thick, a little of it on the open ground, by what that ground is
    const pick = (list: string[], n: number) => list[Math.floor(hash(x, y, n) * list.length)]!, g = map.groundAt(x, y), l = hash(x, y, 40);
    if (k === 'thicket' && l < 0.45) put(pick(['stump', 'log', 'roots', 'fern', 'fern'], 41), 0.9 + hash(x, y, 42) * 0.3, 5, 0.5);
    else if (k === 'tree' && l < 0.4) put(pick(['fern', 'mushrooms', 'roots'], 41), 0.7 + hash(x, y, 42) * 0.3, 5, 0.7);
    else if (k === 'floor' && !map.hasRoof(x, y) && !map.hasDeck(x, y)) {
      if (g === 'forest_floor' && l < 0.3) put(pick(['fern', 'mushrooms', 'deadwood', 'roots'], 41), 0.5 + hash(x, y, 42) * 0.25, 5, 0.7);
      else if ((g === 'gravel' || g === 'rock') && l < 0.3) put(pick(['rubble_pile', 'rock_slab'], 41), 0.5 + hash(x, y, 42) * 0.3, 5, 0.7);
      else if ((g === 'wet' || g === 'mud') && l < 0.15) put('deadwood', 0.55 + hash(x, y, 42) * 0.25, 5, 0.7);
    }
  }
  const planted: Planted[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [kind, { geo, list, tall }] of Object.entries(kinds)) {
    if (!list.length) { geo.dispose(); continue; }
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.name = `plant-${kind}`;
    const pl: Planted = { mesh, cells: [], scales: [], base: [], tall, shrink: new Float32Array(list.length).fill(1) };
    list.forEach((it, i) => {
      const wx = it.x + 0.5 + it.dx, wz = it.y + 0.5 + it.dz;
      const by = twilight && map.hasRoof(it.x, it.y) ? shape.standY(it.x, it.y, 1) : shape.heightAt(it.x, it.y); // on the hill over a room: hidden while the room is on view (Board.showFloor)
      q.setFromAxisAngle(up, it.r);
      const s = it.s * (tall ? 1.15 : 1);
      m4.compose(new THREE.Vector3(wx, by - 0.03, wz), q, new THREE.Vector3(s, s * (tall ? 1 + (it.s - 1) * 0.4 : 1), s));
      pl.base.push(m4.clone()); pl.cells.push(it.y * W + it.x); pl.scales.push(s);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    planted.push(pl);
    group.add(mesh);
  }
  // Trellis models of the first forest stage (tools/forest-prep.mjs) replace the procedural stand-ins as they load
  let gone = false;
  const loaded: { dispose(): void }[] = [];
  // hundreds of plants: their light versions (art/scripts/forest_far.py), or the wood outweighs the rest of the scene
  const crowd = !!map.def.upper && planted.reduce((n, p) => n + p.cells.length, 0) > CROWD;
  for (const p of planted) {
    const key = Object.keys(kinds).find((k) => kinds[k]!.geo === p.mesh.geometry)!, file = MODELS[key], shared = twilight && TWILIGHT_MODELS[key];
    if (shared) {
      loadKit(shared).then(([part]) => {
        if (gone || !part) return;
        p.mesh.geometry.dispose();
        p.mesh.geometry = part.geometry; p.mesh.material = part.material;
        p.mesh.boundingSphere = null; p.mesh.boundingBox = null;
      }).catch((e) => console.error('[forest]', shared, e));
      continue;
    }
    if (!file) continue;
    forestModel(crowd && !file.startsWith('stone') ? file + '_mid' : file).then((src) => {
      if (crowd && /^(conifer|broadleaf|bush)/.test(file)) roundCrown(src.geometry);
      if (key.startsWith('stone')) { // a stepping stone fills its cell, its flat top where the stand-in's is (STONE_TOP over the water)
        const b = new THREE.Box3().setFromBufferAttribute(src.geometry.getAttribute('position') as THREE.BufferAttribute), k = 0.92 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
        src.geometry.translate(-(b.min.x + b.max.x) / 2, -flatTop(src.geometry), -(b.min.z + b.max.z) / 2).scale(k, k, k).translate(0, (0.45 + 0.03 + STONE_TOP) / 1.15, 0);
      }
      const m = src.material as THREE.MeshStandardMaterial;
      if (map.def.upper) sliced(m);
      loaded.push(src.geometry, m);
      if (gone) { loaded.forEach((d) => d.dispose()); return; }
      p.mesh.geometry.dispose();
      p.mesh.geometry = src.geometry; p.mesh.material = m;
      p.mesh.boundingSphere = null; p.mesh.boundingBox = null; // cached from the stand-in
    }).catch((e) => console.error('[forest]', file, e));
  }
  // grass tufts on open natural ground: low, so they never hide a figure's base
  let tufts: THREE.InstancedMesh | null = null;
  const tuftCount = quality === 'low' ? 0 : quality === 'medium' ? 2 : 4;
  if (tuftCount) {
    const spots: THREE.Matrix4[] = [];
    for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
      const gname = map.groundAt(x, y) ?? '';
      if (!['grass', 'forest_floor', 'mud'].includes(gname ?? '') || spill.has(y * W + x) || map.hasRoof(x, y)) continue; // none floating over a cut-away cave
      const k = map.terrainAt(x, y).kind;
      if (!['floor', 'tree', 'thicket', 'boulder'].includes(k)) continue;
      const n = k === 'floor' ? tuftCount : tuftCount + 2;
      for (let i = 0; i < n; i++) {
        const u = 0.1 + hash(x, y, 20 + i) * 0.8, v = 0.1 + hash(x, y, 40 + i) * 0.8;
        if (k === 'floor' && Math.abs(u - 0.5) < 0.22 && Math.abs(v - 0.5) < 0.22) continue; // keep the figure's spot clear
        const s = 0.18 + hash(x, y, 60 + i) * 0.16;
        q.setFromAxisAngle(up, hash(x, y, 80 + i) * Math.PI);
        spots.push(new THREE.Matrix4().compose(new THREE.Vector3(x + u, shape.heightAt(x, y, u, v), y + v), q, new THREE.Vector3(s * 1.4, s, s * 1.4)));
      }
    }
    const cross = mergeGeometries([new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(Math.PI / 2)])!;
    const tmat = new THREE.MeshStandardMaterial({ map: bladeTexture(), alphaTest: 0.5, side: THREE.DoubleSide, color: twilight ? 0x2c6b46 : 0x6f7c3c, roughness: 1 });
    if (map.def.upper) sliced(tmat);
    tufts = new THREE.InstancedMesh(cross, tmat, spots.length);
    spots.forEach((m, i) => tufts!.setMatrixAt(i, m));
    tufts.receiveShadow = true;
    group.add(tufts);
  }
  const tmp = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), rot = new THREE.Quaternion();
  const col = new THREE.Color();
  return {
    group,
    setTint(t: Float32Array) {
      for (const p of planted) { p.cells.forEach((c, i) => p.mesh.setColorAt(i, col.setScalar(t[c] ?? 1))); if (p.mesh.instanceColor) p.mesh.instanceColor.needsUpdate = true; }
    },
    /** Shrinks tall plants standing near the line of sight from the eye to the target, in front of the target. */
    occlude(eye: THREE.Vector3, targets: THREE.Vector3[], clear?: (x: number, y: number) => boolean): boolean {
      const segs = targets.map((t) => { const d = new THREE.Vector3().subVectors(t, eye), len = d.length(); return { d: d.normalize(), len }; });
      let moving = false;
      const rel = new THREE.Vector3();
      for (const p of planted) {
        if (!p.tall) continue;
        p.base.forEach((b, i) => {
          b.decompose(pos, rot, scl);
          // trunk and crown: from a steep camera the crown crosses the line of sight well above the trunk
          const cleared = !!clear?.(Math.floor(pos.x), Math.floor(pos.z)), hides = cleared || segs.some(({ d, len }) => [1.2, 2.7].some((h) => {
            rel.copy(pos).setY(pos.y + h * scl.y).sub(eye);
            const along = rel.dot(d);
            return along > 0 && along < len - 0.6 && rel.addScaledVector(d, -along).length() < (twilight ? 2.1 : 1.25) * Math.max(1, scl.x);
          }));
          const want = cleared ? 0 : hides ? 0.14 : 1;
          const cur = p.shrink[i]!;
          if (Math.abs(cur - want) < 0.01) return;
          p.shrink[i] = cur + (want - cur) * 0.25;
          moving = true;
          tmp.compose(pos, rot, scl.clone().multiply(new THREE.Vector3(1, p.shrink[i]!, 1)));
          p.mesh.setMatrixAt(i, tmp);
          p.mesh.instanceMatrix.needsUpdate = true;
        });
      }
      return moving;
    },
    update(_dt: number, _t: number) { /* static: wind sway would cost a matrix upload per tree per frame */ },
    dispose() {
      gone = true;
      for (const p of planted) p.mesh.geometry.dispose();
      loaded.forEach((d) => d.dispose());
      if (tufts) { tufts.geometry.dispose(); (tufts.material as THREE.Material).dispose(); }
      mat.dispose();
    },
  };
}
