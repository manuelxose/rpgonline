import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { GameMap } from '@aoth/game-core';
import { ashlarMaterial, stoneBox } from './sky-tower';

// One quarter per occupied square keeps the round bastions in the board's fog and cutaway animation.
export function fortPart(x: number, y: number) {
  if (y < 5 || y > 23 || x < 35 || x > 43) return;
  const cx = x < 39 ? 37 : 42, cz = y < 14 ? 6 : 23;
  if (Math.abs(x + .5 - cx) === .5 && Math.abs(y + .5 - cz) === .5)
    return { kind: 'drum', angle: Math.atan2(x + .5 - cx, y + .5 - cz) - Math.PI / 4, cx, cz };
  const kind = x === 35 || (x === 42 && (y === 12 || y === 16)) ? 'pier'
    : x === 43 ? 'walk' : (x + 3 * y) % 4 === 1 ? 'ruin' : 'wall';
  return { kind, angle: y === 6 || y === 22 ? Math.PI / 2 : 0, cx: x + .5, cz: y + .5 };
}

export function lowerFort(part: NonNullable<ReturnType<typeof fortPart>>, sx: number, sz: number) {
  if (part.kind === 'drum') return (part.cx - 39.5) * sx + (part.cz - 14.5) * sz > 0;
  if (part.cz === 6.5 || part.cz === 22.5) return (part.cz - 14.5) * sz > 0;
  return (part.cx - 39.5) * sx > 0;
}

function moduleGeometry(kind: string) {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, tint: number) => {
    const uv = g.getAttribute('uv'), color = new THREE.Color(tint);
    const colors = new THREE.BufferAttribute(new Float32Array(uv.count * 3), 3);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) + (parts.length % 4) * .25, uv.getY(i) + (parts.length % 3) * .125);
      colors.setXYZ(i, color.r, color.g, color.b);
    }
    g.setAttribute('color', colors);
    parts.push(g);
  };
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, tint = 0xffffff, a = 0, tilt = 0) =>
    add(stoneBox(w, h, d).rotateZ(tilt).translate(x, y, z).rotateY(a), tint);
  const ivy = (x: number, y: number, z: number, a: number, length: number) => {
    for (let i = 0; i < length; i++) {
      const size = .09 + .055 * Math.sin(i * 7.3) + .04 * (1 - i / length);
      const leaf = new THREE.OctahedronGeometry(size).scale(.82, 1, .32).rotateZ(i % 2 ? .72 : -.72);
      // Match the indexed masonry when merging the leaves.
      leaf.setIndex(Array.from({ length: leaf.getAttribute('position').count }, (_, j) => j));
      const uv = leaf.getAttribute('uv');
      for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) * .04, uv.getY(j) * .04);
      add(leaf.translate(x + Math.sin(i * 2.4) * .09, y - .078 * i, z).rotateY(a), i % 3 ? 0x739449 : 0xa2b760);
    }
  };
  if (kind === 'drum') {
    const ring = (bottom: number, top: number, r0: number, r1: number, tint: number) => {
      const g = new THREE.CylinderGeometry(r1, r0, top - bottom, 10, 1, false, 0, Math.PI / 2);
      const uv = g.getAttribute('uv');
      for (let i = 0; i < 22; i++) uv.setXY(i, uv.getX(i) * .5, uv.getY(i) * (top - bottom) / 4);
      add(g.translate(0, (bottom + top) / 2, 0), tint);
    };
    ring(-2.15, -.4, 1.49, 1.29, 0xb7bd9e);
    ring(-.4, -.22, 1.36, 1.36, 0xfaf2db);
    ring(-.22, 2.14, 1.26, 1.26, 0xffffff);
    ring(2.14, 2.49, 1.26, 1.48, 0xc3bba7);
    ring(2.49, 2.68, 1.5, 1.5, 0xfff6df);
    const a = Math.PI / 4;
    block(.14, .87, .04, 0, .87, 1.26, 0x191713, a);
    for (const side of [-1, 1]) {
      block(.095, .89, .14, side * .117, .87, 1.26, 0xd7d0bc, a);
      block(.42, .12, .22, 0, .87 + side * .49, 1.28, 0xfff5dc, a);
    }
    for (let i = 0; i < 3; i++) {
      const angle = (i + .5) * Math.PI / 6;
      block(.22, .39, .24, 0, 2.21, 1.34, 0xe9e3d2, angle);
      block(.63, .28, .36, 0, 2.8, 1.27, 0xcdd0af, angle);
      block(.41, i === 1 ? .36 : .55, .4, 0, 3.04, 1.27, 0xfff8ec, angle, i === 1 ? -.16 : 0);
    }
    ivy(0, 2.82, 1.5, .52, 7);
    ivy(0, 2.32, 1.29, .45, 17);
    ivy(0, 2.32, 1.29, .3, 10);
  } else {
    const pier = kind === 'pier', walk = kind === 'walk', ruin = kind === 'ruin';
    const w = pier ? 1.13 : 1, h = pier ? 2.56 : walk ? 1.58 : 1.86;
    block(w, h + .24, 1, 0, h / 2 - .12, 0);
    block(w + .09, .16, 1, 0, h, 0, 0xe6e1ca);
    if (!walk) for (const side of [-1, 1]) {
      const a = side * Math.PI / 2;
      if (pier || ruin) {
        block(.48, h, .19, 0, h / 2 - .14, w / 2, 0xd4d0b9, a);
        block(.57, .41, .32, 0, .1, w / 2, 0xbac39b, a);
      }
      block(1, .22, .3, 0, h + .17, w / 2 - .1, 0xd7d6bb, a);
      block(.57, ruin ? .18 : .46, .35, 0, h + (ruin ? .32 : .48), w / 2 - .1, 0xfff9ec, a, ruin ? -.22 : 0);
      if (pier || ruin) {
        ivy(.26, h + .16, w / 2 + .103, a, 16);
        ivy(.11, h + .14, w / 2 + .103, a, 9);
      }
    }
  }
  const geometry = mergeGeometries(parts)!;
  parts.forEach(g => g.dispose());
  return geometry;
}

/** Match the wind stair and the roof to the battlements below the bridge. */
function towerPart(map: GameMap, x: number, y: number) {
  const horizontal = [1, -1].some(dx => map.inBounds(x + dx, y) && map.terrainAt(x + dx, y).kind === 'wall');
  const corner = horizontal && [1, -1].some(dy => map.inBounds(x, y + dy) && map.terrainAt(x, y + dy).kind === 'wall');
  const kind = corner ? 'pier' : (x + 3 * y) % 5 === 1 ? 'ruin' : 'wall';
  return { kind, angle: horizontal ? Math.PI / 2 : 0, cx: x + .5, cz: y + .5 };
}

export function buildFort(map: GameMap) {
  const group = new THREE.Group(), material = ashlarMaterial();
  material.vertexColors = true;
  if (map.def.roofKit === 'masonry') material.color.multiplyScalar(1.75); // the abbey's limestone, as pale as its kit (kit-props.ts)
  const batches = new Map<string, THREE.InstancedMesh>();
  const entries = new Map<number, { part: NonNullable<ReturnType<typeof fortPart>>; mesh: THREE.InstancedMesh; index: number }>();
  const tower = map.def.id.startsWith('raven_tower_') || map.def.roofKit === 'masonry';
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.terrainAt(x, y).kind !== 'wall') continue;
    const part = tower ? towerPart(map, x, y) : fortPart(x, y);
    if (!part) continue;
    let mesh = batches.get(part.kind);
    if (!mesh) {
      mesh = new THREE.InstancedMesh(moduleGeometry(part.kind), material, tower ? map.width * map.height : 19 * 9);
      mesh.name = 'fort-' + part.kind;
      mesh.count = 0;
      mesh.castShadow = mesh.receiveShadow = true;
      batches.set(part.kind, mesh);
      group.add(mesh);
    }
    entries.set(y * map.width + x, { part, mesh, index: mesh.count++ });
  }
  const pose = new THREE.Matrix4(), stretch = new THREE.Vector3();
  return {
    group, entries,
    update(cell: number, height: number, scale: number) {
      const entry = entries.get(cell);
      if (!entry) return false;
      const { part, mesh, index } = entry;
      if (scale) pose.makeRotationY(part.angle).scale(stretch.set(1, scale, 1)).setPosition(part.cx, height, part.cz);
      else pose.makeScale(0, 0, 0);
      mesh.setMatrixAt(index, pose);
      return true;
    },
    flush() {
      for (const mesh of batches.values()) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    },
    dispose() {
      for (const mesh of batches.values()) { mesh.geometry.dispose(); mesh.dispose(); }
      material.dispose();
    },
  };
}
