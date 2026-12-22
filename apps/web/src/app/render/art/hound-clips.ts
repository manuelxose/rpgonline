import * as THREE from 'three';

/**
 * The barghest's own rig on all fours: movement for the Ash Hounds. The model is untouched; every pose is solved so that
 * paws given on the ground stay there. Lengths and heights are in the rig's units, angles in degrees.
 */
interface Pose {
  /** Pelvis: height, forward offset, pitch (90 = spine level). */
  y: number; z: number; pitch: number;
  /** Bend of the back between hips and shoulders, and of the neck: positive curls down. */
  back?: number; head?: number; turn?: number; roll?: number; mane?: number;
  /** Paws: forward offset from the figure's centre and height. */
  hands: [[number, number], [number, number]]; feet: [[number, number], [number, number]];
}

const D = THREE.MathUtils.DEG2RAD, REACH = 1.36;
const dir = (v: THREE.Vector3) => Math.atan2(v.z, -v.y);

/** Angles of a two-bone limb from `root` to `goal` in the side plane; `bend` +1 puts the joint forward, -1 back. */
function limb(rootZ: number, rootY: number, goal: [number, number], l1: number, l2: number, bend: number) {
  const dz = goal[0] - rootZ, dy = goal[1] - rootY, d = THREE.MathUtils.clamp(Math.hypot(dz, dy), Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.004);
  const line = Math.atan2(dz, -dy), upper = line + bend * Math.acos(THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  const jz = rootZ + Math.sin(upper) * l1, jy = rootY - Math.cos(upper) * l1;
  return [upper, Math.atan2(rootZ + Math.sin(line) * d - jz, -(rootY - Math.cos(line) * d - jy))] as const;
}

export function houndClips(scene: THREE.Object3D): THREE.AnimationClip[] {
  const at = (n: string) => scene.getObjectByName(n)!.position;
  const rest = { pelvis: at('Pelvis').clone(), spine: at('Spine').length() + at('Chest').length(), shoulder: at('ClavicleL').y + at('ArmL').y };
  const arm = at('ForearmL'), fore = at('HandL'), thigh = at('ShinL'), shin = at('FootL');
  const side = (v: THREE.Vector3) => Math.hypot(v.y, v.z);

  /** Rotations about X (and a little Y/Z on the trunk) of every bone that moves. */
  const solve = (p: Pose) => {
    const q = new Map<string, THREE.Quaternion>(), e = (x: number, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    const pel = p.pitch * D, back = (p.back ?? 0) * D, chest = pel + back;
    q.set('Pelvis', e(pel, 0, (p.roll ?? 0) * D)); q.set('Spine', e(back / 2)); q.set('Chest', e(back / 2, (p.turn ?? 0) * D * 0.4));
    // the head looks ahead whatever the back does
    const look = (p.head ?? 0) * D - chest;
    q.set('Neck', e(look * 0.45, (p.turn ?? 0) * D * 0.3)); q.set('Head', e(look * 0.55, (p.turn ?? 0) * D * 0.4));
    q.set('Hair', e((p.mane ?? 0) * D)); q.set('Cape', e((p.mane ?? 0) * 0.6 * D));
    const sz = p.z + Math.sin(pel) * rest.spine * 0.35 + Math.sin(chest) * (rest.spine * 0.65 + rest.shoulder), sy = p.y + Math.cos(pel) * rest.spine * 0.35 + Math.cos(chest) * (rest.spine * 0.65 + rest.shoulder);
    (['L', 'R'] as const).forEach((s, i) => {
      const h = p.hands[i]!, [a1, a2] = limb(sz, sy, [h[0] - 0.02, h[1] + 0.1], side(arm), side(fore), -1), w1 = dir(arm) - a1, w2 = dir(fore) - a2;
      q.set('Arm' + s, e(w1 - chest, 0, (s === 'L' ? -1 : 1) * 0.2)); q.set('Forearm' + s, e(w2 - w1, 0, (s === 'L' ? 1 : -1) * 0.1)); q.set('Hand' + s, e(-w2 - (h[1] > 0.02 ? 0.2 : 1.05), 0, 0));
      for (let f = 0; f < 5; f++) q.set(`Finger${f}${s}`, e(h[1] > 0.02 ? 0.35 : -0.35));
      const f = p.feet[i]!, heel = f[1] > 0.02 ? 1.0 : 0.6, [b1, b2] = limb(p.z, p.y, [f[0] - 0.07, f[1] + 0.2], side(thigh), side(shin), 1), v1 = dir(thigh) - b1, v2 = dir(shin) - b2;
      q.set('Thigh' + s, e(v1 - pel)); q.set('Shin' + s, e(v2 - v1)); q.set('Foot' + s, e(heel - v2)); q.set('Toes' + s, e(-heel * 0.9));
    });
    return q;
  };
  const clip = (name: string, seconds: number, keys: [number, Pose][]) => {
    const times = keys.map(([t]) => t * seconds), solved = keys.map(([, p]) => solve(p)), tracks: THREE.KeyframeTrack[] = [];
    for (const bone of solved[0]!.keys()) tracks.push(new THREE.QuaternionKeyframeTrack(bone + '.quaternion', times, solved.flatMap((q) => q.get(bone)!.toArray())));
    tracks.push(new THREE.VectorKeyframeTrack('Pelvis.position', times, keys.flatMap(([, p]) => [rest.pelvis.x, p.y, p.z]), THREE.InterpolateSmooth));
    return new THREE.AnimationClip(name, seconds, tracks);
  };

  const stand: Pose = { y: 0.55, z: -0.26, pitch: 74, back: 6, head: 8, hands: [[0.2, 0], [0.12, 0]], feet: [[-0.3, 0], [-0.18, 0]] };
  const breathe: Pose = { ...stand, y: 0.535, back: 10, head: 15, turn: 13, mane: 4 };
  const sniff: Pose = { ...stand, y: 0.545, back: 14, head: 26, turn: -16 };
  const crouch: Pose = { ...stand, y: 0.4, z: -0.36, pitch: 82, back: -4, head: -4, mane: -10, hands: [[0.16, 0], [0.1, 0]] };
  const flight: Pose = { y: 0.72, z: 0.16, pitch: 58, back: -8, head: -14, mane: 18, hands: [[0.78, 0.62], [0.72, 0.52]], feet: [[-0.42, 0.18], [-0.36, 0.1]] };
  const bite: Pose = { y: 0.6, z: 0.26, pitch: 66, back: 14, head: 34, turn: 12, mane: 24, hands: [[0.74, 0.3], [0.68, 0.22]], feet: [[-0.1, 0], [0.04, 0]] };
  const shaken: Pose = { ...bite, head: 22, turn: -22, y: 0.56, z: 0.18 };

  // rotary gallop: hind paws drive, fore paws reach, all four gathered under the body in between
  const gallop = (name: string, seconds: number) => {
    const N = 12, paw = (ph: number, mid: number): [number, number] => {
      const k = ((ph % 1) + 1) % 1; // 0–0.42 on the ground travelling back, the rest carried forward
      return k < 0.42 ? [mid + 0.3 - (k / 0.42) * 0.6, 0] : [mid - 0.3 + ((k - 0.42) / 0.58) * 0.6, Math.sin(((k - 0.42) / 0.58) * Math.PI) * 0.2];
    };
    return clip(name, seconds, Array.from({ length: N + 1 }, (_, i) => {
      const t = i / N, w = Math.PI * 2 * t, reach = Math.sin(w);
      return [t, { y: 0.54 + 0.055 * Math.sin(w * 2 + 0.6), z: -0.24 + 0.03 * reach, pitch: 74 - 8 * Math.cos(w), back: 4 + 15 * Math.cos(w + 0.5), head: 2 + 6 * Math.sin(w), mane: 14 + 10 * Math.cos(w * 2), hands: [paw(t + 0.5, 0.2), paw(t + 0.4, 0.2)], feet: [paw(t, -0.22), paw(t + 0.1, -0.22)] }] as [number, Pose];
    }));
  };
  const strike = (name: string, seconds: number, beat: number, wind = 0.6) => clip(name, seconds, [[0, stand], [beat * wind, crouch], [beat * 0.86, flight], [beat, bite], [beat + (1 - beat) * 0.22, shaken], [beat + (1 - beat) * 0.55, { ...crouch, z: -0.1, head: 6 }], [1, stand]]);
  const recoil = (name: string, seconds: number, beat: number, depth: number) => clip(name, seconds, [[0, stand],
    [beat, { ...stand, y: 0.55 - depth * 0.5, z: -0.26 - depth, pitch: 66, back: 22, head: 40, turn: 30 * depth / 0.12, roll: 10, mane: -18, hands: [[0.12, 0], [0.02, 0.06]] }], [beat + 0.25, { ...crouch, turn: -8, head: 10 }], [1, stand]]);
  const sit: Pose = { y: 0.36, z: -0.26, pitch: 38, back: -14, head: -52, mane: 10, hands: [[0.14, 0], [0.06, 0]], feet: [[-0.06, 0], [0.02, 0]] };
  const howl = (name: string, seconds: number) => clip(name, seconds, [[0, stand], [0.22, { ...sit, head: 24 }], [0.45, sit], [0.72, { ...sit, head: -60, turn: 9 }], [1, stand]]);
  const down: Pose = { y: 0.2, z: -0.2, pitch: 88, back: 6, head: 74, turn: 26, roll: 62, mane: 6, hands: [[0.42, 0.03], [0.34, 0.2]], feet: [[-0.5, 0.03], [-0.42, 0.18]] };
  const buckle: Pose = { ...stand, y: 0.34, pitch: 88, back: 18, head: 52, turn: -20, hands: [[0.3, 0], [0.22, 0]] };
  return [
    clip('idle', 3.4, [[0, stand], [0.3, breathe], [0.55, stand], [0.78, sniff], [1, stand]]),
    gallop('walk', REACH / 1.1), gallop('run', REACH / 2.1), // Character paces each by the figure's real speed
    strike('melee', 0.85, 0.42), strike('critical', 0.96, 0.48), strike('heavy', 1.12, 0.55), strike('ranged', 1, 0.6), strike('cast', 1, 0.55),
    recoil('hit', 0.45, 0.14, 0.08), recoil('stagger', 0.66, 0.16, 0.13), recoil('knockback', 0.8, 0.22, 0.2),
    clip('dodge', 0.55, [[0, stand], [0.24, { ...crouch, z: -0.5, roll: -12, turn: -20 }], [1, stand]]), clip('block', 0.6, [[0, stand], [0.25, { ...crouch, head: 26, turn: 14 }], [1, stand]]),
    howl('roar', 1.5), howl('entrance', 1.6), howl('phase', 1.45), howl('victory', 1.4), howl('heal', 0.9),
    clip('select', 0.45, [[0, stand], [0.4, breathe], [1, stand]]),
    clip('death', 1.2, [[0, stand], [0.12, { ...stand, head: 34, back: 20, z: -0.32 }], [0.34, buckle], [0.62, { ...down, roll: 40, y: 0.24 }], [0.8, down], [1, down]]),
    clip('revive', 1, [[0, down], [0.5, buckle], [1, stand]]),
  ];
}
