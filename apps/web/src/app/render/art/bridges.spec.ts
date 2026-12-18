import { expect, it } from 'vitest';
import { getMap } from '@aoth/game-core';
import { bridgeLayout } from './bridges';

it('lays the Raven Pass bridges: the whole one lands on both banks, the broken one ends over its fallen middle', () => {
  const map = getMap('raven_pass');
  const { cells, pieces } = bridgeLayout(map, (x, y) => map.groundY(x, y));
  const at = (y: number, model: string) => pieces.filter((p) => p.model === model && Math.floor(p.z) === y);
  // the whole bridge (row 11): six spans, newels at both ends, nothing broken
  expect(at(11, 'span').length).toBe(6);
  expect(at(11, 'newel').map((p) => p.x).sort((a, b) => a - b)).toEqual([15, 15, 21, 21]);
  expect(at(11, 'broken')).toEqual([]);
  expect(at(11, 'trestle').length).toBeGreaterThan(0);
  // the broken one (row 15): spans on the bank sides, broken ends facing the gap, debris in it
  expect(at(15, 'broken').map((p) => [p.x, p.yaw])).toEqual([[16.5, 0], [19.5, Math.PI]]);
  expect(at(15, 'span').length).toBe(2);
  expect(at(15, 'debris').map((p) => Math.floor(p.x))).toEqual([18]);
  // the lookout (2 x 2) stays terrain.ts's own deck
  expect([...cells].every((k) => map.def.deck![Math.floor(k / map.width)]![k % map.width] === '3')).toBe(true);
});
