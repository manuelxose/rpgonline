import { expect, it } from 'vitest';
import { GameMap, OUTDOOR_PRESETS, getMap, outdoorBlank } from '@aoth/game-core';
import { SCENES, dressing, plainScene, type Scene } from './dress';
import { along, brookGeometry, layLand } from './land';

const dressed = (map: GameMap, scene: Scene) => {
  const land = layLand(map, scene.lines, scene.relief?.(map)), puts = dressing(map, land, scene, 0);
  for (const p of puts) { expect(Number.isFinite(land.y(p.x, p.z))).toBe(true); }
  const near = (x: number, y: number) => puts.some((p) => Math.hypot(p.x - x - 0.5, p.z - y - 0.5) < 1.6) || scene.taken.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  /** A drop stops a figure as well as a tree does. */
  const cliff = (x: number, y: number) => { const h = [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => land.y(x + i + 0.5, y + j + 0.5))); return !!scene.relief && Math.max(...h) - Math.min(...h) > 1; };
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (!map.terrainAt(x, y).walk && !cliff(x, y) && !'~w'.includes(map.char(x, y))) expect(near(x, y), `${x},${y} ${map.char(x, y)}`).toBe(true);
  return { land, puts };
};

it('leaves no blocked cell of the caravan road bare, and climbs no step a figure cannot', () => {
  const map = getMap('saradyn_escort'), { land, puts } = dressed(map, SCENES['saradyn_escort']!), up = brookGeometry(land).getAttribute('normal');
  for (let i = 0; i < up.count; i++) expect(up.getY(i)).toBeGreaterThan(0.5); // the water faces the sky
  for (let y = 0; y < map.height; y++) for (let x = 0; x + 1 < map.width; x++) if (map.terrainAt(x, y).walk && map.terrainAt(x + 1, y).walk) expect(Math.abs(land.y(x + 0.5, y + 0.5) - land.y(x + 1.5, y + 0.5))).toBeLessThan(0.8);
  expect(puts.filter((p) => /^(oak|beech|fir|snag)/.test(p.p) && along(land.lines.road, p.x, p.z).d < 1.6)).toEqual([]); // no tree stands in the ruts
});

it('carves the gorge, the bridge and the lair without a bare blocked cell, a hole or a step a figure cannot climb', () => {
  const map = getMap('wreckage'), { land } = dressed(map, SCENES['wreckage']!);
  for (let y = 0; y + 1 < map.height; y++) for (let x = 0; x + 1 < map.width; x++) for (const [i, j] of [[x + 1, y], [x, y + 1]] as const) {
    if (!map.terrainAt(x, y).walk || !map.terrainAt(i, j).walk || Math.abs(map.levelAt(x, y) - map.levelAt(i, j)) > 1) continue;
    expect(Math.abs(land.stand(x + 0.5, y + 0.5) - land.stand(i + 0.5, j + 0.5)), `${x},${y} -> ${i},${j}`).toBeLessThan(0.8);
  }
  // nothing as tall as a figure stands where one can
  expect(SCENES['wreckage']!.puts.filter((p) => /dripstone|brazier|standard|candelabrum|newel|votives|root_cluster|sapling|campfire|wagon|handcart|boulder|claw_post|goods|barrel|crate|bale/.test(p.p) && !p.lay && map.terrainAt(Math.floor(p.x), Math.floor(p.z)).walk && Math.hypot(p.x % 1 - 0.5, p.z % 1 - 0.5) < 0.6).map((p) => `${p.p} ${p.x},${p.z}`)).toEqual([]);
  expect(land.stand(10.5, 31.5) - land.y(10.5, 31.5)).toBeGreaterThan(2); // the bridge is over the water, not in it
});

it('dresses a map drawn in the world creator, brook included', () => {
  const def = outdoorBlank(20, 16); def.environment = structuredClone(OUTDOOR_PRESETS['old_wood']!.env);
  def.rows = def.rows.map((r, y) => r.slice(0, 9) + '~' + r.slice(10)).map((r, y) => (y === 6 ? r.slice(0, 4) + 'oYb' + r.slice(7) : r));
  const map = new GameMap(def), scene = plainScene(map), { land } = dressed(map, scene);
  expect(scene.lines.brook.length).toBeGreaterThan(16);
  expect(land.y(9.5, 8.5)).toBeLessThan(land.y(5.5, 9.5) - 0.05);
  expect(dressed(new GameMap(outdoorBlank(12, 10)), plainScene(new GameMap(outdoorBlank(12, 10)))).puts.length).toBeGreaterThan(0);
});

it('measures the distance to a bent line and how far along it the nearest point is', () => {
  const line = [[0, 0], [4, 0], [4, 0], [4, 3]] as const; // a repeated point is not a segment
  for (const [x, z, d, at] of [[2, 1, 1, 2], [2, 1, 1, 2], [-3, 4, 5, 0], [5, 2, 1, 6], [4, 9, 6, 7]] as const) { const r = along(line, x, z); expect(r.d).toBeCloseTo(d); expect(r.at).toBeCloseTo(at); }
});
