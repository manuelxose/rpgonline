// The heroes' blows on the two-legged creatures, read from the files the game loads.
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { CLIPS } from './clips';
import { ABILITIES, UNIT_DEFS } from '@aoth/game-core';
import { FOES, FoeMoves, foeClip, foeClips, SPELLS } from './foe-moves';
import { open, poser } from './figure-file';
import { bodyOf } from './refit';
import { stride } from './stride';

it('every creature in the table has its file, and every blow it may give is in the library', () => {
  for (const kind of Object.keys(FOES)) {
    expect(existsSync(new URL(`../../../../public/assets/models/characters/${kind}.glb`, import.meta.url)), kind).toBe(true);
    for (const clip of foeClips(kind)) {
      expect(CLIPS[clip], `${kind}: ${clip}`).toBeTruthy();
      if (['melee', 'heavy', 'critical'].some((a) => [0, 1, 2].some((nth) => foeClip(kind, a as 'melee', { nth }) === clip))) expect(CLIPS[clip]!.reach, `${kind} does not know how far ${clip} reaches`).toBeTruthy();
    }
  }
});
it('does not strike the same way twice running, and leaves what it lacks to its own clips', () => {
  expect(foeClip('hollow_guard', 'melee', { nth: 0 })).not.toBe(foeClip('hollow_guard', 'melee', { nth: 1 }));
  expect(foeClip('hollow_guard_captain', 'melee')).toBe(foeClip('hollow_guard', 'melee'));
  expect(foeClip('hollow_guard', 'death')).toBe('');
  expect(foeClip('barghest', 'melee')).toBe('');
});

it('whoever casts with two hands has a gesture for each of their spells, and no two of the same creature look alike', () => {
  for (const clip of Object.values(SPELLS)) expect(CLIPS[clip]?.hits?.length, clip).toBeTruthy();
  let casters = 0;
  for (const [id, unit] of Object.entries(UNIT_DEFS)) {
    const magic = [...new Set([...unit.abilities, unit.basic])].filter((a) => ABILITIES[a]?.style === 'magic' && ABILITIES[a]!.kind !== 'passive'); if (!(id in FOES) || !magic.length) continue;
    const clips = magic.map((ability) => foeClip(id, 'cast', { ability })); casters++;
    expect(clips.filter(Boolean).length, `${id}: ${magic}`).toBe(magic.length); expect(new Set(clips).size, `${id}: ${clips}`).toBe(magic.length);
  }
  expect(casters).toBeGreaterThan(15);
  expect(foeClip('seradyn', 'hit', { ability: 'void_lance' })).toBe(''); expect(foeClip('seradyn', 'melee')).toBe('');
});
it('the spells keep the limbs of every caster whole and their feet out of the floor', async () => {
  const lib = await open('hero-clips');
  for (const [kind, abilities] of Object.entries({ seradyn: ['void_lance', 'void_collapse', 'summon_acolytes'], merick: ['merick_flame', 'merick_rend'], chalice_priestess: ['blood_thread', 'blood_offering', 'crimson_invocation'], soot_automaton: ['furnace_vent'], vhar: ['molten_ladle', 'ceramic_rain'], brannoc: ['molten_pour', 'summon_hollow'], odrana: ['ash_hex', 'summon_hollow', 'bone_splinters'] })) {
    const figure = await open(kind), moves = new FoeMoves(kind, figure, lib, {}), own = bodyOf(figure.scene), size = figure.scene.getObjectByName('Pelvis')!.parent!.getWorldScale(new THREE.Vector3()).x;
    for (const ability of abilities) {
      const clip = moves.get(foeClip(kind, 'cast', { ability }), 'cast'), p = poser(figure.scene, clip);
      for (const k of [0, .25, .5, .75, .98]) {
        p.at(k * clip.duration);
        for (const [a, b] of [['ArmR', 'ForearmR'], ['ForearmL', 'HandL'], ['ThighL', 'ShinL'], ['ShinR', 'FootR']] as const) expect(p.pos(a).distanceTo(p.pos(b)) / size, `${kind} ${ability} ${a} at ${k}`).toBeCloseTo(own.off[b]!.length(), 2);
        for (const f of ['FootL', 'FootR']) expect(p.pos(f).y / size, `${kind} ${ability} ${f} at ${k}`).toBeGreaterThan(own.ankle - .04);
      }
      p.done();
    }
  }
}, 60000);

it('nobody swings a weapon they do not have', async () => {
  const lib = await open('hero-clips');
  for (const [kind, hands] of Object.entries(FOES)) if (hands !== 'claws' && hands !== 'own') expect(new FoeMoves(kind, await open(kind), lib, {}).long, `${kind} fights with ${hands}`).toBeGreaterThan(.1);
}, 30000);

describe.each(['hollow_guard', 'crypt_brute', 'drowned', 'veyr', 'varkhul', 'belthir', 'counterweight_warden', 'vhar'])('the shared blows on %s', (kind) => {
  let figure: GLTF, moves: FoeMoves;
  beforeAll(async () => { const [f, lib] = await Promise.all([open(kind), open('hero-clips')]); figure = f; moves = new FoeMoves(kind, f, lib, {}); });

  it('arrive where the board is told they do', () => {
    for (const nth of [0, 1]) {
      const name = foeClip(kind, 'melee', { nth }), p = poser(figure.scene, moves.get(name, 'melee')); p.at(CLIPS[name]!.hits![0]!);
      const grip = figure.scene.getObjectByName('WeaponR')!, scale = grip.getWorldScale(new THREE.Vector3()).x, point = grip.localToWorld(new THREE.Vector3(0, CLIPS[name]!.reach === 'weapon' ? moves.long : 0, 0)), tip = point.z;
      const hand = CLIPS[name]!.reach === 'hand' ? Math.max(tip, p.pos('WeaponL').z) + .07 * moves.size * scale : tip, lands = moves.arrival(name, 'melee')!;
      expect(lands, name).toBeCloseTo(hand, 1);
      // the step makes up what is missing, and takes back enough for the fist to stay out of the body it strikes
      const step = stride({ clip: name, t: CLIPS[name]!.hits![0]!, dur: CLIPS[name]!.dur, away: 1 }, lands)!; expect(lands + step, name).toBeGreaterThan(.84); expect(p.pos('WeaponR').z + step, name).toBeLessThan(.92);
      // and it comes down to the height of a hero, however tall the one who strikes
      expect(CLIPS[name]!.reach === 'hand' ? Math.min(point.y, p.pos('WeaponL').y) : point.y, `${name} lands at this height`).toBeLessThan(1.1);
      p.done();
    }
  });
  it('land on the hero and not beside them', () => {
    for (const [as, nth] of [['melee', 0], ['melee', 1], ['critical', 0]] as const) {
      const name = foeClip(kind, as, { nth }); if (CLIPS[name]!.reach !== 'weapon') continue;
      const p = poser(figure.scene, moves.get(name, as)); p.at(CLIPS[name]!.hits![0]!);
      expect(Math.abs(figure.scene.getObjectByName('WeaponR')!.localToWorld(new THREE.Vector3(0, moves.long, 0)).x), name).toBeLessThan(.12); p.done();
    }
  });
  it('keep its limbs whole and its feet out of the floor from the first frame to the last', () => {
    const own = bodyOf(figure.scene), size = figure.scene.getObjectByName('Pelvis')!.parent!.getWorldScale(new THREE.Vector3()).x;
    for (const as of ['melee', 'critical', 'knockback', 'block'] as const) {
      const name = foeClip(kind, as); if (!name) continue; // its own
      const clip = moves.get(name, as), p = poser(figure.scene, clip);
      for (const k of [0, .2, .4, .6, .8, .98]) {
        p.at(k * clip.duration);
        for (const [a, b] of [['ArmR', 'ForearmR'], ['ForearmR', 'HandR'], ['ThighL', 'ShinL'], ['ShinL', 'FootL']] as const) expect(p.pos(a).distanceTo(p.pos(b)) / size, `${as} ${a} at ${k}`).toBeCloseTo(own.off[b]!.length(), 2);
        for (const f of ['FootL', 'FootR']) expect(p.pos(f).y / size, `${as} ${f} at ${k}`).toBeGreaterThan(own.ankle - .03);
      }
      p.done();
    }
  });
  it('gives ground without sliding: the sole that carries stays where it was put', () => {
    const own = bodyOf(figure.scene), size = figure.scene.getObjectByName('Pelvis')!.parent!.getWorldScale(new THREE.Vector3()).x, ball = new THREE.Vector3(0, -own.ankle, .105 * own.leg / .8);
    for (const [as, nth] of [['melee', 0], ['melee', 1], ['critical', 0]] as const) {
      const name = foeClip(kind, as, { nth }), clip = moves.get(name, as), p = poser(figure.scene, clip), was: Record<string, THREE.Vector3> = {}; let slid = 0;
      for (let t = 0; t < clip.duration; t += 1 / 60) {
        p.at(t);
        const soles = ['FootL', 'FootR'].map((f) => [f, figure.scene.getObjectByName(f)!.localToWorld(ball.clone())] as const), [f, at] = soles[0]![1].y < soles[1]![1].y ? soles[0]! : soles[1]!;
        if (was[f]) slid += Math.hypot(at.x - was[f]!.x, at.z - was[f]!.z); for (const [k, v] of soles) was[k] = v;
      }
      p.done(); expect(slid / size, `${name} slides`).toBeLessThan(.2);
    }
  });
});
