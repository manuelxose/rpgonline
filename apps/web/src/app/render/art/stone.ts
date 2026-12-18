import * as THREE from 'three';
import type { GameMap } from '@aoth/game-core';
import { gpuModule } from '../renderer-kind';

export const STONE_FAMILIES = ['limestone', 'basalt', 'marble', 'moss'] as const;
export type Family = typeof STONE_FAMILIES[number];
export function stoneFamily(id: string): Family {
  return id === 'drowned_forges' ? 'basalt' : id === 'hollow_sanctum' ? 'marble' : 'limestone';
}

// Atlas cells (same layout in every family): single slab, halves, three pieces; versus fine ashlar courses.
const LARGE = [0, 0, 1, 13, 9];
const SMALL = [2, 3, 5, 7, 10, 12, 15];

/** Coordinates are stable across discovery, multiplayer clients and campaign saves. */
export function stoneAt(x: number, y: number) {
  let h = Math.imul(x + 0x9e37, 0x85ebca6b) ^ Math.imul(y + 0x7f4a, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x27d4eb2f) ^ (h >>> 13);
  // Carved (8), rubble (11) and damaged (14) slabs are storytelling accents: keep them rare.
  // Small-ashlar layouts have joints as dark as the cell edge, so half of them become large slabs and the grid keeps reading.
  let pattern = h & 15;
  if ((pattern === 8 || pattern === 11 || pattern === 14) && (h >>> 8) % 3) pattern = LARGE[(h >>> 12) % LARGE.length]!;
  else if (SMALL.includes(pattern) && (h >>> 9) & 1) pattern = LARGE[(h >>> 12) % LARGE.length]!;
  return { column: pattern % 4, row: pattern >> 2, turn: (h >>> 4) & 3 };
}

export function stoneTone(m: GameMap, x: number, y: number, wall: boolean, wet: boolean, ao = true) {
  const room = m.areaAt(x, y);
  // Wall colour lives in the per-dungeon masonry texture; tones only vary it.
  const shade = wet ? 0x9bd6db : wall ? 0xf6f0ea : room === m.def.keyArea ? 0xc3b9fa :
    room === m.def.bossArea ? (m.def.id === 'hollow_sanctum' ? 0xd3cde8 : 0xf5c1bc) : room === m.def.features?.water ? 0x9bcbc1 : 0xffffff;
  const occluded = ao && !wall && [[0,1],[0,-1],[1,0],[-1,0]].some(([dx,dy]) =>
    m.inBounds(x+dx,y+dy) && m.char(x+dx,y+dy) === '#');
  const noise = ((x * 37 + y * 97 + x * y * 11) % 17) / 85;
  return new THREE.Color(shade).multiplyScalar((occluded ? 0.62 : 0.89) + noise);
}

const textures = new Map<string, THREE.Texture>();
function atlas(family: Family, field: string, folder = 'floors') {
  const key = folder + '/' + family + '-' + field;
  if (!textures.has(key)) {
    const texture = new THREE.TextureLoader().load('assets/textures/' + key + '.webp');
    if (field === 'color') texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    textures.set(key, texture);
  }
  return textures.get(key)!;
}

/** All 16 variants share a draw, including the PBR fields. Two texels of margin prevent bleed. */
export function flagstones(family: Family, detailed = true, nodes = false): THREE.MeshStandardMaterial {
  const maps = { color: atlas(family, 'color'), normal: detailed ? atlas(family, 'normal') : null, roughness: detailed ? atlas(family, 'roughness') : null };
  const roughness = detailed ? 1 : family === 'marble' ? .45 : family === 'moss' ? .5 : .85;
  const lib = nodes ? gpuModule() : null;
  // shortcut: the node material is typed as MeshStandardMaterial for the A/B; only the WebGPU board asks for it.
  if (lib) return lib.flagstoneNodes(maps, roughness) as unknown as THREE.MeshStandardMaterial;
  const material = new THREE.MeshStandardMaterial({ map: maps.color, normalMap: maps.normal, roughnessMap: maps.roughness, roughness });
  material.onBeforeCompile = shader => {
    // slab = atlas cell; the board rotates each instance by stoneAt().turn: 16 variants x 4 turns.
    shader.vertexShader = 'attribute vec2 slab;\nvarying vec2 vCell;\n' + shader.vertexShader.replace('#include <uv_vertex>', [
      '#include <uv_vertex>',
      'vCell = uv;',
      'vMapUv = (slab + vMapUv * .984 + .008) * .25;',
      '#ifdef USE_NORMALMAP', 'vNormalMapUv = vMapUv;', '#endif',
      '#ifdef USE_ROUGHNESSMAP', 'vRoughnessMapUv = vMapUv;', '#endif',
    ].join('\n'));
    // A shadowed band along each slab's rim (the top face starts 0.029 in) keeps the cell edge darker than any inner joint.
    shader.fragmentShader = 'varying vec2 vCell;\n' + shader.fragmentShader.replace('#include <map_fragment>', [
      '#include <map_fragment>',
      'float rim = min(min(vCell.x, 1. - vCell.x), min(vCell.y, 1. - vCell.y));',
      'diffuseColor.rgb *= mix(.45, 1., smoothstep(.03, .075, rim));',
    ].join('\n'));
  };
  return material;
}

/** Ashlar walls per dungeon (art/scripts/environment.py). Moss floors sit inside limestone walls. */
export function masonry(family: Family, detailed = true, cap = false) {
  const wall = family === 'moss' ? 'limestone' : family;
  return new THREE.MeshStandardMaterial({
    map: atlas(wall, 'color', 'walls'),
    normalMap: detailed && !cap ? atlas(wall, 'normal', 'walls') : null,
    normalScale: new THREE.Vector2(1.4, 1.4),
    // marble ashlar is painted faintly lavender; a green-leaning tint neutralises it to cold grey
    color: cap ? 0xb8b0a8 : wall === 'marble' ? 0xe9f0ea : 0xffffff,
    roughness: wall === 'marble' ? .6 : .9,
  });
}

/** Courses of hand-cut stone. The profile keeps the upper surface and footprint exact. */
function cutStone(profile: [number, number][], corner: number) {
  const p: number[] = [], uv: number[] = [];
  const rings = profile.map(([y, w]) => {
    const a = w - corner, b = w - corner * .56;
    return [[-w,y,-b], [-a,y,-w], [b,y,-w], [w,y,-a], [w,y,b], [a,y,w], [-a,y,w], [-w,y,a]];
  });
  const point = (v: number[]) => { p.push(...v); uv.push(v[0]+.5, .5-v[2]); };
  for (let k=1; k<rings.length; k++) {
    const low = rings[k-1], high = rings[k];
    for (let i=0; i<8; i++) {
      const j = (i+1)%8;
      // Planar UVs: bevels and sides sample the joint at the cell edge, not a stretched slab.
      point(low[i]); point(high[i]); point(high[j]);
      point(low[i]); point(high[j]); point(low[j]);
    }
  }
  const top = rings.at(-1)!;
  for (let i=1; i<7; i++) {
    point(top[0]); point(top[i+1]); point(top[i]);
    point(rings[0][0]); point(rings[0][i]); point(rings[0][i+1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv,2));
  g.computeVertexNormals();
  return g;
}

export function tileGeometry(n: number) {
  const geo = cutStone([[-.1,.495], [.075,.495], [.1,.471]], .042);
  geo.setAttribute('slab', new THREE.InstancedBufferAttribute(new Float32Array(2*n), 2));
  return geo;
}

export function copingGeometry() {
  return cutStone([[-.106,.478],[-.062,.518],[.015,.518],[.054,.482]], .035);
}

export function tilePreview(family: Family, index: number, detailed = true) {
  const tile = new THREE.InstancedMesh(tileGeometry(1), flagstones(family, detailed), 1);
  tile.geometry.getAttribute('slab').setXY(0, index % 4, 3 - (index >> 2));
  tile.setMatrixAt(0, new THREE.Matrix4().makeTranslation(0, -.1, 0));
  tile.castShadow = tile.receiveShadow = true;
  return tile;
}
