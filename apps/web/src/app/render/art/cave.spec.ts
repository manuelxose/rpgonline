import { describe, expect, it } from 'vitest';
import { getMap } from '@aoth/game-core';
import { caveSides } from './cave';

describe('cave', () => {
  it('opens the level under the islet only onto the stairwell beside the falls', () => {
    const map = getMap('saradyn_isle');
    const { walls, mouths } = caveSides(map, { caveFloor: (x, y) => map.groundY(x, y) });
    expect(mouths.map((s) => [s.x, s.y, s.dx, s.dy])).toEqual([[6, 5, 1, 0]]); // the passage's arch onto the open pit
    expect(walls.length).toBe(47); // passage 10, hall round its pillar 16, arch 2, crypt round its pillar 19
    for (const s of [...walls, ...mouths]) expect(s.ceil).toBeLessThan(s.top);
  });
});
