// Cloaks and the floor, on the figures and with the clips the game loads.
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { CLIPS } from './clips';
import { Drape } from './drape';
import { open, poser } from './figure-file';
import { FoeMoves } from './foe-moves';

it('a cloak trails on the floor in a deep lunge instead of sinking into it, and hangs as before once its wearer is up', async () => {
  const [f, lib] = await Promise.all([open('varkhul'), open('hero-clips')]), moves = new FoeMoves('varkhul', f, lib, {}), drape = new Drape(f.scene), hem = f.scene.getObjectByName('Hem')!;
  let mesh!: THREE.SkinnedMesh; f.scene.traverse((o) => { if (o instanceof THREE.SkinnedMesh) mesh ??= o; });
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes as Record<string, THREE.BufferAttribute>, j = mesh.skeleton.bones.indexOf(hem as THREE.Bone), cloth: number[] = [];
  for (let i = 0; i < position!.count; i++) for (let k = 0; k < 4; k++) if (skinIndex!.getComponent(i, k) === j && skinWeight!.getComponent(i, k) > .9) cloth.push(i);
  const lowest = () => { f.scene.updateMatrixWorld(true); return Math.min(...cloth.map((i) => mesh.localToWorld(mesh.getVertexPosition(i, new THREE.Vector3())).y)); };
  const p = poser(f.scene, moves.get('execute', 'critical')), deep = CLIPS['execute']!.hits![0]! + .2;
  p.at(deep); const sunk = lowest(); drape.settle(0); expect(sunk).toBeLessThan(-.1); expect(lowest()).toBeGreaterThan(-.03);
  const once = hem.quaternion.clone(); p.at(deep); drape.settle(0); expect(hem.quaternion.angleTo(once)).toBeLessThan(.01); // a held pose does not fold it further every frame
  p.at(0); const hung = hem.quaternion.clone(); drape.settle(-1); expect(hem.quaternion.equals(hung)).toBe(true);
  p.done();
});
