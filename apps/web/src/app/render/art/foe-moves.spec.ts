// The heroes' blows on the two-legged creatures, read from the files the game loads.
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIPS } from './clips';
import { FOES, FoeMoves, foeClip, foeClips } from './foe-moves';
import { open, poser } from './figure-file';
import { bodyOf } from './refit';

it('every creature in the table has its file, and every blow it may give is in the library', () => {
  for (const [kind, hands] of Object.entries(FOES)) {
    expect(existsSync(new URL(`../../../../public/assets/models/characters/${kind}.glb`, import.meta.url)), kind).toBe(true);
    for (const clip of foeClips(hands)) expect(CLIPS[clip], `${kind}: ${clip}`).toBeTruthy();
  }
});
it('does not strike the same way twice running, and leaves what it lacks to its own clips', () => {
  expect(foeClip('hollow_guard', 'melee', { nth: 0 })).not.toBe(foeClip('hollow_guard', 'melee', { nth: 1 }));
  expect(foeClip('hollow_guard_captain', 'melee')).toBe(foeClip('hollow_guard', 'melee'));
  expect(foeClip('hollow_guard', 'death')).toBe('');
  expect(foeClip('barghest', 'melee')).toBe('');
});

describe.each(['hollow_guard', 'crypt_brute', 'drowned', 'veyr', 'varkhul', 'belthir'])('the shared blows on %s', (kind) => {
  let figure: GLTF, moves: FoeMoves;
  beforeAll(async () => { const [f, lib] = await Promise.all([open(kind), open('hero-clips')]); figure = f; moves = new FoeMoves(kind, f, lib, {}); });

  it('keep its limbs whole and its feet out of the floor from the first frame to the last', () => {
    const own = bodyOf(figure.scene), size = figure.scene.getObjectByName('Pelvis')!.parent!.getWorldScale(new THREE.Vector3()).x;
    for (const as of ['melee', 'critical', 'knockback', 'block'] as const) {
      const clip = moves.get(foeClip(kind, as), as), p = poser(figure.scene, clip);
      for (const k of [0, .2, .4, .6, .8, .98]) {
        p.at(k * clip.duration);
        for (const [a, b] of [['ArmR', 'ForearmR'], ['ForearmR', 'HandR'], ['ThighL', 'ShinL'], ['ShinL', 'FootL']] as const) expect(p.pos(a).distanceTo(p.pos(b)) / size, `${as} ${a} at ${k}`).toBeCloseTo(own.off[b]!.length(), 2);
        for (const f of ['FootL', 'FootR']) expect(p.pos(f).y / size, `${as} ${f} at ${k}`).toBeGreaterThan(own.ankle - .03);
      }
      p.done();
    }
  });
});
