/**
 * Headless Rapier throw. Produces a recorded trajectory per die; the tray plays it back.
 * Physics only decides how dice tumble, never the result (see dice-orient.ts).
 */
import type Rapier from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

let RAPIER: typeof Rapier;
let ready: Promise<boolean> | null = null;
/** Four megabytes, so they stay out of the first download. False when they did not arrive: the next call asks again. */
export const initPhysics = () => (ready ??= import('@dimforge/rapier3d-compat').then(async (m) => { await (RAPIER = m.default).init(); return true; })
  .catch((e) => { console.warn('dice physics not loaded, dice are drawn flat', e); ready = null; return false; }));

export const TRAY = { w: 7.2, d: 4.6, wallH: 1.4 };
export const DIE_SIZE = 0.6;
const STEP = 1 / 60;
const MAX_FRAMES = 60 * 6;

export interface DiceSim {
  frameCount: number;
  /** per die, per frame: px py pz qx qy qz qw */
  tracks: Float32Array[];
  finalQ: THREE.Quaternion[];
  settled: boolean;
}

const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
/** Max |dot(face normal, up)|: 1 when a face lies flat. */
function flatness(b: Rapier.RigidBody): number {
  const r = b.rotation();
  _q.set(r.x, r.y, r.z, r.w);
  return Math.max(Math.abs(_v.set(1, 0, 0).applyQuaternion(_q).y), Math.abs(_v.set(0, 1, 0).applyQuaternion(_q).y), Math.abs(_v.set(0, 0, 1).applyQuaternion(_q).y));
}

/** A throw that does not settle in time is thrown again, unseen: only its recording is ever shown. */
export function simulateThrow(count: number, rnd: () => number = Math.random, tries = 5): DiceSim {
  const world = new RAPIER.World({ x: 0, y: -28, z: 0 });
  world.timestep = STEP;
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
  world.createCollider(RAPIER.ColliderDesc.cuboid(TRAY.w, 0.5, TRAY.d).setTranslation(0, -0.5, 0).setFriction(0.8).setRestitution(0.25), ground);
  const hw = TRAY.w / 2, hd = TRAY.d / 2, t = 0.25, h = TRAY.wallH * 4;
  for (const [x, z, sx, sz] of [[hw + t, 0, t, hd + t], [-hw - t, 0, t, hd + t], [0, hd + t, hw + t, t], [0, -hd - t, hw + t, t]] as const) {
    world.createCollider(RAPIER.ColliderDesc.cuboid(sx, h, sz).setTranslation(x, h, z).setFriction(0.3).setRestitution(0.4), ground);
  }
  const bodies: Rapier.RigidBody[] = [];
  const s = DIE_SIZE / 2;
  for (let i = 0; i < count; i++) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
    const desc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(-hw + 0.7 + (i % 3) * 0.75, 1.6 + Math.floor(i / 3) * 0.8 + rnd() * 0.4, -hd * 0.5 + (i % 2) * 0.9 + rnd() * 0.6)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinvel(7 + rnd() * 4, -2, (rnd() - 0.3) * 5)
      .setAngvel({ x: (rnd() - 0.5) * 30, y: (rnd() - 0.5) * 20, z: (rnd() - 0.5) * 30 })
      .setLinearDamping(0.15).setAngularDamping(0.4);
    const b = world.createRigidBody(desc);
    world.createCollider(RAPIER.ColliderDesc.roundCuboid(s * 0.9, s * 0.9, s * 0.9, s * 0.1).setFriction(0.6).setRestitution(0.3).setDensity(1.5), b);
    bodies.push(b);
  }
  const tracks = bodies.map(() => new Float32Array(MAX_FRAMES * 7));
  let frame = 0, still = 0, settled = false;
  for (; frame < MAX_FRAMES; frame++) {
    world.step();
    let moving = false;
    bodies.forEach((b, i) => {
      const p = b.translation(), r = b.rotation(), tr = tracks[i]!;
      tr.set([p.x, p.y, p.z, r.x, r.y, r.z, r.w], frame * 7);
      const v = b.linvel(), w = b.angvel();
      if (Math.hypot(v.x, v.y, v.z) > 0.05 || Math.hypot(w.x, w.y, w.z) > 0.08) moving = true;
    });
    still = moving ? 0 : still + 1;
    if (still > 10) {
      // A die resting cocked (on an edge or leaning on another) or on top of another, hiding its face, gets nudged, like re-rolling it.
      const cocked = bodies.filter((b) => flatness(b) < 0.97 || b.translation().y > DIE_SIZE * 0.6);
      if (!cocked.length) { settled = true; frame++; break; }
      for (const b of cocked) {
        b.applyImpulse({ x: (rnd() - 0.5) * 0.6, y: 1.2, z: (rnd() - 0.5) * 0.6 }, true);
        b.applyTorqueImpulse({ x: (rnd() - 0.5) * 0.15, y: 0, z: (rnd() - 0.5) * 0.15 }, true);
      }
      still = 0;
    }
  }
  const finalQ = tracks.map((tr) => {
    const o = (frame - 1) * 7;
    return new THREE.Quaternion(tr[o + 3], tr[o + 4], tr[o + 5], tr[o + 6]);
  });
  world.free();
  if (!settled && tries > 1) return simulateThrow(count, rnd, tries - 1);
  return { frameCount: frame, tracks, finalQ, settled };
}
