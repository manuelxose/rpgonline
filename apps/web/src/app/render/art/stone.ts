import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';

/** Coordinates are stable across discovery, multiplayer clients and campaign saves. */
export function stoneAt(x: number, y: number) {
  const pattern = (x * 3 + y * 5 + (x >> 2) * 7 + (y >> 2) * 13) & 15;
  return { column: pattern % 4, row: pattern >> 2, turn: ((x * 13 ^ y * 31 ^ (x * y >> 1)) & 3) };
}

export function stoneTone(m: GameMap, x: number, y: number, wall: boolean, wet: boolean) {
  const room = m.areaAt(x, y);
  const base = m.def.id === 'drowned_forges' ? 0xb68b71 : m.def.id === 'hollow_sanctum' ? 0xaaa1cb : 0xbab9bb;
  const shade = wet ? 0x54898e : wall ? 0xe9e5e0 : room === m.def.keyArea ? 0x9796c8 :
    room === m.def.bossArea ? 0xbc8580 : room === m.def.features?.water ? 0x95b5ad : base;
  const occluded = !wall && [[0,1],[0,-1],[1,0],[-1,0]].some(([dx,dy]) =>
    m.inBounds(x+dx,y+dy) && m.char(x+dx,y+dy) === '#');
  const noise = ((x * 37 + y * 97 + x * y * 11) % 17) / 85;
  return new THREE.Color(shade).multiplyScalar((occluded ? 0.64 : 0.91) + noise);
}

/** One draw per terrain type. Both materials sample the same local limestone atlas. */
let stone: THREE.Texture | undefined;
export function flagstones(wet: boolean) {
  if (!stone) {
    stone = new THREE.TextureLoader().load('art/limestone.webp');
    stone.colorSpace = THREE.SRGBColorSpace;
    stone.anisotropy = 4;
  }
  const material = new THREE.MeshStandardMaterial({ map: stone, roughness: wet ? 0.32 : 0.88 });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 slab;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv = (slab + vMapUv * 0.994 + 0.003) * 0.25;');
  };
  return material;
}

export function tileGeometry(n: number) {
  const geo = new THREE.BoxGeometry(0.998, 0.2, 0.998);
  geo.setAttribute('slab', new THREE.InstancedBufferAttribute(new Float32Array(2*n), 2));
  return geo;
}
