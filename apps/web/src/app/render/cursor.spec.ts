import { describe, expect, it } from 'vitest';
import { cursorStep } from './cursor';

describe('keyboard cursor', () => {
  it('moves one axis-aligned square and rotates with the camera', () => {
    expect(cursorStep(0, 'up')).toEqual([0, -1]);
    expect(cursorStep(0, 'right')).toEqual([1, 0]);
    for (let yaw = -4; yaw <= 4; yaw++) {
      const [u, d, l, r] = (['up', 'down', 'left', 'right'] as const).map((k) => cursorStep(yaw, k));
      expect(Math.abs(u![0]) + Math.abs(u![1])).toBe(1);
      expect(d).toEqual([-u![0] || 0, -u![1] || 0]);
      expect(l).toEqual([-r![0] || 0, -r![1] || 0]);
      expect(new Set([u, d, l, r].map(String)).size).toBe(4);
    }
    // a quarter turn of the camera turns the arrows with it
    expect(cursorStep(1, 'up')).toEqual(cursorStep(0, 'left'));
  });
});
