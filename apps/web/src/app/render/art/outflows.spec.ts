import { expect, it } from 'vitest';
import { GameMap, getMap, type MapDef } from '@aoth/game-core';
import { findOutflows, outflowBanks } from './outflows';

const tiny = (rows: string[]) => new GameMap({ id: 't', name: 't', rows, areas: [], startArea: '', heroSpawns: [], enemies: [], reinforcementSpawns: [], loot: {}, decor: [], objectives: [], keyArea: '', bossArea: '' } as MapDef);
const key = (c: { x: number; y: number }) => `${c.x},${c.y}`;

it('finds where the board ends in water, also behind its rim of trees, and the trees on its banks', () => {
  const m = tiny([
    '.ww..', // water right at the rim
    '.....',
    '&YY&.', // trees with a brook behind them, but land between them and the air
    '.ww..',
    '.....',
    'Y&&&Y',
    '     ',
  ]);
  expect(findOutflows(m).map((f) => `${f.side}:${f.cells.map(key).join(' ')}`)).toEqual(['N:1,0 2,0']);
  expect(findOutflows(m, 'N')).toEqual([]); // the source edge is left out

  const islet = tiny([
    '     ',
    '&YY&Y', // the rim facing the air, a brook right behind it
    '.ww..',
    '.....',
  ]);
  const f = findOutflows(islet).find((o) => o.side === 'N')!;
  expect(f.cells.map(key)).toEqual(['1,1', '2,1']);
  expect(f.spill.map(key)).toEqual(['1,1', '2,1']); // the trees in front of the brook turn to water
  expect([...outflowBanks(islet, [f])].sort((a, b) => a - b)).toEqual([5, 8]); // their neighbours turn to rocks
});

it('Raven Pass: the river falls between rocks, the hanging-water islet on every side', () => {
  const m = getMap('raven_pass'), flows = findOutflows(m);
  const south = flows.find((f) => f.side === 'S' && f.cells.every((c) => c.y === 29));
  expect(south?.cells.map((c) => c.x)).toEqual([16, 17, 18, 19]);
  expect(outflowBanks(m, [south!]).size).toBeGreaterThan(0);
  // the islet of hanging water sheds its river, stream, pools and pond over its edges on every side
  const islet = flows.filter((f) => f.cells.every((c) => c.y >= 36 && c.x < 20));
  expect(islet.find((f) => f.side === 'N' && f.cells[0]!.y === 36)?.cells.map((c) => c.x)).toEqual([8, 9, 10, 11, 12, 13]);
  expect(new Set(islet.map((f) => f.side))).toEqual(new Set(['N', 'S', 'E', 'W']));
});
