import { stoneDecks } from './fortress';
import { castlePlan } from './modelled-castle';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { GameMap } from '@aoth/game-core';

/**
 * Timber trestle bridges (art/scripts/bridges.py) laid on every run of deck one cell wide; wider decks (a lookout) stay
 * terrain.ts's own boxes. A run that stops short of the bank is broken: when the deck goes on a few cells further along
 * the same line, the cells between are its fallen middle (debris afloat on the water); otherwise it just ends in the air.
 * Scenery only: walking, heights and sight come from the deck layer.
 */
export type BridgeModel = 'span' | 'trestle' | 'newel' | 'broken' | 'debris';
export interface BridgePiece { model: BridgeModel; x: number; y: number; z: number; yaw: number; sy?: number }

/** Below the walking surface: planks, stringer and floor beam (bridges.py), where a trestle's cap sits. */
const UNDER = 0.3;
const yawOf = (dx: number, dy: number) => (dx > 0 ? 0 : dx < 0 ? Math.PI : dy > 0 ? -Math.PI / 2 : Math.PI / 2);

export function bridgeLayout(map: GameMap, groundAt: (x: number, y: number) => number): { cells: Set<number>; pieces: BridgePiece[] } {
  const W = map.width, cells = new Set<number>(), pieces: BridgePiece[] = [];
  if (map.def.id.startsWith('raven_tower_')) return { cells, pieces }; // masonry galleries
  // a cave's rock roof is no bridge, nor a deck over the void: that is a rope bridge (sky-tower.ts)
  const deck = (x: number, y: number) => map.inBounds(x, y) && map.hasDeck(x, y) && !map.hasRoof(x, y) && map.terrainAt(x, y).kind !== 'void' && !stone.has(y * map.width + x);
  const stone = stoneDecks(map);
  // the cell k steps along (dx, dy) carrying deck at this level, with nothing but open cells between
  const partner = (x: number, y: number, dx: number, dy: number) => {
    for (let k = 2; k <= 4; k++) {
      if (deck(x + dx * (k - 1), y + dy * (k - 1))) return 0;
      if (deck(x + dx * k, y + dy * k)) return map.surfaceLevel(x + dx * k, y + dy * k, 1) === map.surfaceLevel(x, y, 1) ? k : 0;
    }
    return 0;
  };
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    if (!deck(x, y)) continue;
    const hx = deck(x - 1, y) || deck(x + 1, y), hz = deck(x, y - 1) || deck(x, y + 1);
    if (hx && hz) continue; // part of a wider deck
    const alongX = hx || (!hz && (partner(x, y, 1, 0) || partner(x, y, -1, 0) || !(partner(x, y, 0, 1) || partner(x, y, 0, -1))));
    cells.add(y * W + x);
    const top = map.surfaceY(x, y, 1), level = map.surfaceLevel(x, y, 1);
    const dirs: [number, number][] = alongX ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
    let broken: [number, number] | null = null;
    for (const [dx, dy] of dirs) {
      const nx = x + dx, ny = y + dy;
      if (deck(nx, ny)) continue;
      const k = partner(x, y, dx, dy);
      const lands = !k && map.inBounds(nx, ny) && map.terrainAt(nx, ny).walk && Math.abs(map.levelAt(nx, ny) - level) <= 2;
      if (lands) {
        // newels where the bridge lands on the bank
        for (const s of [-0.47, 0.47]) pieces.push({ model: 'newel', x: x + 0.5 + dx * 0.5 + (dy ? s : 0), y: top, z: y + 0.5 + dy * 0.5 + (dx ? s : 0), yaw: 0 });
        continue;
      }
      broken ??= [dx, dy];
      // the fallen middle, afloat on the cell in the middle of the gap (laid from the gap's west / north end only)
      if (k && (dx < 0 || dy < 0)) continue;
      const mx = x + dx * Math.ceil((k || 2) / 2), my = y + dy * Math.ceil((k || 2) / 2);
      const kind = map.inBounds(mx, my) ? map.terrainAt(mx, my).kind : 'void';
      if (kind === 'water' || kind === 'deep') {
        pieces.push({ model: 'debris', x: mx + 0.5, y: map.groundY(mx, my) - 0.04, z: my + 0.5, yaw: (mx * 7 + my * 3) % 6 });
      }
    }
    const [bx, by] = broken ?? dirs[0]!;
    pieces.push({ model: broken ? 'broken' : 'span', x: x + 0.5, y: top, z: y + 0.5, yaw: yawOf(bx, by) });
    // a bent under every other cell standing high over its ground, and under every broken end
    const foot = groundAt(x, y), h = top - UNDER - foot + 0.12;
    if (top - foot > 0.6 && ((x + y) % 2 === 0 || broken)) pieces.push({ model: 'trestle', x: x + 0.5, y: top - UNDER, z: y + 0.5, yaw: yawOf(bx, by), sy: h });
  }
  return { cells, pieces };
}

export function buildBridges(map: GameMap, groundAt: (x: number, y: number) => number) {
  const group = new THREE.Group();
  group.name = 'bridges';
  const { cells, pieces: laid } = bridgeLayout(map, groundAt), castle = castlePlan(map);
  const pieces = laid.filter((p) => !castle?.within(Math.floor(p.x), Math.floor(p.z))); // a modelled castle has its own galleries, and they can fall
  const disposables: { dispose(): void }[] = [];
  let disposed = false;
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const model of new Set(pieces.map((p) => p.model))) {
    loader.loadAsync(`/assets/models/environment/bridge_${model}.glb`).then((gltf) => {
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.raycast = () => {}; // picking goes through terrain.ts's deck slab
        for (const m of [mesh.material].flat() as THREE.MeshStandardMaterial[]) { m.flatShading = true; disposables.push(m); }
        disposables.push(mesh.geometry);
      });
      if (disposed) { disposables.forEach((d) => d.dispose()); return; }
      for (const p of pieces) {
        if (p.model !== model) continue;
        const o = gltf.scene.clone();
        o.position.set(p.x, p.y, p.z);
        o.rotation.y = p.yaw;
        if (p.sy) o.scale.y = p.sy;
        group.add(o);
      }
    }).catch((e) => console.error('[bridges]', model, e));
  }
  return { group, cells, dispose() { disposed = true; disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };
}
