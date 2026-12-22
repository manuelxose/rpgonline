import * as THREE from 'three';
import { expect, it } from 'vitest';
import { fitClip } from './hero-figure';

it('a shared clip keeps the limb lengths of the figure that plays it', () => {
  const v = (name: string, values: number[]) => new THREE.VectorKeyframeTrack(name, [0, 1], values);
  const clip = new THREE.AnimationClip('walk', 1, [
    v('Pelvis.position', [0, .6, 0, 0, .5, .1]), v('ShinR.position', [0, -.3, 0, 0, -.3, 0]), v('ShinR.scale', [1, 1, 1, 1, 1, 1]),
    v('Nock.position', [0, .1, 0, 0, .1, 0]), v('Arrow.scale', [0, 0, 0, 1, 1, 1]), new THREE.QuaternionKeyframeTrack('ShinR.quaternion', [0, 1], [0, 0, 0, 1, 0, 0, 0, 1]),
  ]);
  const own = fitClip(clip, [0, .6, 0], [0, .3, 0], .5);
  expect(own.tracks.map((t) => t.name)).toEqual(['Pelvis.position', 'Nock.position', 'Arrow.scale', 'ShinR.quaternion']);
  [0, .3, 0, 0, .25, .05].forEach((n, i) => expect(own.tracks[0]!.values[i]).toBeCloseTo(n));
});
