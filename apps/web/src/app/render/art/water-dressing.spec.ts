import { describe, expect, it } from 'vitest';
import { GameMap } from '@aoth/game-core';
import { distTo, riverCells, waterBodies, waterTint } from './water-dressing';

const map = new GameMap({ id: 't', name: 't', rows: ['......', '.www..', '.www.~', '......'], areas: [], startArea: '', heroSpawns: [], enemies: [], reinforcementSpawns: [], loot: {}, decor: [], objectives: [], keyArea: '', bossArea: '' } as never);
const wet = (x: number, y: number) => ['w', '~'].includes(map.char(x, y));

describe('water dressing', () => {
  it('finds each pond and how far a point is from its shore', () => {
    expect(waterBodies(map, wet).map((b) => b.length).sort()).toEqual([1, 6]);
    expect(distTo(map, 2.5, 1.5, (x, y) => !wet(x, y))).toBeCloseTo(0.5);
  });
  it('clears the water at the shore and darkens it in the middle', () => {
    expect(waterTint(map, wet, 1, 1)[3]).toBeLessThan(waterTint(map, wet, 2.5, 2)[3]);
  });
});

describe('rivers and ponds', () => {
  it('tells a stream from a pond', () => {
    const m = new GameMap({ id: 't', name: 't', rows: ['........', '.wwwwww.', '........', '..ww....', '..ww....', '........'], areas: [], startArea: '', heroSpawns: [], enemies: [], reinforcementSpawns: [], loot: {}, decor: [], objectives: [], keyArea: '', bossArea: '' } as never);
    const r = riverCells(m, (x, y) => m.char(x, y) === 'w');
    expect(r.has(1 * 8 + 3)).toBe(true);
    expect(r.has(3 * 8 + 2)).toBe(false);
  });
});
