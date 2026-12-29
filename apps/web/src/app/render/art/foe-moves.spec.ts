// The heroes' blows on the two-legged creatures, read from the files the game loads.
import { existsSync } from 'node:fs';
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { beforeAll, describe, expect, it } from 'vitest';
import { CAST } from './cast-figure';
import { CLIPS } from './clips';
import { ABILITIES, UNIT_DEFS } from '@aoth/game-core';
import { FOES, FoeMoves, foeClip, foeClips, SPELLS } from './foe-moves';
import { open, poser } from './figure-file';
import { bodyOf } from './refit';
import { stride } from './stride';

/** The file a kind is drawn from, when it is not its own (cast-figure.ts, character.ts). */
const fileOf = (kind: string) => CAST[kind]?.file ?? (kind === 'goblin_cutter' ? 'goblin_archer' : kind);

it('every creature in the table has its file, and every blow it may give is in the library', () => {
  for (const kind of Object.keys(FOES)) {
    expect(existsSync(new URL(`../../../../public/assets/models/characters/${fileOf(kind)}.glb`, import.meta.url)), kind).toBe(true);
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
  expect(foeClip('merick', 'hit', { ability: 'merick_flame' })).toBe(''); expect(foeClip('merick', 'melee')).toBe('');
});
it('the spells keep the limbs of every caster whole and their feet out of the floor', async () => {
  const lib = await open('hero-clips');
  for (const [kind, abilities] of Object.entries({ seradyn: ['void_lance', 'void_collapse', 'summon_acolytes'], merick: ['merick_flame', 'merick_rend'], eliza: ['mist_lash'], chalice_priestess: ['blood_thread', 'blood_offering', 'crimson_invocation'], soot_automaton: ['furnace_vent'], vhar: ['molten_ladle', 'ceramic_rain'], brannoc: ['molten_pour', 'summon_hollow'], odrana: ['ash_hex', 'summon_hollow', 'bone_splinters'] })) {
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

it('no two of the great ones, nor of those who cast, fight alike', () => {
  const blows = (kind: string) => [...new Set((['heavy', 'critical'] as const).flatMap((a) => [0, 1].map((nth) => foeClip(kind, a, { nth }))))].sort().join(' ');
  for (const hands of ['axe', 'staff']) {
    const all = Object.entries(FOES).filter(([, h]) => h === hands).map(([kind]) => [blows(kind), kind] as const), seen = new Map<string, string>();
    for (const [b, kind] of all) { expect(b.split(' ').length, `${kind} knows two blows and how to end it`).toBe(3); expect(seen.get(b), `${kind} fights like ${seen.get(b)}: ${b}`).toBeUndefined(); seen.set(b, kind); }
  }
});

it('nobody who casts borrows a blow from another, nor how they end it; only what Seradyn sends ahead has some of hers and some of theirs', () => {
  const by = new Map<string, string>();
  for (const [kind, hands] of Object.entries(FOES)) if (hands === 'staff' && !/^seradyn_/.test(kind)) for (const b of [foeClip(kind, 'melee', { nth: 0 }), foeClip(kind, 'melee', { nth: 1 }), foeClip(kind, 'critical')]) { expect(by.get(b), `${kind}: ${b}`).toBeUndefined(); by.set(b, kind); }
});

it('nobody swings a weapon they do not have', async () => {
  const lib = await open('hero-clips');
  for (const [kind, hands] of Object.entries(FOES)) if (hands !== 'claws' && hands !== 'bow' && hands !== 'own') expect(new FoeMoves(kind, await open(fileOf(kind)), lib, {}).long, `${kind} fights with ${hands}`).toBeGreaterThan(.1);
}, 30000);

describe.each(['hollow_guard', 'crypt_brute', 'drowned', 'veyr', 'varkhul', 'belthir', 'counterweight_warden', 'vhar', 'brannoc', 'ilvar', 'chalice_warden', 'seradyn', 'morvane', 'ashen_cultist', 'vault_echo', 'goblin_cutter', 'edrec', 'black_salt_alchemist', 'soot_seer', 'ulvane', 'tide_oracle', 'lantern_mother', 'odrana', 'last_taper', 'ash_watch', 'blind_cartographer', 'obsidian_pilgrim', 'chalice_priestess'])('the shared blows on %s', (kind) => {
  let figure: GLTF, moves: FoeMoves;
  beforeAll(async () => { const [f, lib] = await Promise.all([open(fileOf(kind)), open('hero-clips')]); figure = f; moves = new FoeMoves(kind, f, lib, {}); });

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
  it('goes at whom it hits: what ground it gives, it gives while it raises the blow', () => {
    for (const nth of [0, 1]) {
      const name = foeClip(kind, 'melee', { nth }), { reach, hits, dur } = CLIPS[name]!, hit = hits![0]!; if (reach !== 'weapon') continue;
      const lands = moves.arrival(name, 'melee')!, p = poser(figure.scene, moves.get(name, 'melee')), hips = (t: number) => { p.at(t); return p.pos('Pelvis').z + stride({ clip: name, t, dur, away: 1 }, lands)!; };
      expect(hips(hit) - Math.min(...[.4, .5, .6, .7, .8].map((k) => hips(hit * k))), name).toBeGreaterThan(.08); p.done();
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

it('no two who carry a staff strike alike: cocked and at the blow, each has an outline of its own', async () => {
  const lib = await open('hero-clips'), casters = Object.keys(FOES).filter((k) => FOES[k] === 'staff' && !/^seradyn_/.test(k)); // the echo and the herald are her
  /** Where the hands are from the chest, where the staff points, how the trunk stands and turns, how low the hips are and how high a foot. */
  const outline = (name: string, dt: number) => {
    const p = poser(lib.scene, lib.animations.find((a) => a.name === name)!), way = (bone: string, x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyQuaternion(lib.scene.getObjectByName(bone)!.getWorldQuaternion(new THREE.Quaternion()));
    p.at(CLIPS[name]!.hits![0]! + dt); const chest = p.pos('Chest'), from = (b: string, k: number) => p.pos(b).sub(chest).multiplyScalar(k);
    const out = [from('HandR', 3.3), from('HandL', 2.5), way('WeaponR', 0, 1.2, 0), way('Chest', 0, 1.6, 0), way('Chest', 0, 0, .8)].flatMap((v) => v.toArray()).concat(p.pos('Pelvis').y / .12, Math.abs(p.pos('FootL').y - p.pos('FootR').y) / .35); p.done(); return out;
  };
  const all = casters.flatMap((kind) => [foeClip(kind, 'melee', { nth: 0 }), foeClip(kind, 'melee', { nth: 1 }), foeClip(kind, 'critical')].map((name) => ({ kind, name, cocked: outline(name, -.12), lands: outline(name, 0) })));
  const far = (a: number[], b: number[]) => Math.sqrt(a.reduce((n, x, i) => n + (x - b[i]!) ** 2, 0) / a.length), twins: string[] = [];
  for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) { const d = far(a.lands, b.lands) + far(a.cocked, b.cocked) / 2; if (d < .31) twins.push(`${a.kind} ${a.name} = ${b.kind} ${b.name} (${d.toFixed(2)})`); }
  expect(twins).toEqual([]);
});

describe.each(['goblin_archer', 'grave_archer', 'ossuary_archer'])('the bow of %s', (kind) => {
  let figure: GLTF, moves: FoeMoves; const at = (o: string) => figure.scene.getObjectByName(o)!.getWorldPosition(new THREE.Vector3()), size = (o: string) => figure.scene.getObjectByName(o)!.scale.x;
  beforeAll(async () => { const [f, lib] = await Promise.all([open(kind), open('hero-clips')]); figure = f; moves = new FoeMoves(kind, f, lib, {}); });
  const arrow = kind === 'ossuary_archer' ? 'WeaponR' : 'Arrow';

  it('is drawn by the hand, looses at the mark, and is a straight string again', () => {
    for (const nth of [0, 1, 2]) {
      const name = foeClip(kind, 'ranged', { nth }), hit = CLIPS[name]!.hits![0]!, p = poser(figure.scene, moves.get(name, 'ranged'));
      p.at(hit - .02); expect(at('Nock').distanceTo(at('WeaponR')), `${name}: the string is in the fingers`).toBeLessThan(.03); expect(size(arrow), `${name}: with an arrow on it`).toBeGreaterThan(.9);
      expect(at('Nock').distanceTo(at('WeaponL')), `${name} is fully drawn`).toBeGreaterThan(at('ArmR').distanceTo(at('HandR')) * .6);
      const bone = figure.scene.getObjectByName(arrow)!, flies = new THREE.Vector3(...(arrow === 'Arrow' ? [0, 0, 1] : [0, 1, 0]) as [number, number, number]).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
      expect(flies.dot(at('WeaponL').sub(at('Nock')).normalize()), `${name}: the arrow lies across the bow`).toBeGreaterThan(.97); expect(flies.z, `${name}: and points ahead`).toBeGreaterThan(.75);
      p.at(hit + .12); expect(size(arrow), `${name}: the arrow is gone`).toBeLessThan(.1); expect(figure.scene.getObjectByName('Nock')!.position.distanceTo(kind === 'goblin_archer' ? new THREE.Vector3(-.028, .064, 0) : new THREE.Vector3(0, 0, kind === 'ossuary_archer' ? -.176 : -.123)), name).toBeLessThan(.01);
      p.done();
    }
  });
  it('is no use at arm’s length: they stab with an arrow or hit with the bow', () => {
    const near = [0, 1].map((nth) => foeClip(kind, 'melee', { nth })); expect(near.sort()).toEqual(['arrow_stab', 'bow_club']);
    const p = poser(figure.scene, moves.get('arrow_stab', 'melee')); p.at(CLIPS['arrow_stab']!.hits![0]!); expect(at('WeaponR').z).toBeGreaterThan(.3); expect(size(kind === 'goblin_archer' ? 'Arrow' : 'WeaponR')).toBeGreaterThan(.9); p.done();
  });
});
