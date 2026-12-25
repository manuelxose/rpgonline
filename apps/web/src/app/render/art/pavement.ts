/**
 * Pavings of the masonry kit (art/scripts/masonry/pavements.py): eight cells square, every slab laid and worn on its own, no two
 * alike and none the size of a cell. The board's grid and the floor's stones are different things: this takes from a paving
 * the stones that fall under the cells painted with it (MapDef.ground), wherever their joints run.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { pavingMaterial } from './masonry';

export const PAVINGS = ['flagstone', 'quayside', 'cobble', 'ceremonial', 'setts', 'ruined', 'hewn', 'karst', 'limestone', 'basalt'] as const;
const SHEET = 8;

/** The room whose floor runs on under a quarter (qx, qy: 0 or 1) of a wall cell, walls being thinner than their cell. */
export function quarterOwner(map: GameMap, x: number, y: number, qx: number, qy: number, not: readonly string[] = ['wall', 'void']): [number, number] | null {
  const dx = qx ? 1 : -1, dy = qy ? 1 : -1;
  for (const [cx, cy] of [[x + dx, y], [x, y + dy], [x + dx, y + dy]] as const) if (map.inBounds(cx, cy) && !not.includes(map.terrainAt(cx, cy).kind)) return [cx, cy];
  return null;
}

/** Triangles of a sheet by the quarter cell they lie in. */
const sheets = new Map<string, Promise<number[][]>>();
function sheet(kind: string) {
  let ready = sheets.get(kind);
  if (!ready) sheets.set(kind, ready = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/assets/models/environment/pave_${kind}.glb`).then(({ scene }) => {
    const out: number[][] = Array.from({ length: SHEET * SHEET * 4 }, () => []), v = new THREE.Vector3();
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const p = o.geometry.getAttribute('position'), ix = o.geometry.index!;
      for (let i = 0; i < ix.count; i += 3) {
        const t: number[] = [];
        for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix.getX(i + k)).applyMatrix4(o.matrixWorld); t.push(v.x, v.y, v.z); }
        const n = SHEET * 2, qx = Math.min(n - 1, Math.max(0, Math.floor((t[0]! + t[3]! + t[6]!) / 1.5))), qz = Math.min(n - 1, Math.max(0, Math.floor((t[2]! + t[5]! + t[8]!) / 1.5)));
        out[qz * n + qx]!.push(...t);
      }
    });
    return out;
  }));
  ready.catch(() => sheets.delete(kind));
  return ready;
}

/** `pick`: which paving a quarter of a cell keeps, or none, where the map does not say so itself. */
export function buildPavement(map: GameMap, pick?: (x: number, y: number, qx: number, qy: number) => string | null) {
  const group = new THREE.Group(), owned: THREE.BufferGeometry[] = [];
  group.name = 'pavement';
  let gone = false;
  /** Per paving, its quarters of cell: column, row and floor height. */
  const want = new Map<string, [number, number, number][]>();
  const bare = ['water', 'deep', 'falls', 'stairs', 'ramp', 'void', 'wall'], dry = (x: number, y: number) => !bare.includes(map.terrainAt(x, y).kind);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) for (const qy of [0, 1]) for (const qx of [0, 1]) {
    const kind = map.terrainAt(x, y).kind;
    // the floor runs on a little under a flight
    const under = kind === 'stairs' && ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).some(([dx, dy]) => map.inBounds(x + dx, y + dy) && dry(x + dx, y + dy) && map.groundY(x + dx, y + dy) === map.groundY(x, y));
    const own = kind === 'wall' ? quarterOwner(map, x, y, qx, qy, bare) : [x, y] as const;
    if (!own || kind === 'void' || (!under && !dry(...own))) continue;
    const g = map.groundAt(...own) ?? '', paving = pick ? pick(x, y, qx, qy) : (PAVINGS as readonly string[]).includes(g) ? g : 'flagstone';
    if (!paving) continue;
    (want.get(paving) ?? want.set(paving, []).get(paving)!).push([x * 2 + qx, y * 2 + qy, map.groundY(...own)]);
  }
  for (const [kind, quarters] of want) sheet(kind).then((tris) => {
    if (gone) return;
    const n = SHEET * 2, pos: number[] = [], uv: number[] = [];
    for (const [qx, qz, h] of quarters) {
      const src = tris[(qz % n) * n + qx % n]!, ox = Math.floor(qx / n) * SHEET, oz = Math.floor(qz / n) * SHEET;
      for (let i = 0; i < src.length; i += 3) { pos.push(src[i]! + ox, src[i + 1]! + h, src[i + 2]! + oz); uv.push(src[i]! / SHEET, src[i + 2]! / SHEET); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // the relief is all in the normal map: it was carved with the bevels these triangles have
    const up = new Float32Array(pos.length); for (let i = 1; i < up.length; i += 3) up[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3));
    const m = new THREE.Mesh(g, pavingMaterial(kind));
    m.name = `pavement-${kind}`; m.receiveShadow = true; m.raycast = () => {};
    owned.push(g); group.add(m);
  }).catch((e) => console.error('[pavement]', kind, e));
  return { group, dispose() { gone = true; owned.forEach((g) => g.dispose()); } };
}
