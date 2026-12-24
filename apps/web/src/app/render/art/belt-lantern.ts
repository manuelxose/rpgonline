import * as THREE from 'three';
import { lanternGeometry, torchFlame } from './gorge';

const V = new THREE.Vector3();
let cage: THREE.BufferGeometry | undefined, iron: THREE.MeshStandardMaterial | undefined; // shared by the party for the whole session

/** A small lantern hung from a figure's belt. It rides the pelvis bone from outside the rig, so no gear or socket is touched. */
export function beltLantern(figure: THREE.Object3D, seed: number) {
  const pelvis = figure.getObjectByName('Pelvis');
  if (!pelvis) return null;
  const flame = torchFlame(new THREE.Vector3(0, -0.145, 0), seed, 0.2, 2.6), root = new THREE.Group(), swing = new THREE.Vector2(), last = new THREE.Vector3();
  flame.lights[0]!.position.set(0.32, 0.3, 0.2); // off the wearer's clothes, where it lights the way and the face instead
  const body = new THREE.Mesh(cage ??= lanternGeometry(), iron ??= new THREE.MeshStandardMaterial({ color: 0x4a3a26, metalness: 0.7, roughness: 0.5 }));
  body.scale.setScalar(0.5);
  body.castShadow = true;
  root.add(body, flame.root);
  return {
    root, lights: flame.lights,
    /** `lead`: only the lantern of the hero in play throws light; the others show their flame and leave the budget to the torches. */
    update(dt: number, t: number, shown: boolean, lead: boolean) {
      root.visible = shown;
      flame.update(dt, t);
      if (!shown) { for (const l of flame.lights) l.intensity = 0; return; }
      for (const l of flame.lights) l.intensity *= lead ? 1 : 0;
      const yaw = figure.rotation.y, side = 0.27, front = 0.07; // clear of robes and cloaks, or it lights them from inside
      pelvis.getWorldPosition(root.position);
      root.position.add(V.set(Math.cos(yaw) * side + Math.sin(yaw) * front, 0.03, -Math.sin(yaw) * side + Math.cos(yaw) * front));
      // it trails behind the step and settles
      const k = Math.min(1, dt * 6), s = Math.max(dt, 1e-3);
      swing.x += (THREE.MathUtils.clamp((root.position.x - last.x) / s, -2, 2) * 0.22 - swing.x) * k;
      swing.y += (THREE.MathUtils.clamp((root.position.z - last.z) / s, -2, 2) * 0.22 - swing.y) * k;
      root.rotation.set(swing.y + Math.sin(t * 1.7 + seed) * 0.03, yaw, -swing.x + Math.cos(t * 1.3 + seed) * 0.03);
      last.copy(root.position);
    },
    dispose() { flame.dispose(); root.removeFromParent(); },
  };
}
export type BeltLantern = NonNullable<ReturnType<typeof beltLantern>>;
