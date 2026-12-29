// Lanterns, bells and wide sleeves, on the figures the game loads: they hang, they swing, and nobody else has any.
import * as THREE from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { expect, it, vi } from 'vitest';
import { CAST } from './cast-figure';
import { Dangle } from './dangle';
import { open } from './figure-file';

vi.setConfig({ testTimeout: 30_000 });
async function stage(kind: string) {
  const figure = await open(CAST[kind]?.file ?? kind), root = clone(figure.scene); root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = new THREE.MeshStandardMaterial(); });
  const cell = new THREE.Group().add(root); return { cell, root, dangle: new Dangle(root, kind) };
}

it.each(['ash_watch', 'lantern_mother', 'ulvane'])('what %s carries on a hook hangs down, swings when the staff is flung, and never goes over the hand', async (kind) => {
  const { root, dangle } = await stage(kind), hang = dangle.hangs[2]!, staff = root.getObjectByName('WeaponR')!; expect(dangle.found!.ring).toBe(true);
  let marked = 0; root.traverse((o) => { const at = (o as THREE.Mesh).geometry?.getAttribute('hungAt'); if (at) for (let i = 0; i < at.count; i++) if (at.getW(i) > 1.5) { marked++; expect(at.getY(i), 'all of it is under its ring').toBeLessThanOrEqual(0); expect(Math.hypot(at.getX(i), at.getY(i), at.getZ(i))).toBeLessThan(.45); } }); expect(marked).toBeGreaterThan(300);
  staff.rotation.set(Math.PI / 2, 0, 0); for (let i = 0; i < 240; i++) dangle.step(1 / 60); expect(hang.dir.y, 'the staff lies flat, and it still hangs').toBeLessThan(-.99);
  let far = 1; for (let i = 0; i < 40; i++) { staff.rotation.x -= .06; dangle.step(1 / 60); far = Math.min(far, -hang.dir.y); expect(hang.dir.y).toBeLessThan(-.15); expect(hang.dir.length()).toBeCloseTo(1, 4); } expect(far, 'it lags behind a blow').toBeLessThan(.97);
  for (let i = 0; i < 300; i++) dangle.step(1 / 60); expect(hang.dir.y).toBeLessThan(-.99);
  dangle.step(1 / 60, true); expect(hang.dir.toArray(), 'reduced motion: it does not swing').toEqual([0, -1, 0]);
});
it.each(['seradyn', 'lantern_mother', 'last_taper', 'eldric', 'ashen_cultist'])('the wide sleeves of %s hang on both arms, and both know how far down the hand is', async (kind) => {
  const { dangle, root } = await stage(kind); expect(dangle.found!.arms).toEqual([true, true]);
  root.getObjectByName('ForearmL')!.rotation.x = -Math.PI / 2; dangle.step(1 / 60); const go = (dangle as unknown as { go: THREE.Vector4[] }).go[0]!; expect(Math.hypot(go.x, go.y), 'on an arm held out').toBeGreaterThan(.8); expect(go.w).toBeGreaterThan(.1);
});
it('leaves alone those with nothing to hang', async () => { for (const kind of ['vhar', 'torvald', 'veyr', 'goblin_archer']) expect((await stage(kind)).dangle.found, kind).toBeNull(); });
