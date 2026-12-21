/**
 * The rock an outdoor board floats on when it has a painted backdrop: the open-air twin of the underground contour.
 * Instanced crags hang from every edge of the board, a second and third ring bulge under it and taper away, and a few
 * outcrops with pines and a broken watchtower stand off in the air around it. Everything sinks into the haze with depth
 * (colour first, then alpha), so the island melts into the painting far below. Built once per map, from its shape alone.
 */
import * as THREE from 'three';
import type { EnvironmentDef, GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import { coniferGeometry, type TerrainShape } from './terrain';
import { fbm } from './textures';
import { onTowerRock, towerBases } from './sky-tower';
import { waterEnds } from './outflows';
import { gltfLoader } from './set-pieces';

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A stratified, faceted crag: top at y 0, tip at y -1, about 1.25 wide; scaled per instance. */
function cragGeometry(seed: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.62, 0.62, 1, 11, 16, false).translate(0, -0.5, 0);
  const p = g.getAttribute('position') as THREE.BufferAttribute, col = new Float32Array(p.count * 3);
  const moss = new THREE.Color(0x5f6a36), light = new THREE.Color(0x76695a), dark = new THREE.Color(0x463c33), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = -y, a = Math.atan2(z, x);
    const band = Math.floor(t * 7 + fbm(a * 0.6 + seed, seed, 64, seed, 2) * 2);
    const r = Math.hypot(x, z) > 0.01
      ? (1 - Math.pow(t, 1.6) * 0.82) * (0.78 + fbm(a * 1.6 + seed * 3, t * 4, 64, seed + 1, 4) * 0.55) * (1 + (band % 2) * 0.09)
      : 0;
    const k = r / Math.max(Math.hypot(x, z), 1e-6);
    p.setXYZ(i, x * k, y + (t < 0.02 ? (fbm(x * 3 + seed, z * 3, 64, seed + 2, 2) - 0.5) * 0.08 : 0), z * k);
    c.copy(band % 3 === 1 ? dark : light).lerp(dark, smooth(0.2, 1, t) * 0.6);
    if (t < 0.03) c.copy(dark).lerp(moss, 0.45); // dark, mossy lips: bright caps read as terraces
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** World-height veil: rock turns to the haze colour as it sinks and fades out further down (top-down depth cue). */
function sinkIntoHaze(mat: THREE.MeshStandardMaterial, haze: THREE.Color, top: number, depth: number) {
  mat.transparent = true;
  mat.customProgramCacheKey = () => 'outdoor-island';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { islandHaze: { value: haze }, islandTop: { value: top }, islandDepth: { value: depth } });
    shader.vertexShader = 'varying float islandY;\n' + shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n  islandY = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).y;');
    shader.fragmentShader = 'varying float islandY; uniform vec3 islandHaze; uniform float islandTop, islandDepth;\n' +
      shader.fragmentShader.replace('#include <opaque_fragment>', `
        float depth = (islandTop - islandY) / islandDepth;
        float sunk = smoothstep(0., 1., depth);
        outgoingLight = mix(outgoingLight, islandHaze, sunk * .85);
        diffuseColor.a *= 1. - smoothstep(.42, 1., depth);
        #include <opaque_fragment>`);
  };
}

export function buildIsland(map: GameMap, shape: TerrainShape, env: EnvironmentDef, quality: Quality, renderer: THREE.WebGLRenderer) {
  const W = map.width, H = map.height, group = new THREE.Group();
  group.name = 'island';
  let seed = 977;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // the rock sinks into the valley's shadowed depth, not into the bright sky haze (that reads as paper)
  const haze = new THREE.Color(0x536e76).lerp(new THREE.Color(env.fog.color), 0.12);
  const variants = [cragGeometry(3), cragGeometry(11), cragGeometry(23)];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  sinkIntoHaze(mat, haze, 0, 9);
  const placed: THREE.Matrix4[][] = variants.map(() => []);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const put = (x: number, top: number, z: number, sx: number, depth: number, sz: number, yaw: number) => {
    placed[Math.floor(rand() * variants.length)]!.push(m.compose(new THREE.Vector3(x, top, z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(sx, depth, sz)).clone());
  };
  const bases = towerBases(map), towerRock = onTowerRock(map, bases);
  const spilt = waterEnds(map).spill; // rim vegetation drawn as water running off the edge (outflows.ts)
  const water = (x: number, y: number) => ['water', 'deep'].includes(map.terrainAt(x, y).kind) || spilt.has(y * W + x);
  // every edge of the board: the lip ring, then a deeper ring tucked under it, then the tapering keel
  const edges: [number, number, number, number, boolean?][] = [];
  for (let x = 0; x < W; x++) { edges.push([x, 0, 0, -1], [x, H - 1, 0, 1]); }
  for (let y = 0; y < H; y++) { edges.push([0, y, -1, 0], [W - 1, y, 1, 0]); }
  // and every edge facing open air inside the grid: islets float on rock of their own
  const isVoid = (x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).kind === 'void';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!isVoid(x, y)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (isVoid(x + dx, y + dy)) edges.push([x, y, dx, dy, true]);
  // open air narrower than this between pieces stays open: rock tucked under the lips, never across the gap
  const span = (x: number, y: number, dx: number, dy: number) => { let n = 1; for (const s of [1, -1]) for (let k = 1; k < 6 && isVoid(x + dx * k * s, y + dy * k * s); k++) n++; return n; };
  const gap = (x: number, y: number) => isVoid(x, y) && (span(x, y, 1, 0) < 6 || span(x, y, 0, 1) < 6);
  // a crag of this radius round (px, pz) stays out of the narrow gaps
  const underLand = (px: number, pz: number, r: number) => [0, 1, 2, 3, 4, 5, 6, 7, 8].every((i) => !gap(Math.floor(px + (i < 8 ? Math.cos(i * 0.785) * r : 0)), Math.floor(pz + (i < 8 ? Math.sin(i * 0.785) * r : 0))));
  const cx = W / 2, cz = H / 2;
  for (const [x, y, dx, dy, inner] of edges) {
    if (water(x, y) || isVoid(x, y)) continue; // leave a clear notch for the falling water
    const top = shape.heightAt(x, y) - 0.04, ex = x + 0.5 + dx * 0.5, ez = y + 0.5 + dy * 0.5, yaw = rand() * 6.28;
    // a way off the board (the tower bridge) keeps its mouth clear: no lip or ring there, the keel stays; rand() still runs
    // on the tower's rock (its causeway) nothing at all: the tower's own rock and turf close those edges (sky-tower.ts)
    const rocky = towerRock.has(y * W + x), keel = rocky ? () => {} : put;
    const lip = rocky || (map.isExit(x, y) && !map.inBounds(x + dx, y + dy)) ? () => {} : put;
    const tight = !!inner && gap(x + dx, y + dy), out = [0.05 + rand() * 0.2, 0.05 + rand() * 0.2], size = [0.75 + rand() * 0.4, 6 + rand() * 5, 0.75 + rand() * 0.4];
    // Keep a full cell of coverage along the wall, flattening only across the gap.
    if (tight) lip(ex - dx * .14, top - .12, ez - dy * .14, .95, size[1]!, .46, Math.atan2(dx, dy));
    else lip(ex + dx * out[0]!, top - 0.12, ez + dy * out[1]!, size[0]!, size[1]!, size[2]!, yaw);
    // facing the air between islets only the lip: the wider ring below would bridge the gap
    if (!inner && rand() < 0.6) lip(ex + dx * (0.4 + rand() * 0.6), top - 1 - rand() * 1.8, ez + dy * (0.4 + rand() * 0.6), 1 + rand() * 0.8, 7 + rand() * 5, 1 + rand() * 0.8, rand() * 6.28);
    // pulled in under the board as it goes down, so the mass narrows to a keel
    const inward = 1.5 + rand() * 2.5;
    if (rand() < 0.55) {
      const kx = ex - dx * inward + dy * (rand() - 0.5), ky = top - 5 - rand() * 4, kz = ez - dy * inward - dx * (rand() - 0.5), kw = 2.2 + rand() * 1.5, kd = 6 + rand() * 6, kl = 2.2 + rand() * 1.5, kyaw = rand() * 6.28;
      if (underLand(kx, kz, Math.max(kw, kl) * 1.2)) keel(kx, ky, kz, kw, kd, kl, kyaw); // a thin piece keeps its gaps open
    }
  }
  for (let i = 0; i < 14; i++) {
    const a = rand() * 6.28, r = rand() * 0.5, kx = cx + Math.cos(a) * W * r * 0.5, kz = cz + Math.sin(a) * H * r * 0.5;
    const top = -7 - rand() * 4, w = 4 + rand() * 4, d = 8 + rand() * 6, l = 4 + rand() * 4, yaw = rand() * 6.28; // same rolls, same order as before
    const air = [-1, 1].some((sx) => [-1, 1].some((sz) => isVoid(Math.floor(kx + sx * w / 2), Math.floor(kz + sz * l / 2))));
    if (!air && !isVoid(Math.floor(kx), Math.floor(kz))) put(kx, top, kz, w, d, l, yaw); // the keel stays under land, never in the air between islets
  }
  // outcrops standing off in the air, some with pines, one with the old watchtower
  const pines: THREE.Matrix4[] = [];
  const spots = quality === 'low' ? 5 : 9;
  for (let i = 0; i < spots; i++) {
    const a = (i / spots) * 6.28 + rand() * 0.5, gap = 5 + rand() * 18;
    const ox = cx + Math.cos(a) * (W / 2 + gap), oz = cz + Math.sin(a) * (H / 2 + gap);
    const top = -1.5 - rand() * 5 + (gap < 10 ? 1 : 0), w = 1.6 + rand() * 2.6;
    put(ox, top, oz, w, 9 + rand() * 8, w * (0.8 + rand() * 0.4), rand() * 6.28);
    const n = Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const s = 0.8 + rand() * 0.7, pa = rand() * 6.28, pr = rand() * w * 0.45;
      pines.push(new THREE.Matrix4().compose(new THREE.Vector3(ox + Math.cos(pa) * pr, top - 0.05, oz + Math.sin(pa) * pr), q.setFromAxisAngle(up, rand() * 6.28), new THREE.Vector3(s, s * (0.9 + rand() * 0.4), s)));
    }
  }
  // the broken watchtower's outcrop, far off to the north-east as in the painting
  const tx = W + 14, tz = -9;
  put(tx, -1.6, tz, 3.2, 12, 3, 0.4);
  // The straight causeway projects past the tower's round rock. Buttress the far anchorage
  // below the masonry without raising stone through the sloping deck.
  for (const [x, y, dx, dy] of edges) {
    if (!towerRock.has(y * W + x) || !map.inBounds(x + dx, y + dy) || !shape.ropeDeck.has((y + dy) * W + x + dx)) continue;
    const top = shape.standY(x, y) - 1.3;
    for (let i = -3; i <= 3; i++) {
      const inset = Math.abs(i) * .35;
      put(x + .5 - dx * inset + dy * i * .88, top - rand() * .45, y + .5 - dy * inset - dx * i * .88,
        1.65 + rand(), 11 + rand() * 3, 1.65 + rand(), rand() * Math.PI);
    }
  }
  // Overlapping strata around the tower share the board's three instanced cliff batches.
  for (const { centre, radius, dx, dz } of bases) {
    const count = quality === 'low' ? 84 : 120;
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count, x = Math.cos(a), z = Math.sin(a);
      // Recess the rim at the bridge so the last few boards still hang over open air.
      const recess = smooth(.972, .999, -x * dx - z * dz);
      const r = radius + .55 + .44 * Math.sin(7 * a) + rand() * .6 - 1.65 * recess;
      const width = (quality === 'low' ? 2.7 : 1.95) + rand() * .65;
      put(centre.x + x * r, centre.y - .52 - rand() * .64 - .65 * recess, centre.z + z * r,
        width, 10 + rand() * 4, 2.8 + rand(), Math.atan2(x, z) + rand() * .35 - .175);
      if (i % 3 === 0) put(centre.x + x * (r + 1), centre.y - 2 - rand() * 2, centre.z + z * (r + 1),
        3 + rand(), 10 + rand() * 3, 3 + rand(), a);
    }
  }
  const disposables: { dispose(): void }[] = [...variants, mat];
  const cliffs = variants.map((g, i) => {
    const list = placed[i]!, inst = new THREE.InstancedMesh(g, mat, list.length);
    list.forEach((mm, k) => inst.setMatrixAt(k, mm));
    inst.receiveShadow = true;
    inst.raycast = () => {};
    group.add(inst);
    disposables.push(inst);
    return inst;
  });
  // Keep the procedural silhouette while the dungeon's textured cliff kit loads.
  let disposed = false;
  const high = quality === 'high' || quality === 'ultra';
  void gltfLoader(renderer).loadAsync('/assets/models/environment/underground_contour.glb').then(({ scene }) => {
    scene.updateMatrixWorld(true);
    const resources = new Set<{ dispose(): void }>();
    scene.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      resources.add(o.geometry);
      resources.add(o.material);
      for (const value of Object.values(o.material)) if (value instanceof THREE.Texture) resources.add(value);
    });
    if (disposed) { resources.forEach(r => r.dispose()); return; }
    disposables.push(...resources);
    cliffs.forEach((batch, i) => {
      const rock = scene.getObjectByName('cliff' + i + (high && i !== 2 ? '' : '_low'));
      if (!(rock instanceof THREE.Mesh)) return;
      sinkIntoHaze(rock.material, haze, 0, 9);
      batch.geometry = rock.geometry;
      batch.material = rock.material;
      // The kit is five cells deep. Include the node transform to unpack quantised positions.
      const fit = new THREE.Matrix4().makeScale(.93, .2, .93).multiply(rock.matrixWorld);
      const tint = new THREE.Color();
      placed[i]!.forEach((pose, k) => {
        batch.setMatrixAt(k, m.multiplyMatrices(pose, fit));
        const ledge = pose.elements[13]! > -1;
        batch.setColorAt(k, tint.setHex(ledge ? 0xd5dbb2 : 0xb9c7ce).multiplyScalar(1.65 + .45 * Math.sin(k)));
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.computeBoundingSphere();
    });
  }).catch(error => console.warn('Outdoor cliff kit unavailable', error));
  if (pines.length) {
    const pg = coniferGeometry(5, 1), pm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    sinkIntoHaze(pm, haze, 0, 16);
    const inst = new THREE.InstancedMesh(pg, pm, pines.length);
    pines.forEach((mm, k) => inst.setMatrixAt(k, mm));
    inst.raycast = () => {};
    group.add(inst);
    disposables.push(pg, pm);
  }
  // the watchtower itself
  const tm = new THREE.MeshStandardMaterial({ color: 0x8d8678, roughness: 0.95, flatShading: true });
  sinkIntoHaze(tm, haze, 0, 16);
  const tower = new THREE.CylinderGeometry(1.0, 1.25, 4.2, 10, 3, true);
  const tp = tower.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < tp.count; k++) if (tp.getY(k) > 1) tp.setY(k, tp.getY(k) - ((k * 7919) % 13) / 13 * 1.6);
  tower.computeVertexNormals();
  const tw = new THREE.InstancedMesh(tower, tm, 1);
  tw.setMatrixAt(0, new THREE.Matrix4().makeTranslation(tx, 0.4, tz));
  group.add(tw);
  disposables.push(tower, tm);
  return { group, dispose() { disposed = true; disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };
}
