import { describe, expect, it } from 'vitest';
import { GameMap, MAPS } from '@aoth/game-core';
import { onTowerRock } from './sky-tower';

describe('sky tower', () => {
  it('the causeway and the door stand on the tower rock; the bridge and the fort do not', () => {
    const map = new GameMap(MAPS.raven_pass!), rock = onTowerRock(map), at = (x: number, y: number) => rock.has(y * map.width + x);
    expect([at(52, 14), at(60, 13), at(67, 15)]).toEqual([true, true, true]);
    expect([at(51, 14), at(44, 14), at(43, 14), at(41, 14)]).toEqual([false, false, false, false]);
  });
});
