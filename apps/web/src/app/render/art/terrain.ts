/**
 * Outdoor terrain for maps with heights (Hito 06): the playfield's ground, cliffs, stairs, ramps, river, decks and
 * vegetation, built from the MapDef (elevation, deck, ground). Pure presentation: walkability, heights and sight are
 * decided by game-core; this only draws them so that what looks like a cliff is a cliff.
 * Everything is procedural and original (no external assets): tileable canvas textures, merged and instanced geometry.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LEVEL_HEIGHT, type GameMap } from '@aoth/game-core';
import { rendererKind } from '../renderer-kind';
import type { Quality } from './contracts';
import { cached, fbm, mix, paint, woodTextures, type RGB } from './textures';
import { ISLET_CROSSING, ISLET_FARM, type Laid } from './islet-pieces';
import { buildWaterfalls, fallPaths, riverSource } from './waterfall';
import { DESCENT_STEPS, buildDescents, descentRuns, descentTread } from './descent';
import { waterEnds } from './outflows';
import { buildBridges } from './bridges';
import { ashlarMaterial, onTowerRock, PLANK_WIDTH, ropeSpan, stoneBox } from './sky-tower';
import { towerDrum } from './tower-drum';
import { flagstones, stoneAt, tileGeometry } from './stone';
import { buildWaterDressing, riverCells, waterTint, wetness } from './water-dressing';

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
function bladeTexture() {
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
const NATURAL = new Set(['grass', 'dirt', 'mud', 'forest_floor', 'wet', 'gravel', 'rock']);

/** `edge`: how far the board's outer rim drops (deeper when it floats over a painted backdrop) */
export function terrainShape(map: GameMap, edge = -1.2): TerrainShape & { profile(x: number, y: number): Profile | null; groundName(x: number, y: number): string; banked(x: number, y: number): boolean } {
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
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = map.terrainAt(x, y).kind;
    if (k !== 'stairs' && k !== 'ramp') continue;
    const own = map.levelAt(x, y), cave = map.hasRoof(x, y);
    let best: Profile | null = null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (!map.inBounds(nx, ny)) continue;
      const cands = cave ? (map.terrainAt(nx, ny).walk && map.canClimb(x, y, nx, ny) ? [map.levelAt(nx, ny)] : [])
        : [...(map.terrainAt(nx, ny).walk ? [map.levelAt(nx, ny)] : []), ...(map.hasDeck(nx, ny) ? [map.surfaceLevel(nx, ny, 1)] : [])];
      for (const hi of cands) {
        if (hi <= own || (best && hi <= best.hi)) continue;
        // A gallery passing overhead is not a landing for the stair below.
        if (map.hasDeck(nx, ny) && hi === map.surfaceLevel(nx, ny, 1) && !map.canClimb(x, y, nx, ny, 0, 1)) continue;
        const ox = x - dx, oy = y - dy;
        const opp = map.inBounds(ox, oy) && map.terrainAt(ox, oy).walk ? map.levelAt(ox, oy) : own;
        best = { dx, dy, lo: Math.min(own, opp), hi };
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
    const k = map.terrainAt(x, y).kind === 'stairs' ? (Math.min(3, Math.floor(t * 4)) + 1) / 4 : t;
    return (p.lo + (p.hi - p.lo) * k) * LEVEL_HEIGHT;
  };
  const caveFloor = (x: number, y: number, u = 0.5, v = 0.5) => { const p = profile(x, y); return p ? stairTread(p, x, y, u, v) : map.groundY(x, y); };
  // How far a point lies under its cell's level. Water sinks its bed; between water and natural ground at the same level the
  // drop is a slope across the two cells instead of a step along the grid, so the waterline curves and rounds its corners.
  const sunkOf = (x: number, y: number) => SUNK[wet.has(y * W + x) ? 'deep' : map.terrainAt(x, y).kind] ?? 0;
  const banked = (x: number, y: number) => {
    if (!map.inBounds(x, y) || map.hasRoof(x, y) || descent.has(y * W + x) || profile(x, y)) return false;
    const k = map.terrainAt(x, y).kind, g = groundName(x, y);
    return k !== 'falls' && k !== 'void' && (g === 'bed' || (NATURAL.has(g) && map.terrainAt(x, y).walk));
  };
  const sunkAt = (x: number, y: number, u: number, v: number) => {
    const own = sunkOf(x, y);
    if (!banked(x, y)) return own;
    const gx = x + u - 0.5, gz = y + v - 0.5, i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0, lv = map.levelAt(x, y);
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
    if (z) return map.surfaceY(x, y, 1);
    const p = profile(x, y);
    if (map.hasRoof(x, y)) return p ? (p.lo + p.hi) / 2 * LEVEL_HEIGHT : map.groundY(x, y);
    if (p) return (p.lo + p.hi) / 2 * LEVEL_HEIGHT;
    return map.inBounds(x, y) && map.terrainAt(x, y).kind === 'stepstone' ? map.groundY(x, y) + STONE_TOP : heightAt(x, y);
  };
  return { heightAt, standY, caveFloor, profile, groundName, ropeDeck, banked };
}

// ---------------------------------------------------------------- painted grounds
/** Grounds with a painted material of their own (assets/textures/ground), in the order of the texture's layers. */
const GROUND_LAYERS = ['grass', 'dirt', 'mud', 'rock', 'gravel', 'forest_floor', 'wet', 'bed'];
const NO_GROUND = [0, 0, 0, 0, 0, 0, 0, 0];
/** Painted file and darkening of each layer: the wet bank is the mud again, the riverbed the gravel under water. */
const GROUND_FILES: [string, number][] = [['grass', 1], ['dirt', 1], ['mud', 1], ['rock', 1], ['gravel', 1], ['forest_floor', 1], ['mud', 0.72], ['gravel', 0.6]];
let groundArray: THREE.DataArrayTexture | null = null;
/** One texture with a layer per painted ground. It starts as flat colours and takes the paintings as they load; it lives as long as the page. */
function groundLayers(): THREE.DataArrayTexture {
  if (groundArray) return groundArray;
  const S = 512, data = new Uint8Array(S * S * 4 * GROUND_LAYERS.length);
  GROUND_LAYERS.forEach((g, l) => { const [r, gr, b] = GROUND_RGB[g]!; for (let i = 0; i < S * S; i++) data.set([r, gr, b, 255], (l * S * S + i) * 4); });
  const t = groundArray = new THREE.DataArrayTexture(data, S, S, GROUND_LAYERS.length);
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
/** The ground material shows, per point, its painted grounds by weight (attributes gw0, gw1) and the plain detail under the rest. */
function paintedGround<T extends THREE.MeshStandardMaterial>(m: T): T {
  // shortcut: a WebGL shader patch, the WebGPU A/B keeps the flat colours (buildTerrain); port it as a node material if WebGPU ships
  m.onBeforeCompile = (sh) => {
    sh.uniforms['uGround'] = { value: groundLayers() };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gw0; attribute vec4 gw1; varying vec4 vGw0; varying vec4 vGw1; varying vec2 vGuv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw0 = gw0; vGw1 = gw1; vGuv = position.xz * 0.27;');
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
  /** Cuts away (or brings back) the terrain pieces' ground over the caves, with the roof the board hides to look in. */
  cutRoof(on: boolean): void;
  /** Per-cell brightness (fog of war): 1 seen and lit, lower for remembered or unseen ground. Never black. */
  setTint(tint: Float32Array): void;
  /** Trees between the camera and what it looks at (view centre, heroes, selection) fold down so figures stay visible, and so
   *  do those standing where `clear` (cell x, y) says, such as round the lower floor on view. */
  occlude(eye: THREE.Vector3, targets: THREE.Vector3[], clear?: (x: number, y: number) => boolean): boolean;
  /** Thins the waterfalls' curtains, 1 as painted: they hang over the lower floor when it is on view. */
  cutDrum(sx: number, sz: number): void;
  fadeFalls(k: number): void;
  /** Loudness 0–1 of the map's waterfalls for a view centred on `at` from `dist` away. */
  roarAt(at: THREE.Vector3, dist: number): number;
  update(dt: number, t: number): void;
  dispose(): void;
}

/** Only flat, paved cells on the tower side of the suspended bridge. */
export function causewayCells(map: GameMap, shape: ReturnType<typeof terrainShape>) {
  return [...onTowerRock(map)].filter(i => {
    const x = i % map.width, y = Math.floor(i / map.width);
    return map.terrainAt(x, y).walk && shape.groundName(x, y) === 'stone' && !shape.profile(x, y) && !map.hasDeck(x, y);
  });
}

export function fortPaving(map: GameMap, shape: ReturnType<typeof terrainShape>) {
  const cells: number[] = [];
  if (map.def.id !== 'raven_pass') return cells;
  for (let y = 7; y <= 21; y++) for (let x = 36; x <= 43; x++) {
    if (map.terrainAt(x, y).walk && shape.groundName(x, y) === 'stone' && !shape.profile(x, y) && !map.hasDeck(x, y))
      cells.push(y * map.width + x);
  }
  return cells;
}

export function buildTerrain(map: GameMap, quality: Quality, edge?: number): Terrain {
  const W = map.width, H = map.height;
  const shape = terrainShape(map, edge);
  const { heightAt, profile, groundName } = shape;
  const tops = new Builder(), rock = new Builder(), ashlar = new Builder();
  // the rock over caves, top and faces, is a mesh of its own: the view of a lower level hides it (cave.ts)
  const roofTops = new Builder(), roofRock = new Builder();
  const group = new THREE.Group();
  group.name = 'terrain';
  // Ground types meet along lines of their own, not along the grid: each point weighs the four cells around it (those at its
  // own height), the weights of a same ground add up and are sharpened, and a slow noise bends where the point looks from.
  // So a path three cells wide reads as one path, its corners rounded and its edge wandering.
  const painted = rendererKind() === 'webgl';
  const blend = (wx: number, wz: number, x: number, y: number) => {
    const own = map.levelAt(x, y), mine = groundName(x, y), out = new THREE.Color(0, 0, 0);
    const gx = wx + (fbm(wx * 0.8, wz * 0.8, 64, 21, 2) - 0.5) * 0.9 - 0.5, gz = wz + (fbm(wx * 0.8, wz * 0.8, 64, 37, 2) - 0.5) * 0.9 - 0.5;
    const i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0, sum = new Map<string, number>();
    for (const [cx, cy, w] of [[i0, j0, (1 - fx) * (1 - fz)], [i0 + 1, j0, fx * (1 - fz)], [i0, j0 + 1, (1 - fx) * fz], [i0 + 1, j0 + 1, fx * fz]] as const) {
      const g = map.inBounds(cx, cy) && map.levelAt(cx, cy) === own && Math.abs(cx - x) <= 1 && Math.abs(cy - y) <= 1 ? groundName(cx, cy) : mine;
      sum.set(g, (sum.get(g) ?? 0) + w);
    }
    let tot = 0;
    for (const w of sum.values()) tot += w * w * w;
    // a painted ground brings its own colour (its share goes to the weights, its tint stays white); the others keep their flat one
    const gw = [...NO_GROUND];
    for (const [g, w] of sum) {
      const k = w * w * w / tot, l = painted ? GROUND_LAYERS.indexOf(g) : -1;
      if (l < 0) out.add(lin(GROUND_RGB[g] ?? GROUND_RGB['grass']!).multiplyScalar(k)); else { gw[l] = k; out.addScalar(k); }
    }
    const n = 0.86 + fbm(wx * 0.35, wz * 0.35, 128, 9, 3) * 0.28;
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
  const raven = tower || map.def.id === 'raven_pass';
  const rockCol = lin(ROCK), ashCol = raven ? new THREE.Color(0xd0cec6) : lin(ASHLAR);
  const spilled = waterEnds(map, riverSource(map)?.edge).spill, MUD = lin(GROUND_RGB['mud']!);
  const isWater = (x: number, y: number) => { const k = map.terrainAt(x, y).kind; return k === 'water' || k === 'deep' || k === 'falls' || k === 'stepstone' || spilled.has(y * W + x); };
  const descent = descentRuns(map).cells;
  const { pieces, covered, cut } = fittingPieces(map);
  const tint = (c: THREE.Color, wy: number, wx: number) => c.clone().multiplyScalar(0.78 + fbm(wx * 0.5, wy * 0.7, 64, 51, 3) * 0.4);

  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ci = y * W + x;
    if (map.terrainAt(x, y).kind === 'void') continue; // nothing there: the walls of the cells around it are the islets' cliffs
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
      const st = tower ? new THREE.Color(0x706557) : lin(GROUND_RGB['gravel']!).multiplyScalar(1.08);
      for (let k = 0; k < 4; k++) {
        const t0 = k / 4, t1 = (k + 1) / 4;
        const yTop = (p.lo + (p.hi - p.lo) * (k + 1) / 4) * LEVEL_HEIGHT, yLow = (p.lo + (p.hi - p.lo) * k / 4) * LEVEL_HEIGHT;
        const at = (t: number, s: number) => p.dx ? V(x + (p.dx > 0 ? t : 1 - t), 0, y + s) : V(x + s, 0, y + (p.dy > 0 ? t : 1 - t));
        const q = [at(t0, 0), at(t0, 1), at(t1, 1), at(t1, 0)].map((v) => v.setY(yTop));
        const up = q[1]!.clone().sub(q[0]!).cross(q[3]!.clone().sub(q[0]!)).y > 0;
        const ord = up ? q : [q[0]!, q[3]!, q[2]!, q[1]!];
        tops.quad(ord[0]!, ord[1]!, ord[2]!, ord[3]!, ord.flatMap((v) => [v.x * 0.5, v.z * 0.5]), [st, st, st, st].map((c, i) => tint(c, yTop, x + i)), ci);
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
      const N = mixed(x, y) && !covered.has(ci) ? 4 : 2;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const u0 = i / N, u1 = (i + 1) / N, v0 = j / N, v1 = (j + 1) / N;
        const sunk = covered.has(ci) ? 0.12 : 0; // under a terrain piece: just below its ground, still there for picking
        const pts = [[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(([u, v]) => V(x + u!, heightAt(x, y, u!, v!) - sunk, y + v!));
        const mix = pts.map((q) => blend(q.x, q.z, x, y)), cols = mix.map((m) => m.c);
        if (!isWater(x, y)) cols.forEach((c, i) => { const w = wetness(map, isWater, pts[i]!.x, pts[i]!.z); if (w > 0) c.multiplyScalar(1 - w * 0.5).lerp(MUD, w * 0.35); }); // wet mud at the waterline
        T.quad(pts[0]!, pts[1]!, pts[2]!, pts[3]!, pts.flatMap((q) => [q.x * 0.5, q.z * 0.5]), cols, ci, mix.map((m) => m.gw));
      }
    }
    // walls toward every lower neighbour (or the board's edge): rock, or masonry under stone ground
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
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
  const topMat = paintedGround(new THREE.MeshStandardMaterial({ vertexColors: true, map: gd.map, normalMap: quality === 'low' ? null : gd.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.96, metalness: 0 }));
  const rockMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: rd.map, normalMap: quality === 'low' ? null : rd.normalMap, roughness: 0.93, side: THREE.DoubleSide });
  const ashMat = raven ? ashlarMaterial() : new THREE.MeshStandardMaterial({ map: ad.map, normalMap: quality === 'low' ? null : ad.normalMap, roughness: 0.9 });
  ashMat.vertexColors = true;
  ashMat.side = THREE.DoubleSide;
  const parts = [tops, rock, ashlar];
  const geos = parts.map((p) => p.geometry());
  const cells = parts.flatMap((p) => p.cell);
  const groundGeo = mergeGeometries(geos, true)!;
  geos.forEach((g) => g.dispose());
  const baseCol = Float32Array.from(groundGeo.getAttribute('color').array as Float32Array);
  const ground = new THREE.Mesh(groundGeo, [topMat, rockMat, ashMat]);
  ground.receiveShadow = true;
  ground.castShadow = true;
  ground.name = 'terrain-ground';
  group.add(ground);
  // Preserve the terrain for picking. The bevelled tops sit below the tactical overlays.
  const paving = [...causewayCells(map, shape), ...fortPaving(map, shape)];
  if (tower) {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!descent.has(y * W + x) && !profile(x, y) && !['wall', 'void'].includes(map.terrainAt(x, y).kind))
        paving.push(y * W + x);
    }
  }
  const road = paving.length ? new THREE.InstancedMesh(tileGeometry(paving.length), flagstones('limestone', quality !== 'low'), paving.length) : null;
  const tones: THREE.Color[] = [];
  if (road) {
    road.name = 'tower-causeway';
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
  const wb: number[] = [], wc: number[] = [], wf: number[] = [], rivers = riverCells(map, isWater);
  const flow = flowField(map, isWater);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // the sheet runs a cell past the water over sloping banks: where the ground rises through it is the waterline
    let src = isWater(x, y) ? y * W + x : -1;
    if (src < 0 && NATURAL.has(groundName(x, y)) && !map.hasRoof(x, y) && map.terrainAt(x, y).kind !== 'void')
      for (let dy = -1; dy <= 1 && src < 0; dy++) for (let dx = -1; dx <= 1; dx++)
        if (map.inBounds(x + dx, y + dy) && isWater(x + dx, y + dy) && map.levelAt(x + dx, y + dy) === map.levelAt(x, y)) { src = (y + dy) * W + x + dx; break; }
    if (src < 0) continue;
    const s = map.groundY(x, y) - 0.05;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const x0 = x + i / 2, x1 = x0 + 0.5, z0 = y + j / 2, z1 = z0 + 0.5;
      // one tint for the whole river, piece under it or not: a clearer sheet over the pieces showed each one's edges
      for (const [vx, vz] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]] as const) { wb.push(vx, s, vz); wc.push(...waterTint(map, isWater, vx, vz, rivers.has(src), !shape.banked(src % W, Math.floor(src / W)))); wf.push(...flow(vx, vz)); }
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
    water = new THREE.Mesh(g, riverMaterial());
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
    if (!map.hasDeck(x, y) || map.hasRoof(x, y)) continue; // a cave's roof is rock, not planks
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
    if (bridges.cells.has(y * W + x) || map.terrainAt(x, y).kind === 'void') { pickGeos.push(box(1, 0.07, 1, x + 0.5, top - 0.035, y + 0.5)); continue; }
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
  const veg = vegetation(map, shape, quality, pieces, covered, cut);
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
    cutRoof(on) { ROOF_CUT.value = on ? 1 : 0; },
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

function riverMaterial() {
  return cached('terrain-river', () => {
    const n = cached('terrain-river-normal', () => paint(128, (x, y) => {
      const u = x / 128, v = y / 128;
      return { c: [128, 128, 255], h: fbm(u * 4, v * 4, 4, 77, 4) };
    }, 6, true).normalMap);
    const m = new THREE.MeshStandardMaterial({
      // not mirror-smooth: pin-point glints of the sun and torches turn into discs under bloom and the diorama blur
      vertexColors: true, transparent: true, opacity: 1, // colour and alpha per vertex: clear shallows, dark deeps (waterTint)
      roughness: 0.24, metalness: 0.1, normalMap: n,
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
    return m;
  });
}
const FLOW_TIME = { value: 0 };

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
  // a ridge tent of oiled canvas over two poles
  const shape = new THREE.Shape([new THREE.Vector2(-0.45, 0), new THREE.Vector2(0.45, 0), new THREE.Vector2(0, 0.62)]);
  const cloth = new THREE.ExtrudeGeometry(shape, { depth: 0.9, bevelEnabled: false }).translate(0, 0, -0.45);
  paintGeo(cloth, (p) => [0.5 + p.y * 0.12, 0.44 + p.y * 0.1, 0.32]);
  const pole = new THREE.CylinderGeometry(0.02, 0.02, 0.78, 5).translate(0, 0.39, 0.47);
  const pole2 = pole.clone().translate(0, 0, -0.94);
  for (const g of [pole, pole2]) paintGeo(g, () => [0.25, 0.18, 0.12]);
  const parts = [cloth.toNonIndexed(), pole.toNonIndexed(), pole2.toNonIndexed()];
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

// shortcut: a hand-placed layout per map id; move it into the MapDef once the editor places pieces
/** A terrain piece: file, top-left cell, quarter turns (0-3, counter-clockwise from above), size in cells, height scale, and
 *  lift of its ground over the cells' (under the water's surface for river beds, so the flowing sheet runs over them). */
type Piece = [file: string, x0: number, y0: number, turns?: number, size?: number | [w: number, h: number], height?: number, lift?: number, cut?: boolean];
const span = (size: Piece[4] = 4): [number, number] => typeof size === 'number' ? [size, size] : size;
/** Pieces painted from a map's own layout (art/scripts/islet-pieces.py), `[file, x, y, w, h, turns]` moved to where the map has
 *  that ground: cut to the cells that are plain ground at their level, so open air, water, stairs and pits stay the map's. */
const laid = (list: Laid[], dx: number, dy: number): Piece[] =>
  list.map(([file, x, y, w, h, turns]) => [file, x + dx, y + dy, turns, [w, h], undefined, undefined, true]);
const PIECES: Record<string, Piece[]> = {
  raven_pass: [
    // The Forest Edge (cells 1-12, 16-27): the path runs east from the heroes' spawn past a camp, a branch south to a broken wagon
    ['bosque-grande-2', 1, 16], ['campamento-1', 5, 16], ['bosque-grande-3', 9, 16],
    ['caminos-bosque-1', 1, 20], ['caminos-bosque-5', 5, 20], ['caminos-bosque-3', 9, 20, 1],
    ['bosque-grande-5', 1, 24], ['caminos-bosque-6', 5, 24], ['carromatos-3', 9, 24],
    // the river: bed and banks are pieces under the drawn water, which flows over them in one sheet; the stepping stones stay
    // cells of their own (rows 17 and 27: a roll to cross, a fall into the river), so these pieces have none painted
    // five in a row from under the bridge to the board's edge; the pool of the Raven Falls and its outlet keep the drawn bed
    ['rio-recto-2', 16, 10, 1, 4, 4, -0.12], ['rio-recto-1', 16, 14, 1, 4, 4, -0.12], ['rio-recto-4', 16, 18, 1, 4, 4, -0.12],
    ['rio-recto-2', 16, 22, 3, 4, 4, -0.12], ['rio-recto-1', 16, 26, 3, 4, 4, -0.12],
    // the two islets floating south of the pass (raven-islets.ts: six rows of open air under the board's 30)
    ...laid(ISLET_FARM, 0, 36), ...laid(ISLET_CROSSING, 28, 36),
  ],
  // the islets as boards of their own, one cell of open air round them
  rellegar_rest: laid(ISLET_CROSSING, 1, 1),
  saradyn_isle: laid(ISLET_FARM, 1, 1),
};
/** The pieces a map can lay and the cells under them. Whoever places them (this list today, the world editor tomorrow), none
 *  goes where water falls (fallPaths: the sheet and the ledge behind it are the map's) nor over a piece already laid. */
/** Level of a cell's open-air ground: over a cave (MapDef.roof) that is the rock roof, not the cave's floor. */
const topLevel = (map: GameMap, x: number, y: number) => map.hasRoof(x, y) ? map.surfaceLevel(x, y, 1) : map.levelAt(x, y);
/** Half a cell of its painting that a cut piece keeps round its cells (art/scripts/islet-pieces.py EDGE): neighbours overlap there. */
const PIECE_EDGE = 0.5;
/** Fragment code of a cut piece: gone off the map's piece ground (uCut: 1 ground, 0.5 ground over a cave), and dissolved into
 *  its neighbour over their shared edge. Both draw the overlap; a noise over the world says which one keeps each point, so the
 *  join is a ragged line with exactly one piece on it, never a straight seam, a gap or two surfaces fighting. */
const PIECE_CUT = `uniform sampler2D uCut;
uniform float uRoofCut;
uniform vec2 uCutSize;
uniform vec4 uCore;
varying vec2 vCell;
float pcHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pcNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(pcHash(i), pcHash(i + vec2(1.0, 0.0)), f.x), mix(pcHash(i + vec2(0.0, 1.0)), pcHash(i + 1.0), f.x), f.y); }
bool pcGround(vec2 p) { float m = texture2D(uCut, p / uCutSize).r; return m > 0.75 || (m > 0.25 && uRoofCut < 0.5); }
void pieceCut() {
  if (!pcGround(vCell)) discard;
  float t = (pcNoise(vCell * 2.3) * 0.7 + pcNoise(vCell * 7.0) * 0.3 - 0.5) * ${(PIECE_EDGE * 1.7).toFixed(2)};
  // a side with ground beyond it has a neighbour there: west and north keep from the line t on, east and south up to it
  // (0.07 over it each: where their grounds differ in height the higher laps the lower, with no crack between them)
  if (pcGround(vec2(uCore.x - 0.5, vCell.y)) ? vCell.x < uCore.x + t - 0.07 : vCell.x < uCore.x) discard;
  if (pcGround(vec2(uCore.z + 0.5, vCell.y)) ? vCell.x >= uCore.z + t + 0.07 : vCell.x >= uCore.z) discard;
  if (pcGround(vec2(vCell.x, uCore.y - 0.5)) ? vCell.y < uCore.y + t - 0.07 : vCell.y < uCore.y) discard;
  if (pcGround(vec2(vCell.x, uCore.w + 0.5)) ? vCell.y >= uCore.w + t + 0.07 : vCell.y >= uCore.w) discard;
}
`;
/** 1 while the lower floor is on view: the pieces' ground over a cave is cut away with its rock (Terrain.cutRoof). */
const ROOF_CUT = { value: 0 };
function fittingPieces(map: GameMap) {
  const W = map.width, falls = fallPaths(map), taken = new Set(falls), covered = new Set<number>(), cut = new Set<number>(), descent = descentRuns(map).cells;
  const pieces = (PIECES[map.def.id] ?? []).filter(([file, x0, y0, , size, , , cutting]) => {
    const [w, h] = span(size), cells: number[] = [];
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) cells.push(y * W + x);
    if (cutting) {
      // plain open ground at the piece's level (the commonest under it): anything else under the slab is cut away
      const plain = (c: number) => { const x = c % W, y = (c - x) / W; return map.inBounds(x, y) && ['floor', 'tree', 'thicket', 'boulder', 'rubble', 'obstacle'].includes(map.terrainAt(x, y).kind) && !descent.has(c) && !taken.has(c); };
      const land = cells.filter(plain), count = new Map<number, number>();
      for (const c of land) { const l = topLevel(map, c % W, (c - c % W) / W); count.set(l, (count.get(l) ?? 0) + 1); }
      const level = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
      for (const c of land) if (topLevel(map, c % W, (c - c % W) / W) === level) { taken.add(c); covered.add(c); cut.add(c); }
      return land.length > 0;
    }
    if (cells.some((c) => taken.has(c))) { console.warn('[pieces]', file, x0, y0, 'not laid: over a waterfall or another piece'); return false; }
    cells.forEach((c) => { taken.add(c); covered.add(c); });
    return true;
  });
  return { pieces, covered, cut };
}
/** Small things lying about (art/scripts/forest-props.sh): they dress a cell and block nothing. */
const LITTER = ['stump', 'log', 'roots', 'fern', 'deadwood', 'mushrooms', 'rubble_pile', 'rock_slab'];
const MODELS: Record<string, string> = { conifer: 'conifer_a', conifer_b: 'conifer_b', broadleaf: 'broadleaf_a', broadleaf_b: 'broadleaf_b', broadleaf_c: 'broadleaf_c', bush: 'bush_a', bush_b: 'bush_b', stone: 'stone_1', stone_b: 'stone_2', stone_c: 'stone_3',
  boulder: 'boulder_a', boulder_b: 'boulder_fern', boulder_c: 'rock_pair', boulder_d: 'rock_tall',
  ...Object.fromEntries(LITTER.map((k) => [k, k])) };

function vegetation(map: GameMap, shape: TerrainShape, quality: Quality, pieces: Piece[], covered: Set<number>, cut: Set<number>) {
  const W = map.width, group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
  const hash = (x: number, y: number, k = 0) => { let h = (x * 73856093) ^ (y * 19349663) ^ (k * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  /** Each plant kind is drawn as several species; the first is the procedural stand-in until its model (MODELS) has loaded. */
  const VARIANTS: Record<string, string[]> = { conifer: ['conifer', 'conifer_b'], broadleaf: ['broadleaf', 'broadleaf_b', 'broadleaf_c'], bush: ['bush', 'bush_b'], stone: ['stone', 'stone_b', 'stone_c'], boulder: ['boulder', 'boulder_b', 'boulder_c', 'boulder_d'] };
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
    cart: { geo: cartGeometry(), list: [], tall: false },
  };
  const { banks, spill } = waterEnds(map, riverSource(map)?.edge); // the source edge is the headwall's
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    const k = map.terrainAt(x, y).kind, h = hash(x, y);
    const put = (kind: string, s: number, n = 0, spread = 0.12) => kinds[VARIANTS[kind] ? VARIANTS[kind]![Math.floor(hash(x, y, 90 + n) * VARIANTS[kind]!.length)]! : kind]!.list.push({ x, y, s, r: hash(x, y, 9 + n) * Math.PI * 2, dx: (hash(x, y, 3 + n) - 0.5) * spread, dz: (hash(x, y, 5 + n) - 0.5) * spread });
    // water falling off the board runs between rocks, never into trees (outflows.ts)
    if (spill.has(y * W + x)) continue; // drawn as water
    if (covered.has(y * W + x) && k !== 'tree' && k !== 'stepstone') continue; // a piece brings its own rocks and plants; trees and stepping stones are cells of play
    if (banks.has(y * W + x)) { put('boulder', 1.1 + hash(x, y, 1) * 0.4, 0, 0.15); put('boulder', 0.6 + hash(x, y, 2) * 0.3, 1, 0.6); continue; }
    if (k === 'tree') put(h < 0.78 ? 'conifer' : 'broadleaf', 1.0 + hash(x, y, 1) * 0.35);
    else if (k === 'thicket') { put('bush', 1.1 + hash(x, y, 1) * 0.5, 0, 0.3); put('bush', 0.8 + hash(x, y, 2) * 0.4, 1, 0.5); if (h < 0.4) put('conifer', 0.55 + hash(x, y, 4) * 0.2, 2, 0.4); }
    else if (k === 'stepstone') put('stone', 1.15, 0, 0.03); // one boulder filling the cell, its flat top at STONE_TOP
    else if (k === 'boulder') { put('boulder', 1.25 + hash(x, y, 1) * 0.4, 0, 0.1); if (h < 0.5) put('boulder', 0.55, 1, 0.6); }
    else if (k === 'obstacle') put(map.areaAt(x, y) === 'camp' ? 'tent' : 'cart', 1.0, 0, 0.04);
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
  for (const { geo, list, tall } of Object.values(kinds)) {
    if (!list.length) { geo.dispose(); continue; }
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    const pl: Planted = { mesh, cells: [], scales: [], base: [], tall, shrink: new Float32Array(list.length).fill(1) };
    list.forEach((it, i) => {
      const wx = it.x + 0.5 + it.dx, wz = it.y + 0.5 + it.dz;
      const by = shape.heightAt(it.x, it.y);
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
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const p of planted) {
    const key = Object.keys(kinds).find((k) => kinds[k]!.geo === p.mesh.geometry)!, file = MODELS[key];
    if (!file) continue;
    loader.loadAsync(`/assets/models/environment/forest/${file}.glb`).then((gltf) => {
      let src: THREE.Mesh | undefined;
      gltf.scene.traverse((o) => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
      if (!src) return;
      gltf.scene.updateMatrixWorld(true);
      // meshopt quantisation keeps the real size in the node's transform; positions are normalised ints, so go through floats first
      const pa = src.geometry.getAttribute('position'), fp = new Float32Array(pa.count * 3);
      for (let i = 0; i < pa.count; i++) { fp[i * 3] = pa.getX(i); fp[i * 3 + 1] = pa.getY(i); fp[i * 3 + 2] = pa.getZ(i); }
      src.geometry.setAttribute('position', new THREE.BufferAttribute(fp, 3));
      src.geometry.applyMatrix4(src.matrixWorld);
      if (key.startsWith('stone')) { // a stepping stone fills its cell, its flat top where the stand-in's is (STONE_TOP over the water)
        const b = new THREE.Box3().setFromBufferAttribute(src.geometry.getAttribute('position') as THREE.BufferAttribute), k = 0.92 / Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
        src.geometry.translate(-(b.min.x + b.max.x) / 2, -b.max.y, -(b.min.z + b.max.z) / 2).scale(k, k, k).translate(0, (0.45 + 0.03 + STONE_TOP) / 1.15, 0);
      }
      const m = src.material as THREE.MeshStandardMaterial;
      m.roughness = 0.95; m.metalness = 0;
      loaded.push(src.geometry, m);
      if (gone) { loaded.forEach((d) => d.dispose()); return; }
      p.mesh.geometry.dispose();
      p.mesh.geometry = src.geometry; p.mesh.material = m;
      p.mesh.boundingSphere = null; p.mesh.boundingBox = null; // cached from the stand-in
    }).catch((e) => console.error('[forest]', file, e));
  }
  // terrain pieces: slabs of ground (art/scripts/piece-square.py) laid over the drawn ground; cells only place figures
  let cutMask: THREE.DataTexture | null = null;
  if (cut.size) {
    const data = new Uint8Array(W * map.height);
    cut.forEach((c) => { data[c] = map.hasRoof(c % W, Math.floor(c / W)) ? 128 : 255; }); // 128: ground over a cave, gone with its roof
    cutMask = new THREE.DataTexture(data, W, map.height, THREE.RedFormat);
    cutMask.needsUpdate = true;
  }
  for (const [file, x0, y0, turns = 0, size, height, lift = 0.08, cutting] of pieces) {
    loader.loadAsync(`/assets/models/environment/forest/pieces/${file}.glb`).then((gltf) => {
      if (gone) return;
      const [w, h] = span(size), odd = turns % 2 === 1, cells: number[] = [];
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (!cutting || cut.has(y * W + x)) cells.push(y * W + x);
      const level = cutting ? topLevel(map, cells[0]! % W, Math.floor(cells[0]! / W)) : map.levelAt(x0 + w / 2, y0 + h / 2);
      const e = cutting ? PIECE_EDGE : 0, sw = w + 2 * e, sh = h + 2 * e;
      gltf.scene.scale.set(odd ? sh : sw, height ?? 2 / (1 / sw + 1 / sh), odd ? sw : sh); // the height a square-fitted slab had before it was fitted
      gltf.scene.rotation.y = turns * Math.PI / 2;
      gltf.scene.position.set(x0 + w / 2, level * LEVEL_HEIGHT + lift, y0 + h / 2); // just over the drawn ground (sunk under it), which it hides
      gltf.scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.receiveShadow = true;
        const mat = m.material as THREE.MeshStandardMaterial;
        mat.roughness = 0.95; mat.metalness = 0;
        if (cutting && cutMask) {
          // shortcut: the cut is a WebGL shader patch; under the WebGPU renderer the slab shows whole until it gets a node material
          mat.onBeforeCompile = (sh) => {
            sh.uniforms['uCut'] = { value: cutMask }; sh.uniforms['uRoofCut'] = ROOF_CUT; sh.uniforms['uCutSize'] = { value: new THREE.Vector2(W, map.height) }; sh.uniforms['uCore'] = { value: new THREE.Vector4(x0, y0, x0 + w, y0 + h) };
            sh.vertexShader = 'varying vec2 vCell;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvCell = (modelMatrix * vec4(transformed, 1.0)).xz;');
            sh.fragmentShader = PIECE_CUT + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\npieceCut();');
          };
        }
        loaded.push(m.geometry, mat, ...(mat.map ? [mat.map] : []));
      });
      group.add(gltf.scene);
    }).catch((e) => console.error('[pieces]', file, e));
  }
  // grass tufts on open natural ground: low, so they never hide a figure's base
  let tufts: THREE.InstancedMesh | null = null;
  const tuftCount = quality === 'low' ? 0 : quality === 'medium' ? 2 : 4;
  if (tuftCount) {
    const spots: THREE.Matrix4[] = [];
    for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
      const gname = map.groundAt(x, y) ?? '';
      if (!['grass', 'forest_floor', 'mud'].includes(gname ?? '') || spill.has(y * W + x) || map.hasRoof(x, y) || covered.has(y * W + x)) continue; // none floating over a cut-away cave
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
    const tmat = new THREE.MeshStandardMaterial({ map: bladeTexture(), alphaTest: 0.5, side: THREE.DoubleSide, color: 0x6f7c3c, roughness: 1 });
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
          const hides = !!clear?.(Math.floor(pos.x), Math.floor(pos.z)) || segs.some(({ d, len }) => [1.2, 2.7].some((h) => {
            rel.copy(pos).setY(pos.y + h * scl.y).sub(eye);
            const along = rel.dot(d);
            return along > 0 && along < len - 0.6 && rel.addScaledVector(d, -along).length() < 1.25 * Math.max(1, scl.x);
          }));
          const want = hides ? 0.14 : 1;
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
      mat.dispose(); cutMask?.dispose();
    },
  };
}
