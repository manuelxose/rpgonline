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

  it('whoever was modelled without feet gets boots, on the floor and a step long, and nobody else does', async () => {
    for (const kind of ['cultist', 'chalice_priestess', 'tide_oracle', 'seradyn', 'lantern_mother', 'last_taper', 'soot_seer', 'cold_crystal_monk', 'edrec', 'veyr', 'ulvane', 'urn_bearer']) {
      const { scene } = await open(kind); fitLegs(scene, kind === 'cultist' ? 'ashen_cultist' : kind); const pair = scene.getObjectByName('Boots') as THREE.SkinnedMesh | undefined; expect(!!pair, kind).toBe(!['edrec', 'veyr', 'ulvane', 'urn_bearer'].includes(kind)); if (!pair) continue;
      scene.updateMatrixWorld(true); const p = new THREE.Vector3(), hip = place(scene, 'Pelvis').y;
      for (const s of ['L', 'R']) {
        const foot = place(scene, 'Foot' + s), sole = new THREE.Box3(); for (let i = 0; i < pair.geometry.attributes['position']!.count; i++) { pair.localToWorld(pair.getVertexPosition(i, p)); if (p.x * foot.x > 0 && p.y < foot.y) sole.expandByPoint(p); }
        expect(Math.abs(sole.min.y), `${kind}: on the floor`).toBeLessThan(.02 * hip); expect((sole.max.z - sole.min.z) / hip, `${kind}: as long as a foot`).toBeGreaterThan(.24); expect((sole.max.z - sole.min.z) / hip, kind).toBeLessThan(.4); expect(sole.max.z - foot.z, `${kind}: it points ahead`).toBeGreaterThan((foot.z - sole.min.z) * 1.5);
      }
      fitLegs(scene, kind); expect(skins(scene).filter((m) => m.name === 'Boots'), `${kind}, asked twice`).toHaveLength(1);
    }
  }, 30000);

  it('a petticoat stays under its gown, and a robe with no legs in it hangs from the hips', async () => {
    const all = (root: THREE.Object3D, counts: number[] = []) => { root.updateMatrixWorld(true); return skins(root).filter((m) => !m.userData['limb']).flatMap((m, k) => Array.from({ length: counts[k] ??= m.geometry.attributes['position']!.count }, (_, i) => m.localToWorld(m.getVertexPosition(i, new THREE.Vector3())))); }, wide = (p: THREE.Vector3) => Math.hypot(p.x, p.z);
    for (const kind of ['last_taper', 'soot_seer', 'lantern_mother']) {
      // where cloth is cut finer the new vertices come after the old ones
      const { scene } = await open(kind), had: number[] = [], was = all(scene, had); fitLegs(scene, kind); const now = all(scene, had), moved = now.map((p, i) => [was[i]!, p] as const).filter(([a, b]) => a.distanceTo(b) > .01), edge = moved.filter(([a]) => a.y > .38);
      expect(edge.length, kind).toBeGreaterThan(80); for (const [a, b] of moved) { expect(wide(b), kind).toBeLessThan(wide(a)); expect(Math.abs(a.y - b.y), kind).toBeLessThan(.001); }
    }
    const cult = (await open('cultist')).scene, faces = (root: THREE.Object3D) => { root.updateMatrixWorld(true); let area = 0, long = 0, n = 0; const [a, b, c] = [0, 1, 2].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3], hip = root.getObjectByName('Pelvis')!.getWorldPosition(new THREE.Vector3()).y;
      for (const m of skins(root).filter((x) => !x.userData['limb'])) { const idx = m.geometry.index!; for (let t = 0; t < idx.count; t += 3) { [a, b, c].forEach((v, k) => m.localToWorld(m.getVertexPosition(idx.getX(t + k), v))); area += new THREE.Triangle(a, b, c).getArea(); n++; if (Math.max(a.y, b.y, c.y) < hip * .9) long = Math.max(long, a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)); } } return { area, long, n, hip }; };
    const before = faces(cult); fitLegs(cult, 'ashen_cultist'); const after = faces(cult);
    expect(before.long, 'a robe of large triangles').toBeGreaterThan(before.hip * .2); expect(after.long, 'none too large to bend over a knee').toBeLessThan(before.hip * .16); expect(Math.abs(after.area / before.area - 1), 'the same robe').toBeLessThan(.02); expect(after.n, 'still the lightest figure there is').toBeLessThan(40000);
    for (const m of skins(cult)) { const names = m.skeleton.bones.map((b) => b.name), { skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>; for (let i = 0; i < skinIndex!.count; i++) { const by = [0, 1, 2, 3].filter((k) => skinWeight!.getComponent(i, k) > .02).map((k) => names[skinIndex!.getComponent(i, k)]!); expect(by.includes('Skirt') && by.some((b) => /^Shin/.test(b))).toBe(false); } }
  });
});
