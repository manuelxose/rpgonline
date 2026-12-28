// Hands: shut round what they hold in the file, opened by the game when they hold nothing.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ROSTER } from '@aoth/game-core';
import { open } from './figure-file';
import { Fingers, openness } from './fingers';

const JOINTS = ['Fingers', 'Tips', 'Thumb'];
/** The skin of a hand round the haft its socket carries: how near it comes to the axis, and how many of 12 directions it covers. */
function grip(root: THREE.Object3D, side: 'R' | 'L') {
  root.updateMatrixWorld(true); const hand_ = root.getObjectByName('Hand' + side)!, at = root.getObjectByName('Weapon' + side)!.position, dirs = new Set<number>(), v = new THREE.Vector3(); let near = 9;
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const { position, skinIndex, skinWeight } = m.geometry.attributes as Record<string, THREE.BufferAttribute>, hand = m.skeleton.bones.map((b) => ['Hand', ...JOINTS].some((n) => b.name === n + side));
    for (let i = 0; i < position!.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (hand[skinIndex!.getComponent(i, k)]) w += skinWeight!.getComponent(i, k); if (w < .3) continue; // a long glove shares the hand with the forearm
      hand_.worldToLocal(m.localToWorld(m.getVertexPosition(i, v))).sub(at); const r = Math.hypot(v.x, v.y); if (Math.abs(v.z) > .03 || r > .075) continue; // the haft lies along the hand's own z
      near = Math.min(near, r); dirs.add(Math.floor((Math.atan2(v.y, v.x) / Math.PI + 1) * 6) % 12);
    }
  });
  return { near, round: dirs.size };
}

describe('fingers', () => {
  it.each(ROSTER.filter((h) => !['merick', 'splig'].includes(h)))('%s has hands that shut round the haft and open without it', async (h) => {
    const f = await open(h), r = grip(f.scene, 'R'), l = grip(f.scene, 'L');
    for (const s of 'RL') for (const j of JOINTS) expect(f.scene.getObjectByName(j + s), j + s).toBeTruthy();
    for (const g of [r, l]) { expect(g.near).toBeGreaterThan(.0165); expect(g.round).toBeGreaterThanOrEqual(5); } // room for a haft, with fingers round it
    const fingers = new Fingers(f.scene), tips = f.scene.getObjectByName('TipsR')!, way = () => { f.scene.updateMatrixWorld(true); return tips.getWorldQuaternion(new THREE.Quaternion()); }, shut = way();
    fingers.pose(0, { right: false, left: false, nocked: false }, 'idle_guard', 0); expect(way().angleTo(shut)).toBeGreaterThan(.8);
    fingers.pose(0, { right: true, left: false, nocked: false }, 'idle_guard', 0); expect(way().angleTo(shut)).toBeLessThan(.01);
  });
  it('gathers before the blow, spreads with it and comes back to rest', () => {
    const at = (t: number) => openness('bolt', t, [.8]); expect(at(.62)).toBeLessThan(at(0) - .2); expect(at(.86)).toBeGreaterThan(.95); expect(at(2)).toBeCloseTo(at(0), 5);
    expect(openness('stagger_guard', .3)).toBeGreaterThan(openness('idle_guard', .3)); expect(openness('drink', .3)).toBeLessThan(.2);
  });
});
