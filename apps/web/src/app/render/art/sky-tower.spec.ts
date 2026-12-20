import { describe, expect, it } from 'vitest';
import { GameMap, MAPS } from '@aoth/game-core';
import { descentRuns } from './descent';
import { onTowerRock, ropeSpan } from './sky-tower';
import { terrainShape } from './terrain';

describe('sky tower', () => {
  it('builds one crossing and keeps the camera and feet on the eight deck cells', () => {
    const map = new GameMap(MAPS.raven_pass!), shape = terrainShape(map, -5);
    const gates = descentRuns(map).runs.filter(r => r.edge);
    expect(gates).toHaveLength(1);
    const span = ropeSpan(map, gates[0]!)!;
    expect([span.edge.x, span.a.x, span.b.x, span.a.z]).toEqual([44, 45, 52, 14.5]);
    expect(shape.ropeDeck.size).toBe(8);
    for (let x = 44; x <= 51; x++) {
      expect(shape.standY(x, 14)).toBeCloseTo(span.height(x + .5 - span.a.x));
      expect(shape.standY(x, 14, 1)).toBeCloseTo(shape.standY(x, 14));
    }
    expect(shape.standY(48, 14)).toBeCloseTo(map.groundY(43, 14) - .45);
    expect(span.height(span.length)).toBe(map.groundY(52, 14));
  });
  it('the causeway and the door stand on the tower rock; the bridge and the fort do not', () => {
    const map = new GameMap(MAPS.raven_pass!), rock = onTowerRock(map), at = (x: number, y: number) => rock.has(y * map.width + x);
    expect([at(52, 14), at(60, 13), at(67, 15)]).toEqual([true, true, true]);
    expect([at(51, 14), at(44, 14), at(43, 14), at(41, 14)]).toEqual([false, false, false, false]);
  });
});
