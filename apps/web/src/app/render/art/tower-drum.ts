import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LEVEL_HEIGHT, type GameMap } from '@aoth/game-core';
import { mountTowerPiece } from './tower-pieces';
import { vaultedHall } from './vaulted-hall';
import type { terrainShape } from './terrain';
import { ashlarMaterial, stoneBox } from './sky-tower';

/** A continuous drum outside the square movement grid. Each sector meets its own landing.
 * Only the wall above the parapet drops away on the camera side. */
export function towerDrum(map: GameMap, shape: ReturnType<typeof terrainShape>) {
  const cx = map.width / 2, cz = map.height / 2, radius = cx - .32;
  const guard = map.def.id === 'raven_tower_1', walk = map.def.id === 'raven_tower_2';
  const count = 64, arc = Math.PI * 2 / count;
  const stone = ashlarMaterial();
  stone.vertexColors = true;
  stone.side = THREE.DoubleSide;
  const parts: THREE.BufferGeometry[] = [];
  const group = new THREE.Group();
  group.name = 'raven-tower-drum';
  group.position.set(cx, 0, cz);
  const walls: { mesh: THREE.Group; angle: number }[] = [];
  const releases: (() => void)[] = [];
  function place(parent: THREE.Group, model: Parameters<typeof mountTowerPiece>[2]['model'], x: number, y: number, z: number,
    width: number, height: number, depth: number, yaw: number) {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    parent.add(holder);
    releases.push(mountTowerPiece(holder, null, { model, width, height, depth, yaw }));
    return holder;
  }
  const shade = (geo: THREE.BufferGeometry, color: number) => {
    const c = new THREE.Color(color), attr = new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 3), 3);
    for (let i = 0; i < attr.count; i++) attr.setXYZ(i, c.r, c.g, c.b);
    return geo.setAttribute('color', attr);
  };
  function batch(list: THREE.BufferGeometry[]) {
    const mesh = new THREE.Mesh(mergeGeometries(list)!, stone);
    for (const g of list) g.dispose();
    list.length = 0;
    mesh.receiveShadow = mesh.castShadow = true;
    mesh.raycast = () => {};
    group.add(mesh);
    return mesh;
  }
  for (let i = 0; i < count; i++) {
    const a = i * arc, dx = Math.sin(a), dz = Math.cos(a);
    let r = radius, x = 0, y = 0;
    do {
      x = Math.floor(cx + dx * r);
      y = Math.floor(cz + dz * r);
      r -= .1;
    } while (r > 0 && map.terrainAt(x, y).kind === 'void');
    const foot = shape.heightAt(x, y) - .04;
    const block = (list: THREE.BufferGeometry[], distance: number, bottom: number, w: number, h: number, depth: number, tint: number) => {
      const g = stoneBox(w, h, depth);
      const uv = g.getAttribute('uv');
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) + i * .25, uv.getY(k) + bottom / 4);
      list.push(shade(g.translate(0, bottom + h / 2, distance).rotateY(a), tint));
    };
    // Taper each course to the angle of the sector. The inside lip runs under the last paving stones.
    const course = (inside: number, outside: number, bottom: number, top: number, tint: number) => {
      const g = stoneBox(radius * arc, top - bottom, outside - inside);
      const p = g.getAttribute('position'), uv = g.getAttribute('uv');
      for (let k = 0; k < p.count; k++) {
        const d = p.getZ(k) > 0 ? outside : inside;
        const t = a + Math.sign(p.getX(k)) * arc / 2;
        p.setXYZ(k, d * Math.sin(t), p.getY(k) > 0 ? top : bottom, d * Math.cos(t));
        uv.setXY(k, uv.getX(k) + i * .25, uv.getY(k) + bottom / 4);
      }
      g.computeVertexNormals();
      parts.push(shade(g, tint));
    };
    course(radius - 1.65, radius, -2.55, foot, 0xd7d1be);
    course(radius - .18, radius + .14, foot - .38, foot - .12, 0xaaa18b);
    course(radius - .28, radius + .24, foot - .13, foot + .1, 0xf0e4c9);
    course(radius - .2, radius + .11, foot + .1, foot + .38, 0xcac6a6);
    if (i % 2 === 0) block(parts, radius, foot + .38, .67, i % 10 ? .46 : .17, .36, 0xe7dabe);
    if (i % 4 === 0) {
      block(parts, radius, -2.5, .61, foot + 2.23, .52, 0xb9b6a2);
      block(parts, radius, foot - .78, .78, .24, .69, 0xf3e7d2);
      block(parts, radius, foot - .54, .88, .22, .78, 0xc5c093);
    }
    // The cut follows the camera. The lower courses and the parapet stay in silhouette.
    if (i % 4 === 0) {
      const bay = i / 4, pitch = arc * 4;
      const at = (model: 'curtain' | 'vault' | 'spire' | 'maingate', w: number, h: number, d: number, base: number, angle: number, dist: number) => {
        const mesh = place(group, model, Math.sin(angle) * dist, base, Math.cos(angle) * dist, w, h, d, angle + Math.PI);
        walls.push({ mesh, angle });
      };
      const width = 2 * radius * Math.tan(pitch / 2);
      const entry = guard && bay === 12;
      if (entry) {
        at('maingate', width * 1.65, 6.8, 1.25, foot - .18, a, radius + .14);
      } else if (!guard && !walk && (bay >= 6 && bay <= 10 || bay === 2 || bay === 14)) {
        at('vault', width + .14, 4.2 + (bay % 2) * .34, .68, foot + .12, a, radius);
      }
      if (!guard && ((!walk && (bay % 2 === 0 || bay >= 5 && bay <= 10)) || (walk && (bay === 10 || bay === 13)))) {
        at('spire', 1.12, (walk ? 2.4 : 4.1) + (bay % 3) * .61,
          1.1, foot - .28, a + pitch / 2, radius + .02);
      }
    }
  }

  const arcade = new THREE.Group();
  const hall = vaultedHall(map, group, radius, arcade);
  if (walk) {
    // Balustrade on the exposed west flight. Its steps follow the ground stair profile.
    const rail: THREE.BufferGeometry[] = [];
    for (let y = 8; y <= 12; y++) {
      const base = shape.standY(2, y);
      const x = 1.12 - cx, z = y + .5 - cz;
      rail.push(stoneBox(.24, .18, 1.02).translate(x, base + .73, z));
      for (const dz of [-.32, .32]) {
        rail.push(new THREE.CylinderGeometry(.065, .095, .62, 8).translate(x, base + .37, z + dz));
        rail.push(stoneBox(.16, .1, .16).translate(x, base + .1, z + dz));
      }
    }
    batch(rail);
  }
  const downstairs = new THREE.Group();
  group.add(downstairs);
  if (guard) {
    place(downstairs, 'vault', 5.5 - cx, .5, 0, 4.65, 4.75, .76, Math.PI / 2);
    for (const z of [6.9, 14.1]) place(downstairs, 'vault', 7.5 - cx, 1.5, z - cz, 3.8, 3.65, .71, Math.PI / 2);
  } else if (walk) {
    place(downstairs, 'curtain', 8.5 - cx, .45, 13 - cz, 7.1, 4.14, .56, 0);
    place(downstairs, 'vault', 12.5 - cx, 3.5, 8.5 - cz, 5.06, 3.9, .74, Math.PI / 2);
  } else {
    place(downstairs, 'vault', 0, 1, 8.5 - cz, 5.25, 5.35, 1.06, 0);
  }

  // Adjacent stair cells form one flight, with rails only on the two outside edges.
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const p = shape.profile(x, y);
    if (!p || map.char(x, y) !== 's') continue;
    const sx = Math.abs(p.dy), sy = Math.abs(p.dx);
    const same = (i: number) => {
      const u = x + sx * i, v = y + sy * i;
      const q = shape.profile(u, v);
      return map.inBounds(u, v) && q && q.dx === p.dx && q.dy === p.dy && q.lo === p.lo && q.hi === p.hi;
    };
    if (same(-1)) continue;
    let width = 1;
    while (same(width)) width++;
    place(group, 'flight', x + .5 + sx * (width - 1) / 2 - cx, p.lo * LEVEL_HEIGHT + .03,
      y + .5 + sy * (width - 1) / 2 - cz, width + .12, (p.hi - p.lo) * LEVEL_HEIGHT + .16, 1.13, Math.atan2(-p.dx, -p.dy));
  }
  batch(parts);
  return {
    group, arcade, downstairs,
    cutaway(sx: number, sz: number) {
      hall.cutaway(sx, sz);
      for (const { mesh, angle } of walls) mesh.visible = sx * Math.sin(angle) + sz * Math.cos(angle) <= .08;
    },
    dispose() { releases.forEach(release => release()); hall.dispose(); stone.dispose(); },
  };
}
