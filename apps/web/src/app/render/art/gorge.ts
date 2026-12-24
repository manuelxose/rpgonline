/**
 * El Barranco: a ravine under the map's pit cells, crossed by a bridge of living roots on its platform cells, with the night forest
 * round it. Pure presentation built from the MapDef (rows and ground): the grid, its collisions and its rules are game-core's.
 * The land is one sheet each side of the ravine whose edge follows the pits, the ravine's walls hang from that edge, and
 * everything that rises beyond the grid melts when it comes between the eye and the figures (roots.ts, xray).
 */
import * as THREE from 'three';
import { AUTO_GROUND, type EnvironmentDef, type GameMap } from '@aoth/game-core';
import type { Prop, Quality } from './contracts';
import { withHeightFog } from './outdoors';
import { V, barkMaterial, forestMaterial, merged, rng, rootTube, rootUniforms, type RootShape } from './roots';
import { GROUND_LAYERS, bladeTexture, coniferGeometry, forestModel, groundLayers, type Terrain, type TerrainShape } from './terrain';
import { fbm, mistTexture } from './textures';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = THREE.MathUtils.lerp;
/** Bottom of the ravine, and how deep a figure that falls in is caught by the roots. */
const DEPTH = 10.5, CAUGHT = -0.9;

/** One painted model of the forest kit on the ground: its scale, its height if not the ground's, its turn. */
export type Spot = { x: number; z: number; s: number; lift?: number; rot?: number };

/** The land of the forest maps, which the board drives: the ravine, and the chamber of heartwood.ts. */
export interface Gorge extends Terrain {
  /** Flames standing on the land, for the board's light pool. */
  torches: Prop[];
  /** Roots that catch whoever stands in a pit. */
  nests(cells: { x: number; y: number }[]): void;
  setGrid(on: boolean): void;
  /** Cells whose heart of sap still beats, and whether what they feed lives. */
  sap?(hearts: { x: number; y: number }[], fed: boolean): void;
}

/** The columns the pits span, and the rows of the bridge. */
export function ravineOf(map: GameMap) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const k = map.terrainAt(x, y).kind;
    if (k === 'pit') { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); } else if (k === 'platform') { z0 = Math.min(z0, y); z1 = Math.max(z1, y + 1); }
  }
  return { x0, x1, z0, z1 };
}

export function buildGorge(map: GameMap, env: EnvironmentDef, quality: Quality): Gorge {
  const W = map.width, H = map.height, rav = ravineOf(map), bz = (rav.z0 + rav.z1) / 2, half = (rav.z1 - rav.z0) / 2, span = rav.x1 - rav.x0, mid = (rav.x0 + rav.x1) / 2;
  const group = new THREE.Group();
  group.name = 'gorge';
  const trash: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(d: T): T => { trash.push(d); return d; };
  const low = quality === 'low', fine = quality === 'high' || quality === 'ultra';
  const kindAt = (x: number, z: number) => (map.inBounds(Math.floor(x), Math.floor(z)) ? map.terrainAt(Math.floor(x), Math.floor(z)).kind : 'void');

  /** Cells of the bridge: whatever is not a pit between the two lips, chests and knots included. */
  const onDeck = (x: number, y: number) => x >= rav.x0 && x < rav.x1 && y >= rav.z0 && y < rav.z1 && kindAt(x, y) !== 'pit';
  const colHalf = Array.from({ length: W }, (_, x) => { let n = 0; for (let y = 0; y < H; y++) if (onDeck(x, y)) n++; return n / 2; });
  /** Half the width of the bridge at x: never less than its cells, swelling early toward a wider column. */
  const halfAt = (x: number) => {
    const i = Math.min(rav.x1 - 1, Math.max(rav.x0, Math.floor(x))), f = Math.min(1, Math.max(0, x - i)), own = colHalf[i]!;
    const l = Math.max(own, colHalf[i - 1] || own), n = Math.max(own, colHalf[i + 1] || own);
    return own + (l - own) * smooth(0.6, 0, f) + (n - own) * smooth(0.4, 1, f);
  };

  // ---------------------------------------------------------------- the shape of the land
  /** Edge of the ravine on each side (-1 west, 1 east) at a depth into the map; it only ever leans over the pits. */
  const edge = (side: number, z: number) => {
    const inside = Math.max(0, -z, z - H), swing = Math.sin(z * 0.11 + 0.6) * 2.2 * smooth(0, 9, inside), open = smooth(0, 16, inside) * 1.6;
    const lean = 0.1 + 1.15 * Math.pow(fbm(z * 0.62 + side * 9 + 40, 3.1, 256, 13, 4), 1.6) * (Math.abs(z - bz) < half + 0.7 ? 0.45 : 1);
    return (side < 0 ? rav.x0 + lean - open : rav.x1 - lean + open) + swing;
  };
  /** How far a point lies outside the cells figures walk on. */
  const beyond = (x: number, z: number) => Math.hypot(Math.max(0, 1 - x, x - (W - 1)), Math.max(0, 1 - z, z - (H - 1)));
  const landY = (x: number, z: number) => {
    const d = beyond(x, z);
    const relief = (fbm(x * 0.33 + 5, z * 0.33, 256, 3, 3) - 0.5) * 0.17;
    // knolls right behind the grid, a forest slope to the north and west, lower ground toward the usual eye
    const knoll = smooth(0.15, 1.7, d) * (0.34 + fbm(x * 0.45, z * 0.45, 256, 17, 3) * 0.75);
    // the lip breaks down over the pits, never under a floor cell
    const over = z > -8 && z < H + 8 ? Math.max(0, Math.min(x - rav.x0, rav.x1 - x, 1.2)) : 0;
    const away = Math.max(0, d - 2), high = smooth(-10, 10, (W / 2 - x) * 0.5 + (H / 2 - z));
    const hills = away * lerp(0.05, 0.34, high) * smooth(0, 6, away) + (fbm(x * 0.07, z * 0.07, 256, 29, 4) - 0.5) * 5 * smooth(3, 18, d);
    return relief + knoll + Math.min(26, hills) - over * (0.42 + fbm(z * 1.3, x * 1.3, 256, 90, 2) * 0.7);
  };
  const landSide = (x: number, z: number) => (x < mid + Math.sin(z * 0.11 + 0.6) * 2.2 * smooth(0, 9, Math.max(0, -z, z - H)) ? -1 : 1);
  const deckY = (x: number) => 0.045 + 0.5 * Math.sin(Math.PI * Math.min(1, Math.max(0, (x - rav.x0) / (rav.x1 - rav.x0))));
  const heightAt = (x: number, y: number, u = 0.5, v = 0.5) => {
    const k = map.inBounds(x, y) ? map.terrainAt(x, y).kind : 'void';
    return onDeck(x, y) ? deckY(x + u) : k === 'pit' ? CAUGHT : landY(x + u, y + v);
  };
  const shape: TerrainShape = { profile: () => null, ropeDeck: new Map(), heightAt, standY: (x, y) => heightAt(x, y), caveFloor: (x, y, u, v) => heightAt(x, y, u, v) };

  // ---------------------------------------------------------------- ground paint: weights of the painted grounds, wandering off the grid
  const LAYER = (g: string) => Math.max(0, GROUND_LAYERS.indexOf(g));
  const groundName = (x: number, y: number) => {
    const g = map.inBounds(x, y) ? map.groundAt(x, y) : null;
    return g && g !== AUTO_GROUND ? g : 'forest_floor';
  };
  const weights = (x: number, z: number) => {
    const w = new Array<number>(8).fill(0);
    const gx = x + (fbm(x * 0.9, z * 0.9, 256, 21, 3) - 0.5) * 1.5 - 0.5, gz = z + (fbm(x * 0.9, z * 0.9, 256, 37, 3) - 0.5) * 1.5 - 0.5;
    const i0 = Math.floor(gx), j0 = Math.floor(gz), fx = gx - i0, fz = gz - j0;
    for (const [cx, cy, k] of [[i0, j0, (1 - fx) * (1 - fz)], [i0 + 1, j0, fx * (1 - fz)], [i0, j0 + 1, (1 - fx) * fz], [i0 + 1, j0 + 1, fx * fz]] as const)
      w[LAYER(groundName(Math.min(W - 1, Math.max(0, cx)), Math.min(H - 1, Math.max(0, cy))))]! += k;
    const out = smooth(0.4, 3, beyond(x, z)), wild = fbm(x * 0.16, z * 0.16, 256, 61, 3);
    for (let i = 0; i < 8; i++) w[i]! *= 1 - out;
    w[LAYER('grass')]! += out * smooth(0.42, 0.6, wild); w[LAYER('forest_floor')]! += out * (1 - smooth(0.42, 0.6, wild));
    // bare rock on the lip of the ravine
    const lip = (1 - smooth(0.05, 0.75 + fbm(z * 0.8, x * 0.8, 256, 8, 2) * 0.5, Math.abs(x - edge(landSide(x, z), z)))) * 0.85;
    for (let i = 0; i < 8; i++) w[i]! *= 1 - lip;
    w[LAYER('rock')]! += lip;
    const s = w.reduce((a, b) => a + b * b, 0);
    return w.map((v) => (v * v) / s);
  };
  /** A sheet of nu × nv vertices; `up` turns its winding so the front faces the open side. */
  const sheet = (us: number[], vs: number[], at: (u: number, v: number) => THREE.Vector3, flip: boolean, paint: boolean) => {
    const pos: number[] = [], gw: number[] = [], idx: number[] = [];
    for (const v of vs) for (const u of us) {
      const p = at(u, v); pos.push(p.x, p.y, p.z);
      gw.push(...(paint ? weights(p.x, p.z) : [0, 0, 0, 1, 0, 0, 0, 0]));
    }
    const n = us.length;
    for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < n - 1; i++) {
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(...(flip ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('gw0', new THREE.Float32BufferAttribute(gw.filter((_, i) => i % 8 < 4), 4));
    g.setAttribute('gw1', new THREE.Float32BufferAttribute(gw.filter((_, i) => i % 8 >= 4), 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  /** Steps that start fine and widen away from the grid. */
  const steps = (span: number, fineTo: number, d0: number) => { const o = [0]; let d = d0; while (o[o.length - 1]! < span) { const l = o[o.length - 1]!; if (l > fineTo) d *= 1.13; o.push(Math.min(span, l + d)); } return o; };
  const cell = low ? 0.34 : fine ? 0.17 : 0.24;
  const south = steps(58, H / 2 + 3, cell), north = steps(74, H / 2 + 3, cell);
  const zs = [...north.slice(1).reverse().map((d) => H / 2 - d), ...south.map((d) => H / 2 + d)];
  const xsW = steps(70, rav.x0 + 3, cell), xsE = steps(60, W - rav.x1 + 3, cell);
  // a vertex's distance from the edge is measured on the grid's edge line, so columns stay straight on the board
  const land = [-1, 1].map((side) => sheet(side < 0 ? xsW : xsE, zs, (d, z) => { const e = edge(side, z), x = e + side * d; return V(x, landY(x, z) - (d === 0 ? 0.05 : 0), z); }, side > 0, true));

  // ---------------------------------------------------------------- the ravine: two walls of leaning strata and a wet floor
  const rows = low ? 22 : fine ? 60 : 40, wallV = Array.from({ length: rows }, (_, i) => i / (rows - 1));
  const wallZ = zs.filter((z) => z > -26 && z < H + 24);
  const wallAt = (side: number, t: number, z: number) => {
    const top = landY(edge(side, z), z) - 0.05, y = lerp(top, -DEPTH - fbm(z * 0.2, 1, 256, 3, 2) * 1.5, Math.pow(t, 1.15));
    const tilt = y + z * 0.16 * side + (fbm(z * 0.35, y * 0.2, 256, 43, 2) - 0.5) * 1.4;
    // beds of rock: each ledge juts out and is undercut
    const bed = tilt * 1.55, step = bed - Math.floor(bed), jut = smooth(0, 0.22, step) * (1 - smooth(0.7, 1, step) * 0.75) * (0.3 + 0.7 * fbm(Math.floor(bed) * 3.7, z * 0.5, 256, 77, 2));
    const crag = (fbm(z * 0.9, y * 0.9 + side * 7, 256, 19, 4) - 0.5) * 1.05 + (fbm(z * 0.28, y * 0.22, 256, 31, 2) - 0.5) * 1.5;
    const inX = smooth(0, 0.1, t) * (jut * 0.42 + crag * 0.6 * smooth(0, 0.3, t)) + t * 0.35;
    return V(edge(side, z) - side * inX, y, z);
  };
  const walls = [-1, 1].map((side) => sheet(wallV, wallZ, (t, z) => wallAt(side, t, z), side < 0, false));
  const floorU = Array.from({ length: low ? 9 : 25 }, (_, i) => i / (low ? 8 : 24)), bed0 = (z: number) => 0.5 + Math.sin(z * 0.32) * 0.17; // where the stream runs
  const floorAt = (u: number, z: number) => { const a = wallAt(-1, 1, z), b = wallAt(1, 1, z); return a.lerp(b, u).setY(lerp(a.y, b.y, u) - Math.sin(u * Math.PI) * 0.6 + smooth(0.03, 0.16, Math.abs(u - bed0(z))) * smooth(0, 0.12, u) * smooth(1, 0.88, u) * (0.5 + 3.4 * Math.pow(fbm(a.x * 0.42 + 9, z * 0.42, 256, 83, 4), 1.7))); };
  const floor = sheet(floorU, wallZ, floorAt, true, false);

  const gridOn = { value: 0 };
  const groundMat = own(groundMaterial(gridOn, W, H));
  for (const [g, name] of [[merged(land), 'land'], [merged([...walls, floor]), 'ravine']] as const) {
    const m = new THREE.Mesh(own(g), groundMat);
    m.name = name; m.receiveShadow = true; m.castShadow = name === 'land';
    group.add(m);
  }
  // needles of rock left standing in the ravine, their tops above the mist
  const NEEDLES: [number, number, number, number][] = [[0.3, -5.5, 1.5, -1.6], [0.68, -9.5, 1.9, 0.4], [0.36, -14, 2.3, 1.6], [0.74, -18, 2.4, 2.6], [0.55, -23, 2.6, 2.2], [0.34, H + 1.6, 1.0, -4.8], [0.6, H + 3.2, 1.25, -5.6], [0.52, -2.6, 1.1, -4.2], [0.3, H + 5.5, 1.5, -3.2], [0.7, H + 8, 1.8, -2.6]];
  const needles = NEEDLES.map(([u, z, rad, top], i) => {
    const x = lerp(edge(-1, z), edge(1, z), u), n = low ? 12 : 26, m = low ? 12 : 34;
    return sheet(Array.from({ length: n + 1 }, (_, k) => k / n), Array.from({ length: m + 1 }, (_, k) => k / m), (a, h) => {
      const y = lerp(-DEPTH - 1.5, top, h), an = a * 6.2832, bed = y * 1.5 + i, step = bed - Math.floor(bed), jut = 0.84 + 0.16 * smooth(0, 0.25, step) * (1 - smooth(0.75, 1, step));
      const w = h >= 1 ? 0 : rad * (1.25 - 0.75 * Math.pow(h, 1.4)) * jut * (0.72 + 0.62 * fbm(Math.cos(an) * 1.3 + i * 5 + 20, Math.sin(an) * 1.3 + y * 0.22, 256, 51, 3));
      return V(x + Math.cos(an) * w, y, z + Math.sin(an) * w);
    }, true, false);
  });
  const needleMesh = new THREE.Mesh(own(merged(needles)), groundMat);
  needleMesh.name = 'needles'; needleMesh.castShadow = needleMesh.receiveShadow = true; group.add(needleMesh);
  // a thread of water falling down the far wall into the mist
  const fall = { value: 0 }, water = (color: number) => { const m = own(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.onBeforeCompile = running; return m; };
  const running = (sh: THREE.WebGLProgramParametersWithUniforms) => {
    sh.uniforms['uT'] = fall;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFall; varying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF = aFall;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform float uT; varying vec2 vF; float fh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float fn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', 'float st = fn(vec2(vF.x * 9.0, vF.y * 5.0 - uT * 2.2)) * 0.6 + fn(vec2(vF.x * 23.0, vF.y * 11.0 - uT * 3.6)) * 0.4;\ndiffuseColor.a = smoothstep(0.3, 0.75, st) * smoothstep(0.0, 0.3, vF.x) * smoothstep(1.0, 0.7, vF.x) * 0.55 * clamp(1.0 - vF.y * 0.5, 0.5, 1.0);');
  };
  const fallMat = water(0xb8ccd2);
  for (const [side, z0, w] of [[-1, -4.6, 0.9], [1, -12, 1.3]] as const) {
    const us = [0, 0.25, 0.5, 0.75, 1], vs = Array.from({ length: 24 }, (_, i) => i / 23), g = sheet(us, vs, (u, v) => { const q0 = wallAt(side, v, z0 + (u - 0.5) * w * (1 + v * 0.6)); return q0.setX(q0.x - side * (0.12 + v * 0.35)); }, side > 0, false);
    g.setAttribute('aFall', new THREE.Float32BufferAttribute(vs.flatMap((v) => us.flatMap((u) => [u, v])), 2));
    const m = new THREE.Mesh(own(g), fallMat); m.renderOrder = 2; group.add(m);
  }
  // the stream at the bottom, and sheets of mist over it: depth you can read
  const streamU = [-0.07, -0.035, 0, 0.035, 0.07], streamGeo = sheet(streamU, wallZ, (u, z) => { const a = wallAt(-1, 1, z), b = wallAt(1, 1, z); return a.lerp(b, bed0(z) + u).setY(lerp(a.y, b.y, bed0(z) + u) - 0.32); }, true, false);
  streamGeo.setAttribute('aFall', new THREE.Float32BufferAttribute(wallZ.flatMap((z) => streamU.map((u) => [(u + 0.07) / 0.14, z * 0.22]).flat()), 2));
  const stream = new THREE.Mesh(own(streamGeo), water(0x9fd8cc)); stream.renderOrder = 2;
  group.add(stream);
  const mist: { m: THREE.Mesh; s: number; z: number }[] = [];
  const mistGeo = own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
  if (!low) for (let i = 0; i < 30; i++) {
    const z = lerp(-22, H + 12, (i * 0.618) % 1), mat = own(new THREE.MeshBasicMaterial({ map: mistTexture(), color: 0xa8a9a6, transparent: true, opacity: 0.12, depthWrite: false }));
    const m = new THREE.Mesh(mistGeo, mat);
    m.position.set(lerp(edge(-1, z), edge(1, z), 0.2 + 0.6 * ((i * 0.377) % 1)), -3.6 - (i % 5) * 1.5, z);
    m.scale.set(9 + (i % 3) * 2, 1, 8 + (i % 4) * 2); m.renderOrder = 3;
    group.add(m); mist.push({ m, s: 0.08 + (i % 4) * 0.03, z });
  }

  // ---------------------------------------------------------------- roots
  const r = rng(77), bed: THREE.BufferGeometry[] = [], wood: THREE.BufferGeometry[] = [], thin: THREE.BufferGeometry[] = [], rail: THREE.BufferGeometry[] = []; // rail: whatever rises, and melts before the figures
  const tube = (to: THREE.BufferGeometry[], pts: THREE.Vector3[], o: Omit<RootShape, 'seed'>) => to.push(rootTube(pts, { seed: Math.floor(r() * 9999) + 1, ...o }));
  const sides = low ? 6 : fine ? 11 : 8;
  // the bridge: strands that cross over and under each other, flattened into a tread as wide as its cells at every point
  const bx0 = rav.x0 - 1.4, bx1 = rav.x1 + 1.4, along = low ? 3 : fine ? 5 : 4;
  const STRANDS = low ? 24 : 40;
  for (let k = 0; k < STRANDS; k++) {
    const lane = (k / (STRANDS - 1) - 0.5) * 2, ph = r() * 6.28, fr = 0.5 + r() * 0.5, rad = k % 3 ? 0.11 + r() * 0.07 : 0.25 + r() * 0.1, sway = k % 3 ? 0.3 : 0.75;
    const pts: THREE.Vector3[] = [], n = 24;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(bx0, bx1, t), end = smooth(0.09, 0, t) + smooth(0.91, 1, t), w = halfAt(x);
      const z = bz + THREE.MathUtils.clamp(lane * w + (Math.sin(x * fr + ph) * 0.7 + Math.sin(x * fr * 2.3 + ph * 2) * 0.3) * sway, -w - 0.12, w + 0.12);
      // tops level with the tread, each strand ducking under its neighbours in turn; the ends sink into the banks
      pts.push(V(x, deckY(x) - rad * 0.98 - (0.5 + 0.5 * Math.cos(x * fr * 1.6 + ph + k * 2.1)) * 0.2 - end * end * 0.36, z));
    }
    tube(wood, pts, { r0: rad * 1.15, r1: rad, sides: sides - 1, density: along, ridge: 0.22 });
  }
  // under them a bed of thick roots, so nothing shows through the gaps but the dark
  for (let k = 0; k < (low ? 8 : 13); k++) {
    const lane = (k / (low ? 7 : 12) - 0.5) * 2, ph = r() * 6, pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 14; i++) { const x = lerp(bx0 - 0.6, bx1 + 0.6, i / 14); pts.push(V(x, deckY(x) - 0.6 - 0.08 * Math.sin(i + ph), bz + lane * (halfAt(x) - 0.1) + Math.sin(x * 0.6 + ph) * 0.2)); }
    tube(bed, pts, { r0: 0.34, r1: 0.34, sides: 7, density: 2.5, ridge: 0.2 });
  }
  // the arch that carries it: trunks that leave one wall far below, meet under the tread and go down the other
  for (const [dz, rad, foot] of [[-1.0, 0.5, 5.4], [-0.72, 0.78, 8.2], [-0.3, 0.62, 9.4], [0.14, 0.86, 9.8], [0.5, 0.6, 8.6], [0.78, 0.82, 7.4], [1.02, 0.48, 5.0]] as const) {
    const pts: THREE.Vector3[] = [], ph = r() * 6;
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, u = Math.abs(t * 2 - 1), x = lerp(rav.x0 - 0.9, rav.x1 + 0.9, t);
      pts.push(V(x + Math.sin(t * 9 + ph) * 0.12, deckY(x) - 0.3 - rad - foot * Math.pow(u, 2.6), bz + dz * halfAt(x) * (1 + u * 0.2) + Math.sin(t * 9 + ph) * 0.3));
    }
    tube(wood, pts, { r0: rad * 1.2, r1: rad * 1.1, sides: sides + 4, density: fine ? 4 : 3, ridge: 0.28 });
  }
  // struts that fork from the walls to the arch
  for (let k = 0; k < (low ? 4 : 12); k++) {
    const side = k % 2 ? 1 : -1, z = bz + (r() - 0.5) * 2 * half, a = wallAt(side, 0.45 + r() * 0.3, z), x = lerp(side < 0 ? rav.x0 : rav.x1, mid, 0.35 + r() * 0.4), top = V(x, deckY(x) - 0.9, bz + (z - bz) * 0.8);
    tube(wood, [a.clone().setX(a.x + side * 0.5), a, V(lerp(a.x, top.x, 0.4), lerp(a.y, top.y, 0.3), lerp(a.z, top.z, 0.5) + r() - 0.5), V(lerp(a.x, top.x, 0.8), lerp(a.y, top.y, 0.75), top.z), top], { r0: 0.3 + r() * 0.16, r1: 0.16, sides, density: 4, ridge: 0.26 });
  }
  // a parapet of twisted trunks along each side: they come up the wall, wind round each other over the drop and go back into it
  const LANTERNS: { p: THREE.Vector3; len: number; s: number }[] = [], hung: THREE.Vector3[] = [];
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
    const ph = k * 1.57 + side, rad = [0.33, 0.26, 0.17, 0.1][k]!, tall = side < 0 ? 0.7 : 0.3, pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40, u = Math.abs(t * 2 - 1), over = 1 - Math.pow(u, 10), x = lerp(rav.x0 - 0.5, rav.x1 + 0.5, t), a = ph + t * (12 + k * 2);
      pts.push(V(x, deckY(x) - 0.12 + tall * (0.42 + 0.22 * Math.sin(t * 17 + side)) * over + Math.sin(a) * (0.27 + k * 0.05) * over - Math.pow(u, 12) * (2.2 + k * 0.5), bz + side * (halfAt(x) + 0.42) + Math.cos(a) * (0.25 + k * 0.05)));
      if (k < 2 && i > 4 && i < 36) hung.push(pts[i]!.clone().add(V(0, -rad * 0.8, side * 0.1)));
    }
    tube(rail, pts, { r0: rad * 1.15, r1: rad, sides: sides + 1, density: fine ? 6 : 4, ridge: 0.28 });
  }
  // arches of root behind the bridge and beyond the board, from which lanterns, creepers and rags hang
  for (const [z0, z1, x0, x1, top, rad, n, lamps] of [
    [rav.z0 - 0.75, rav.z0 - 0.5, rav.x0 - 0.2, mid - 0.2, 1.9, 0.24, 3, [0.32, 0.66]], [rav.z0 - 0.5, rav.z0 - 0.85, mid - 1.4, rav.x1 + 0.2, 2.3, 0.26, 3, [0.36, 0.7]],
    [-0.9, -1.9, rav.x0 - 2.4, rav.x1 + 2.2, 4.9, 0.62, 5, [0.2, 0.38, 0.58, 0.78]], [-6.5, -8, rav.x0 - 2.6, rav.x1 + 2.6, 4.2, 0.7, 4, [0.3, 0.6]], [H + 1.8, H + 2.8, rav.x0 - 2.4, rav.x1 + 2.6, 1.7, 0.42, 3, [0.4]],
  ] as const) for (let k = 0; k < n; k++) {
    const pts: THREE.Vector3[] = [], ph = k * 2.2 + r(), q0 = rad * (k ? 0.74 - k * 0.1 : 1), big = x1 - x0 > span;
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = Math.abs(t * 2 - 1), a = ph + t * (big ? 9 : 6.5), x = lerp(x0, x1, t), z = lerp(z0, z1, t), base = big ? landY(x < mid ? x0 : x1, z) - 0.5 : -1.6;
      pts.push(V(x + Math.sin(a * 0.7) * 0.12, lerp(top, base, Math.pow(u, big ? 3.4 : 2.7)) + Math.sin(a) * rad * 0.95 + Math.sin(t * 11 + z0) * 0.07 * top, z + Math.cos(a) * rad * 0.95));
      if (k === 0 && i > 3 && i < 21) hung.push(pts[i]!.clone().add(V(0, -q0, 0)));
    }
    tube(rail, pts, { r0: q0 * 1.2, r1: q0, sides: sides + 1, density: fine ? 5 : 3, ridge: 0.28 });
    if (k === 0) for (const t of lamps) { const p = pts[Math.round(t * 24)]!; LANTERNS.push({ p: p.clone().add(V(0, -q0 * 0.8, 0)), len: big ? 0.8 + r() * 0.9 : 0.25 + r() * 0.25, s: big ? 1.8 : 1.1 }); }
    // side shoots that break the outline
    for (let j = 0; j < 6; j++) { const p = pts[4 + Math.floor(r() * 16)]!, d = r() * 6.283, l = rad * (2 + r() * 3); tube(rail, [p, V(p.x + Math.cos(d) * l * 0.5, p.y + l * 0.35, p.z + Math.sin(d) * l * 0.5), V(p.x + Math.cos(d) * l, p.y + l * (r() - 0.3), p.z + Math.sin(d) * l)], { r0: q0 * 0.42, r1: 0.012, sides: 6, density: 6 }); }
  }
  // shoots that bow over the edges of the bridge, each with its lantern
  for (const [x, side, lean] of [[rav.x0 + 0.3, -1, 1], [rav.x1 - 0.3, -1, -1], [rav.x0 + 0.4, 1, 1], [rav.x1 - 0.4, 1, -1], [mid - 3.1, 1, 1], [mid + 3.1, 1, -1]] as const) {
    const z = bz + side * (halfAt(x) + 0.45), g = deckY(x), h = g + (side < 0 ? 1.5 : 1.1), tip = V(x + lean * 0.55, h - 0.12, z + side * 0.12);
    for (let k = 0; k < 3; k++) { const o = (k - 1) * 0.09; tube(rail, [V(x - lean * 0.25 + o, g - 0.5, z + o), V(x - lean * 0.12 - o, g + (h - g) * 0.4, z + side * 0.06 + o), V(x - o, g + (h - g) * 0.86, z + side * 0.08 - o), V(x + lean * 0.3, h + 0.04 + o, z + side * 0.1), k ? V(x + lean * (0.42 + k * 0.1), h + 0.1 * k, z + side * 0.2 * (k - 1.5)) : tip], { r0: 0.1 - k * 0.02, r1: 0.022, sides: 7, density: 9 }); }
    LANTERNS.push({ p: tip, len: 0.1, s: 1.15 });
  }
  // creepers and rags hanging from parapets and arches, rootlets under the tread
  for (let k = 0; k < (low ? 40 : 190); k++) {
    const p = hung[Math.floor(r() * hung.length)]!, l = Math.min(0.35 + r() * r() * 2.2, p.y > 0.6 ? p.y * 0.8 + 0.3 : 9), sw = (r() - 0.5) * 0.4;
    tube(rail, [p, V(p.x + sw * 0.4, p.y - l * 0.5, p.z + sw * 0.3), V(p.x + sw, p.y - l, p.z - sw * 0.2)], { r0: 0.022 + r() * 0.02, r1: 0.005, sides: 5, density: 5 });
  }
  const rags = ragGeometry(Array.from({ length: low ? 8 : 34 }, () => hung[Math.floor(r() * hung.length)]!), r);
  for (let k = 0; k < (low ? 14 : 90); k++) {
    const x = lerp(rav.x0 - 0.2, rav.x1 + 0.2, r()), z = bz + (r() - 0.5) * 2 * halfAt(x), l = 0.5 + r() * r() * 2.6, sw = (r() - 0.5) * 0.5;
    tube(thin, [V(x, -0.4 - r() * 0.3, z), V(x + sw * 0.3, -0.5 - l * 0.4, z + sw * 0.4), V(x + sw, -0.6 - l, z - sw * 0.2)], { r0: 0.028 + r() * 0.03, r1: 0.006, sides: 5, density: 5 });
  }
  // great roots that pour over both lips and down the rock
  const pour = low ? 8 : 26;
  for (let k = 0; k < pour; k++) for (const side of [-1, 1]) {
    const z = lerp(-9, H + 9, (k + r() * 0.8) / pour);
    if (Math.abs(z - bz) < half + 0.3) continue;
    const big = k % 4 === 0, rad = big ? 0.2 + r() * 0.14 : 0.06 + r() * 0.09, down = (big ? 0.55 : 0.22) + r() * 0.35, e = edge(side, z), back = big ? 1.5 + r() : 0.5 + r() * 0.7, pts: THREE.Vector3[] = [];
    const inGrid = z > 0.8 && z < H - 0.8;
    for (let i = 3; i >= 1; i--) { const x = e + side * back * (i / 3); pts.push(V(x, landY(x, z) - (i === 3 ? rad * 1.7 : inGrid ? rad * 0.72 : rad * 0.2), z + Math.sin(i * 1.4 + k) * 0.22)); }
    pts.push(V(e, landY(e, z) + rad * 0.2, z));
    for (let i = 1; i <= 8; i++) { const t = (i / 8) * down, zz = z + Math.sin(i * 0.9 + k * 2.3) * 0.3 * (i / 4), w = wallAt(side, t, zz); pts.push(w.setX(w.x - side * (i === 8 ? -rad : rad * 0.62))); }
    tube(big ? wood : thin, pts, { r0: rad, r1: rad * 0.3, sides: big ? sides : 6, density: 5, ridge: 0.2 });
  }
  // far below, others that did reach it: they cross in the mist, one behind another, and give the drop its depth
  for (const [z, y, rad] of [[-4, -3.4, 0.34], [-0.6, -5.2, 0.42], [H - 0.8, -3.6, 0.3], [H + 0.9, -5.4, 0.46], [H + 3.4, -4.3, 0.36], [H + 6, -6.2, 0.5]] as const) for (let k = 0; k < 2; k++) {
    const pts: THREE.Vector3[] = [], ph = r() * 6, dz = (r() - 0.5) * 2.4;
    for (let i = 0; i <= 12; i++) { const t = i / 12, a = edge(-1, z) - 1.6, b = edge(1, z) + 1.6; pts.push(V(lerp(a, b, t), y - Math.sin(t * Math.PI) * 0.9 + Math.sin(t * 9 + ph) * 0.22, z + dz * (t - 0.5) * 2 + Math.cos(t * 7 + ph) * 0.4)); }
    tube(thin, pts, { r0: rad * (k ? 0.55 : 1), r1: rad * (k ? 0.7 : 0.6), sides, density: 3, ridge: 0.28 });
  }
  // some leave the rock and reach for the other side without getting there
  if (!low) for (let k = 0; k < 9; k++) {
    const side = k % 2 ? 1 : -1, z = [-5.5, -2.2, 0.4, 2.3, 3.4, 7.6, 8.8, 11, 14][k]!, t = 0.12 + r() * 0.22, a = wallAt(side, t, z), l = 1.1 + r() * 1.5;
    tube(k % 3 ? thin : wood, [a.clone().setX(a.x + side * 0.5), a, V(a.x - side * l * 0.5, a.y + 0.15, z + 0.2), V(a.x - side * l, a.y - 0.35, z + (r() - 0.5) * 0.9), V(a.x - side * l * 1.05, a.y - 1.1 - r(), z + (r() - 0.5))], { r0: k % 3 ? 0.09 : 0.19, r1: 0.02, sides: 7, density: 6 });
  }

  // ---------------------------------------------------------------- the old trees round the clearing
  const TREES: { x: number; z: number; s: number; v: number }[] = [
    { x: -1.6, z: 3.4, s: 1.15, v: 0 }, { x: 1.4, z: -1.8, s: 1.3, v: 1 }, { x: 20.9, z: -1.7, s: 1.2, v: 2 }, { x: 23.6, z: 2.4, s: 1.2, v: 0 },
    { x: -1.5, z: 9.6, s: 1.0, v: 2 }, { x: 1.6, z: 12.2, s: 0.95, v: 0 }, { x: 21.4, z: 12.4, s: 1.0, v: 1 }, { x: 24.4, z: 8.4, s: 1.05, v: 2 },
  ];
  for (let k = 0; k < (low ? 10 : 34); k++) { // deeper in, wherever they fit
    const a = r() * 6.283, d = 5 + r() * 15, x = W / 2 + Math.cos(a) * (W / 2 + d), z = H / 2 + Math.sin(a) * (H / 2 + d);
    if ((x > edge(-1, z) - 1.4 && x < edge(1, z) + 1.4) || TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 3.1)) continue;
    TREES.push({ x, z, s: 1.1 + r() * 0.75, v: k % 3 });
  }
  // the bridge and the great roots are alive: sap beats along them
  const alive = rootUniforms(0x1c8f74); alive.glow.value.multiplyScalar(0.2); alive.pulse.value = 0.12;
  const bark = own(barkMaterial({ moss: 1, xray: true })), wetBark = own(barkMaterial({ moss: 0.75, tint: 0xf2ebdf, wetBelow: -1 })), liveBark = own(barkMaterial({ moss: 0.7, tint: 0xf6eee2, wetBelow: -1.5, living: alive, grid: gridOn }));
  const leaf = own(leafMaterial());
  const place = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0);
  for (let v = 0; v < 3; v++) {
    const t = gnarledTree(300 + v * 17, low ? 1 : fine ? 3 : 2), list = TREES.filter((x) => x.v === v);
    for (const [g, m] of [[t.wood, bark], [t.leaves, leaf]] as const) {
      const im = own(new THREE.InstancedMesh(own(g), m, list.length));
      list.forEach((p, i) => im.setMatrixAt(i, place.compose(V(p.x, landY(p.x, p.z) - 0.12, p.z), q.setFromAxisAngle(UP, p.x * 3.1 + p.z), V(p.s, p.s, p.s))));
      im.castShadow = im.receiveShadow = true;
      if (m === leaf) im.castShadow = fine;
      group.add(im);
    }
  }
  // roots of those trees running onto the board, low enough to step over and always along cell edges
  for (const [x, z, dx, dz] of [[0.4, 3.0, 1.9, 0.1], [0.7, 4.0, 1.6, 0.35], [1.9, 0.7, 0.4, 1.5], [20.4, 0.7, -0.5, 1.4], [21.4, 2.9, -1.7, 0.2], [1.6, 9.4, 0.5, -1.4], [20.2, 9.3, -0.6, -1.4], [21.5, 8.9, -1.8, -0.9]] as const) {
    const pts: THREE.Vector3[] = [], rad = 0.11 + r() * 0.07;
    for (let i = -2; i <= 6; i++) { const t = i / 6, px = x + dx * t + Math.sin(t * 5 + x) * 0.16, pz = z + dz * t + Math.cos(t * 4 + z) * 0.14; pts.push(V(px, landY(px, pz) + rad * (0.35 - 0.75 * Math.max(0, t)) + (i < 0 ? i * 0.3 : 0), pz)); } // it comes up out of the ground
    tube(wood, pts, { r0: rad * 1.6, r1: rad * 0.35, sides, density: 7, ridge: 0.2 });
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (kindAt(x, y) === 'pillar') { if (onDeck(x, y)) { // on the bridge a knot of roots as tall as a man
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + r() * 0.4, g = deckY(x + 0.5), pts: THREE.Vector3[] = []; for (let k = 0; k <= 9; k++) { const t = k / 9, rr = 0.34 * Math.pow(1 - t, 0.7) + 0.1 + 0.2 * Math.pow(1 - t, 6); pts.push(V(x + 0.5 + Math.cos(a + t * 3.4) * rr, g - 0.15 + t * (1.0 + 0.09 * i), y + 0.5 + Math.sin(a + t * 3.4) * rr)); } tube(rail, pts, { r0: 0.17, r1: 0.035, sides: sides - 1, density: 9, ridge: 0.28 }); }
  } else for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + r(), g = landY(x + 0.5, y + 0.5), at = (k: number, rad: number, h: number) => V(x + 0.5 + Math.cos(a + k) * rad, g + h, y + 0.5 + Math.sin(a + k) * rad);
    tube(thin, [at(-0.3, 0.72, -0.12), at(0, 0.5, 0.03), at(0.35, 0.4, 0.3), at(0.9, 0.34, 0.58), at(1.5, 0.25, 0.86), at(2.1, 0.14, 1.0)], { r0: 0.075, r1: 0.02, sides: 7, density: 9 });
  } }
  const woodMesh = new THREE.Mesh(own(merged(wood)), liveBark), thinMesh = new THREE.Mesh(own(merged(thin)), wetBark);
  const railMesh = new THREE.Mesh(own(merged(rail)), own(barkMaterial({ moss: 0.8, tint: 0xf2ebdf, wetBelow: -1.5, xray: true }))), ragMesh = new THREE.Mesh(own(rags), own(forestMaterial(new THREE.MeshStandardMaterial({ color: 0x4e1a14, roughness: 0.95, side: THREE.DoubleSide }), { xray: true })));
  for (const m of [woodMesh, thinMesh, railMesh, ragMesh]) { m.castShadow = m.receiveShadow = true; group.add(m); }
  woodMesh.name = 'root-bridge';
  const bedMesh = new THREE.Mesh(own(merged(bed)), own(barkMaterial({ tint: 0x3a3029 }))); // in the shade of the tread: what makes its gaps read as gaps
  bedMesh.receiveShadow = true; group.add(bedMesh);

  // ---------------------------------------------------------------- far forest and mountains: silhouettes in layers
  const far: THREE.Matrix4[] = [], N = low ? 260 : fine ? 1100 : 650;
  for (let k = 0; k < N * 3 && far.length < N; k++) {
    const a = r() * 6.283, d = 9 + Math.pow(r(), 1.3) * 48, x = W / 2 + Math.cos(a) * (W / 2 + d), z = H / 2 + Math.sin(a) * (H / 2 + d);
    if (x > edge(-1, z) - 1 && x < edge(1, z) + 1) continue;
    const s = 1.7 + r() * 1.7;
    far.push(new THREE.Matrix4().compose(V(x, landY(x, z) - 0.2, z), new THREE.Quaternion().setFromAxisAngle(UP, r() * 6), V(s, s * (1.1 + r() * 0.7), s)));
  }
  const farMat = own(forestMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, color: 0x7d8c86 }), { xray: true }));
  const farMesh = own(new THREE.InstancedMesh(own(coniferGeometry(7, 0)), farMat, far.length));
  far.forEach((m, i) => farMesh.setMatrixAt(i, m));
  group.add(farMesh);
  if (env.surroundings.mountains) { const m = mountains(W / 2, H / 2); own(m.geometry); own(m.material as THREE.Material); group.add(m); }

  // ---------------------------------------------------------------- undergrowth: painted models of the forest kit, instanced
  const plants: Record<string, Spot[]> = { fern: [], bush: [], mushrooms: [], deadwood: [], log: [], stump: [], boulder_a: [], boulder_fern: [], rock_pair: [], rock_tall: [], rock_slab: [], rubble_pile: [], roots: [], ruin_wall: [], ruin_den: [] };
  const ring = (n: number, d0: number, d1: number, into: string[], s0: number, s1: number) => {
    for (let k = 0; k < n; k++) {
      const p = r() * 2 * (W + H), d = lerp(d0, d1, r() * r()); let x: number, z: number;
      if (p < W) { x = p; z = 1 - d; } else if (p < W + H) { x = W - 1 + d; z = p - W; } else if (p < 2 * W + H) { x = p - W - H; z = H - 1 + d; } else { x = 1 - d; z = p - 2 * W - H; }
      const near = Math.min(Math.abs(x - edge(-1, z)), Math.abs(x - edge(1, z)));
      if ((x > edge(-1, z) - 0.2 && x < edge(1, z) + 0.2) || near < 0.3) continue;
      plants[into[Math.floor(r() * into.length)]!]!.push({ x, z, s: lerp(s0, s1, r()) });
    }
  };
  const k = low ? 0.35 : fine ? 1 : 0.65;
  ring(Math.round(130 * k), 0.35, 5, ['fern', 'fern', 'bush', 'bush', 'fern'], 0.75, 1.5);
  ring(Math.round(46 * k), 0.45, 4, ['boulder_a', 'boulder_fern', 'rock_pair', 'rock_tall', 'rock_slab'], 0.7, 1.7);
  ring(Math.round(34 * k), 0.4, 3.5, ['log', 'stump', 'deadwood', 'mushrooms', 'roots'], 0.8, 1.5);
  // on the board: small, at the corners of cells, never where a figure stands
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const kind = kindAt(x, y), g = groundName(x, y), h = r();
    if (kind === 'rubble') { plants['rubble_pile']!.push({ x: x + 0.5, z: y + 0.5, s: 1.25 }); plants['rock_slab']!.push({ x: x + 0.25, z: y + 0.75, s: 0.38 }); continue; }
    if (kind !== 'floor' || onDeck(x, y)) continue;
    const cx = x + (r() < 0.5 ? 0.06 : 0.94), cz = y + (r() < 0.5 ? 0.06 : 0.94);
    if (g === 'forest_floor' && h < 0.34) plants[['fern', 'deadwood', 'mushrooms', 'fern'][Math.floor(r() * 4)]!]!.push({ x: cx, z: cz, s: 0.34 + r() * 0.2 });
    else if (g === 'grass' && h < 0.3) plants[r() < 0.7 ? 'fern' : 'mushrooms']!.push({ x: cx, z: cz, s: 0.32 + r() * 0.2 });
    else if ((g === 'rock' || g === 'gravel') && h < 0.3) plants[r() < 0.5 ? 'rock_pair' : 'boulder_a']!.push({ x: cx, z: cz, s: 0.2 + r() * 0.14 });
  }
  // ferns and stones clinging to the ledges, and at the bottom
  for (let i = 0; i < Math.round(110 * k); i++) {
    const side = r() < 0.5 ? -1 : 1, z = lerp(-9, H + 9, r()), t = 0.05 + Math.pow(r(), 0.8) * 0.9, w = wallAt(side, t, z);
    if (Math.abs(z - bz) < 0.9 && t < 0.12) continue;
    plants[r() < 0.78 ? 'fern' : 'bush']!.push({ x: w.x + side * 0.06, z, s: 0.4 + r() * 0.6, lift: w.y - 0.05 });
  }
  // what has fallen to the bottom, big enough to be read from the bridge
  for (let i = 0; i < Math.round(44 * k); i++) {
    const p = floorAt(0.1 + r() * 0.8, lerp(-9, H + 11, r()));
    plants[['boulder_a', 'rock_tall', 'boulder_fern', 'boulder_a', 'log', 'stump'][i % 6]!]!.push({ x: p.x, z: p.z, s: 1.5 + r() * 1.7, lift: p.y - 0.25 });
  }
  // stones broken off the lip, half sunk in it
  for (let i = 0; i < Math.round(38 * k); i++) {
    const side = i % 2 ? 1 : -1, z = lerp(-5, H + 5, r()), e = edge(side, z), x = side < 0 ? lerp(rav.x0 + 0.05, e, r()) : lerp(e, rav.x1 - 0.05, r());
    if (Math.abs(z - bz) < half + 0.3) continue;
    plants[['rock_pair', 'boulder_a', 'rock_slab', 'boulder_fern', 'fern'][Math.floor(r() * 5)]!]!.push({ x, z, s: 0.3 + r() * 0.34, lift: landY(x, z) - 0.07 });
  }
  // the pillars of the plan: standing stones older than the forest, gripped by roots
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (kindAt(x, y) === 'pillar' && !onDeck(x, y)) plants['rock_tall']!.push({ x: x + 0.5, z: y + 0.5, s: 1.0, lift: landY(x + 0.5, y + 0.5) - 0.08, rot: x * 2.1 }, { x: x + 0.62, z: y + 0.38, s: 0.62, lift: landY(x + 0.5, y + 0.5) - 0.1, rot: x + 1 });
  // what is left of whoever tried to bridge it before the tree did
  plants['ruin_wall']!.push({ x: 0.6, z: -0.8, s: 0.8, rot: 0.2 }, { x: 20.8, z: 10.6, s: 0.85, rot: 0.12 }, { x: 22.6, z: 6.2, s: 0.9, rot: 1.5 });
  plants['ruin_den']!.push({ x: 22.6, z: -2.4, s: 1.05, rot: 0.4 });
  // life that took hold along the edges of the bridge
  for (let i = 0; i < Math.round(70 * k); i++) {
    const side = r() < 0.5 ? -1 : 1, x = lerp(rav.x0 + 0.2, rav.x1 - 0.2, r()), z = bz + side * (halfAt(x) + 0.1 + r() * 0.35);
    plants[['fern', 'fern', 'mushrooms'][Math.floor(r() * 3)]!]!.push({ x, z, s: 0.3 + r() * 0.35, lift: deckY(x) - 0.02 });
  }
  const bushes = plants['bush']!; delete plants['bush'];
  let gone = false;
  plantKit(plants, landY, group, own, () => gone);
  // bushes: the crown's own leaves, in low mounds
  if (bushes.length) {
    const cards: THREE.BufferGeometry[] = [], b = rng(12);
    for (let i = 0; i < 22; i++) {
      const a = b() * 6.283, d = Math.sqrt(b()) * 0.42, h = 0.12 + b() * 0.36 * (1 - d), s = 0.34 + b() * 0.26, g = new THREE.PlaneGeometry(s, s).rotateX((b() - 0.5) * 1.8).rotateY(b() * 6.283).translate(Math.cos(a) * d, h, Math.sin(a) * d);
      const p = g.getAttribute('position'), n = g.getAttribute('normal') as THREE.BufferAttribute;
      for (let j = 0; j < n.count; j++) { const v = V(p.getX(j), p.getY(j) + 0.15, p.getZ(j)).normalize(); n.setXYZ(j, v.x, v.y, v.z); }
      cards.push(g);
    }
    const im = own(new THREE.InstancedMesh(own(merged(cards)), leaf, bushes.length));
    bushes.forEach((p, i) => im.setMatrixAt(i, place.compose(V(p.x, (p.lift ?? landY(p.x, p.z)) - 0.04, p.z), q.setFromAxisAngle(UP, p.x * 5 + p.z), V(p.s * 1.25, p.s, p.s * 1.25))));
    im.castShadow = im.receiveShadow = true;
    group.add(im);
  }
  // grass and litter blades
  if (!low) {
    const spots: THREE.Matrix4[] = [], n = fine ? 2600 : 1300;
    for (let i = 0; i < n; i++) {
      const x = lerp(-3, W + 3, r()), z = lerp(-3, H + 3, r()), d = beyond(x, z), on = map.inBounds(Math.floor(x), Math.floor(z)) ? kindAt(x, z) : 'void';
      if (on === 'pit' || on === 'platform' || (x > edge(-1, z) - 0.1 && x < edge(1, z) + 0.1)) continue;
      const w = weights(x, z), green = w[LAYER('grass')]! + w[LAYER('forest_floor')]! * 0.45;
      if (r() > green) continue;
      const fx = x - Math.floor(x) - 0.5, fz = z - Math.floor(z) - 0.5;
      if (d === 0 && Math.hypot(fx, fz) < 0.3) continue; // the figure's spot stays clear
      const s = d > 0 ? 0.15 + r() * 0.2 : 0.09 + r() * 0.1;
      spots.push(new THREE.Matrix4().compose(V(x, landY(x, z) - 0.01, z), new THREE.Quaternion().setFromAxisAngle(UP, r() * 3.14), V(s * 2.1, s, s * 2.1)));
    }
    const card = merged([0, 0.5, 1, 1.5].map((a) => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(a * Math.PI))); // both sides by hand: a back face would turn the light upside down
    const nor = card.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < nor.count; i++) nor.setXYZ(i, 0, 1, 0); // lit like the ground they grow from
    const tufts = own(new THREE.InstancedMesh(own(card), own(forestMaterial(new THREE.MeshStandardMaterial({ map: bladeTexture(), alphaTest: 0.5, color: 0x8a9460, roughness: 1 }), { xray: true })), spots.length));
    spots.forEach((m, i) => tufts.setMatrixAt(i, m));
    tufts.receiveShadow = true;
    group.add(tufts);
  }

  // ---------------------------------------------------------------- torches driven into the ground beside the bridge and the ruins
  const torches: Prop[] = [];
  const poles: THREE.BufferGeometry[] = [];
  for (const [x, z] of [[3.35, 0.85], [18.98, 6.98], [1.02, 5.98], [18.98, 2.02], [3.02, 8.98], [20.98, 8.02]] as const) {
    const y = landY(x, z), h = 0.98 + r() * 0.2, lean = (r() - 0.5) * 0.16, top = V(x + lean, y + h, z + lean * 0.5);
    poles.push(rootTube([V(x, y - 0.2, z), V(x + lean * 0.3 + 0.02, y + h * 0.5, z), top], { r0: 0.045, r1: 0.036, seed: Math.floor(r() * 999), sides: 7, density: 6 }));
    for (let i = 0; i < 3; i++) { const a = i * 2.1; poles.push(rootTube([V(top.x, top.y - 0.12, top.z), V(top.x + Math.cos(a) * 0.075, top.y - 0.02, top.z + Math.sin(a) * 0.075), V(top.x + Math.cos(a) * 0.06, top.y + 0.1, top.z + Math.sin(a) * 0.06)], { r0: 0.018, r1: 0.01, seed: i + 5, sides: 5, density: 12 })); }
    const t = torchFlame(top.clone().setY(top.y + 0.02), Math.floor(r() * 99));
    group.add(t.root); torches.push(t);
  }
  // iron lanterns on chains
  const cage = lanternGeometry(), iron = own(new THREE.InstancedMesh(own(cage), own(new THREE.MeshStandardMaterial({ color: 0x2b2420, metalness: 0.75, roughness: 0.55 })), LANTERNS.length)), chains: THREE.BufferGeometry[] = [];
  LANTERNS.forEach(({ p, len, s: size }, i) => {
    iron.setMatrixAt(i, new THREE.Matrix4().compose(V(p.x, p.y - len, p.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), i * 1.3), V(size, size, size)));
    chains.push(new THREE.CylinderGeometry(0.009 * size, 0.009 * size, len, 5, 1).translate(p.x, p.y - len / 2, p.z));
    const t = torchFlame(V(p.x, p.y - len - 0.3 * size, p.z), i * 7 + 3, 0.42 * size, 2.1);
    group.add(t.root); torches.push(t);
  });
  iron.castShadow = false; // the flame inside would throw its bars over the whole ravine
  group.add(iron, new THREE.Mesh(own(merged(chains)), iron.material as THREE.Material));
  const poleMesh = new THREE.Mesh(own(merged(poles)), own(barkMaterial({ moss: 0.25, tint: 0x9a8a78 })));
  poleMesh.castShadow = true;
  group.add(poleMesh);

  // ---------------------------------------------------------------- nests: roots that caught whoever fell in
  const nestGeo: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const a = i * 0.52, b = a + 2.3 + r(), rad = 0.4 + r() * 0.12;
    nestGeo.push(rootTube([V(Math.cos(a) * rad * 1.5, 0.2 + r() * 0.2, Math.sin(a) * rad * 1.5), V(Math.cos(a) * rad * 0.7, -0.07, Math.sin(a) * rad * 0.7), V(Math.cos(b) * rad * 0.4, -0.05, Math.sin(b) * rad * 0.4), V(Math.cos(b) * rad * 1.5, 0.15 + r() * 0.3, Math.sin(b) * rad * 1.5)], { r0: 0.07, r1: 0.04, seed: 40 + i, sides: 7, density: 7 }));
  }
  const nest = own(new THREE.InstancedMesh(own(merged(nestGeo)), wetBark, 16));
  nest.count = 0; nest.castShadow = nest.receiveShadow = true; nest.frustumCulled = false;
  group.add(nest);

  // picking: the grid's own plane, so a click over the ravine is a click on its pit
  const pickGeo = new THREE.PlaneGeometry(W, H, W * 2, H * 2).rotateX(-Math.PI / 2).translate(W / 2, 0.02, H / 2), pp = pickGeo.getAttribute('position');
  for (let i = 0; i < pp.count; i++) if (Math.abs(pp.getZ(i) - bz) <= halfAt(pp.getX(i)) + 0.1) pp.setY(i, Math.max(0.02, deckY(pp.getX(i))));
  const pick = new THREE.Mesh(own(pickGeo), own(new THREE.MeshBasicMaterial({ visible: false })));
  pick.name = 'terrain-ground';
  group.add(pick);

  return {
    group, shape, ground: pick, deck: null, roof: null, torches,
    setTint: () => undefined, // open night: the whole clearing is one area, seen at once
    occlude: () => false,
    cutDrum: () => undefined, fadeFalls: () => undefined, roarAt: () => ({ level: 0, pan: 0 }),
    setGrid(on) { gridOn.value = on ? 1 : 0; },
    nests(cells) {
      nest.count = Math.min(16, cells.length);
      cells.slice(0, 16).forEach((c, i) => nest.setMatrixAt(i, place.compose(V(c.x + 0.5, CAUGHT, c.y + 0.5), q.setFromAxisAngle(UP, c.x * 1.7 + c.y), V(1, 1, 1))));
      nest.instanceMatrix.needsUpdate = true;
    },
    update(_dt, t) {
      for (const { m, s, z } of mist) { m.position.z = z + Math.sin(t * s) * 1.6; (m.material as THREE.MeshBasicMaterial).opacity = 0.11 + 0.04 * Math.sin(t * s * 2.3 + z); }
      alive.time.value = t; fall.value = t;
    },
    dispose() { gone = true; torches.forEach((t) => t.dispose()); trash.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}

/** Models of the forest kit, one instanced mesh each; they join the group as they load. */
/** A fern as it grows: fronds that arch out of one crown, each with its rows of narrowing leaflets. About a metre across, 0.5 high. */
export function fernGeometry(seed = 5): THREE.BufferGeometry {
  const r = rng(seed), pos: number[] = [], nor: number[] = [], col: number[] = [], FRONDS = 9, STEPS = 11;
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, shade: number[], up: THREE.Vector3) => { const turned = b.clone().sub(a).cross(c.clone().sub(a)).y < 0; (turned ? [a, c, b] : [a, b, c]).forEach((p, j) => { pos.push(p.x, p.y, p.z); nor.push(up.x, up.y, up.z); const k = shade[turned && j ? 3 - j : j]!; col.push(0.075 * k + 0.03 * k * k, 0.15 * k, 0.035 * k); }); };
  for (let f = 0; f < FRONDS; f++) {
    const a = (f / FRONDS) * 6.283 + r() * 0.5, len = 0.42 + r() * 0.2, rise = 0.34 + r() * 0.2, out = V(Math.cos(a), 0, Math.sin(a)), side = V(-out.z, 0, out.x), roll = (r() - 0.5) * 0.5;
    const spine = (t: number) => out.clone().multiplyScalar(len * (t * 0.75 + t * t * 0.25)).add(V(0, rise * Math.sin(t * 2.5) * (1 - t * 0.25), 0)); // up, over and down to the ground
    for (let i = 1; i <= STEPS; i++) {
      const t = i / STEPS, at = spine(t), step = spine(Math.min(1, t + 0.055)).sub(spine(t - 0.055)), w = 0.155 * Math.sin(Math.PI * Math.pow(0.1 + t * 0.86, 0.75)) + 0.012;
      for (const s of [-1, 1]) {
        const tip = at.clone().addScaledVector(side, s * w).addScaledVector(step, 0.55).add(V(0, -w * (0.25 + 0.2 * r()) + s * roll * w, 0)), mid = at.clone().lerp(tip, 0.45).addScaledVector(step, 0.5).add(V(0, 0.008, 0)), low = at.clone().lerp(tip, 0.45).addScaledVector(step, -0.28), up = V(side.x * s * 0.4 + out.x * 0.2, 1, side.z * s * 0.4 + out.z * 0.2).normalize(), k = 0.5 + 0.75 * t + r() * 0.25;
        tri(at, mid, low, [k * 0.55, k, k * 0.9], up); tri(low, mid, tip, [k * 0.9, k, k * 1.35], up);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

export function plantKit(plants: Record<string, Spot[]>, ground: (x: number, z: number) => number, group: THREE.Group, own: <T extends { dispose(): void }>(d: T) => T, gone: () => boolean) {
  const LIGHT = new Set(['mushrooms', 'deadwood', 'roots']); // tools/forest-lod.mjs
  const place = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = V(0, 1, 0);
  for (const [file, list] of Object.entries(plants)) {
    if (!list.length) continue;
    if (file === 'fern') {
      const im = own(new THREE.InstancedMesh(own(fernGeometry()), own(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.72 })), list.length)), tint = new THREE.Color();
      list.forEach((p, i) => { im.setMatrixAt(i, place.compose(V(p.x, (p.lift ?? ground(p.x, p.z)) - 0.02, p.z), q.setFromAxisAngle(UP, p.rot ?? (p.x * 12.9 + p.z * 7.7) % 6.283), V(p.s, p.s, p.s))); const k = Math.abs(Math.sin(p.x * 7.1 + p.z * 3.3)); im.setColorAt(i, tint.setRGB(0.8 + 0.5 * k * k, 0.85 + 0.25 * k, 0.8)); });
      im.receiveShadow = true; im.name = file; group.add(im);
      continue;
    }
    void forestModel(LIGHT.has(file) ? file + '_lo' : file).then((src) => {
      if (gone()) { src.geometry.dispose(); src.material.dispose(); return; }
      src.geometry.computeBoundingBox();
      const base = src.geometry.boundingBox!.min.y;
      forestMaterial(src.material, { xray: /rock_tall|ruin|bush/.test(file), moss: /rock|boulder|ruin|log|stump|rubble|roots/.test(file) ? 0.8 : 0 });
      src.material.color.setScalar(/rock|boulder|rubble|ruin/.test(file) ? 0.62 : 0.85); // painted for daylight
      const im = own(new THREE.InstancedMesh(own(src.geometry), own(src.material), list.length));
      list.forEach((p, i) => im.setMatrixAt(i, place.compose(V(p.x, (p.lift ?? ground(p.x, p.z)) - base * p.s - 0.04 * p.s, p.z), q.setFromAxisAngle(UP, p.rot ?? (p.x * 12.9 + p.z * 7.7) % 6.283), V(p.s, p.s, p.s))));
      im.castShadow = !/fern|mushrooms/.test(file); // the smallest and most numerous: their shadows cost more than they show
      im.receiveShadow = true; im.name = file;
      group.add(im);
    }).catch((e) => console.error('[forest]', file, e));
  }
}

// ---------------------------------------------------------------- materials
/** Painted grounds from above, wet bedded rock on what is steep; worn grid lines and puddles are part of the ground itself. */
export function groundMaterial(gridOn: { value: number }, W: number, H: number) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms['uGround'] = { value: groundLayers() }; sh.uniforms['uGrid'] = gridOn;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gw0; attribute vec4 gw1; varying vec4 vGw0; varying vec4 vGw1; varying vec3 vP; varying vec3 vN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGw0 = gw0; vGw1 = gw1; vP = position; vN = normal;');
    // the painted dirt and gravel are pink and pale for a night: earth them
    const TINT = ['vec3(0.8, 0.95, 0.7)', 'vec3(0.72, 0.66, 0.52)', 'vec3(0.75, 0.7, 0.6)', 'vec3(1.0)', 'vec3(0.66, 0.66, 0.6)', 'vec3(0.82, 0.8, 0.66)', 'vec3(0.75)', 'vec3(0.8)'];
    const layer = (i: number, uv: string) => `vGw${i < 4 ? 0 : 1}.${'xyzw'[i % 4]} * texture(uGround, vec3(${uv}, ${i}.0)).rgb * ${TINT[i]}`;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform mediump sampler2DArray uGround; uniform float uGrid; varying vec4 vGw0; varying vec4 vGw1; varying vec3 vP; varying vec3 vN;
      float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
      float gf(vec2 p) { return gn(p) * 0.55 + gn(p * 2.1 + 3.1) * 0.3 + gn(p * 4.7 + 9.2) * 0.15; }
      float gBump; float gWet;`)
      .replace('#include <map_fragment>', `
        vec2 g1 = vP.xz * 0.31, g2 = mat2(0.8, -0.6, 0.6, 0.8) * vP.xz * 0.115;
        vec3 top = ${GROUND_LAYERS.map((_, i) => layer(i, 'g1')).join(' + ')};
        vec3 broad = ${GROUND_LAYERS.map((_, i) => layer(i, 'g2')).join(' + ')};
        top = mix(top, broad, 0.38); // two scales: no visible repeat
        float patches = gf(vP.xz * 0.28 + 11.0), stone = vGw0.w + vGw1.x;
        top *= mix(0.5, 1.12, patches) * mix(vec3(1.0), vec3(0.6, 0.63, 0.66), stone);
        float turf = smoothstep(0.5, 0.66, gf(vP.xz * 0.75 + 21.0) + (vGw0.x + vGw1.y * 0.5 + stone * 0.3) * 0.16) * (1.0 - vGw0.z);
        top = mix(top, mix(vec3(0.035, 0.055, 0.014), vec3(0.13, 0.165, 0.04), gn(vP.xz * 24.0) * 0.6 + gn(vP.xz * 5.0) * 0.4), turf * 0.8);
        // rock face: strata by height, the same painted rock seen from both sides
        vec3 an = abs(vN);
        vec3 rx = texture(uGround, vec3(vP.zy * vec2(0.3, 0.42), 3.0)).rgb, rz = texture(uGround, vec3(vP.xy * vec2(0.3, 0.42), 3.0)).rgb;
        vec3 face = mix(rx, rz, an.z / (an.x + an.z + 1e-3));
        float bed = gn(vec2((vP.y + vP.z * 0.16) * 3.4, 2.0)) * 0.6 + gn(vec2((vP.y + vP.z * 0.16) * 11.0, 7.0)) * 0.4;
        face *= mix(vec3(0.42, 0.44, 0.47), vec3(1.06, 0.98, 0.88), bed);
        float mossR = smoothstep(0.42, 0.68, gf(vP.zy * 0.9)) * smoothstep(-7.0, 0.4, vP.y);
        face = mix(face, vec3(0.075, 0.105, 0.03), mossR * 0.72);
        float steep = 1.0 - smoothstep(0.42, 0.74, vN.y);
        vec3 alb = mix(top, face, steep);
        // damp hollows that hold water, more of them where the ground is mud
        float mud = vGw0.z + vGw1.z + vGw0.y * 0.35;
        float pool = smoothstep(0.6, 0.68, gf(vP.xz * 0.62 + 4.0) * 0.72 + mud * 0.24) * (1.0 - steep);
        gWet = max(pool, 0.55 * smoothstep(0.45, 0.62, gf(vP.xz * 0.35)) * (1.0 - steep));
        gWet = max(gWet, steep * (0.45 + 0.4 * gn(vP.zy * vec2(3.0, 0.35))));
        alb *= mix(1.0, 0.5, gWet); alb = mix(alb, vec3(0.016, 0.02, 0.022), pool * 0.8);
        // leaves the wind has left
        float lf = step(0.86, gn(vP.xz * 9.0)) * step(0.42, gn(vP.xz * 1.3 + 5.0)) * (1.0 - steep) * (1.0 - pool);
        alb = mix(alb, mix(vec3(0.16, 0.075, 0.022), vec3(0.2, 0.13, 0.04), gh(floor(vP.xz * 9.0))), lf * 0.6);
        gBump = dot(mix(top, face, steep), vec3(0.6)) * (1.0 - pool) + lf * 0.1;
        // cells: a worn groove, only on the grid and never over the ravine
        vec2 c = abs(fract(vP.xz - 0.5) - 0.5) / max(fwidth(vP.xz), vec2(0.004));
        float inside = step(1.0, vP.x) * step(vP.x, ${(W - 1).toFixed(1)}) * step(1.0, vP.z) * step(vP.z, ${(H - 1).toFixed(1)}) * (1.0 - steep);
        float line = (1.0 - smoothstep(0.6, 1.9, min(c.x, c.y))) * inside * uGrid * (0.5 + 0.5 * gn(vP.xz * 2.7));
        alb = mix(alb, alb * 0.3, line * 0.62);
        alb *= mix(1.0, 0.6, smoothstep(-1.5, -9.5, vP.y)); // light does not reach the bottom
        diffuseColor.rgb = alb;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.8, 1.5, 1.6) * smoothstep(-2.5, -8.0, vP.y) * (0.06 + 0.94 * pow(max(vN.y, 0.0), 3.0));') // sky light on the ledges, where the moon cannot reach: tied to the stone, or it reads as a flat veil
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.34, gWet); roughnessFactor = mix(roughnessFactor, mix(0.06, 0.4, steep), smoothstep(0.62, 1.0, gWet)); // a mirror only where water lies: on a cliff it would sparkle')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
        vec2 dB = vec2(dFdx(gBump), dFdy(gBump)) * 0.085 / max(1.0, length(vViewPosition) * 0.07);
        normal = normalize(abs(det) * normal - sign(det) * (dB.x * r1 + dB.y * r2));`);
  };
  m.customProgramCacheKey = () => 'gorge-ground';
  return withHeightFog(m);
}

/** Leaf clusters on cards, painted: small ragged leaves, darker inside. */
let leafTex: THREE.CanvasTexture | null = null;
function leafMaterial() {
  if (!leafTex) {
    const S = 256, c = document.createElement('canvas'), g = (c.width = c.height = S, c.getContext('2d')!), rr = rng(5);
    for (let i = 0; i < 260; i++) {
      const a = rr() * 6.283, d = Math.sqrt(rr()) * S * 0.44, x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d * 0.8, l = 9 + rr() * 11, k = 0.45 + rr() * 0.55;
      g.save(); g.translate(x, y); g.rotate(rr() * 6.283);
      g.fillStyle = `rgb(${Math.round((58 + rr() * 34) * k)},${Math.round((82 + rr() * 26) * k)},${Math.round((38 + rr() * 14) * k)})`;
      g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.5, l, 0); g.quadraticCurveTo(0, l * 0.5, -l, 0); g.fill(); g.restore();
    }
    leafTex = new THREE.CanvasTexture(c); leafTex.colorSpace = THREE.SRGBColorSpace; leafTex.anisotropy = 4;
  }
  const m = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9 });
  // the normals are the crown's, not the card's: seen from behind they must not turn round, or half the leaves go black
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
  m.customProgramCacheKey = () => 'leaf';
  return forestMaterial(m, { xray: true });
}

/** An old tree: a flared, leaning trunk, boughs that twist and droop, roots that grip the ground, ragged crown. About 5 units tall. */
export function gnarledTree(seed: number, detail: 1 | 2 | 3) {
  const r = rng(seed), wood: THREE.BufferGeometry[] = [], leaves: THREE.BufferGeometry[] = [];
  const S = [0, 7, 10, 13][detail]!, D = [0, 2.5, 4, 5][detail]!;
  const t = (pts: THREE.Vector3[], r0: number, r1: number, sides = S) => wood.push(rootTube(pts, { r0, r1, seed: Math.floor(r() * 9999) + 1, sides, density: D, ridge: 0.22 }));
  const lean = (r() - 0.5) * 1.1, tw = r() * 6;
  const trunk = Array.from({ length: 6 }, (_, i) => { const k = i / 5; return V(lean * k * k + Math.sin(k * 5 + tw) * 0.2 * k, k * 2.7 - 0.15, Math.cos(k * 4 + tw) * 0.24 * k); });
  t(trunk, 0.52, 0.27, S + 3);
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); t(trunk.slice(0, 5).map((p, k) => V(p.x + Math.cos(a + k * 0.5) * 0.27 * (1 - k * 0.16), p.y, p.z + Math.sin(a + k * 0.5) * 0.27 * (1 - k * 0.16))), 0.26, 0.13); } // strands fused to the trunk
  for (let i = 0; i < 7; i++) { // buttress roots
    const a = (i / 7) * 6.283 + r() * 0.5, l = 0.9 + r() * 1.1, b = a + (r() - 0.5) * 0.9;
    t([V(Math.cos(a) * 0.1, 0.75, Math.sin(a) * 0.1), V(Math.cos(a) * 0.42, 0.3, Math.sin(a) * 0.42), V(Math.cos(a) * l * 0.6, 0.06, Math.sin(a) * l * 0.6), V(Math.cos(b) * l, -0.12, Math.sin(b) * l)], 0.23, 0.05, S - 2);
  }
  const cards = (p: THREE.Vector3, n: number, spread: number) => {
    for (let i = 0; i < n; i++) {
      const s = 0.7 + r() * 0.75, g = new THREE.PlaneGeometry(s, s).rotateX((r() - 0.5) * 2.2).rotateY(r() * 6.283).rotateZ((r() - 0.5) * 1.2);
      g.translate(p.x + (r() - 0.5) * spread, p.y + (r() - 0.4) * spread * 0.55, p.z + (r() - 0.5) * spread);
      // lit as one rounded crown, not as crossed cards
      const pos = g.getAttribute('position'), nor = g.getAttribute('normal') as THREE.BufferAttribute;
      for (let k = 0; k < nor.count; k++) { const v = V(pos.getX(k) - p.x, pos.getY(k) - p.y + 0.5, pos.getZ(k) - p.z).normalize(); nor.setXYZ(k, v.x, v.y, v.z); }
      leaves.push(g);
    }
  };
  const top = trunk[5]!, boughs = 5 + Math.floor(r() * 2);
  for (let i = 0; i < boughs; i++) {
    const a = (i / boughs) * 6.283 + r() * 0.7, from = trunk[i % 2 ? 4 : 5]!, l = 1.3 + r() * 1.3, up = 0.5 + r() * 0.9;
    const p1 = V(from.x + Math.cos(a) * l * 0.35, from.y + up * 0.75, from.z + Math.sin(a) * l * 0.35), p2 = V(from.x + Math.cos(a + 0.3) * l * 0.75, from.y + up * (0.7 + r() * 0.5), from.z + Math.sin(a + 0.3) * l * 0.75);
    const p3 = V(from.x + Math.cos(a + 0.1) * l * 1.15, from.y + up * 1.05 + r() * 0.4, from.z + Math.sin(a + 0.1) * l * 1.15);
    t([from.clone(), p1, p2, p3], 0.19, 0.045, S - 3);
    for (let j = 0; j < 3; j++) {
      const s = (j ? p2 : p1).clone(), b = a + (r() - 0.5) * 2.4, m = 0.5 + r() * 0.8, e = V(s.x + Math.cos(b) * m, s.y + 0.15 + r() * 0.55, s.z + Math.sin(b) * m);
      t([s, s.clone().lerp(e, 0.5).add(V(0, 0.16, (r() - 0.5) * 0.3)), e], 0.07, 0.015, 5);
      cards(e, detail + 2, 1.0);
    }
    cards(p3, detail + 3, 1.15);
  }
  t([top.clone(), V(top.x + 0.1, top.y + 0.7, top.z), V(top.x - 0.15, top.y + 1.4, top.z + 0.2)], 0.2, 0.03, S - 3);
  cards(V(top.x, top.y + 1.3, top.z), detail * 3 + 2, 1.5);
  return { wood: merged(wood), leaves: merged(leaves) };
}

/** Three ranges of ridges, paler with distance: the horizon of the clearing. */
function mountains(cx: number, cz: number) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color();
  [[95, 24, 0x18242f], [130, 40, 0x24344a], [175, 62, 0x33465f]].forEach(([rad, h, hex], k) => {
    const n = 160, s = pos.length / 3; c.setHex(hex!);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.283, p = (i % n) / n * 24, y = h! * (0.35 + 0.65 * Math.pow(fbm(p, k * 7, 24, 50 + k, 5), 1.3) * 1.5);
      const x = cx + Math.cos(a) * rad!, z = cz + Math.sin(a) * rad!;
      pos.push(x, -20, z, x, y, z); col.push(c.r, c.g, c.b, c.r * 0.8, c.g * 0.8, c.b * 0.8);
      if (i < n) { const b = s + i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
  m.name = 'mountains';
  return m;
}

/** Torn cloth tied where the roots hang: narrow strips with a frayed end. */
export function ragGeometry(at: THREE.Vector3[], r: () => number): THREE.BufferGeometry {
  return merged(at.map((p) => {
    const l = 0.4 + r() * 0.75, w = 0.07 + r() * 0.09, g = new THREE.PlaneGeometry(w, l, 2, 6).translate(0, -l / 2, 0), v = g.getAttribute('position'), a = r() * 6;
    for (let i = 0; i < v.count; i++) { const k = -v.getY(i) / l; v.setX(i, v.getX(i) * (1 - k * 0.55) + Math.sin(k * 4 + a) * 0.05); v.setZ(i, Math.sin(k * 5 + a + v.getX(i) * 14) * 0.05 * k); if (k > 0.99) v.setY(i, v.getY(i) * (0.72 + r() * 0.28)); }
    g.rotateY(a).translate(p.x, p.y, p.z).computeVertexNormals();
    return g;
  }));
}

/** The hanging iron lantern of the illustration: hexagonal cage, domed hood and ring. Hangs from its origin, 0.36 tall. */
export function lanternGeometry(): THREE.BufferGeometry {
  const parts = [
    new THREE.TorusGeometry(0.028, 0.007, 5, 10).translate(0, -0.028, 0), new THREE.ConeGeometry(0.028, 0.04, 6).translate(0, -0.07, 0),
    new THREE.CylinderGeometry(0.03, 0.105, 0.06, 6, 1).translate(0, -0.115, 0), new THREE.CylinderGeometry(0.112, 0.112, 0.014, 6).translate(0, -0.15, 0),
    new THREE.CylinderGeometry(0.1, 0.085, 0.03, 6).translate(0, -0.335, 0), new THREE.ConeGeometry(0.03, 0.04, 6).rotateX(Math.PI).translate(0, -0.37, 0),
    new THREE.TorusGeometry(0.092, 0.005, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6).translate(0, -0.235, 0),
  ];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; parts.push(new THREE.CylinderGeometry(0.007, 0.007, 0.18, 4).translate(Math.sin(a) * 0.092, -0.24, Math.cos(a) * 0.092)); }
  return merged(parts);
}

/** A living flame: a shader on two crossed cards turned to the eye, its embers and its light. */
export function torchFlame(at: THREE.Vector3, seed: number, size = 1, power = 1): Prop {
  const root = new THREE.Group();
  root.position.copy(at);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { t: { value: 0 }, s: { value: seed * 1.7 } },
    vertexShader: `varying vec2 vUv; uniform float t, s; void main() { vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 side = normalize(cross(up, vec3(0.0, 0.0, 1.0)));
      gl_Position = projectionMatrix * vec4(c.xyz + side * position.x + up * position.y, 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float t, s;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 p = vec2(vUv.x - 0.5, vUv.y);
        float w = n(vec2(p.x * 4.0 + s, p.y * 3.0 - t * 2.6 + s)) * 0.6 + n(vec2(p.x * 9.0 - s, p.y * 7.0 - t * 4.4)) * 0.4;
        p.x += (w - 0.5) * 0.34 * p.y;
        float body = 0.23 * pow(1.0 - p.y, 0.7) * smoothstep(0.0, 0.16, p.y + 0.05);
        float f = smoothstep(body, body * 0.25, abs(p.x)) * smoothstep(1.0, 0.45, p.y + (w - 0.5) * 0.75);
        vec3 c = mix(vec3(1.5, 0.26, 0.03), vec3(2.6, 1.5, 0.5), smoothstep(0.25, 0.95, f * (1.15 - p.y)));
        gl_FragColor = vec4(c * f, f); }`,
  });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.44 * size, 0.62 * size).translate(0, 0.27 * size, 0), mat);
  card.renderOrder = 4; card.frustumCulled = false;
  root.add(card);
  const N = 9, pos = new Float32Array(N * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const em = new THREE.PointsMaterial({ color: new THREE.Color(3, 1.1, 0.3), size: 0.022 * size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const embers = new THREE.Points(g, em); embers.frustumCulled = false;
  root.add(embers);
  const light = new THREE.PointLight(0xff8d42, 5 * size * power, 6 * size * power, 1.6);
  light.position.y = 0.42 * size; light.visible = false;
  root.add(light);
  return {
    kind: 'wall_torch', root, lights: [light],
    update(_dt, t) {
      mat.uniforms['t']!.value = t;
      light.intensity = size * power * (4.4 + Math.sin(t * 11 + seed) * 0.5 + Math.sin(t * 23.7 + seed * 3) * 0.45 + Math.sin(t * 5.1 + seed) * 0.6);
      for (let i = 0; i < N; i++) { const k = (t * (0.32 + (i % 3) * 0.1) + i * 0.37 + seed) % 1, a = i * 2.4 + seed; pos[i * 3] = (Math.sin(a + k * 4) * 0.05 + Math.cos(a) * 0.1 * k) * size; pos[i * 3 + 1] = (0.2 + k * 1.15) * size; pos[i * 3 + 2] = (Math.cos(a * 1.3 + k * 3) * 0.06 + Math.sin(a) * 0.12 * k) * size; }
      g.getAttribute('position')!.needsUpdate = true;
    },
    setState: async () => undefined, setHighlight: () => undefined,
    dispose() { card.geometry.dispose(); mat.dispose(); g.dispose(); em.dispose(); root.removeFromParent(); },
  };
}
