import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { open } from './figure-file';
import { fitLegs, LIMB } from './shanks';

const place = (o: THREE.Object3D, b: string) => o.getObjectByName(b)!.getWorldPosition(new THREE.Vector3());
const skins = (root: THREE.Object3D) => { const out: THREE.SkinnedMesh[] = []; root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) out.push(o); }); return out; };

describe('legs under a robe', () => {
  it('a boot follows the shin alone and is no wider than a leg where the cloth opens', async () => {
    for (const kind of ['edrec', 'black_salt_alchemist', 'veyr']) {
      const { scene } = await open(kind); fitLegs(scene, kind); scene.updateMatrixWorld(true); let seen = 0; const p = new THREE.Vector3(), near = new THREE.Vector3();
      for (const m of skins(scene)) {
        const limb = LIMB.get(m.geometry), names = m.skeleton.bones.map((b) => b.name), { skinIndex, skinWeight, position } = m.geometry.attributes as Record<string, THREE.BufferAttribute>; if (!limb?.includes(1)) continue;
        for (let i = 0; i < position!.count; i++) {
          if (!limb[i]) continue; const by = [0, 1, 2, 3].map((k) => [names[skinIndex!.getComponent(i, k)]!, skinWeight!.getComponent(i, k)] as const).filter(([, w]) => w > .02); if (!by.some(([b, w]) => /^Shin/.test(b) && w > .98)) continue;
          const s = by[0]![0].slice(-1), knee = place(scene, 'Shin' + s), foot = place(scene, 'Foot' + s); m.localToWorld(m.getVertexPosition(i, p)); const line = new THREE.Line3(foot, knee), h = line.closestPointToPointParameter(p, false); if (h < .45 || h > .85) continue;
          expect(line.closestPointToPoint(p, false, near).distanceTo(p) / place(scene, 'Pelvis').y, kind).toBeLessThan(.13); seen++;
        }
      }
      expect(seen, kind).toBeGreaterThan(100);
    }
  });

  it('whoever was modelled with nothing between the boots and the hips gets a pair', async () => {
    for (const kind of ['veyr', 'obsidian_pilgrim', 'odrana', 'edrec']) {
      const { scene } = await open(kind); fitLegs(scene, kind); const pair = scene.getObjectByName('Breeches') as THREE.SkinnedMesh | undefined; expect(!!pair, kind).toBe(kind !== 'edrec'); if (!pair) continue;
      scene.updateMatrixWorld(true); const box = new THREE.Box3(), p = new THREE.Vector3(); for (let i = 0; i < pair.geometry.attributes['position']!.count; i++) box.expandByPoint(pair.localToWorld(pair.getVertexPosition(i, p)));
      expect(Math.abs(box.max.y - place(scene, 'ThighL').y), kind).toBeLessThan(.08); expect(box.min.y, kind).toBeLessThan(place(scene, 'ShinL').y * .5);
      fitLegs(scene, kind); expect(skins(scene).filter((m) => m.name === 'Breeches'), `${kind}, asked twice`).toHaveLength(1);
    }
  });

  it('a petticoat stays under its gown, and a robe with no legs in it hangs from the hips', async () => {
    const all = (root: THREE.Object3D) => { root.updateMatrixWorld(true); return skins(root).flatMap((m) => Array.from({ length: m.geometry.attributes['position']!.count }, (_, i) => m.localToWorld(m.getVertexPosition(i, new THREE.Vector3())))); }, wide = (p: THREE.Vector3) => Math.hypot(p.x, p.z);
    for (const kind of ['last_taper', 'soot_seer', 'lantern_mother']) {
      const { scene } = await open(kind), was = all(scene); fitLegs(scene, kind); const now = all(scene), moved = now.map((p, i) => [was[i]!, p] as const).filter(([a, b]) => a.distanceTo(b) > .01), edge = moved.filter(([a]) => a.y > .38);
      expect(edge.length, kind).toBeGreaterThan(80); for (const [a, b] of moved) { expect(wide(b), kind).toBeLessThan(wide(a)); expect(Math.abs(a.y - b.y), kind).toBeLessThan(.001); }
    }
    const cult = (await open('cultist')).scene; fitLegs(cult, 'ashen_cultist');
    for (const m of skins(cult)) { const names = m.skeleton.bones.map((b) => b.name), { skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>; for (let i = 0; i < skinIndex!.count; i++) { const by = [0, 1, 2, 3].filter((k) => skinWeight!.getComponent(i, k) > .02).map((k) => names[skinIndex!.getComponent(i, k)]!); expect(by.includes('Skirt') && by.some((b) => /^Shin/.test(b))).toBe(false); } }
  });
});
