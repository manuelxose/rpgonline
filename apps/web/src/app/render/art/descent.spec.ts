import { describe, expect, it } from 'vitest';
import { GameMap } from '@aoth/game-core';
import { DESCENT_DEPTH, descentRuns, descentTread } from './descent';

describe('descent', () => {
  it('steps a way down away from the side it is entered from', () => {
    const map = new GameMap({ id: 't', name: 't', rows: ['....', '.>>.', '.>>.', '####'], areas: [], startArea: '', heroSpawns: [], enemies: [], reinforcementSpawns: [], loot: {}, decor: [], objectives: [], keyArea: '', bossArea: '' } as never);
    const { cells, runs } = descentRuns(map);
    expect(runs).toHaveLength(1);
    const a = cells.get(1 * 4 + 1)!, b = cells.get(2 * 4 + 1)!;
    expect([a.dy, a.i, b.i, a.n]).toEqual([1, 0, 1, 2]);
    expect(descentTread(b, 0.99)).toBeCloseTo(a.base - DESCENT_DEPTH);
    expect(descentTread(a, 0)).toBeLessThan(a.base);
  });
});
