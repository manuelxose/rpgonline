import { expect, it } from 'vitest';
import { GameMap, OUTDOOR_PRESETS, getMap, outdoorBlank } from '@aoth/game-core';
import { SCENES, dressing, plainScene, type Scene } from './dress';
import { along, brookGeometry, layLand } from './land';
import { spread, workOf } from './works';

const dressed = (map: GameMap, scene: Scene) => {
  const land = layLand(map, scene.lines), puts = dressing(map, land, scene, 0);
  for (const p of puts) { expect(Number.isFinite(land.y(p.x, p.z))).toBe(true); }
  const near = (x: number, y: number) => puts.some((p) => Math.hypot(p.x - x - 0.5, p.z - y - 0.5) < 1.6) || scene.stands?.some(([a, b]) => Math.hypot(a - x - 0.5, b - y - 0.5) < 1.6) || (scene.yards?.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d) && ![-1, 0, 1].some((j) => [-1, 0, 1].some((i) => map.inBounds(x + i, y + j) && map.terrainAt(x + i, y + j).walk))) || scene.taken.some(([a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (!map.terrainAt(x, y).walk && map.char(x, y) !== '~' && land.lake(x + 0.5, y + 0.5) <= -0.12) expect(near(x, y), `${x},${y} ${map.char(x, y)}`).toBe(true);
  return { land, puts };
};

it('leaves no blocked cell of the caravan road bare, and climbs no step a figure cannot', () => {
  const map = getMap('saradyn_escort'), { land, puts } = dressed(map, SCENES['saradyn_escort']!), up = brookGeometry(land).getAttribute('normal');
  for (let i = 0; i < up.count; i++) expect(up.getY(i)).toBeGreaterThan(0.5); // the water faces the sky
  for (let y = 0; y < map.height; y++) for (let x = 0; x + 1 < map.width; x++) if (map.terrainAt(x, y).walk && map.terrainAt(x + 1, y).walk) expect(Math.abs(land.y(x + 0.5, y + 0.5) - land.y(x + 1.5, y + 0.5))).toBeLessThan(0.8);
  expect(puts.filter((p) => /^(oak|beech|fir|snag)/.test(p.p) && along(land.lines.road, p.x, p.z).d < 1.6)).toEqual([]); // no tree stands in the ruts
});

const STANDS = /^(oak|beech|fir|snag|tent|wagon|handcart|boulder|cliff|outcrop|stakes|banner|camp|tripod|log_seat|firewood|barrel|crate|sack|cot|stool|healing|goods|drying)/;
it('gives Caladen its lake, its houses and nothing in the way of a step', () => {
  const map = getMap('cruce_1'), { land, puts } = dressed(map, SCENES['cruce_1']!), work = workOf(map);
  expect(work).toBeTruthy(); // stale walls: run art/scripts/cruce/homes.py after changing the layout
  const roofed = (x: number, y: number) => work!.houses.some(([a, b, c, d]) => x >= a! && x <= c! && y >= b! && y <= d!);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const t = map.terrainAt(x, y); if (!t.walk) continue;
    expect(land.lake(x + 0.5, y + 0.5), `${x},${y} under water`).toBeLessThan(0.6);
    if (x + 1 < map.width && map.terrainAt(x + 1, y).walk && !roofed(x, y) && !roofed(x + 1, y)) expect(Math.abs(land.y(x + 0.5, y + 0.5) - land.y(x + 1.5, y + 0.5)), `${x},${y}`).toBeLessThan(1.1);
    // a figure walks through nothing that stands up
    expect(puts.filter((p) => !p.lay && STANDS.test(p.p) && Math.floor(p.x) === x && Math.floor(p.z) === y).map((p) => p.p), `${x},${y}`).toEqual([]);
  }
  for (const [x, , z] of work!.fires) expect(x! >= -5 && x! <= map.width && z! >= 0 && z! <= map.height).toBe(true); // a hovel burns beside the way in, just past the board
  const walks = (x: number, z: number) => map.inBounds(Math.floor(x), Math.floor(z)) && map.terrainAt(Math.floor(x), Math.floor(z)).walk;
  for (const [name, m] of Object.entries(work!.moulds!)) if (!/cabbages|leeks|paving/.test(name)) for (const [x, z] of m.at) expect(walks(x!, z!), `${name} at ${x},${z}`).toBe(false); // houses, fences and boats stand where nobody walks
});

it('sets a mould down turned clockwise, as the script that lights it does', () => {
  const m = { at: [[5, 5, Math.PI / 2]], fires: [[0, 1, 1, 2]], smoke: [], glow: [] }, [fire] = spread({ moulds: { m } } as never, 'fires', () => 3);
  [4, 4, 5, 2].forEach((v, i) => expect(fire![i]).toBeCloseTo(v)); // forge.py, spun(): what faced south faces west
});

it('gives Caladen its bridge over the stream, and stands nothing where a figure walks', () => {
  const map = getMap('cruce_2'), { land, puts } = dressed(map, SCENES['cruce_2']!), work = workOf(map);
  expect(work).toBeTruthy(); // stale stones: run art/scripts/cruce/bridge.py after changing the layout
  const walks = (x: number, z: number) => map.inBounds(Math.floor(x), Math.floor(z)) && map.terrainAt(Math.floor(x), Math.floor(z)).walk;
  for (const [x, z] of work!.stand!) expect(walks(x!, z!), `siege gear at ${x},${z}`).toBe(false);
  for (const [x, , z] of work!.ground!) expect(walks(x!, z!), `fire at ${x},${z}`).toBe(false);
  for (const p of puts) if (!p.lay && STANDS.test(p.p)) expect(walks(p.x, p.z), `${p.p} at ${p.x},${p.z}`).toBe(false);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (!map.terrainAt(x, y).walk) continue;
    if (land.y(x + 0.5, y + 0.5) === land.bed(x + 0.5, y + 0.5)) expect(land.lake(x + 0.5, y + 0.5), `${x},${y} under water`).toBeLessThan(0.6);
    for (const [u, v] of [[1, 0], [0, 1]] as const) if (x + u < map.width && y + v < map.height && map.terrainAt(x + u, y + v).walk && Math.abs(map.levelAt(x, y) - map.levelAt(x + u, y + v)) < 2)
      expect(Math.abs(land.y(x + 0.5, y + 0.5) - land.y(x + u + 0.5, y + v + 0.5)), `step at ${x},${y}`).toBeLessThan(1.1);
  }
  expect(land.y(11, 7) - land.bed(11, 7)).toBeGreaterThan(5); // the deck stands over the stream, not on a dam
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
