import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { describe, expect, it, vi } from 'vitest';
import { MAPS, tokensOf, getMap } from '@aoth/game-core';
import { HABIT_GAIT, RUN_SPEED, WALK_SPEED, WOUNDED, folk, settle } from './saradyn-folk';

vi.mock('./set-pieces', () => ({ gltfLoader: () => null })); // no GPU here

/** The shipped file without its pictures, which Node cannot open. */
async function open(name: string) {
  const raw = readFileSync(new URL(`../../../../public/assets/models/characters/${name}.glb`, import.meta.url)), size = raw.readUInt32LE(12), doc = JSON.parse(raw.toString('utf8', 20, 20 + size));
  for (const k of ['images', 'textures', 'samplers']) delete doc[k];
  doc.materials = doc.materials.map((m: { name: string }) => ({ name: m.name }));
  for (const k of ['extensionsUsed', 'extensionsRequired']) doc[k] = doc[k]?.filter((e: string) => e !== 'KHR_texture_basisu');
  let json = JSON.stringify(doc); json += ' '.repeat(-Buffer.byteLength(json) & 3);
  const head = Buffer.alloc(20), text = Buffer.from(json), rest = raw.subarray(20 + size);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12); head.write('JSON', 16);
  const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(new Uint8Array(Buffer.concat([head, text, rest])).buffer, '');
  let triangles = 0; gltf.scene.traverse((o) => { if (o instanceof THREE.Mesh) triangles += o.geometry.index!.count / 3; });
  return Object.assign(gltf, { triangles, bytes: raw.length });
}
const run = (f: ReturnType<typeof folk>, s: number) => { for (let t = 0; t < s; t += 1 / 30) f.update(1 / 30); };

const settled = () => new Promise((r) => setTimeout(r));

describe('the people of Saradyn', () => {
  it('bring every clip they are asked for, within budget', async () => {
    const a = await open('acolyte');
    expect(a.animations.map((c) => c.name)).toEqual(expect.arrayContaining(['idle', 'walk', 'run', 'afraid', 'help', 'help_end', 'hand_over', 'interact']));
    for (const b of ['Pelvis', 'Chest', 'Head', 'HandR', 'WeaponR', 'WeaponL', 'FootR', 'Nock', 'Arrow', 'Lantern']) expect(a.scene.getObjectByName(b), b).toBeTruthy();
    expect(a.triangles).toBeLessThanOrEqual(18000); expect(a.bytes).toBeLessThan(1.8e6);
    for (const n of WOUNDED) {
      const w = await open(n);
      expect(w.animations.map((c) => c.name).sort(), n).toEqual(n.endsWith('_a') ? ['aid', 'recover', 'rest', 'rest_b'] : ['aid', 'recover', 'rest']);
      expect(w.triangles, n).toBeLessThanOrEqual(12000); expect(w.bytes, n).toBeLessThan(1.2e6);
    }
  });

  const habits = Object.keys(MAPS).flatMap((id) => { const t = tokensOf(getMap(id)); return t ? [t.figure, ...Object.values(t.shown).map((w) => w.figure)] : []; });
  it.each([...new Set(habits)])('%s: the hood is up until it is lowered, and then stays down', async (name) => {
    const g = await open(name), f = folk(g, 'idle'), size = (bone: string) => f.root.getObjectByName(bone)!.scale.x;
    expect(g.animations.map((c) => c.name)).toEqual(expect.arrayContaining(['idle', 'walk', 'run', 'afraid', 'hand_over', 'unveil', ...(name.endsWith('helena') ? ['cast'] : [])]));
    expect(g.triangles).toBeLessThanOrEqual(name === 'saradyn_monk' ? 36000 : 54000); expect(g.bytes).toBeLessThan(2e6);
    run(f, 1); expect([size('Capuz'), size('Caida')]).toEqual([1, 1e-3]);
    void f.play('unveil'); run(f, 0.4); expect(size('Capuz')).toBe(1);
    run(f, 3); expect([size('Capuz'), size('Caida')]).toEqual([1e-3, 1]); f.dispose();
  });

  it.each([['acolyte', 'walk', WALK_SPEED], ['acolyte', 'run', RUN_SPEED], ['saradyn_monk', 'walk', HABIT_GAIT.walk], ['saradyn_monk', 'run', HABIT_GAIT.run]] as const)('%s, %s: the foot on the ground goes back as fast as the figure goes forward', async (who, name, speed) => {
    const { scene, animations } = await open(who), clip = animations.find((c) => c.name === name)!, mixer = new THREE.AnimationMixer(scene), n = 120;
    mixer.clipAction(clip).play();
    for (const side of 'RL') {
      const at = Array.from({ length: n }, (_, i) => { mixer.setTime((clip.duration * i) / n); scene.updateMatrixWorld(true); return scene.getObjectByName('Toes' + side)!.getWorldPosition(new THREE.Vector3()); });
      const floor = Math.min(...at.map((p) => p.y)), down = at.map((p, i) => ({ p, v: ((at[(i + 1) % n]!.z - p.z) * n) / clip.duration })).filter(({ p }, i) => p.y < floor + 0.006 && at[(i + 1) % n]!.y < floor + 0.006);
      expect(down.length, 'time on the ground').toBeGreaterThan(n * 0.2);
      expect(Math.abs(down.reduce((s, d) => s + d.v, 0) / down.length + speed), `Toes${side}`).toBeLessThan(speed * 0.04);
    }
  });

  it('sit on a slope: no edge of the figure hangs above the land, and it still faces where it was turned', () => {
    const land = (x: number, z: number) => 1 + 0.28 * (x - 28.5) - 0.05 * (z - 10.5), root = new THREE.Group(); // the steepest cell of the camp
    root.position.set(28.5, 1.05, 10.5); root.rotation.y = 0.9; settle(root, land); root.updateMatrixWorld(true);
    for (let i = 0; i < 12; i++) { const p = root.localToWorld(new THREE.Vector3(0.3 * Math.sin(i), 0, 0.3 * Math.cos(i))); expect(p.y - land(p.x, p.z)).toBeLessThan(0.015); }
    const ahead = root.localToWorld(new THREE.Vector3(0, 0, 1)).sub(root.position); expect(Math.atan2(ahead.x, ahead.z)).toBeCloseTo(0.9, 1);
  });

  it('chain their clips: kneels before tending, and every gesture ends in idle', async () => {
    const gltf = await open('acolyte'), f = folk(gltf, 'idle'), knee = () => f.root.getObjectByName('Pelvis')!.position.y, up = knee();
    await f.play('help'); run(f, 1.6); expect(knee()).toBeLessThan(up - 0.25);
    let done = false; void f.play('help_end').then(() => { done = true; });
    run(f, 1); await settled(); expect(done).toBe(false);
    run(f, 1); await settled(); expect(done).toBe(true); expect(knee()).toBeGreaterThan(up - 0.03);
    let cut = false; void f.play('afraid').then(() => { cut = true; }); await f.play('walk'); await settled(); expect(cut).toBe(true); // cut short: nobody is left waiting
    await expect(f.play('fly')).rejects.toThrow('fly'); f.dispose();
  });
});
