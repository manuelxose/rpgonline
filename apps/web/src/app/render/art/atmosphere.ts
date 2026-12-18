/** Ambient particle layers: dust motes, rising embers, ground mist and magic motes. Restrained by design. */
import * as THREE from 'three';
import type { Atmosphere } from './contracts';
import { mistTexture, softSprite } from './textures';

interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

function pointsLayer(count: number, b: Bounds, color: number, size: number, opacity: number, yRange: [number, number], step: (p: Float32Array, v: Float32Array, i: number, dt: number, t: number) => void): Atmosphere {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const reset = (i: number, anyY: boolean) => {
    pos[i * 3] = b.minX + Math.random() * (b.maxX - b.minX);
    pos[i * 3 + 1] = anyY ? yRange[0] + Math.random() * (yRange[1] - yRange[0]) : yRange[0];
    pos[i * 3 + 2] = b.minZ + Math.random() * (b.maxZ - b.minZ);
    vel[i * 3] = (Math.random() - 0.5) * 0.05;
    vel[i * 3 + 1] = Math.random();
    vel[i * 3 + 2] = (Math.random() - 0.5) * 0.05;
  };
  for (let i = 0; i < count; i++) reset(i, true);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: softSprite(), color, size, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const object = new THREE.Points(geo, mat);
  object.frustumCulled = false;
  return {
    object,
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        step(pos, vel, i, dt, t);
        const y = pos[i * 3 + 1]!;
        if (y > yRange[1] || y < yRange[0] - 0.01 || pos[i * 3]! < b.minX || pos[i * 3]! > b.maxX || pos[i * 3 + 2]! < b.minZ || pos[i * 3 + 2]! > b.maxZ) reset(i, false);
      }
      (geo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); object.removeFromParent(); },
  };
}

/** Slow drifting dust in torch light. */
export function createDust(b: Bounds, count = 260): Atmosphere {
  return pointsLayer(count, b, 0xd8c8a0, 0.05, 0.35, [0.1, 2.6], (p, v, i, dt, t) => {
    p[i * 3] = p[i * 3]! + (v[i * 3]! + Math.sin(t * 0.3 + i) * 0.02) * dt;
    p[i * 3 + 1] = p[i * 3 + 1]! + Math.sin(t * 0.5 + i * 1.7) * 0.02 * dt;
    p[i * 3 + 2] = p[i * 3 + 2]! + (v[i * 3 + 2]! + Math.cos(t * 0.27 + i) * 0.02) * dt;
  });
}

/** Drifting vapour below the floor. One draw call, depth tested against every playable cell. */
export function createShaftMist(b: Bounds, color: number, strength: number): Atmosphere {
  const positions = new Float32Array(32 * 3);
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = THREE.MathUtils.randFloat(b.minX - 11, b.maxX + 11);
    positions[i + 1] = THREE.MathUtils.randFloat(-12, -5);
    positions[i + 2] = THREE.MathUtils.randFloat(b.minZ - 11, b.maxZ + 11);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ map: mistTexture(), size: 10, transparent: true,
    color, opacity: .55 * strength, depthWrite: false, fog: false });
  const object = new THREE.Points(geo, mat);
  return {
    object,
    update(_, t) {
      object.position.x = Math.sin(.09*t)*2;
      object.position.z = Math.cos(.07*t)*1.5;
    },
    dispose() { geo.dispose(); mat.dispose(); object.removeFromParent(); },
  };
}

/** Embers rising from a set of sources (braziers, throne). */
export function createEmbers(sources: THREE.Vector3[], perSource = 14): Atmosphere {
  const count = sources.length * perSource;
  const pos = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const spawn = (i: number) => {
    const s = sources[i % sources.length]!;
    pos[i * 3] = s.x + (Math.random() - 0.5) * 0.25;
    pos[i * 3 + 1] = s.y + Math.random() * 0.1;
    pos[i * 3 + 2] = s.z + (Math.random() - 0.5) * 0.25;
    life[i] = 1.2 + Math.random() * 1.8;
  };
  for (let i = 0; i < count; i++) { spawn(i); life[i] = Math.random() * 2.5; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ map: softSprite(), color: 0xff8a3a, size: 0.06, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
  const object = new THREE.Points(geo, mat);
  object.frustumCulled = false;
  return {
    object,
    update(dt, t) {
      for (let i = 0; i < count; i++) {
        life[i] = life[i]! - dt;
        if (life[i]! <= 0) { spawn(i); continue; }
        pos[i * 3] = pos[i * 3]! + Math.sin(t * 2 + i) * 0.08 * dt;
        pos[i * 3 + 1] = pos[i * 3 + 1]! + 0.45 * dt;
        pos[i * 3 + 2] = pos[i * 3 + 2]! + Math.cos(t * 1.7 + i) * 0.08 * dt;
      }
      (geo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); object.removeFromParent(); },
  };
}

/** Low mist sheets hugging the floor of a region (flooded gallery). */
export function createGroundMist(b: Bounds, sheets = 7, color = 0xa9b8b4, strength = 1): Atmosphere {
  const object = new THREE.Group();
  const mats: THREE.MeshBasicMaterial[] = [];
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const meshes: { m: THREE.Mesh; sx: number; sz: number; ph: number }[] = [];
  for (let i = 0; i < sheets; i++) {
    const mat = new THREE.MeshBasicMaterial({ map: mistTexture(), color, transparent: true, opacity: 0.16 * strength, depthWrite: false });
    mats.push(mat);
    const m = new THREE.Mesh(geo, mat);
    const w = 2.5 + Math.random() * 2.5;
    m.scale.set(w, 1, w * 0.7);
    m.position.set(b.minX + Math.random() * (b.maxX - b.minX), 0.06 + i * 0.025, b.minZ + Math.random() * (b.maxZ - b.minZ));
    m.renderOrder = 2;
    object.add(m);
    meshes.push({ m, sx: m.position.x, sz: m.position.z, ph: Math.random() * 6 });
  }
  return {
    object,
    update(_dt, t) {
      for (const s of meshes) {
        s.m.position.x = s.sx + Math.sin(t * 0.07 + s.ph) * 0.6;
        s.m.position.z = s.sz + Math.cos(t * 0.05 + s.ph) * 0.4;
        s.m.rotation.y = t * 0.01 + s.ph;
        (s.m.material as THREE.MeshBasicMaterial).opacity = (0.11 + 0.06 * Math.sin(t * 0.3 + s.ph)) * strength;
      }
    },
    dispose() { geo.dispose(); mats.forEach((m) => m.dispose()); object.removeFromParent(); },
  };
}

/** Slow arcane motes orbiting a point (ritual circle, seals). */
export function createMagicMotes(center: THREE.Vector3, radius: number, color = 0x7fb0ff, count = 40): Atmosphere {
  const b = { minX: center.x - radius, maxX: center.x + radius, minZ: center.z - radius, maxZ: center.z + radius };
  const seeds = Array.from({ length: count }, () => ({ r: radius * (0.3 + Math.random() * 0.7), a: Math.random() * 6.28, s: 0.1 + Math.random() * 0.3, h: Math.random() }));
  return pointsLayer(count, b, color, 0.05, 0.7, [0, 3], (p, _v, i, _dt, t) => {
    const s = seeds[i]!;
    const a = s.a + t * s.s;
    p[i * 3] = center.x + Math.cos(a) * s.r;
    p[i * 3 + 1] = center.y + 0.15 + ((s.h + t * 0.05) % 1) * 1.2;
    p[i * 3 + 2] = center.z + Math.sin(a) * s.r;
  });
}
