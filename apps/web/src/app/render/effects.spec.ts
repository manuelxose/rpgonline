import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ABILITIES } from '@aoth/game-core';
import { Effects } from './effects';
import { dieGeometry } from './dice-tray';
import { FACE_NORMALS } from './dice-orient';

vi.mock('./art/textures', () => ({softSprite: () => null, flameSprite: () => null}));

describe('combat presentation', () => {
  const from = new THREE.Vector3(1,0,1), to = new THREE.Vector3(2,.1,3);
  it('covers every ability and disposes all transient meshes', () => {
    const scene = new THREE.Scene();
    const fx = new Effects(scene, new THREE.PerspectiveCamera());
    const idle = fx.group.children.length;
    for (const id of [...Object.keys(ABILITIES), 'varkhul', 'brannoc', 'seradyn', 'revive', 'death', 'poison']) {
      fx.signature(id, from, to);
      fx.update(.15);
      expect(fx.group.children.length, id).toBeGreaterThan(idle);
      for (const child of fx.group.children) {
        if (child instanceof THREE.InstancedMesh) {
          expect(child.instanceMatrix.array.every(Number.isFinite), id).toBe(true);
        }
      }
      for (let i = 0; i < 60 && fx.group.children.length > idle; i++) fx.update(.1); // some of what a spell leaves on the ground takes its time to fade
      expect(fx.group.children.length, id).toBe(idle);
    }
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('recycles sparks emitted during update and resolves interrupted throws', async () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera());
    const idle = fx.group.children.length;
    const shot = fx.projectile(from, to, 'fire');
    for(let i=0;i<30;i++) fx.update(.04);
    await shot;
    expect(fx.group.children.length).toBe(idle);
    const interrupted = fx.projectile(from, to, 'arrow');
    fx.dispose();
    await interrupted;
  });

  it('a bolt, a stone, a shot and the very weapon thrown all arrive, and the weapon keeps its mesh', async () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()), idle = fx.group.children.length;
    const axe = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial()), freed = vi.fn();
    axe.geometry.addEventListener('dispose', freed);
    const shots = [fx.projectile(from, to, 'quarrel'), fx.projectile(from, to, 'stone'), fx.projectile(from, to, 'shot'), fx.projectile(from, to, 'held', 1, axe.clone()), fx.projectile(from, to, 'held')];
    for (let i = 0; i < 60; i++) fx.update(.04);
    await Promise.all(shots);
    expect(fx.group.children.length).toBe(idle);
    expect(freed).not.toHaveBeenCalled();
    fx.dispose();
  });

  it('throws finite pieces for every material, gathers power and leaves nothing behind', () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera()), idle = fx.group.children.length;
    for (const stuff of ['wood', 'bone', 'stone', 'metal', 'ember', 'feather', 'blood', 'sap'] as const) fx.shards(to, from, stuff, 1.6);
    fx.gather(() => to, 0xff4a1c, .5);
    expect(fx.group.children.length).toBe(idle + 9);
    for (let i = 0; i < 40; i++) {
      fx.update(.05);
      for (const c of fx.group.children) if (c instanceof THREE.InstancedMesh) expect(c.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    }
    expect(fx.group.children.length).toBe(idle);
    fx.dispose();
  });

  it('suppresses particles and flashes when disabled', () => {
    const fx = new Effects(new THREE.Scene(), new THREE.PerspectiveCamera());
    fx.intensity = 0;
    fx.flash(to, 0xff0000);
    fx.burst(to, 'fire');
    fx.update(.1);
    expect(fx.group.children.every(o=>o instanceof THREE.PointLight && o.intensity===0)).toBe(true);
    fx.dispose();
  });

  it('preserves the six material groups and their normals after beveling', () => {
    const geo = dieGeometry();
    const normals = geo.getAttribute('normal');
    expect(geo.groups).toHaveLength(6);
    for(const group of geo.groups) {
      const direction = new THREE.Vector3();
      for (let i=group.start; i<group.start+group.count; i++) {
        direction.add(new THREE.Vector3().fromBufferAttribute(normals,i));
      }
      expect(direction.normalize().dot(FACE_NORMALS[group.materialIndex!])).toBeGreaterThan(.999);
    }
    geo.dispose();
  });
});
