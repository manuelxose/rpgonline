import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameMap } from '@aoth/game-core';
import type { TerrainShape } from './terrain';
import { ashlarMaterial, stoneBox } from './sky-tower';

/** A continuous drum outside the square movement grid. Each sector meets its own landing.
 * Only the wall above the parapet drops away on the camera side. */
export function towerDrum(map: GameMap, shape: TerrainShape) {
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
  const blocks: THREE.BufferGeometry[] = [];
  const walls: { mesh: THREE.Mesh; angle: number }[] = [];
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
    // A tall gallery in the guardroom, broken piers on the roof and an open parapet on the wind stair.
    if (!walk && (guard || i % 4 === 0)) {
      const first = blocks.length;
      block(blocks, radius, 0, radius * arc + .025, 1.94, .42, 0xe1d7bc);
      block(blocks, radius, 1.94, radius * arc + .04, .18, .58, 0xf4e7ca);
      if (i % 4 === 0) {
        block(blocks, radius, 0, .61, 2.27, .7, 0xc0bca9);
        block(blocks, radius, 2.26, .83, .16, .86, 0xf5ebca);
      } else if (i % 2 === 0) {
        block(blocks, radius - .22, .49, .24, 1.06, .05, 0x271f19);
        block(blocks, radius - .25, .39, .51, .12, .17, 0xd6c6a9);
      }
      for (let k = first; k < blocks.length; k++) blocks[k]!.translate(0, foot + .25, 0);
    }
    if (i % 4 === 3 && blocks.length) {
      walls.push({ mesh: batch(blocks), angle: a - 1.5 * arc });
    }
  }
  if (walk) {
    // At the foot of the inner keep the southern and western approaches are three
    // and four metres below its landing. Build the reveals into that exposed masonry.
    for (const west of [false, true]) {
      const facade = (u: number, y: number, offset: number, w: number, h: number, d: number, color: number, tilt = 0) => {
        const piece = stoneBox(w, h, d).rotateZ(tilt).translate(u - cx, y, 13 - cz + offset);
        if (west) piece.rotateY(-Math.PI / 2).translate(-1, 0, 0);
        parts.push(shade(piece, color));
      };
      const top = west ? 2.5 : 4.5;
      const start = west ? 8 : 5;
      for (let u = start; u <= (west ? 12 : 11); u += 2) {
        const base = west && u < 11 ? 1.5 : .5;
        facade(u, (top + base) / 2, .06, .35, top - base, .22, 0xe9ddc3);
        facade(u, top - .19, .09, .54, .25, .31, 0xcac1ab);
        facade(u, base + .17, .08, .51, .34, .32, 0x9ca57e);
        if (west) continue;
        const x = u + 1;
        if (u % 4 === 1) {
          facade(x, 2.53, .02, .38, 1.48, .06, 0x211c1e);
          facade(x, 2.53, .06, .07, 1.48, .08, 0xb48c52);
          facade(x, 1.7, .07, .79, .16, .3, 0xeee3d1);
          for (const sign of [-1, 1]) {
            facade(x + sign * .255, 2.53, .04, .14, 1.5, .15, 0xe4d6ba);
            facade(x + sign * .15, 3.38, .05, .45, .16, .18, 0xefe1c9, -sign * .62);
          }
        } else {
          // Faded red standards with a brass border and a split hem.
          facade(x, 3.83, .12, 1.37, .08, .12, 0xf0b564);
          facade(x, 2.86, .08, .98, 1.86, .1, 0xa62c2e);
          for (const sign of [-1, 1]) {
            facade(x + sign * .4, 2.86, .15, .043, 1.86, .03, 0xfbc56d);
            facade(x + sign * .255, 1.79, .09, .45, .32, .09, 0x832227);
            facade(x + sign * .15, 3.03, .15, .39, .13, .04, 0xffcd74, sign * .55);
          }
          facade(x, 2.82, .15, .1, .47, .04, 0xffcd74);
        }
      }
    }
  }
  batch(parts);
  return {
    group,
    cutaway(sx: number, sz: number) {
      for (const { mesh, angle } of walls) mesh.visible = sx * Math.sin(angle) + sz * Math.cos(angle) <= .08;
    },
    dispose() { stone.dispose(); },
  };
}
