/**
 * The vault look (EnvironmentDef.look 'vault'): halls under the ground seen from above with their roof gone, on several heights.
 * The terrain gives the floors, the stairs and the water; this module gives what stands on them, from the map alone: every
 * wall cell is a thick mass with a rough top, faced in relief toward its rooms (art/scripts/vault_kit.py) and folded to a
 * parapet when it would hide one from the camera; terraces get a balustrade, flights their parapets and posts, and all round
 * there is mist, never a void.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import { loadKit } from './kit-props';
import { heightFog, withHeightFog } from './height-fog';
import { stoneAt } from './stone';
import type { TerrainShape } from './terrain';

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const FACE = { S: 0, E: 1, N: 2, W: 3 } as const;
/** How tall walls stand over the highest floor beside them, whole and folded. */
const TALL = 2.9, LOW = 0.26;
/** Cells a wall hides behind it at the board's camera angles. */
const SHADE = 3;

/** One piece of the kit in its place; `when`: shown with its wall whole, folded, or always. */
interface Place { pos: THREE.Vector3; turn: number; k: number; cell: number; when: 'tall' | 'low' | 'always' }

const solid = (map: GameMap, x: number, y: number) => !map.inBounds(x, y) || map.terrainAt(x, y).kind === 'wall';
const room = (map: GameMap, x: number, y: number) => map.inBounds(x, y) && !['wall', 'void'].includes(map.terrainAt(x, y).kind);

/** Whether the wall at a cell stands between the camera (looking from sx, sz) and a room. */
export function hidesRoom(map: GameMap, x: number, y: number, sx: number, sz: number): boolean {
  for (const [dx, dy] of [[-sx, 0], [0, -sz], [-sx, -sz]] as const) for (let i = 1; i <= SHADE; i++) if (room(map, x + dx * i, y + dy * i)) return true;
  return false;
}

/** Everything the map's own shape asks for: facings, columns, rails, stair parapets and posts. */
export function vaultPlaces(map: GameMap, shape: Pick<TerrainShape, 'profile'>): Record<string, Place[]> {
  const out: Record<string, Place[]> = {}, W = map.width;
  const put = (kind: string, p: Place) => (out[kind] ??= []).push(p);
  const floor = (x: number, y: number) => { const p = shape.profile(x, y); return p ? p.lo * 0.5 : map.groundY(x, y); };
  const at = (x: number, y: number, h: number) => new THREE.Vector3(x + 0.5, h, y + 0.5);
  const asked = new Map(map.def.decor.filter((d) => d.kind === 'vault_window' || d.kind === 'vault_niche').map((d) => [`${d.x},${d.y},${FACE[d.face]}`, d.kind.slice(6)]));
  const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    const cell = y * W + x;
    if (solid(map, x, y)) {
      const top = map.groundY(x, y);
      DIRS.forEach(([dx, dy], f) => {
        const nx = x + dx, ny = y + dy;
        if (!room(map, nx, ny)) return;
        const h = floor(nx, ny), turn = f * Math.PI / 2, tall = top + TALL - h, kind = asked.get(`${nx},${ny},${f}`) ?? (hash(nx, ny) < 0.5 ? 'wall_a' : 'wall_b');
        const base: Omit<Place, 'pos' | 'k' | 'when'> = { turn, cell };
        put(kind, { ...base, pos: at(nx, ny, h), k: Math.min(1, tall / 3), when: 'tall' });
        if (tall > 3.2) put('wall_b', { ...base, pos: at(nx, ny, h + 3), k: (tall - 3) / 3, when: 'tall' });
        const low = top + LOW - h;
        if (low > 0.5) for (let i = 0, n = Math.round(low); i < Math.max(1, n); i++) put('base', { ...base, pos: at(nx, ny, h + i * low / Math.max(1, n)), k: low / Math.max(1, n), when: 'low' });
        // a column on every other joint of a straight stretch of wall
        const jx = nx + dy, jy = ny - dx;
        if ((nx + ny) % 2 === 0 && solid(map, x + dy, y - dx) && room(map, jx, jy) && floor(jx, jy) === h)
          put('column', { ...base, pos: at(nx, ny, h).add(new THREE.Vector3(dy / 2, 0, -dx / 2)), k: 1, when: 'tall' });
      });
      continue;
    }
    if (!room(map, x, y)) continue;
    const stair = shape.profile(x, y), h = floor(x, y);
    if (stair) {
      put('steps', { cell, turn: Math.atan2(-stair.dx, -stair.dy), k: (stair.hi - stair.lo) / 2, when: 'always', pos: at(x, y, stair.lo * 0.5) });
      const { dx, dy } = stair, turn = Math.atan2(-dx, -dy), side = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      for (const s of [-1, 1]) {
        const lx = x + Math.round(side.x) * s, ly = y + Math.round(side.z) * s;
        if (!room(map, lx, ly) || shape.profile(lx, ly)) continue;
        put('flight', { cell, turn, k: 1, when: 'always', pos: at(x, y, h).addScaledVector(side, s > 0 ? 1 : 0) });
        const post = (kind: string, end: number, py: number) => put(kind, { cell, turn, k: 1, when: 'always', pos: new THREE.Vector3(x + 0.5 + dx * 0.62 * end, py, y + 0.5 + dy * 0.62 * end).addScaledVector(side, s * 0.5) });
        if (!shape.profile(x + dx, y + dy)) post(s < 0 ? 'candles' : 'newel', 1, stair.hi * 0.5);
        if (!shape.profile(x - dx, y - dy)) post('candles', -1, stair.lo * 0.5);
      }
      continue;
    }
    // the edge of a terrace: a balustrade above and dressed stone below
    if (map.terrainAt(x, y).walk || map.terrainAt(x, y).kind === 'obstacle') DIRS.forEach(([dx, dy], f) => {
      const nx = x + dx, ny = y + dy;
      if (!room(map, nx, ny) || shape.profile(nx, ny)?.hi === map.levelAt(x, y)) return;
      const under = floor(nx, ny), drop = h - under;
      if (drop < 0.9) { if (['water', 'deep'].includes(map.terrainAt(nx, ny).kind) && !['water', 'deep'].includes(map.terrainAt(x, y).kind)) put('kerb', { cell, turn: f * Math.PI / 2 + Math.PI, k: 1, when: 'always', pos: at(x, y, h) }); return; }
      put(hash(x * 3 + dx, y * 5 + dy) < 0.16 ? 'rail_b' : 'rail_a', { cell, turn: f * Math.PI / 2 + Math.PI, k: 1, when: 'always', pos: at(x, y, h) });
      for (let i = 0, n = Math.max(1, Math.round(drop)); i < n; i++) put('base', { cell, turn: f * Math.PI / 2, k: drop / n, when: 'always', pos: at(nx, ny, under + i * drop / n) });
    });
  }
  return out;
}

/** World-space texture for the masses, and a rough top: the same material serves every height. */
function massMaterial(file: string, tint: number, owned: { dispose(): void }[]) {
  const map = new THREE.TextureLoader().load(`/assets/textures/twilight/${file}.webp`);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map, roughness: 0.94, color: new THREE.Color().setScalar(tint) });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvec3 vtW = (instanceMatrix * vec4(position, 1.)).xyz;\nvMapUv = abs(normal.y) > .5 ? vtW.xz * .3 : vec2(vtW.x + vtW.z, vtW.y) * .33;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nif (position.y > .5) transformed.y += (fract(sin(dot(floor(vtW.xz * 3. + .5), vec2(12.9898, 78.233))) * 43758.5453) - .6) * .05 / max(length(instanceMatrix[1].xyz), .01);');
  };
  m.emissive.set(0x061a1f); // the backs of the walls, that no light reaches, are teal shade and not a hole
  m.customProgramCacheKey = () => 'vault-mass';
  owned.push(map, m);
  return withHeightFog(m);
}

export function buildVault(map: GameMap, shape: TerrainShape) {
  const group = new THREE.Group(), W = map.width, owned: { dispose(): void }[] = [];
  group.name = 'vault';
  let gone = false;

  // ---- the masses: one box per wall cell, a third of a cell to each facet of its top
  const box = new THREE.BoxGeometry(1, 1, 1, 3, 1, 3).translate(0, 0.5, 0), side = massMaterial('vault_wall', 1.9, owned), top = massMaterial('vault_top', 1.5, owned);
  const mass = new THREE.InstancedMesh(box, [side, side, top, side, side, side], Math.max(1, W * map.height));
  mass.name = 'vault-mass'; mass.count = 0; mass.castShadow = mass.receiveShadow = true;
  owned.push(box, mass);
  group.add(mass);

  // ---- the kit: a kind's instances share their matrices and tints among its materials, and are there before its file is
  const all = vaultPlaces(map, shape);
  const kinds = Object.entries(all).map(([kind, places]) => {
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 16), 16), tint = new THREE.InstancedBufferAttribute(new Float32Array(places.length * 3).fill(1), 3);
    const meshes: THREE.InstancedMesh[] = [];
    loadKit(`rellegar_vault_${kind}`).then((parts) => {
      if (gone) return;
      for (const p of parts) {
        const m = new THREE.InstancedMesh(p.geometry, p.material, places.length);
        m.instanceMatrix = pose; m.instanceColor = tint;
        m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {}; m.name = `vault-${kind}`;
        meshes.push(m); owned.push(m); group.add(m);
      }
    }).catch((e) => console.error('[vault]', kind, e));
    return { places, pose, tint };
  });
  const byCell = new Map<number, { k: (typeof kinds)[number]; i: number }[]>();
  for (const k of kinds) k.places.forEach((p, i) => (byCell.get(p.cell) ?? byCell.set(p.cell, []).get(p.cell)!).push({ k, i }));

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), size = new THREE.Vector3(), nil = new THREE.Matrix4().makeScale(0, 0, 0);
  /** `t`: 1 whole, 0 folded. */
  const lay = (cell: number, t: number) => {
    for (const { k, i } of byCell.get(cell) ?? []) {
      const p = k.places[i]!, shown = p.when === 'always' ? 1 : p.when === 'tall' ? (t > 0.3 ? t : 0) : t < 0.7 ? 1 : 0;
      (shown ? m4.compose(p.pos, q.setFromAxisAngle(up, p.turn), size.set(1, p.k * (p.when === 'tall' ? shown : 1), 1)) : nil).toArray(k.pose.array, i * 16);
    }
  };
  const entries = new Map<number, { index: number; mesh: { setColorAt(i: number, c: THREE.Color): void } }>();
  const paint = { setColorAt: (cell: number, c: THREE.Color) => {
    mass.setColorAt(entries.get(cell)!.index, c);
    for (const { k, i } of byCell.get(cell) ?? []) c.toArray(k.tint.array, i * 3);
  } };
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) if (map.terrainAt(x, y).kind === 'wall') { const cell = y * W + x; entries.set(cell, { index: mass.count++, mesh: { setColorAt: (_i, c) => paint.setColorAt(cell, c) } }); }
  for (const cell of byCell.keys()) if (!entries.has(cell)) lay(cell, 1); // rails and flights stay put

  // ---- light of its own: the water shines on what is over it, the posts' candles on the steps
  const lights: { l: THREE.PointLight; base: number; pace: number }[] = [];
  const lamp = (color: number, x: number, y: number, z: number, base: number, reach: number, pace: number) => {
    const l = new THREE.PointLight(color, base, reach, 1.7);
    l.position.set(x, y, z); group.add(l); lights.push({ l, base, pace });
  };
  const wet: [number, number][] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) if (['water', 'deep'].includes(map.terrainAt(x, y).kind)) wet.push([x, y]);
  for (let i = 0; wet.length && i < 3; i++) { const [x, y] = wet[Math.floor(wet.length * (i + 0.5) / 3)]!; lamp(0x2fd6c8, x + 0.5, map.groundY(x, y) + 1.5, y + 0.5, 13, 10, 0.9); }
  // the compass on the library's floor lies in a pool of gold: the one warm room, seen from everywhere
  for (const d of map.def.decor) if (d.kind === 'rosette') lamp(0xff9234, d.x + 0.5, map.groundY(d.x, d.y) + 2.6, d.y - 0.4, 130, 12, 3);
  for (const d of map.def.decor) if (d.kind === 'hearth' && !map.def.decor.some((o) => o.kind === 'rosette' && Math.hypot(o.x - d.x, o.y - d.y) < 6)) lamp(0xff9238, d.x + 0.5, map.groundY(d.x, d.y) + 1.9, d.y + 1.6, 48, 9, 6);
  for (const p of (all['candles'] ?? []).slice(0, 5)) lamp(0xffa04c, p.pos.x, p.pos.y + 1.35, p.pos.z, 3.2, 4.5, 9);

  return {
    group, entries,
    update(cell: number, height: number, scale: number) {
      const e = entries.get(cell);
      if (!e) return false;
      const t = THREE.MathUtils.clamp((scale - 0.256) / 0.744, 0, 1), x = cell % W, y = (cell - x) / W; // board.ts folds to CUT_H / WALL_H
      const lone = !byCell.has(cell); // the mass behind the walls: lower and uneven
      const h = scale ? LOW + (TALL - LOW - (lone ? 0.3 + stoneAt(x, y).turn * 0.2 : 0)) * t : 0;
      mass.setMatrixAt(e.index, h ? m4.makeScale(1, h, 1).setPosition(x + 0.5, height, y + 0.5) : nil);
      lay(cell, scale ? t : 0);
      return true;
    },
    flush() {
      mass.instanceMatrix.needsUpdate = true;
      if (mass.instanceColor) mass.instanceColor.needsUpdate = true;
      for (const k of kinds) { k.pose.needsUpdate = true; k.tint.needsUpdate = true; }
      mass.computeBoundingSphere();
    },
    animate(t: number) { for (const [i, { l, base, pace }] of lights.entries()) l.intensity = base * (0.92 + Math.sin(t * pace + i * 2.1) * 0.06 + Math.sin(t * pace * 2.3 + i) * 0.03); },
    dispose() { gone = true; owned.forEach((d) => d.dispose()); group.removeFromParent(); },
  };
}

/** What lies round the halls: one sheet of mist far under them, that everything sinks into at the board's edge and below its floors. */
export function vaultMist(map: GameMap) {
  let x0 = Infinity, z0 = Infinity, x1 = 0, z1 = 0;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (room(map, x, y)) { x0 = Math.min(x0, x); z0 = Math.min(z0, y); x1 = Math.max(x1, x + 1); z1 = Math.max(z1, y + 1); }
  heightFog.rooms.value.set(x0 - 1.5, z0 - 1.5, x1 + 1.5, z1 + 1.5);
  heightFog.under.value = 1; heightFog.ceiling.value = 1e3; heightFog.deep.value = map.minLevel * 0.5 - 0.3; heightFog.spread.value = 3.2;
  const group = new THREE.Group(), geo = new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), mat = withHeightFog(new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }));
  group.name = 'surroundings';
  const sheet = new THREE.Mesh(geo, mat);
  sheet.position.set(map.width / 2, map.minLevel * 0.5 - 4, map.height / 2);
  sheet.raycast = () => {};
  group.add(sheet);
  return { group, update() {}, dispose() { geo.dispose(); mat.dispose(); group.removeFromParent(); } };
}
