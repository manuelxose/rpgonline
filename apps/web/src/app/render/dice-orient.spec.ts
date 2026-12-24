import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CUBE_ROTATIONS, FACE_NORMALS, FACE_TOPS, correctionFor, relabelRotation, sideOf, upFace } from './dice-orient';
import { dieGeometry } from './dice-tray';
import { ALL_DICE, DICE, type DieId } from '@aoth/game-core';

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

  it('leaves the picture upright for the camera: never more than 45 degrees away', () => {
    for (let i = 0; i < 400; i++) {
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 0.37).multiply(CUBE_ROTATIONS[i % 24]!);
      const side = i % 6, top = FACE_TOPS[side]!.clone().applyQuaternion(q.clone().multiply(correctionFor(q, side)));
      expect(-top.z).toBeGreaterThan(Math.SQRT1_2 - 1e-6);
    }
  });

  it('knows where the top of each picture is on the painted dice', () => {
    const g = dieGeometry(), p = g.getAttribute('position'), uv = g.getAttribute('uv');
    for (const { start, count, materialIndex: side } of g.groups) {
      const up = new THREE.Vector3();
      for (let i = start; i < start + count; i++) up.addScaledVector(new THREE.Vector3().fromBufferAttribute(p, i), uv.getY(i) - 0.5);
      expect(up.normalize().dot(FACE_TOPS[side!]!)).toBeGreaterThan(0.99);
    }
  });

  it('every face of every die has a side of its own, and only the research dice move them', () => {
    for (const d of Object.keys(ALL_DICE) as DieId[]) {
      const sides = ALL_DICE[d].faces.map((_, i) => sideOf(d, i));
      expect([...sides].sort()).toEqual([0, 1, 2, 3, 4, 5]);
      sides.forEach((s, i) => expect(sideOf(d, s)).toBe(i)); // its own inverse: painted materials rely on it
      if (d in DICE) expect(sides).toEqual([0, 1, 2, 3, 4, 5]);
    }
  });
});
