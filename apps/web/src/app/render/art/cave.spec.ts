import { describe, expect, it } from 'vitest';
import { getMap } from '@aoth/game-core';
import { caveSides } from './cave';

describe('cave', () => {
  it('opens the cave under the crag only onto the ledge behind the falls', () => {
    const map = getMap('saradyn_isle');
    const { walls, mouths } = caveSides(map, { caveFloor: (x, y) => map.groundY(x, y) });
    expect(mouths.map((s) => [s.x, s.y, s.dx, s.dy])).toEqual([[5, 7, 0, -1]]);
    expect(walls.length).toBe(17); // two each round the tunnel and the stair, 13 round the hall
    for (const s of [...walls, ...mouths]) expect(s.ceil).toBeLessThan(s.top);
  });
});
