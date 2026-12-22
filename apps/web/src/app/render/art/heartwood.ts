/**
 * El Corazón de Savia: a ruined hall the tree has swallowed. Flagstones heaved by roots, a ring of trunks for walls, the great
 * trunk behind Morvane, and braids of sap that run from each beating heart to her and go dark when it stops. Pure presentation
 * built from the MapDef, like gorge.ts, whose land, kit and flames it shares: the grid and its rules are game-core's.
 */
import * as THREE from 'three';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { Prop, Quality } from './contracts';
import { groundMaterial, plantKit, ragGeometry, torchFlame, type Gorge, type Spot } from './gorge';
import { V, barkMaterial, forestMaterial, merged, rng, rootTube, rootUniforms, sapMaterial, type RootShape } from './roots';
import { flagstones, stoneAt, tileGeometry } from './stone';
import { GROUND_LAYERS, type TerrainShape } from './terrain';
import { fbm, runeCircleTexture, stoneFloorTextures } from './textures';

const smooth = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp;
const SAP = 0x35e6b0;
/** Where the trunks of the wall stand and where the bark behind them closes, in cells past the grid. */
const RING = 3.1, SHELL = 6.4, TALL = 11;

export function buildHeartwood(map: GameMap, _env: EnvironmentDef, quality: Quality): Gorge {
  const W = map.width, H = map.height, group = new THREE.Group();
  group.name = 'heartwood';
  const trash: { dispose(): void }[] = [], own = <T extends { dispose(): void }>(d: T): T => { trash.push(d); return d; };
  const low = quality === 'low', fine = quality === 'high' || quality === 'ultra', r = rng(41), sides = low ? 7 : fine ? 12 : 9;
  const mission = map.def.mission?.hearts, foes = map.def.enemies ?? [];
  const herald = foes.find((e) => e.defId === mission?.herald) ?? { x: W / 2 - 1, y: 3 };
  const seat = V(herald.x + 1, 0, herald.y + 1); // she fills two cells by two
  const hearts = foes.filter((e) => e.defId === mission?.defId).map((e) => V(e.x + 0.5, 0, e.y + 0.5));

  // ---------------------------------------------------------------- ground
  const beyond = (x: number, z: number) => Math.hypot(Math.max(0, 1 - x, x - (W - 1)), Math.max(0, 1 - z, z - (H - 1)));
  /** The hall is the inside of a bowl of roots: the ground climbs from the edge of the paving, except under the great trunk. */
  const landY = (x: number, z: number) => {
    const d = beyond(x, z);
    return (fbm(x * 0.4 + 3, z * 0.4, 256, 5, 3) - 0.5) * 0.05 + Math.max(0, d - 0.45) * 0.56 * smooth(Math.hypot(x - seat.x, z + 2.3), 2.4, 5) + (fbm(x * 0.5, z * 0.5, 256, 11, 3) - 0.42) * 1.1 * smooth(d, 0.3, 2.2);
  };
  const heightAt = (x: number, y: number, u = 0.5, v = 0.5) => landY(x + u, y + v);
  const shape: TerrainShape = { ropeDeck: new Map(), heightAt, standY: (x, y) => heightAt(x, y), caveFloor: (x, y, u, v) => heightAt(x, y, u, v) };
  const gridOn = { value: 0 }, out = 11, step = low ? 0.5 : 0.25;
  const earth = new THREE.PlaneGeometry(W + out * 2, H + out * 2, Math.round((W + out * 2) / step), Math.round((H + out * 2) / step)).rotateX(-Math.PI / 2).translate(W / 2, 0, H / 2);
  const ep = earth.getAttribute('position'), gw: number[] = [], L = (g: string) => GROUND_LAYERS.indexOf(g);
  for (let i = 0; i < ep.count; i++) {
    const x = ep.getX(i), z = ep.getZ(i), w = new Array<number>(8).fill(0), wet = smooth(fbm(x * 0.3, z * 0.3, 256, 23, 3), 0.42, 0.62);
    ep.setY(i, landY(x, z) - 0.075); // under the slabs, over the stumps of those that are gone
    w[L('grass')] = 0.3 * (1 - wet); w[L('mud')] = 0.6 * wet; w[L('forest_floor')] = 0.7;
    const s = w.reduce((a, b) => a + b, 0); gw.push(...w.map((k) => k / s));
  }
  earth.setAttribute('gw0', new THREE.Float32BufferAttribute(gw.filter((_, i) => i % 8 < 4), 4));
  earth.setAttribute('gw1', new THREE.Float32BufferAttribute(gw.filter((_, i) => i % 8 >= 4), 4));
  earth.computeVertexNormals();
  const soil = new THREE.Mesh(own(earth), own(groundMaterial(gridOn, W, H)));
  soil.receiveShadow = true; group.add(soil);
  // slabs: whole where figures walk, sunk, tilted and missing the nearer the roots
  const slabs: { m: THREE.Matrix4; x: number; y: number }[] = [], pose = new THREE.Object3D();
  for (let y = -4; y < H + 4; y++) for (let x = -4; x < W + 4; x++) {
    const d = beyond(x + 0.5, y + 0.5), a = r(), b = r(), c = r();
    if (d > 1.3 || (d > 0 && c < 0.3 + d * 0.4)) continue;
    const k = d > 0 ? Math.min(1, 0.4 + d * 0.4) : 0.06; // on the board only enough to catch the light differently
    pose.position.set(x + 0.5, landY(x + 0.5, y + 0.5) - 0.1 - (d > 0 ? b * 0.12 : b * 0.018), y + 0.5);
    pose.rotation.set((a - 0.5) * 0.5 * k, stoneAt(x + 8, y + 8).turn * Math.PI / 2, (c - 0.5) * 0.5 * k); pose.updateMatrix();
    slabs.push({ m: pose.matrix.clone(), x: x + 8, y: y + 8 });
  }
  const paving = flagstones('moss', !low); paving.color.setHex(0xc0b09c);
  const tiles = own(new THREE.InstancedMesh(own(tileGeometry(slabs.length)), own(forestMaterial(paving, { moss: 0.3, grid: gridOn })), slabs.length));
  slabs.forEach((s, i) => { const at = stoneAt(s.x, s.y); tiles.setMatrixAt(i, s.m); tiles.geometry.getAttribute('slab').setXY(i, at.column, 3 - at.row); });
  tiles.receiveShadow = true; tiles.castShadow = false; tiles.name = 'paving'; group.add(tiles);

  // ---------------------------------------------------------------- wood
  const wood: THREE.BufferGeometry[] = [], rim: THREE.BufferGeometry[] = [], tall: THREE.BufferGeometry[] = [], veins: THREE.BufferGeometry[] = []; // tall: melts before the figures; veins: where the sap shows
  const tube = (to: THREE.BufferGeometry[], pts: THREE.Vector3[], o: Omit<RootShape, 'seed'>) => to.push(rootTube(pts, { seed: Math.floor(r() * 9999) + 1, sides, ...o }));
  /** A point round the hall, `d` cells past the grid: a rounded rectangle walked by angle. */
  const round = (a: number, d: number) => {
    const c = Math.cos(a), s = Math.sin(a), k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -0.25);
    return V(W / 2 + c * k * (W / 2 - 1 + d), 0, H / 2 + s * k * (H / 2 - 1 + d));
  };
  // the wall: trunks and roots as thick as a man is tall, leaning in as they climb
  const N = low ? 22 : 38, hang: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const a = ((i + r() * 0.5) / N) * 6.283, rad = 0.42 + r() * 0.62, d = RING + r() * 1.7, twist = (r() - 0.5) * 0.5, pts: THREE.Vector3[] = [];
    if (round(a, d).distanceTo(V(seat.x, 0, -1.6)) < 3) continue; // the great trunk stands there
    for (let k = 0; k <= 9; k++) {
      const t = k / 9, p = round(a + twist * t + Math.sin(t * 7 + i) * 0.035, d - 2.1 * t * t + (k === 0 ? -0.9 : 0));
      pts.push(p.setY(k === 0 ? landY(p.x, p.z) - 0.35 : landY(p.x, p.z) * (1 - t) + 0.25 + t * TALL));
      if (k > 3 && k < 9 && r() < 0.35) hang.push(p.clone().add(V((W / 2 - p.x) * 0.05, 0, (H / 2 - p.z) * 0.09)));
    }
    tube(tall, pts, { r0: rad * 1.35, r1: rad * 0.75, density: fine ? 3.4 : 2.2, ridge: 0.27 });
    // what it sends over the stones: along the wall, then toward the middle, half sunk
    const reach = r() * 1.7, b = a + (r() - 0.5) * 0.5, bend = r() * 6, run: THREE.Vector3[] = [], thick = 0.13 + r() * 0.15;
    for (let k = 0; k <= 7; k++) { const t = k / 7, p = round(lerp(a, b, t) + Math.sin(t * 5 + bend) * 0.085 * t + Math.sin(t * 11 + bend) * 0.025, d - (d + reach) * t); run.push(p.setY(landY(p.x, p.z) + lerp(0.5, thick * 0.15, Math.min(1, t * 2.6)) + Math.max(0, Math.sin(t * 9 + bend)) * 0.09 * (1 - t) - (k === 7 ? thick : 0))); }
    tube(wood, run, { r0: thick * 2.1, r1: thick * 0.4, density: 5, ridge: 0.22, sides: sides - 2 });
  }
  // what encloses the floor: roots as thick as a man lying round the hall, row over row up the bowl, diving under one another
  const rows = low ? 5 : 9;
  for (let l = 0; l < rows; l++) for (let i = 0, arcs = 7; i < arcs; i++) {
    const a0 = ((i + r() * 0.6) / arcs) * 6.283, sweep = (6.283 / arcs) * (1.25 + r() * 0.35), thick = (0.2 + l * 0.05) * (0.7 + r() * 0.95), ph = r() * 6, drift = (r() - 0.5) * 2.2, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, end = Math.pow(Math.abs(t * 2 - 1), 5), p = round(a0 + sweep * t, 1.15 + l * 0.76 + drift * (t - 0.5) * Math.min(1, 0.4 + l * 0.3) + Math.sin(t * 8 + ph) * 0.26), near = Math.max(0, 3.6 - Math.hypot(p.x - seat.x, p.z + 2.3));
      pts.push(p.setY(landY(p.x, p.z) + thick * (0.45 + 0.3 * Math.sin(t * 6 + ph)) - end * thick * 2.4 - near));
    }
    tube(rim, pts, { r0: thick * 1.1, r1: thick * 0.8, density: fine ? 3.2 : 2.2, ridge: 0.3 });
  }
  // creepers and rootlets hanging from them
  for (const p of hang) for (let j = 0; j < 2; j++) {
    const l = 1 + r() * 2.6, sx = (r() - 0.5) * 0.7, sz = (r() - 0.5) * 0.7;
    tube(tall, [p.clone(), V(p.x + sx * 0.3, p.y - l * 0.35, p.z + sz * 0.3), V(p.x + sx, p.y - l * 0.75, p.z + sz), V(p.x + sx * 0.9, p.y - l, p.z + sz * 1.1)], { r0: 0.05, r1: 0.008, sides: 5, density: 3 });
  }
  // the great trunk: strands that climb round a hollow full of light
  const heart = V(seat.x, 0, -2.3), GIRTH = 2.15;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283, tw = 0.9 + r() * 0.35, rad = 0.36 + r() * 0.3, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10, g = GIRTH * (1 + 0.75 * Math.pow(1 - t, 5) - 0.12 * Math.sin(t * 3.1) + 0.5 * t * t), b = a + tw * t + Math.sin(t * 5 + i) * 0.09; pts.push(V(heart.x + Math.cos(b) * g, -0.4 + t * (TALL + 1), heart.z + Math.sin(b) * g * 0.85)); }
    tube(tall, pts, { r0: rad * 1.25, r1: rad * 0.8, density: fine ? 4 : 2.6, ridge: 0.3 });
    for (let j = 0; j < 2; j++) { const w = 1.0 + j * 0.05, off = 0.13 + j * 0.16; tube(veins, pts.map((p, k) => { const b = Math.atan2((p.z - heart.z) / 0.85, p.x - heart.x) + off + Math.sin(k * 1.7 + i + j) * 0.07, g = Math.hypot(p.x - heart.x, (p.z - heart.z) / 0.85) * w; return V(heart.x + Math.cos(b) * g, p.y, heart.z + Math.sin(b) * g * 0.85); }), { r0: 0.06, r1: 0.025, density: 4, sides: 5, ridge: 0.2 }); }
  }
  // its roots go out over the hall floor on both sides
  for (let i = 0; i < 11; i++) {
    const a = lerp(0.12, Math.PI - 0.12, i / 10), l = 3.4 + r() * 3.2, thick = 0.24 + r() * 0.2, pts: THREE.Vector3[] = [];
    if (Math.abs(a - Math.PI / 2) < 0.3) continue; // in front of her the floor stays clear
    for (let k = 0; k <= 8; k++) { const t = k / 8, d = GIRTH * 0.9 + l * t, b = a + Math.sin(t * 4 + i) * 0.12, x = heart.x + Math.cos(b) * d * 1.25, z = heart.z + Math.sin(b) * d; pts.push(V(x, landY(x, z) + lerp(1.3, thick * 0.1, Math.pow(t, 0.45)) - (k === 8 ? thick : 0), z)); }
    tube(wood, pts, { r0: thick * 1.9, r1: thick * 0.35, density: 5, ridge: 0.26 });
  }
  // the seat: limbs that leave the trunk behind her, come down round her and close over the hem of her gown
  for (let i = 0; i < 9; i++) {
    const a = lerp(-2.9, -0.24, i / 8), turn = i % 2 ? 1 : -1, top = 2.7 + r() * 1.3, pts = [V(heart.x + Math.cos(a) * 1.2, top, heart.z + 1.7)];
    const at = (b: number, d: number, y: number) => V(seat.x + Math.cos(b) * d, y, seat.z + Math.sin(b) * d);
    pts.push(at(a, 1.35, top * 0.82), at(a, 1.18, top * 0.42), at(a + turn * 0.35, 1.02, 0.42), at(a + turn * 1.1, 0.98, 0.08), at(a + turn * 1.9, 0.84, 0.1), at(a + turn * 2.7, 0.7, 0.16), at(a + turn * 3.4, 0.54, 0.34));
    tube(tall, pts, { r0: 0.2 + r() * 0.12, r1: 0.045, density: 6, ridge: 0.26, sides: sides - 2 });
  }
  // and those that have grown into her back: from the trunk to her shoulders, then down round the gown into the floor
  for (let i = 0; i < 7; i++) {
    const a = lerp(-2.75, -0.4, i / 6), turn = i % 2 ? 1 : -1, at = (b: number, d: number, y: number) => V(seat.x + Math.cos(b) * d, y, seat.z + Math.sin(b) * d);
    tube(wood, [V(heart.x + Math.cos(a) * 1.5, 3.3 + r() * 1.4, heart.z + 1.5), at(a, 0.95, 2.75 + r() * 0.3), at(a, 0.36, 1.95 + r() * 0.25), at(a + turn * 0.5, 0.37, 1.45), at(a + turn * 1.2, 0.45, 0.95), at(a + turn * 2, 0.6, 0.5), at(a + turn * 2.6, 0.8, 0.1), at(a + turn * 2.9, 1.2, -0.12)], { r0: 0.13 + r() * 0.06, r1: 0.05, density: 8, ridge: 0.26, sides: sides - 2 });
  }
  // columns of the old hall: broken off at different heights, gripped
  const drums: THREE.BufferGeometry[] = [];
  const column = (x: number, z: number, h: number, lying = false) => {
    const g = new THREE.CylinderGeometry(0.29, 0.34, h, low ? 20 : 40, Math.round(h * 9) + 2, false), p = g.getAttribute('position'), uv = g.getAttribute('uv'), a0 = r() * 6;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + h / 2, a = Math.atan2(p.getZ(i), p.getX(i)), rad = Math.hypot(p.getX(i), p.getZ(i)), joint = Math.abs(((y / 0.62) % 1) - 0.5) * 2;
      const flute = 1 - 0.055 * Math.pow(Math.abs(Math.sin(a * 6)), 0.6) * (y > 0.2 ? 1 : 0), chip = (fbm(Math.cos(a) * 2 + 9 + x, y * 2.2 + Math.sin(a) * 2, 256, 71, 4) - 0.5) * 0.17, foot = y < 0.2 ? 1.28 : 1;
      const s = flute * foot * (1 + chip) * (1 - 0.06 * THREE.MathUtils.smoothstep(joint, 0.9, 1)), top = y > h - 0.02 ? (fbm(p.getX(i) * 3 + x, p.getZ(i) * 3 + z, 256, 81, 3) - 0.75) * 0.55 + Math.cos(a - a0) * rad * 0.5 : 0;
      p.setXYZ(i, p.getX(i) * s, y + top, p.getZ(i) * s); uv.setXY(i, (a / 6.283) * 2, y * 0.8);
    }
    g.computeVertexNormals();
    if (lying) g.rotateZ(1.5).rotateY(r() * 6);
    drums.push(g.translate(x, landY(x, z) - 0.05 + (lying ? 0.3 : 0), z));
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.terrainAt(x, y).kind === 'pillar') column(x + 0.5, y + 0.5, 1.25 + r() * 0.8);
  for (const [x, z] of [[3.6, -1.2], [15.4, -0.7], [-1.1, 5.8], [W + 0.9, 5.9]] as const) column(x, z, 2 + r() * 1.6);
  for (const [x, z] of [[2.4, -0.5], [W - 0.3, 3.2], [-0.4, 9.6]] as const) column(x, z, 1.3, true);
  const st = stoneFloorTextures(), stone = new THREE.Mesh(own(merged(drums)), own(forestMaterial(new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.normalMap, roughnessMap: st.roughnessMap, color: 0xffffff }), { moss: 0.45, xray: true })));
  stone.castShadow = stone.receiveShadow = true; group.add(stone);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.terrainAt(x, y).kind === 'pillar') for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + r(), h = 0.7 + r() * 0.9, pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8, d = 0.36 + 0.42 * Math.pow(1 - t, 5); pts.push(V(x + 0.5 + Math.cos(a + t * 2.6) * d, -0.12 + t * h, y + 0.5 + Math.sin(a + t * 2.6) * d)); }
    tube(tall, pts, { r0: 0.1, r1: 0.025, density: 8, sides: 7 });
  }
  // the bark behind everything: no void anywhere
  const shellU = low ? 60 : 130, shellV = low ? 12 : 26, sp: number[] = [], su: number[] = [], si: number[] = [];
  for (let j = 0; j <= shellV; j++) for (let i = 0; i <= shellU; i++) {
    const a = (i / shellU) * 6.2832, t = j / shellV, fold = Math.abs(Math.sin(i * 0.72 + fbm(t * 4, i * 0.1, 256, 7, 2) * 5)), p = round(a, SHELL + 0.5 - fold * 1.1 - 4.6 * Math.pow(t, 3) + (fbm(Math.cos(a) * 5 + 9, t * 6 + Math.sin(a) * 5, 256, 15, 3) - 0.5) * 1.4);
    sp.push(p.x, -0.6 + t * (TALL + 4), p.z); su.push(Math.round(60) * (i / shellU) * 0.5, t * 4);
    if (i < shellU && j < shellV) { const b = j * (shellU + 1) + i, c = b + shellU + 1; si.push(b, b + 1, c, b + 1, c + 1, c); }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); shell.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); shell.setIndex(si); shell.computeVertexNormals();
  const bark = own(barkMaterial({ moss: 0.55, tint: 0xd8c8b4 })), tallBark = own(barkMaterial({ moss: 0.6, tint: 0xe6d8c4, xray: true, wall: true })), shellMesh = new THREE.Mesh(own(shell), own(barkMaterial({ moss: 0.3, tint: 0x8a7a6a, xray: true, wall: true })));
  const trunk = rootUniforms(SAP), veinMat = own(sapMaterial(trunk, true));
  const woodMesh = new THREE.Mesh(own(merged(wood)), bark), tallMesh = new THREE.Mesh(own(merged(tall)), tallBark), rimMesh = new THREE.Mesh(own(merged(rim)), own(barkMaterial({ moss: 0.42, tint: 0xcdbca6, xray: true }))), veinMesh = new THREE.Mesh(own(merged(veins)), veinMat);
  woodMesh.castShadow = rimMesh.castShadow = true; // the walls throw none: moonlight comes through the crown that is not there
  for (const m of [woodMesh, rimMesh, tallMesh, veinMesh, shellMesh]) { m.receiveShadow = true; group.add(m); }

  // ---------------------------------------------------------------- sap: the hollow of the trunk, and a braid from each heart to her
  const flows = hearts.map((h) => {
    const live = rootUniforms(SAP), geo: THREE.BufferGeometry[] = [], dir = V(seat.x - h.x, 0, seat.z - h.z), len = dir.length(), n = Math.max(6, Math.round(len * 2));
    dir.normalize();
    for (let s = 0; s < 4; s++) {
      const pts: THREE.Vector3[] = [], rad = [0.085, 0.07, 0.055, 0.04][s]!;
      for (let k = 0; k <= n; k++) { const t = k / n, d = 0.35 + (len - 1.0) * t, sway = Math.sin(t * 7 + h.x) * 0.5 * Math.sin(t * Math.PI) + Math.sin(k * 1.15 + s * 1.57) * 0.12, x = h.x + dir.x * d - dir.z * sway, z = h.z + dir.z * d + dir.x * sway; pts.push(V(x, landY(x, z) + rad * 0.35 + Math.cos(k * 1.15 + s * 1.57) * 0.035, z)); }
      tube(geo, pts, { r0: rad, r1: rad * 0.85, density: 7, sides: 7, ridge: 0.26 });
    }
    // and up into the wall it feeds on
    const away = V(h.x - W / 2, 0, (h.z - H / 2) * 1.6), side = Math.abs(away.x) > Math.abs(away.z) ? V(Math.sign(away.x), 0, 0) : V(0, 0, Math.sign(away.z));
    for (let s = 0; s < 4; s++) { const w = (s - 1.5) * 0.36, across = V(-side.z, 0, side.x), p = (d: number, y: number, k = 1) => h.clone().addScaledVector(side, d).addScaledVector(across, w * k).setY(y); tube(geo, [p(0.3, 0.05, 0.6), p(0.75, 0.18), p(1.5, 0.75 + s * 0.2, 1.3), p(2.5, 2 + s * 0.4, 1.7), p(3.6, 3.6 + s * 0.6, 2)], { r0: 0.09, r1: 0.16, density: 6, sides: 8, ridge: 0.26 }); }
    const vein: THREE.BufferGeometry[] = [];
    for (let s = 0; s < 2; s++) tube(vein, Array.from({ length: n + 1 }, (_, k) => { const t = k / n, d = 0.3 + (len - 0.9) * t, sway = Math.sin(t * 7 + h.x) * 0.5 * Math.sin(t * Math.PI) + Math.sin(k * 0.9 + s * 3.14) * 0.09, x = h.x + dir.x * d - dir.z * sway, z = h.z + dir.z * d + dir.x * sway; return V(x, landY(x, z) + 0.1 + Math.cos(k * 1.3 + s * 2) * 0.03, z); }), { r0: 0.034, r1: 0.026, density: 7, sides: 5, ridge: 0.15 });
    group.add(new THREE.Mesh(own(merged(vein)), own(sapMaterial(live))));
    const mesh = new THREE.Mesh(own(merged(geo)), own(barkMaterial({ tint: 0xc4d2bd, living: live })));
    mesh.receiveShadow = true; group.add(mesh);
    return { h, live, want: 1, now: 1, glow: live.glow.value.clone(), light: glowLamp(V(h.x, 0.9, h.z), group, 9, 4.6) };
  });
  const hollow = { t: { value: 0 }, k: { value: 1 } }, hollowMat = own(new THREE.ShaderMaterial({
    uniforms: hollow, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 p; uniform float t, k;
      float h(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() { vec2 q = vec2(atan(p.z, p.x) * 2.6, p.y);
        float vein = 1.0 - smoothstep(0.0, 0.09, abs(n(q * vec2(2.0, 0.8) - vec2(0.0, t * 0.35)) - 0.5)), glow = n(q * vec2(1.3, 0.5) - vec2(0.0, t * 0.6));
        float up = smoothstep(${(TALL * 0.8).toFixed(1)}, 0.5, p.y);
        gl_FragColor = vec4(mix(vec3(0.006, 0.02, 0.016), vec3(0.1, 0.95, 0.66), (vein * 0.7 + glow * glow * 0.5) * up * k), 1.0); }`,
  }));
  const core = new THREE.Mesh(own(new THREE.CylinderGeometry(GIRTH * 0.95, GIRTH * 1.12, TALL, 28, 1, true).scale(1, 1, 0.85).translate(0, TALL / 2 - 0.4, 0)), hollowMat);
  core.position.copy(heart); group.add(core);
  // the circle she was bound in
  const runeMat = own(new THREE.MeshBasicMaterial({ map: runeCircleTexture('shrine'), color: SAP, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -400 }));
  const runes = new THREE.Mesh(own(new THREE.PlaneGeometry(5.2, 5.2).rotateX(-Math.PI / 2)), runeMat);
  runes.position.set(seat.x, 0.05, seat.z); runes.renderOrder = 1; group.add(runes);

  // ---------------------------------------------------------------- crystals that sap leaves when it dries
  const facets: THREE.BufferGeometry[] = [];
  for (let i = 0; i < (low ? 9 : 17); i++) {
    const c = round((i / 17) * 6.283 + r() * 0.3, 0.35 + r() * 0.7);
    if (c.distanceTo(heart) < 3) continue;
    for (let k = 0; k < 6; k++) {
      const h = (k ? 0.16 : 0.42) + r() * 0.26, w = h * (0.13 + r() * 0.05), g = new THREE.CylinderGeometry(w * 0.72, w, h, 6, 1).translate(0, h / 2, 0), tip = new THREE.ConeGeometry(w * 0.72, w * 1.9, 6).translate(0, h + w * 0.95, 0), a = r() * 6.283, d = k ? 0.1 + r() * 0.22 : 0;
      const one = merged([g, tip]).toNonIndexed(); one.computeVertexNormals(); one.rotateY(r() * 2).rotateZ((k ? 0.35 : 0.1) + r() * 0.35).rotateY(-a).translate(c.x + Math.cos(a) * d, landY(c.x, c.z) - 0.08, c.z + Math.sin(a) * d);
      const tint = one.getAttribute('position').array.length / 3, y0 = landY(c.x, c.z), py = one.getAttribute('position'), col = new Float32Array(tint * 3);
      for (let j = 0; j < tint; j++) { const v = 0.35 + 1.5 * Math.pow(Math.min(1, Math.max(0, (py.getY(j) - y0) / 0.9)), 1.4); col.set([v * 0.9, v, v], j * 3); } // dark at the root, clear at the tip
      one.setAttribute('color', new THREE.BufferAttribute(col, 3)); facets.push(one);
    }
  }
  const gem = new THREE.MeshStandardMaterial({ color: 0x1d5a58, roughness: 0.16, vertexColors: true });
  gem.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    float cloud = fnz(vFw * vec3(9.0, 4.0, 9.0)) * 0.6 + fnz(vFw * 23.0) * 0.4, flaw = 1.0 - smoothstep(0.0, 0.05, abs(cloud - 0.5)), edge = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5);
    totalEmissiveRadiance += vec3(0.03, 0.42, 0.32) * vColor.g * (cloud * cloud * 0.55 + flaw * 0.35 + edge * 0.5); // light held inside: clouds, flaws and a bright rim`); };
  gem.customProgramCacheKey = () => 'gem';
  const crystal = new THREE.Mesh(own(merged(facets)), own(forestMaterial(gem, { xray: true })));
  crystal.receiveShadow = true; group.add(crystal);

  // ---------------------------------------------------------------- what the cult left: candles by the hearts, torches on the wall, rags
  const torches: Prop[] = [...flows.map((f) => f.light), glowLamp(V(heart.x, 2.2, heart.z + 2.6), group, 16, 7)];
  const wax: THREE.BufferGeometry[] = [], poles: THREE.BufferGeometry[] = [];
  const CANDLES = [...hearts.map((h) => V(h.x + (h.x < W / 2 ? 0.44 : -0.44), 0, h.z + 0.46)), V(seat.x - 1.95, 0, seat.z + 1.05), V(seat.x + 1.95, 0, seat.z + 1.05), V(5.97, 0, 8.03), V(13.03, 0, 8.03)];
  CANDLES.forEach((c, i) => {
    for (let k = 0; k < 5; k++) { const h = 0.07 + r() * 0.17, a = k * 1.3 + i, d = k ? 0.07 + r() * 0.05 : 0, w = 0.022 + r() * 0.012; wax.push(new THREE.CylinderGeometry(w * 0.86, w * 1.15, h, 9, 3).translate(c.x + Math.cos(a) * d, landY(c.x, c.z) + h / 2, c.z + Math.sin(a) * d)); if (!k) c.y = landY(c.x, c.z) + h; }
    const t = torchFlame(c.clone(), i * 5 + 1, 0.26, 1.3); group.add(t.root); torches.push(t);
  });
  for (const [x, z] of [[0.86, 1.9], [0.86, 6.98], [W - 0.86, 1.9], [W - 0.86, 6.98], [5.02, H - 0.82], [W - 5.02, H - 0.82], [5.02, 0.84], [W - 3.98, 0.84]] as const) {
    const y = landY(x, z), top = V(x + (r() - 0.5) * 0.12, y + 1.05 + r() * 0.2, z);
    poles.push(rootTube([V(x, y - 0.2, z), V(x + 0.02, y + 0.5, z), top], { r0: 0.05, r1: 0.038, seed: Math.floor(r() * 999), sides: 7, density: 6 }));
    const t = torchFlame(top, Math.floor(r() * 99)); group.add(t.root); torches.push(t);
  }
  const candle = new THREE.Mesh(own(merged(wax)), own(new THREE.MeshStandardMaterial({ color: 0xb8a37c, roughness: 0.55, emissive: 0x6a3410, emissiveIntensity: 0.35 })));
  const poleMesh = new THREE.Mesh(own(merged(poles)), bark), rags = new THREE.Mesh(own(ragGeometry(hang.filter((_, i) => i % 3 === 0), r)), own(forestMaterial(new THREE.MeshStandardMaterial({ color: 0x4a1814, roughness: 0.95, side: THREE.DoubleSide }), { xray: true })));
  poleMesh.castShadow = true; group.add(candle, poleMesh, rags);

  // ---------------------------------------------------------------- undergrowth and rubble
  const plants: Record<string, Spot[]> = { fern: [], mushrooms: [], deadwood: [], boulder_a: [], rock_slab: [], rock_pair: [], rubble_pile: [], ruin_wall: [], ruin_den: [] };
  const k = low ? 0.4 : fine ? 1 : 0.7;
  for (let i = 0; i < Math.round(300 * k); i++) {
    const p = round(r() * 6.283, 0.35 + r() * r() * 5.4), file = ['fern', 'fern', 'mushrooms', 'mushrooms', 'deadwood', 'rock_slab', 'rock_pair', 'boulder_a', 'rubble_pile'][Math.floor(r() * 9)]!;
    if (p.distanceTo(heart) > 2.4) plants[file]!.push({ x: p.x, z: p.z, s: (/fern|mush|dead/.test(file) ? 0.55 : 0.4) + r() * 0.6 });
  }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (map.terrainAt(x, y).kind === 'floor' && r() < 0.16) plants[r() < 0.45 ? 'mushrooms' : r() < 0.6 ? 'fern' : 'rock_pair']!.push({ x: x + (r() < 0.5 ? 0.05 : 0.95), z: y + (r() < 0.5 ? 0.05 : 0.95), s: 0.2 + r() * 0.13 });
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.terrainAt(x, y).kind === 'rubble') plants['rubble_pile']!.push({ x: x + 0.5, z: y + 0.5, s: 1.15 });
  plants['ruin_wall']!.push({ x: 4.4, z: -0.9, s: 1, rot: 0.06 }, { x: 16.8, z: -0.8, s: 0.95, rot: -0.12 }, { x: -0.9, z: 8.2, s: 0.95, rot: 1.5 }, { x: W + 0.9, z: 8.6, s: 1, rot: 1.66 });
  plants['ruin_den']!.push({ x: -0.8, z: -0.7, s: 0.95, rot: 0.8 }, { x: W + 0.7, z: -0.6, s: 0.95, rot: -0.7 });
  let gone = false;
  plantKit(plants, landY, group, own, () => gone);

  const pick = new THREE.Mesh(own(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0.02, H / 2)), own(new THREE.MeshBasicMaterial({ visible: false })));
  pick.name = 'terrain-ground'; group.add(pick);
  let fed = true, life = 1;
  return {
    group, shape, ground: pick, deck: null, roof: null, torches,
    setTint: () => undefined, occlude: () => false, cutDrum: () => undefined, fadeFalls: () => undefined, roarAt: () => 0, nests: () => undefined,
    setGrid(on) { gridOn.value = on ? 1 : 0; },
    sap(beating, alive) {
      fed = alive;
      for (const f of flows) f.want = alive && beating.some((c) => c.x + 0.5 === f.h.x && c.y + 0.5 === f.h.z) ? 1 : 0;
    },
    update(dt, t) {
      const ease = 1 - Math.exp(-dt * 2.2), pulse = 0.5 + 0.5 * Math.sin(t * 2.1);
      let sum = 0;
      for (const f of flows) {
        f.now += (f.want - f.now) * ease; sum += f.now;
        f.live.time.value = t; f.live.pulse.value = f.now; f.live.glow.value.copy(f.glow).multiplyScalar(f.now * 1.5);
        f.light.lights[0]!.intensity = f.now * (4 + 1.8 * pulse);
      }
      life += ((fed ? 0.35 + (0.65 * sum) / Math.max(1, flows.length) : 0.05) - life) * ease;
      trunk.time.value = t; trunk.pulse.value = life * 0.6; trunk.glow.value.setHex(SAP).multiplyScalar(life * 1.1);
      hollow.t.value = t; hollow.k.value = life * (0.85 + 0.25 * pulse);
      torches[flows.length]!.lights[0]!.intensity = life * (12 + 4 * pulse);
      runeMat.opacity = life * (0.3 + 0.16 * pulse) * Math.min(1, sum + 0.25); runes.rotation.y = t * 0.03;
    },
    dispose() { gone = true; torches.forEach((x) => x.dispose()); trash.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}

/** Sap's own light, for the board's light pool; what makes it bright or dark sets `lights[0].intensity`. */
function glowLamp(at: THREE.Vector3, parent: THREE.Group, power: number, reach: number): Prop {
  const root = new THREE.Group(), light = new THREE.PointLight(0x58f0c0, power, reach, 1.5);
  root.position.copy(at); light.visible = false; root.add(light); parent.add(root);
  return { kind: 'wall_torch', root, lights: [light], update: () => undefined, setState: async () => undefined, setHighlight: () => undefined, dispose() { root.removeFromParent(); } };
}
