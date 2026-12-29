// The shared library on the body of each hero, read from the files the game loads: soles on the slab, hands on the haft, limbs of their own length.
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIPS } from './clips';
import { open, poser } from './figure-file';
import { ClipSet, bodyOf } from './refit';

describe.each(['kael', 'nilo', 'torvald', 'eldric'])('the shared clips on %s', (hero) => {
  let figure: GLTF, clips: ClipSet;
  beforeAll(async () => { const [f, lib] = await Promise.all([open(hero), open('hero-clips')]); figure = f; clips = new ClipSet(new Map(lib.animations.map((c) => [c.name, c])), bodyOf(lib.scene), bodyOf(f.scene)); });

  it('keeps every limb as long as this figure has it', () => {
    const own = bodyOf(figure.scene), p = poser(figure.scene, clips.get('execute')!);
    for (const t of [0, .5, CLIPS['execute']!.hits![0]!, 1.2]) {
      p.at(t);
      for (const [a, b] of [['ArmR', 'ForearmR'], ['ForearmR', 'HandR'], ['ThighL', 'ShinL'], ['ShinL', 'FootL']] as const) expect(p.pos(a).distanceTo(p.pos(b)), `${a} at ${t}`).toBeCloseTo(own.off[b]!.length(), 3);
    }
    p.done();
  });
  it('stands on the slab, and the foot that carries does not slide', () => {
    const own = bodyOf(figure.scene), p = poser(figure.scene, clips.get('idle_guard')!); let was: THREE.Vector3 | undefined;
    for (let t = 0; t < 6; t += .25) { p.at(t); const f = p.pos('FootL'); expect(Math.abs(f.y - own.ankle)).toBeLessThan(.012); if (was) expect(Math.hypot(f.x - was.x, f.z - was.z)).toBeLessThan(.004); was = f; }
    p.done();
  });
  it.each(['cleave', 'smash', 'thrust'])('holds the haft with both hands through %s', (name) => {
    const p = poser(figure.scene, clips.get(name)!), hit = CLIPS[name]!.hits![0]!;
    for (const t of [0, hit - .1, hit, hit + .1]) {
      p.at(t);
      const r = p.pos('WeaponR'), l = p.pos('WeaponL').sub(r), haft = new THREE.Vector3(0, 1, 0).applyQuaternion(figure.scene.getObjectByName('WeaponR')!.getWorldQuaternion(new THREE.Quaternion()));
      expect(l.addScaledVector(haft, -l.dot(haft)).length(), `${name} at ${t.toFixed(2)}`).toBeLessThan(.045);
    }
    p.done();
  });
});

/** What lands with a weapon leaves its trail; a shield, a shoulder, a bare hand or a bow stave does not. */
const BLADES = /^(?!bash|ram|rake|pound|rend|bow_club|vitriol|ember|grasp|libation|ward|overboard|yoke|blowout|lullaby|flask|angelus|headlong|drown|penance|codex|snuff)/;
it('an attack gathers, lands and recovers: no blow opens at full speed or stops where it lands', () => {
  for (const [name, c] of Object.entries(CLIPS)) if (c.reach && c.hits) { const hit = Math.min(...c.hits); expect(hit, name).toBeGreaterThan(.25); expect(c.dur - Math.max(...c.hits), name).toBeGreaterThan(.4); if (BLADES.test(name)) expect(c.swing, name).toBeTruthy(); }
});
