import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { pathWalk } from './path-walk';

const P = (x: number, z: number, y = 0) => new THREE.Vector3(x + 0.5, y, z + 0.5);

describe('pathWalk', () => {
  it('goes from the first cell to the last without a jump and never leaves the cells of the path', () => {
    const cells = [[2, 2], [3, 2], [4, 3], [4, 4], [4, 5], [3, 5]] as const, walk = pathWalk(cells.map(([x, z]) => P(x, z)));
    expect(walk.stops).toHaveLength(5);
    expect(walk.at(0).point.distanceTo(P(2, 2))).toBeLessThan(1e-6);
    expect(walk.at(walk.length).point.distanceTo(P(3, 5))).toBeLessThan(1e-6);
    let last = walk.at(0).point;
    for (let s = 0; s <= walk.length; s += 0.02) {
      const { point, way } = walk.at(s);
      expect(point.distanceTo(last)).toBeLessThan(0.03);
      expect(way.length()).toBeCloseTo(1, 5);
      expect(cells.some(([x, z]) => Math.max(Math.abs(point.x - x - 0.5), Math.abs(point.z - z - 0.5)) <= 0.5 + 1e-6)).toBe(true);
      last = point;
    }
  });
  it('climbs with the ground and ignores a cell repeated at the start', () => {
    const walk = pathWalk([P(0, 0), P(0, 0), P(1, 0, 0.4)]);
    expect(walk.length).toBeCloseTo(1);
    expect(walk.at(0.5).point.y).toBeCloseTo(0.2);
  });
  it('stays put when there is nowhere to go', () => expect(pathWalk([P(1, 1), P(1, 1)]).length).toBe(0));
});
