/**
 * Woodland maps (EnvironmentDef.surroundings.terrain 'woodland'): natural land that runs on into real forest on every side,
 * instead of a board floating over a painting. The land is land.ts, its material ground.ts, the modelled kits kit.ts, their
 * placement dress.ts, and everything that moves living.ts. The board treats it as its Terrain.
 */
import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import type { SoundSource } from '../../../core/soundscape';
import type { Prop, Quality } from '../contracts';
import type { Terrain, TerrainShape } from '../terrain';
import { buildCascade } from '../cascade';
import { withHeightFog } from '../outdoors';
import { SCENES, dice, dressing, plainScene } from './dress';
import { groundMaterial } from './ground';
import { batch, loadKits, type Batch } from './kit';
import { brookGeometry, lakeGeometry, landGeometry, layLand } from './land';
import { buildWorks, lightOf, workOf } from './works';
import { air, brookMaterial, fire, lakeMaterial, living } from './living';

export interface Woodland extends Terrain {
  /** Fires, for the board's light pool. */
  torches: Prop[];
  setGrid(on: boolean): void;
  /** Cells the player is choosing among: crowns open over them and their grid is drawn firmer. */
  open(cells: readonly { x: number; y: number }[]): void;
  /** The caravan shows how far the raid has gone: 0 untouched, 7 lost. */
  raid(n: number): void;
  /** Flame and smoke left to house `i` (0 to 1), whose ground is x0, z0, x1, z1. */
  burn(i: number, ground: readonly number[], flame: number, smoke: number, instant: boolean): void;
  sounds: readonly SoundSource[];
  /** Cells of a house modelled whole (works.ts): its rubble and its doors are its own. */
  houses(x: number, y: number): boolean;
  /** Doors and gates it hangs itself. */
  hangs(kind: string, x: number, y: number): boolean;
  door(x: number, y: number): Prop;
  /** Cells dressed by hand: no stock piece stands there for their letter. */
  taken(x: number, y: number): boolean;
  /** Settles once the modelled pieces stand on the ground. */
  ready: Promise<void>;
}

export const hasWoodland = (map: GameMap) => map.def.environment?.surroundings.terrain === 'woodland';

export function buildWoodland(map: GameMap, quality: Quality, renderer: THREE.WebGLRenderer): Woodland {
  const W = map.width, H = map.height, scene = SCENES[map.def.id] ?? plainScene(map), rich = quality === 'ultra' ? 2 : quality === 'high' ? 1.5 : quality === 'medium' ? 1 : 0;
  const land = layLand(map, scene.lines), group = new THREE.Group(); group.name = 'woodland';
  const plan = workOf(map), grid = { value: 1 }, works = plan && buildWorks(map, plan, renderer, rich, land.y, grid); if (works) group.add(works.group);
  const at = (x: number, y: number, u = 0.5, v = 0.5) => land.y(x + u, y + v) + (works?.houses(x, y) ? 0.07 : 0); // boards over the earth
  const tilt: TerrainShape['ropeDeck'] = new Map(); // every cell carries the slope of its ground, so marks lie on it
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.terrainAt(x, y).walk)
    tilt.set(y * W + x, { height: at(x, y), dx: at(x, y, 0.95) - at(x, y, 0.05), dz: at(x, y, 0.5, 0.95) - at(x, y, 0.5, 0.05), alongX: true });
  const shape: TerrainShape = { profile: () => null, ropeDeck: tilt, heightAt: at, standY: (x, y) => at(x, y), caveFloor: at };

  const aniso = renderer.capabilities.getMaxAnisotropy();
  air.tint.value?.dispose();
  const seen = new Uint8Array(W * H * 4).fill(255), tint = new THREE.DataTexture(seen, W, H, THREE.RGBAFormat);
  for (let i = 0; i < W * H; i++) { seen[i * 4 + 1] = 0; seen[i * 4 + 2] = Math.min(1, Math.max(0, (at(i % W, Math.floor(i / W)) + 2) / 8)) * 255; }
  tint.magFilter = tint.minFilter = THREE.LinearFilter; tint.needsUpdate = true;
  air.tint.value = tint; air.size.value.set(W, H); air.spots.value.forEach((s) => s.set(0, 0, 0, 0));

  const ground = new THREE.Mesh(landGeometry(map, land, rich > 1 ? 0.16 : rich ? 0.22 : 0.34, rich ? 74 : 50), groundMaterial(W, H, quality, renderer, { grid, time: air.time }, plan ? (scene.lines.wild === 'rock' ? 'night' : 'day') : undefined, lightOf(plan)));
  ground.name = 'ground'; ground.receiveShadow = true; ground.castShadow = false;
  // picking runs on a mesh as coarse as the hand needs: the drawn one has a quarter of a million triangles
  const pick = new THREE.Mesh(landGeometry(map, land, 0.5, 6, land.y), new THREE.MeshBasicMaterial({ visible: false })); pick.name = 'pick';
  const brook = new THREE.Mesh(brookGeometry(land), withHeightFog(brookMaterial())); brook.name = 'brook'; brook.receiveShadow = true; brook.renderOrder = 1; brook.raycast = () => {};
  group.add(ground, pick, brook);
  const sheet = lakeGeometry(map, land), lake = sheet && new THREE.Mesh(sheet, withHeightFog(lakeMaterial(map.def.environment!.sky, scene.stream ? { stones: scene.stream, foot: scene.falls && [scene.falls.lip[0] + scene.falls.dir[0] * scene.falls.reach, scene.falls.lip[2] + scene.falls.dir[1] * scene.falls.reach, scene.falls.width * 0.6] } : null)));
  if (lake) { lake.name = 'lake'; lake.receiveShadow = true; lake.renderOrder = 1; lake.raycast = () => {}; group.add(lake); }

  const pour = scene.falls, sun = map.def.environment!.sun, fall = pour && buildCascade({ lip: new THREE.Vector3(...pour.lip), dir: new THREE.Vector3(pour.dir[0], 0, pour.dir[1]), width: pour.width, drop: pour.drop, reach: pour.reach, channel: pour.channel, rand: dice(7) }, quality, 0.62, new THREE.Vector3(Math.sin(THREE.MathUtils.degToRad(sun.azimuth)), Math.tan(THREE.MathUtils.degToRad(sun.elevation)), -Math.cos(THREE.MathUtils.degToRad(sun.azimuth))).normalize());
  if (fall) group.add(fall.group);
  const fires = scene.fires.map((f, i) => { const p = fire(new THREE.Vector3(f.x, land.y(f.x, f.z) + (f.y ?? 0), f.z), i * 2.3 + 1, f.size, { smoke: (f.smoke ?? 1) * (rich ? 1 : 0.4), power: f.power }); p.on = !f.from; group.add(p.root); return { p, from: f.from ?? 0 }; });

  let kit: Batch | null = null, gone = false, stage = 0, redraw = false; const eye = new THREE.Vector3(0, 30, 0), own: THREE.Material[] = [];
  const ready = Promise.all([loadKits(renderer, plan ? 'caladen/pieces' : undefined), works?.ready]).then(([k]) => k).then((k) => {
    if (gone) return;
    kit = batch(k, dressing(map, land, scene, rich), land.y, (m, key) => {
      const mat = m.clone(), organic = /foliage/.test(key); own.push(mat);
      for (const t of [mat.map, mat.normalMap]) if (t) t.anisotropy = Math.min(8, aniso);
      if (!rich) mat.normalMap = null;
      if (plan && /cloth/.test(key)) mat.color.multiplyScalar(1.9); // canvas has to stand out from dark earth at dusk
      return living(mat, { leaf: organic, melt: !/camp|caravan/.test(key), moss: /rock|scan/.test(key) ? 0.9 : /bark|deadwood/.test(key) ? 0.7 : 0, grain: rich > 0 && /rock/.test(key) });
    }, { coarse: (rich > 1.5 ? 0.75 : rich > 1 ? 1 : rich ? 1.35 : 2.4) * (plan ? 1.15 : 1), shadows: renderer.shadowMap.enabled });
    kit.raid(stage); kit.detail(eye); group.add(kit.group); redraw = true;
  }).catch((e) => console.error('[woodland]', e));

  return {
    group, shape, ground: pick, deck: null, roof: null, sounds: scene.sounds, torches: fires.map((f) => f.p), ready,
    setGrid(on) { grid.value = on ? 1 : 0; },
    raid(n) { stage = n; kit?.raid(n); for (const f of fires) f.p.on = n >= f.from; redraw = true; },
    setTint(t) { for (let i = 0; i < W * H; i++) seen[i * 4] = Math.min(1, t[i] ?? 1) * 255; tint.needsUpdate = true; },
    open(cells) { for (let i = 0; i < W * H; i++) seen[i * 4 + 1] = 0; for (const c of cells) seen[(c.y * W + c.x) * 4 + 1] = 255; tint.needsUpdate = true; },
    occlude(from, targets) {
      eye.copy(from); air.eye.value.copy(from);
      air.spots.value.forEach((s, i) => { const t = targets[i]; if (t) s.set(t.x, t.y, t.z, i ? 1.0 : s.w + (Math.min(5.5, Math.max(1.7, from.distanceTo(t) * 0.24)) - s.w) * 0.06); else s.w = 0; }); // the middle of the view opens little by little
      kit?.detail(from);
      const r = redraw; redraw = false; return r;
    },
    houses: (x, y) => !!works?.houses(x, y), hangs: (kind, x, y) => (kind === 'door' && !!works?.houses(x, y)) || (kind === 'iron_gate' && !!plan?.stand), door: (x, y) => works!.door(x, y), taken: (x, y) => scene.taken.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d),
    burn: (...a) => works?.burn(...a),
    cutDrum: (sx, sz) => works?.face(sx, sz), fadeFalls: () => undefined, roarAt: () => ({ level: 0, pan: 0 }),
    update(dt, t) { air.time.value = t; works?.update(dt, t); fall?.update(t); for (const f of fires) f.p.update(dt, t); },
    dispose() {
      gone = true; kit?.dispose(); works?.dispose(); fall?.dispose(); own.forEach((m) => m.dispose());
      for (const m of [ground, pick, brook, ...(lake ? [lake] : [])]) { m.geometry.dispose(); m.material.dispose(); }
      for (const f of fires) f.p.dispose();
      tint.dispose(); if (air.tint.value === tint) air.tint.value = null; group.removeFromParent();
    },
  };
}
