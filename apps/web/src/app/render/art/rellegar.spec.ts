import { expect, it } from 'vitest';
import { getMap } from '@aoth/game-core';
import { hasIsletProp } from './islet-props';
import { findOutflows } from './outflows';
import { paintedPaving, terrainShape } from './terrain';

it.each(['rellegar_rest', 'raven_pass'])('keeps the old camp aligned on %s', id => {
  const map = getMap(id);
  const [dx, dy] = id === 'raven_pass' ? [27, 35] as const : [0, 0] as const;
  const cell = (x: number, y: number) => (y + dy) * map.width + x + dx;
  const paving = paintedPaving(map, terrainShape(map));
  expect(paving).toContain(cell(5, 14));
  expect(paving).not.toContain(cell(6, 14)); // stepping stone
  expect(paving).toContain(cell(13, 5));
  expect(paving).not.toContain(cell(14, 14)); // eastern track
  for (const [x, y] of [[6, 24], [7, 24], [6, 25], [7, 25], [14, 23]] as const) {
    expect(map.terrainAt(x + dx, y + dy).kind).toBe('obstacle');
    expect(hasIsletProp(map, x + dx, y + dy)).toBe(true);
  }
  expect(hasIsletProp(map, 8 + dx, 24 + dy)).toBe(false);
});

it('drains the pools through one spillway on the west bank', () => {
  expect(findOutflows(getMap('rellegar_rest')).map(f => f.side)).toEqual(['W']);
});
