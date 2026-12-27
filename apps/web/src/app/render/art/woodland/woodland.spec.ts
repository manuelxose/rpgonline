import { expect, it } from 'vitest';
import { GameMap, OUTDOOR_PRESETS, getMap, outdoorBlank } from '@aoth/game-core';
import { SCENES, dressing, plainScene, type Scene } from './dress';
import { along, brookGeometry, layLand } from './land';
import { workOf } from './works';

const dressed = (map: GameMap, scene: Scene) => {
  const land = layLand(map, scene.lines), puts = dressing(map, land, scene, 0);
  for (const p of puts) { expect(Number.isFinite(land.y(p.x, p.z))).toBe(true); }
  const near = (x: number, y: number) => puts.some((p) => Math.hypot(p.x - x - 0.5, p.z - y - 0.5) < 1.6) || scene.taken.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (!map.terrainAt(x, y).walk && map.char(x, y) !== '~' && land.lake(x + 0.5, y + 0.5) <= -0.12) expect(near(x, y), `${x},${y} ${map.char(x, y)}`).toBe(true);
  return { land, puts };
};

it('leaves no blocked cell of the caravan road bare, and climbs no step a figure cannot', () => {
  const map = getMap('saradyn_escort'), { land, puts } = dressed(map, SCENES['saradyn_escort']!), up = brookGeometry(land).getAttribute('normal');
  for (let i = 0; i < up.count; i++) expect(up.getY(i)).toBeGreaterThan(0.5); // the water faces the sky
  for (let y = 0; y < map.height; y++) for (let x = 0; x + 1 < map.width; x++) if (map.terrainAt(x, y).walk && map.terrainAt(x + 1, y).walk) expect(Math.abs(land.y(x + 0.5, y + 0.5) - land.y(x + 1.5, y + 0.5))).toBeLessThan(0.8);
  expect(puts.filter((p) => /^(oak|beech|fir|snag)/.test(p.p) && along(land.lines.road, p.x, p.z).d < 1.6)).toEqual([]); // no tree stands in the ruts
});

it('gives Caladen its lake, its houses and nothing in the way of a step', () => {
  const map = getMap('cruce_1'), { land, puts } = dressed(map, SCENES['cruce_1']!), work = workOf(map);
  expect(work).toBeTruthy(); // stale walls: run art/scripts/cruce/village.py after changing the layout
  const roofed = (x: number, y: number) => work!.houses.some(([a, b, c, d]) => x >= a! && x <= c! && y >= b! && y <= d!);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const t = map.terrainAt(x, y); if (!t.walk) continue;
    expect(land.lake(x + 0.5, y + 0.5), `${x},${y} under water`).toBeLessThan(0.6);
    if (x + 1 < map.width && map.terrainAt(x + 1, y).walk && !roofed(x, y) && !roofed(x + 1, y)) expect(Math.abs(land.y(x + 0.5, y + 0.5) - land.y(x + 1.5, y + 0.5)), `${x},${y}`).toBeLessThan(1.1);
    // a figure walks through nothing that stands up
    expect(puts.filter((p) => !p.lay && /^(oak|beech|fir|snag|tent|wagon|handcart|boulder|cliff|outcrop|stakes|banner|camp|tripod|log_seat|firewood|barrel|crate|sack|cot|stool|healing|goods|drying)/.test(p.p) && Math.floor(p.x) === x && Math.floor(p.z) === y).map((p) => p.p), `${x},${y}`).toEqual([]);
  }
  for (const [x, , z] of work!.fires) expect(x! >= 0 && x! <= map.width && z! >= 0 && z! <= map.height).toBe(true);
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
