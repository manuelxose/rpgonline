import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DIE_SIZE, initPhysics, simulateThrow, TRAY } from './dice-physics';
import { correctionFor, upFace } from './dice-orient';
import { MAX_THROWN } from './dice-tray';

describe('physical dice throw (Rapier)', () => {
  beforeAll(async () => { await initPhysics(); });

  it('the largest pool that is thrown settles on the tray with every die on a face', () => {
    let seed = 5;
    for (let n = 0; n < 15; n++) { // one throw in eight of this size does not settle at the first try
      const sim = simulateThrow(MAX_THROWN, () => ((seed = (seed * 16807) % 2147483647) / 2147483647));
      expect(sim.settled).toBe(true);
      sim.tracks.forEach((tr, i) => {
        const o = (sim.frameCount - 1) * 7;
        expect(Math.abs(tr[o]!)).toBeLessThan(TRAY.w / 2);
        expect(Math.abs(tr[o + 2]!)).toBeLessThan(TRAY.d / 2);
        expect(tr[o + 1]!).toBeLessThan(DIE_SIZE * 0.6); // none on top of another
        expect(upFace(sim.finalQ[i]!.clone().multiply(correctionFor(sim.finalQ[i]!, i % 6)))).toBe(i % 6);
      });
    }
  }, 30_000); // seconds of simulation when the machine is busy

  it('dice settle inside the tray and display the authoritative faces', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let throwN = 0; throwN < 25; throwN++) {
      const n = 1 + (throwN % 6);
      const sim = simulateThrow(n, rnd);
      expect(sim.settled).toBe(true);
      for (let i = 0; i < n; i++) {
        const tr = sim.tracks[i]!;
        const o = (sim.frameCount - 1) * 7;
        expect(Math.abs(tr[o]!)).toBeLessThan(TRAY.w / 2);
        expect(Math.abs(tr[o + 2]!)).toBeLessThan(TRAY.d / 2);
        expect(tr[o + 1]!).toBeLessThan(DIE_SIZE * 0.6); // resting on the felt, never on another die: it would hide its face
        const desired = Math.floor(rnd() * 6);
        const shown = sim.finalQ[i]!.clone().multiply(correctionFor(sim.finalQ[i]!, desired));
        expect(upFace(shown)).toBe(desired);
        // the shown face is genuinely flat up (die resting on a face, not an edge)
        const up = new THREE.Vector3(0, 1, 0);
        const normals = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
        const n0 = new THREE.Vector3(...(normals[desired] as [number, number, number])).applyQuaternion(shown);
        expect(n0.dot(up)).toBeGreaterThan(0.9);
      }
    }
  });
});
