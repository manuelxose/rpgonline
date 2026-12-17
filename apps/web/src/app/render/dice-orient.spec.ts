import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CUBE_ROTATIONS, FACE_NORMALS, correctionFor, relabelRotation, upFace } from './dice-orient';
import { DICE, type DieType } from '@aoth/game-core';

describe('dice face orientation', () => {
  it('has exactly the 24 cube rotations', () => {
    expect(CUBE_ROTATIONS.length).toBe(24);
  });

  it('identity orientation shows +Y (face 2) up', () => {
    expect(upFace(new THREE.Quaternion())).toBe(2);
  });

  it('every face can be relabelled onto every landed face', () => {
    for (let landed = 0; landed < 6; landed++) {
      for (let desired = 0; desired < 6; desired++) {
        const r = relabelRotation(landed, desired);
        const n = FACE_NORMALS[desired]!.clone().applyQuaternion(r);
        expect(n.distanceTo(FACE_NORMALS[landed]!)).toBeLessThan(1e-6);
      }
    }
  });

  it('random settled orientations always display the server-decided face', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 2000; i++) {
      // a resting die: one of 24 face-aligned poses, plus a random spin about world Y and small tilt
      const base = CUBE_ROTATIONS[Math.floor(rnd() * 24)]!;
      const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.2, 0, (rnd() - 0.5) * 0.2));
      const finalQ = tilt.multiply(spin).multiply(base);
      const desired = Math.floor(rnd() * 6);
      const shown = finalQ.clone().multiply(correctionFor(finalQ, desired));
      expect(upFace(shown)).toBe(desired);
    }
  });

  it('every die type face index maps to a defined face (6 faces each)', () => {
    for (const t of Object.keys(DICE) as DieType[]) expect(DICE[t].faces.length).toBe(6);
  });
});
