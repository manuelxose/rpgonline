import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it, vi } from 'vitest';
import { Character } from './character';
import { DUR } from './miniatures';

vi.mock('./textures', async (load) => Object.fromEntries(Object.keys(await load<object>()).map((k) => [k, () => new THREE.Texture()]))); // painted on a canvas

const DIR = new URL('../../../../public/assets/models/characters/', import.meta.url);

/** The shipped file without its pictures, which Node cannot open. */
async function open(file: string): Promise<GLTF> {
  const raw = readFileSync(new URL(file + '.glb', DIR)), size = raw.readUInt32LE(12), doc = JSON.parse(raw.toString('utf8', 20, 20 + size));
  for (const k of ['images', 'textures', 'samplers']) delete doc[k];
  doc.materials = doc.materials.map((m: { name: string }) => ({ name: m.name }));
  for (const k of ['extensionsUsed', 'extensionsRequired']) doc[k] = doc[k]?.filter((e: string) => e !== 'EXT_texture_webp');
  let json = JSON.stringify(doc); json += ' '.repeat(-Buffer.byteLength(json) & 3);
  const head = Buffer.alloc(20), text = Buffer.from(json), rest = raw.subarray(20 + size);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16);
  const all = new Uint8Array(Buffer.concat([head, text, rest]));
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(all.buffer, '');
  gltf.scene.traverse((o) => { if (o instanceof THREE.Mesh) (o.material as THREE.MeshStandardMaterial).map = new THREE.Texture(); }); // textured figures follow their real speed
  return gltf;
}

/** Poses the figure at a share of a clip and reads it. */
function poser(gltf: GLTF) {
  const mixer = new THREE.AnimationMixer(gltf.scene), bone = (n: string) => gltf.scene.getObjectByName(n)!;
  return {
    at(clip: string, share: number) {
      const c = gltf.animations.find((a) => a.name === clip)!;
      mixer.stopAllAction(); mixer.clipAction(c).reset().play(); mixer.setTime(c.duration * share * .99999); gltf.scene.updateMatrixWorld(true);
    },
    pos: (n: string) => bone(n).getWorldPosition(new THREE.Vector3()), bone,
  };
}
/** Share of the clip at which `read` is greatest. */
function peak(p: ReturnType<typeof poser>, clip: string, read: () => number) {
  let best = -Infinity, when = 0;
  for (let i = 0; i <= 100; i++) { p.at(clip, i / 100); const v = read(); if (v > best) { best = v; when = i / 100; } }
  return when;
}
const near = (share: number, contact: number, by = .06) => expect(Math.abs(share - contact), `${share} against ${contact}`).toBeLessThanOrEqual(by);

describe.each(['barghest', 'barghest-captain', 'goblin_archer'])('%s', (file) => {
  it('has every clip the board plays, at its length, and the bones it looks for', async () => {
    const g = await open(file), clips = new Map(g.animations.map((c) => [c.name, c.duration]));
    for (const n of ['idle', 'walk', 'run', file === 'goblin_archer' ? 'loot' : 'stalk']) expect(clips.has(n), n).toBe(true);
    for (const [n, [dur]] of Object.entries(DUR)) if (n !== 'toss') expect(clips.get(n), n).toBeCloseTo(dur, 1);
    for (const b of ['WeaponL', 'WeaponR', 'Head', 'Chest']) expect(g.scene.getObjectByName(b), b).toBeTruthy();
  });

  it('keeps its feet on the ground at the pace written in the file', async () => {
    const g = await open(file), p = poser(g), beast = file !== 'goblin_archer';
    for (const gait of ['walk', 'run'] as const) {
      const c = g.animations.find((a) => a.name === gait)!, pace = c.userData['pace'] as number, n = 60, dt = c.duration / n;
      expect(pace).toBeGreaterThan(0);
      for (const foot of beast ? ['PawL', 'PawR', 'ToesL', 'ToesR'] : ['ToesL', 'ToesR']) {
        const track = Array.from({ length: n }, (_, i) => { p.at(gait, i / n); return p.pos(foot); }), low = Math.min(...track.map((v) => v.y));
        const slides = track.slice(1).flatMap((v, i) => (Math.max(v.y, track[i]!.y) < low + .004 ? [Math.abs((v.z - track[i]!.z) / dt + pace)] : []));
        expect(slides.length, `${gait} ${foot}`).toBeGreaterThan(3);
        slides.sort((a, b) => a - b);
        expect(slides[slides.length >> 1]! / pace, `${gait} ${foot}`).toBeLessThan(.12);
      }
    }
  });
});

it('the barghest bites, pounces and howls on the beat of the board', async () => {
  const p = poser(await open('barghest'));
  near(peak(p, 'melee', () => p.pos('WeaponR').z), DUR.melee[1]);
  near(peak(p, 'critical', () => p.pos('WeaponR').z), DUR.critical[1]);
  p.at('heavy', DUR.heavy[1] - .12); expect(p.pos('PawL').y).toBeGreaterThan(.12); // still in the air
  p.at('heavy', DUR.heavy[1] + .01); expect(p.pos('PawL').y).toBeLessThan(.08);
  near(peak(p, 'cast', () => p.pos('WeaponR').y), DUR.cast[1], .2);
  p.at('death', 1); const side = new THREE.Vector3(0, 1, 0).transformDirection(p.bone('Chest').matrixWorld);
  expect(Math.abs(side.y)).toBeLessThan(.35); // on its side
  for (const b of ['Head', 'PawL', 'PawR', 'ToesL', 'ToesR']) expect(p.pos(b).y, b).toBeLessThan(.45);
});

it('the archer draws an arrow from its quiver, holds the string and lets it go at the contact', async () => {
  const p = poser(await open('goblin_archer')), hold = DUR.ranged[1], arrow = () => p.bone('Arrow').scale.x;
  p.at('ranged', .05); expect(arrow()).toBeLessThan(.01);
  p.at('ranged', .5); expect(arrow()).toBeCloseTo(1);
  p.at('ranged', .335); expect(p.pos('Nock').distanceTo(p.pos('WeaponR')), 'the hand reaches the string before it pulls').toBeLessThan(.045);
  p.at('ranged', .5);
  const drawn = p.pos('Nock');
  expect(drawn.distanceTo(p.pos('WeaponR'))).toBeLessThan(.03);
  expect(drawn.distanceTo(p.pos('Arrow'))).toBeLessThan(.03);
  const pull = drawn.distanceTo(p.pos('WeaponL'));
  p.at('ranged', hold + .04); expect(arrow()).toBeLessThan(.01);
  expect(p.pos('Nock').distanceTo(p.pos('WeaponL'))).toBeLessThan(pull * .5);
});

it('holds the stance a keeper shows, embers and all, until it goes back to its guard', async () => {
  const g = await open('vhar'), c = new Character(g, 'vhar', () => undefined), mini = new THREE.Group().add(c.root);
  const run = () => { for (let t = 0; t < 2; t += 1 / 60) c.update(1 / 60, 'idle'); return (c as unknown as { state: string }).state; };
  const embers = () => { let n = 0; mini.traverse((o) => { if (o instanceof THREE.SkinnedMesh) n = (o.material as THREE.MeshStandardMaterial).emissiveIntensity; }); return n; };
  expect(run()).toBe('idle'); const rest = embers();
  for (const is of ['channel', 'overheat']) { c.setTemper(is); expect(run()).toBe(is); expect(embers()).toBeGreaterThan(rest); }
  c.setTemper('exposed'); expect(run()).toBe('exposed'); expect(embers()).toBeLessThan(rest);
  c.setTemper('guard'); expect(run()).toBe('idle');
  c.setTemper('overheat'); c.markDead(); run(); expect(embers()).toBe(0);
});

it('loots instead of idling until told to stop, and runs when the board hurries it', async () => {
  const g = await open('goblin_archer'), c = new Character(g, 'goblin_archer', () => undefined), mini = new THREE.Group().add(c.root);
  const playing = () => g.animations.filter((a) => (c as unknown as { actions: Map<string, THREE.AnimationAction> }).actions.get(a.name)!.getEffectiveWeight() > .5 && (c as unknown as { current: THREE.AnimationAction }).current.getClip() === a).map((a) => a.name)[0];
  const run = (state: 'idle' | 'walk', speed = 0, seconds = .5) => { for (let t = 0; t < seconds; t += 1 / 60) { mini.position.z += speed / 60; c.update(1 / 60, state); } return playing(); };
  expect(run('idle')).toBe('idle');
  c.setMood('loot'); expect(run('idle')).toBe('loot');
  expect(run('walk', .8)).toBe('walk');
  expect(run('walk', 3.5)).toBe('run');
  expect(run('idle')).toBe('loot');
  c.setMood(null); expect(run('idle')).toBe('idle');
});
