import * as THREE from 'three';

/** How far each hinge turns to open a hand that art/scripts/hero_hands.py left closed round a haft, in radians. */
const OPEN = [['Fingers', -.9], ['Tips', -1.5], ['Thumb', .38]] as const, HINGE = new THREE.Vector3(0, 0, 1);
/** Gestures in which the free hand has hold of something. */
const HOLDS = new Set(['drink', 'lever', 'toss', 'search', 'mend', 'taunt', 'taunt_axe', 'cheer', 'point']);
const REELS = /^(stagger|knockback|down|dodge)/, EASY = .42;
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Hold {
  /** Something in that hand. */
  right: boolean; left: boolean;
  /** An arrow on the string. */
  nocked: boolean;
}

/** How open an empty hand is at this moment of a clip: it gathers before the blow or the spell and spreads with it. */
export function openness(clip: string, t: number, hits: readonly number[] = []): number {
  if (HOLDS.has(clip)) return .1;
  if (REELS.test(clip)) return .55 + .4 * smooth(0, .12, t) * (1 - smooth(.45, .9, t));
  let o = EASY;
  for (const h of hits) { const near = smooth(h - .42, h - .16, t) * (1 - smooth(h + .45, h + .85, t)); if (near > 0) o += ((t < h ? smooth(h - .07, h + .03, t) : 1) - o) * near; }
  return o;
}

/** The fingers of a hero: shut on what they hold, at ease or spread when they hold nothing. */
export class Fingers {
  private hands: { side: 'R' | 'L'; sign: number; bones: (THREE.Object3D | undefined)[]; palm: THREE.Object3D | undefined; open: number }[];
  private loosed = 0; private had = false; private at = new THREE.Vector3();
  constructor(root: THREE.Object3D) {
    this.hands = (['R', 'L'] as const).map((side) => ({ side, sign: side === 'R' ? 1 : -1, bones: OPEN.map(([b]) => root.getObjectByName(b + side)), palm: root.getObjectByName('Weapon' + side), open: 0 }));
  }

  /** After the skeleton moved. `dt` 0 sets the hands at once. */
  pose(dt: number, hold: Hold, clip: string, t: number, hits?: readonly number[]) {
    if (this.had && !hold.nocked) this.loosed = .4;
    this.had = hold.nocked; this.loosed = Math.max(0, this.loosed - dt);
    for (const h of this.hands) {
      if (!h.bones[0]) continue;
      const held = h.side === 'R' ? hold.right : hold.left || (hold.right && this.onHaft());
      const want = held ? 0 : h.side === 'R' && hold.nocked ? .16 : h.side === 'R' && this.loosed ? .9 : openness(clip, t, hits);
      h.open += (want - h.open) * (dt > 0 ? 1 - Math.exp(-dt * (want < h.open ? 16 : 22)) : 1);
      h.bones.forEach((b, i) => b?.quaternion.setFromAxisAngle(HINGE, h.sign * OPEN[i]![1] * h.open));
    }
  }

  /** The left palm lies on the haft of what the right hand carries. */
  private onHaft(): boolean {
    const [r, l] = [this.hands[0]!.palm, this.hands[1]!.palm]; if (!r || !l) return false;
    r.updateWorldMatrix(true, false); l.updateWorldMatrix(true, false);
    const p = r.worldToLocal(this.at.setFromMatrixPosition(l.matrixWorld)); return Math.hypot(p.x, p.z) < .035 && Math.abs(p.y) < .6;
  }
}
