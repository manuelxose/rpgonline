/**
 * Dice face orientation. The server decides every result; the client only animates.
 * A physics throw ends on an arbitrary face, so we pick one of the 24 cube symmetries R
 * (a body-local rotation that leaves the cube's shape unchanged) that maps the desired face
 * onto the face that physically landed up. Rendering every frame as q(t) * R keeps the motion
 * physically identical while the settled die shows the authoritative face.
 *
 * Side of the cube <-> local normal follows THREE.BoxGeometry material groups: 0:+X 1:-X 2:+Y 3:-Y 4:+Z 5:-Z.
 */
import * as THREE from 'three';
import { DICE, type DieId } from '@aoth/game-core';

/** Face index -> side on the research dice: the `original_provisional_layout` of art/scripts/dice.py (docs/dados). Its own inverse. */
const LAYOUT = [0, 2, 1, 3, 4, 5];
/** The side of the cube that shows a face, and also the face a side shows. On the dice of ASHES they are the same number. */
export const sideOf = (die: DieId, face: number): number => (die in DICE ? face : LAYOUT[face]!);

export const FACE_NORMALS: readonly THREE.Vector3[] = [
  new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
];

const UP = new THREE.Vector3(0, 1, 0);

/** Index of the face pointing most upwards for a body orientation. */
export function upFace(q: THREE.Quaternion): number {
  let best = 0, bestY = -Infinity;
  const v = new THREE.Vector3();
  FACE_NORMALS.forEach((n, i) => {
    const y = v.copy(n).applyQuaternion(q).dot(UP);
    if (y > bestY) { bestY = y; best = i; }
  });
  return best;
}

/** The 24 proper rotations of a cube, built by closing {90° about X, 90° about Y} under composition. */
export const CUBE_ROTATIONS: readonly THREE.Quaternion[] = (() => {
  const gens = [
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
  ];
  const key = (q: THREE.Quaternion) => {
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q).elements;
    return m.map((x) => Math.round(x)).join(',');
  };
  const out = new Map<string, THREE.Quaternion>([[key(new THREE.Quaternion()), new THREE.Quaternion()]]);
  const queue = [new THREE.Quaternion()];
  while (queue.length) {
    const q = queue.shift()!;
    for (const g of gens) {
      const n = q.clone().multiply(g).normalize();
      const k = key(n);
      if (!out.has(k)) { out.set(k, n); queue.push(n); }
    }
  }
  return [...out.values()];
})();

/** Body-local symmetry R such that R * normal(desired) == normal(landed). */
export function relabelRotation(landed: number, desired: number): THREE.Quaternion {
  const target = FACE_NORMALS[landed]!;
  const v = new THREE.Vector3();
  for (const r of CUBE_ROTATIONS) {
    if (v.copy(FACE_NORMALS[desired]!).applyQuaternion(r).distanceTo(target) < 1e-6) return r.clone();
  }
  throw new Error(`no cube rotation maps face ${desired} to ${landed}`);
}

/** Where the top of the picture points on each side (v of BoxGeometry's UVs). */
export const FACE_TOPS: readonly THREE.Vector3[] = [
  new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0),
];

/**
 * Correction for a final physics orientation so that side `desired` ends facing up. Four rotations do it: the one that
 * leaves the picture the most upright for a camera looking along -Z, so that no numeral is read upside down.
 */
export function correctionFor(finalQ: THREE.Quaternion, desired: number): THREE.Quaternion {
  const landed = FACE_NORMALS[upFace(finalQ)]!, v = new THREE.Vector3();
  let best: THREE.Quaternion | null = null, least = Infinity;
  for (const r of CUBE_ROTATIONS) {
    if (v.copy(FACE_NORMALS[desired]!).applyQuaternion(r).distanceTo(landed) > 1e-6) continue;
    const z = v.copy(FACE_TOPS[desired]!).applyQuaternion(r).applyQuaternion(finalQ).z;
    if (z < least) { least = z; best = r; }
  }
  return best!.clone();
}
