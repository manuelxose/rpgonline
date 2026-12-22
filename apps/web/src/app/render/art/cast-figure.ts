/**
 * The realistic people of the Hollow (art/scripts/robed_figure.py): anatomical bodies in draped cloth on the heroes' skeleton. They
 * play the heroes' clips under the names every enemy uses, and what they carry is grown here from living wood: the cultist's
 * ember staff, and Morvane's scythe, crown and hair of roots.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { CLIPS } from './clips';
import type { OneShotAnim } from './contracts';
import { fitClip } from './hero-figure';
import { V, barkMaterial, merged, rng, rootTube, rootUniforms, sapMaterial } from './roots';

type Deeds = Record<Exclude<OneShotAnim, 'toss'> | 'idle' | 'walk' | 'run', string>;
const robed = (stance: string, deeds: Partial<Deeds>): Deeds => ({
  idle: `idle_${stance}`, walk: `walk_${stance}`, run: `run_${stance}`, hit: `hit_${stance}`, block: `block_${stance}`, dodge: `dodge_${stance}`, stagger: `stagger_${stance}`, knockback: `knockback_${stance}`,
  melee: 'lash', heavy: 'lash', critical: 'bolt_sweep', ranged: 'bolt', cast: 'conjure', heal: 'invoke', roar: 'omen', phase: 'nova', entrance: 'omen', victory: 'omen', select: 'point',
  interact: 'push', door: 'push', chest: 'search', lever: 'lever', potion: 'drink', death: 'down', revive: 'rise', ...deeds,
});
/** Kinds drawn by this file: their GLB and which of the shared clips each gesture is. */
export const CAST: Record<string, { file: string; deeds: Deeds }> = {
  ashen_cultist: { file: 'cultist', deeds: robed('staff', {}) },
  morvane: { file: 'morvane', deeds: robed('hammer', { melee: 'judge', heavy: 'smash', critical: 'judge', ranged: 'invoke', cast: 'invoke', phase: 'invoke' }) },
};

/** Stretches a clip so that its moment of contact falls at `share` of its length, where the board expects this gesture's impact. */
export function retime(source: THREE.AnimationClip, hit: number, share: number): THREE.AnimationClip {
  const clip = source.clone(); // its tracks are shared with every other gesture and figure
  const d = clip.duration, at = share * d;
  for (const t of clip.tracks) for (let i = 0; i < t.times.length; i++) { const x = t.times[i]!; t.times[i] = x < hit ? (x * at) / hit : at + ((x - hit) * (d - at)) / (d - hit); }
  return clip;
}

/** The figure with its share of the heroes' clips, renamed and timed; `timing` is length and moment of impact of each gesture. */
export function castAsset(kind: string, figure: GLTF, library: GLTF, timing: Partial<Record<string, [number, number]>>): GLTF {
  const measure = (g: GLTF) => { g.scene.updateMatrixWorld(true); const hip = g.scene.getObjectByName('Pelvis')!; return { hip: hip.position.toArray(), leg: hip.getWorldPosition(new THREE.Vector3()).y - g.scene.getObjectByName('FootR')!.getWorldPosition(new THREE.Vector3()).y }; };
  const from = measure(library), to = measure(figure), own = new Map(library.animations.map((c) => [c.name, c]));
  figure.animations = Object.entries(CAST[kind]!.deeds).map(([name, source]) => {
    const c = own.get(source); if (!c) throw Error(`No clip ${source}`);
    const clip = fitClip(c, from.hip, to.hip, to.leg / from.leg), hit = CLIPS[source]?.hits?.[0], share = timing[name]?.[1];
    clip.name = name;
    return hit && share ? retime(clip, hit, share) : clip;
  });
  return figure;
}

const EMBER = 0xff6a22, SAP = 0x35e6b0;
const lit = (hex: number, power: number) => new THREE.MeshStandardMaterial({ color: 0x120805, emissive: hex, emissiveIntensity: power, roughness: 0.6 });

/** Hangs on the skeleton what `kind` carries; returns what must be let go of with the figure. */
export function dressCast(kind: string, root: THREE.Object3D): { dispose(): void }[] {
  const trash: { dispose(): void }[] = [], r = rng(kind.length * 31);
  const hang = (bone: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; trash.push(geo, mat); root.getObjectByName(bone)!.add(m); return m;
  };
  const tube = (pts: THREE.Vector3[], r0: number, r1: number, sides = 7, density = 16) => rootTube(pts, { r0, r1, seed: Math.floor(r() * 9999) + 1, sides, density, ridge: 0.24 });
  const wood = () => barkMaterial({ tint: 0xc8b8a4 });
  if (kind === 'ashen_cultist') {
    const staff = [tube([V(0.01, -0.62, 0), V(-0.012, -0.2, 0.008), V(0.01, 0.2, -0.006), V(0, 0.62, 0)], 0.017, 0.021, 7, 20)];
    for (let i = 0; i < 5; i++) { const a = i * 1.257, p = (d: number, y: number, t = 0) => V(Math.cos(a + t) * d, y, Math.sin(a + t) * d); staff.push(tube([p(0.008, 0.56), p(0.04, 0.63, 0.3), p(0.062, 0.71, 0.7), p(0.04, 0.79, 1.1), p(0.012 + r() * 0.02, 0.86, 1.5)], 0.012, 0.004, 5, 30)); }
    hang('WeaponR', merged(staff), wood());
    const coal = new THREE.IcosahedronGeometry(0.036, 3), p = coal.getAttribute('position');
    for (let i = 0; i < p.count; i++) { const k = 0.82 + 0.3 * Math.abs(Math.sin(p.getX(i) * 90) * Math.cos(p.getY(i) * 70 + p.getZ(i) * 60)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    coal.computeVertexNormals();
    hang('WeaponR', coal.translate(0, 0.71, 0), lit(EMBER, 2.4));
    const eyes = merged([-1, 1].map((s) => new THREE.SphereGeometry(0.0075, 8, 6).scale(1.5, 0.75, 0.6).translate(s * 0.0265, 0.079, 0.069)));
    hang('Head', eyes, lit(EMBER, 3)).castShadow = false; // embers behind the mask
    return trash;
  }
  // Morvane. The scythe: a root with two grips and a long blade that sweeps toward +X, the edge of the swing
  const haft = [tube([V(0.03, -0.72, 0), V(-0.02, -0.35, 0.01), V(0.014, 0.05, 0), V(-0.016, 0.5, -0.01), V(0.02, 0.86, 0), V(0.075, 0.94, 0)], 0.021, 0.017, 8, 20)];
  for (let i = 0; i < 3; i++) haft.push(tube([V(0.012, 0.6 + i * 0.04, 0.014), V(-0.03, 0.72, 0.026 - i * 0.02), V(0.024, 0.84, -0.022 + i * 0.016), V(0.06 + i * 0.03, 0.92 + i * 0.012, 0.01)], 0.009, 0.004, 5, 26));
  hang('WeaponR', merged(haft), wood());
  const N = 26, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, a = 1.52 - t * 1.5, x = 0.03 + Math.cos(a) * 0.66 * (0.98 + 0.02 * t), y = 0.3 + Math.sin(a) * 0.66 - t * 0.03, w = 0.1 * Math.pow(1 - t, 0.55) + 0.002, nx = -Math.cos(a), ny = -Math.sin(a), nick = 0.006 * Math.max(0, Math.sin(i * 7.3)), thick = 0.0085 * (1 - t * 0.75);
    pos.push(x, y, thick, x, y, -thick, x + nx * w * 0.45, y + ny * w * 0.45, thick * 0.75, x + nx * w * 0.45, y + ny * w * 0.45, -thick * 0.75, x + nx * (w - nick), y + ny * (w - nick), 0);
    if (i < N) { const b = i * 5, c = b + 5; idx.push(b, c, b + 2, b + 2, c, c + 2, b + 2, c + 2, b + 4, b + 4, c + 2, c + 4, b + 1, b + 3, c + 1, b + 3, c + 3, c + 1, b + 3, b + 4, c + 3, b + 4, c + 4, c + 3, b, b + 1, c, b + 1, c + 1, c); }
  }
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); blade.setIndex(idx);
  const flat = blade.toNonIndexed(); blade.dispose(); flat.computeVertexNormals();
  hang('WeaponR', flat, new THREE.MeshStandardMaterial({ color: 0x8d9296, metalness: 0.85, roughness: 0.34, side: THREE.DoubleSide }));
  // the crown: roots that wind round the brow and rise like antlers; the hair: rootlets that fall down her back
  const crown: THREE.BufferGeometry[] = [], hair: THREE.BufferGeometry[] = [], sap: THREE.BufferGeometry[] = [], C = V(0, 0.088, 0.012), brow = (a: number, d: number, y: number) => V(C.x + Math.sin(a) * d, C.y + y, C.z + Math.cos(a) * d * 1.18);
  for (let k = 0; k < 4; k++) crown.push(tube(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * 6.283 + k; return brow(a, 0.083 + 0.006 * Math.sin(a * 3 + k * 2), 0.03 + 0.012 * Math.sin(a * 2.5 + k * 1.7) - 0.022 * Math.cos(a)); }), 0.0095, 0.0075, 6, 34));
  for (let k = 0; k < 11; k++) {
    const a = -2.5 + (k / 10) * 5, side = Math.sin(a), tall = (0.15 + 0.17 * Math.pow(Math.abs(side), 0.7) + r() * 0.05) * (Math.cos(a) < -0.5 ? 0.75 : 1), out = 0.05 + 0.1 * Math.abs(side), tip = brow(a, 0.08 + out, 0.05 + tall), mid = brow(a + 0.12, 0.09 + out * 0.85, 0.05 + tall * 0.45);
    crown.push(tube([brow(a - 0.35, 0.082, 0.035), brow(a, 0.09, 0.055), mid, tip], 0.0125, 0.003, 6, 30));
    if (k % 2) crown.push(tube([mid.clone(), brow(a + 0.3, 0.12 + out, 0.06 + tall * 0.62), brow(a + 0.36, 0.13 + out, 0.06 + tall * 0.9)], 0.007, 0.002, 5, 30));
    if (k % 3 === 1) sap.push(tube([brow(a, 0.096, 0.05), mid.clone().multiplyScalar(1.012), tip.clone().lerp(mid, 0.3)], 0.0042, 0.002, 5, 26));
  }
  for (let k = 0; k < 104; k++) { // from the brow back over the skull, and down in waves to the shoulders and the back
    const a = 0.55 + (k / 103) * (6.283 - 1.1), back = Math.max(0, -Math.cos(a)), d = 0.07 + r() * 0.016, len = 0.16 + 0.26 * back + r() * 0.16, turn = (r() - 0.5) * 0.35, w = r() * 6.28, wave = (t: number) => Math.sin(w + t * 9) * (0.02 + 0.09 * t) + turn * t;
    const fall = [0, 0.3, 0.6, 1].map((t) => brow(a + wave(t), d + 0.02 + 0.012 * Math.sin(w * 2 + t * 7) + (0.012 + 0.034 * back) * Math.min(1, t * 2), -0.03 - len * t));
    hair.push(tube([brow(a + (r() - 0.5) * 0.5, 0.012 + r() * 0.03, 0.102), brow(a, d * 0.72, 0.082), brow(a, d + 0.013, 0.036), ...fall], 0.0078 + r() * 0.003, 0.0016, 5, 20));
  }
  hang('Head', merged(crown), wood()); hang('Head', merged(hair), barkMaterial({ tint: 0xa8937c }));
  const live = rootUniforms(SAP); live.glow.value.multiplyScalar(0.9);
  hang('Head', merged(sap), sapMaterial(live)).onBeforeRender = () => { live.time.value = performance.now() / 1000; };
  return trash;
}
