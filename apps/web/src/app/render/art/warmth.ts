/**
 * The light of every fire of a castle, however many there are, and how much sky each corner sees: one small 3D texture worked out
 * from the map when the board is built, two voxels to a cell, walls and floors stopping it. Read by every material that goes
 * through withHeightFog (outdoors.ts), so a room glows for one texture fetch where point lights would not fit.
 * shortcut: worked out once, a wall that comes down in play does not let the light through; rebuild it if that ever shows.
 */
import * as THREE from 'three';
import { LEVEL_HEIGHT, type GameMap } from '@aoth/game-core';
import { masonry } from './fortress';
import type { FallGate } from './waterfall';

/** Fires among the decor: height over the floor and strength. */
const FIRES: Record<string, [number, number]> = { wall_torch: [1.45, 1], surgeon: [1, 0.5], hearth: [0.7, 1.9], chandelier: [2.1, 1.7], lantern: [1.5, 0.8], table: [1, 0.6], house: [0.9, 0.8], turret: [1.2, 0.8] };
const REACH = 6.5, RANGE = 5;

export const WARMTH = {
  uWarm: { value: null as THREE.Data3DTexture | null },
  /** Height of its floor, then its size across, up and deep; no size: no castle on the board. */
  uWarmAt: { value: new THREE.Vector4() },
  uWarmK: { value: 0.5 },
};
export const WARMTH_GLSL = {
  head: 'uniform highp sampler3D uWarm; uniform vec4 uWarmAt; uniform float uWarmK;\n',
  lights: `#include <lights_fragment_end>
    if (uWarmAt.y > 0.) {
      vec3 warmAt = (vHfP + inverseTransformDirection(normal, viewMatrix) * .42 - vec3(0., uWarmAt.x, 0.)) / uWarmAt.yzw;
      if (all(greaterThan(warmAt, vec3(0.))) && all(lessThan(warmAt, vec3(1.)))) {
        vec2 fire = texture(uWarm, warmAt).rg; float glow = fire.r * fire.r;
        reflectedLight.indirectDiffuse *= mix(.38, 1., fire.g);
        reflectedLight.directDiffuse += BRDF_Lambert(material.diffuseColor) * vec3(1., .44 + .2 * glow, .13 + .24 * glow) * glow * ${RANGE.toFixed(1)} * PI * uWarmK;
      }
    }`,
};

export function buildWarmth(map: GameMap, heightAt: (x: number, y: number) => number, doors: FallGate[]) {
  const W = map.width, H = map.height, V = 2, y0 = map.minLevel * LEVEL_HEIGHT;
  let top = 0;
  const cells = Array.from({ length: W * H }, (_, i) => {
    const x = i % W, y = (i - x) / W, blocks = masonry(map, x, y);
    for (const z of map.surfaces(x, y)) if (z) { const h = map.surfaceY(x, y, z); blocks.push([h - 0.5, h]); }
    const ground = heightAt(x, y);
    top = Math.max(top, ground, ...blocks.map((b) => b[1]));
    return { ground, blocks };
  });
  const nx = W * V, nz = H * V, ny = Math.ceil((top + 3 - y0) * V), solid = new Uint8Array(nx * ny * nz), at = (i: number, j: number, k: number) => (k * ny + j) * nx + i;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const { ground, blocks } = cells[Math.floor(k / V) * W + Math.floor(i / V)]!;
    for (let j = 0; j < ny; j++) { const h = y0 + (j + 0.5) / V; if (h < ground || blocks.some(([a, b]) => h > a && h < b)) solid[at(i, j, k)] = 1; }
  }
  const clear = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && !solid[at(i, j, k)];

  const fires: [number, number, number, number][] = [];
  for (const d of map.def.decor) {
    const f = FIRES[d.kind];
    if (!f) continue;
    const [dx, dy] = d.kind === 'wall_torch' ? ({ S: [0, 1], E: [1, 0], N: [0, -1], W: [-1, 0] } as const)[d.face] : [0, 0];
    const x = Math.round(d.x + dx), y = Math.round(d.y + dy);
    if (map.inBounds(x, y)) fires.push([d.x + 0.5 + dx * 0.8, map.surfaceY(x, y, d.z ?? 0) + f[0], d.y + 0.5 + dy * 0.8, f[1] * (d.scale ?? 1)]);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (map.char(x, y) === 'F') fires.push([x + 0.5, map.groundY(x, y) + 1.2, y + 0.5, 1.7]);

  // the stair behind a fall is dug out of the rock, with a fire at its turn
  for (const g of doors) {
    for (let b = -0.25; b < 4; b += 0.25) for (let a = -g.half + 0.25; a < g.half; a += 0.25) for (let h = 0.25; h < g.rise + Math.max(0, b - 1); h += 0.25) {
      const i = Math.floor((g.at.x + g.dir.z * a - g.dir.x * b) * V), k = Math.floor((g.at.z - g.dir.x * a - g.dir.z * b) * V), j = Math.floor((g.at.y + h - y0) * V);
      if (h > Math.max(0, b - 1)) solid[at(i, j, k)] = 0;
    }
    fires.push([g.at.x - g.dir.x * 1.6, g.at.y + 1.7, g.at.z - g.dir.z * 1.6, 2.6]);
  }

  let glow = new Float32Array(solid.length);
  const R = REACH * V;
  for (const [fx, fy, fz, power] of fires) {
    const ci = fx * V - 0.5, cj = (fy - y0) * V - 0.5, ck = fz * V - 0.5;
    for (let k = Math.max(0, Math.ceil(ck - R)); k <= Math.min(nz - 1, ck + R); k++) for (let j = Math.max(0, Math.ceil(cj - R)); j <= Math.min(ny - 1, cj + R); j++) for (let i = Math.max(0, Math.ceil(ci - R)); i <= Math.min(nx - 1, ci + R); i++) {
      const o = at(i, j, k), dx = i - ci, dy = j - cj, dz = k - ck, d = Math.hypot(dx, dy, dz);
      if (d > R || solid[o]) continue;
      let seen = true;
      for (let s = 1; s < d - 0.6 && seen; s++) if (solid[at(Math.round(ci + dx * s / d), Math.round(cj + dy * s / d), Math.round(ck + dz * s / d))]) seen = false;
      if (seen) { const m = d / V; glow[o] = glow[o]! + power * (1 - (d / R) ** 2) ** 2 / (m * m * 0.5 + 1.1); }
    }
  }
  // the sky a voxel sees: straight up and leaning to the four winds
  let sky = new Float32Array(solid.length);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (solid[at(i, j, k)]) continue;
    let s = 0;
    for (const [dx, dz, w] of [[0, 0, 0.36], [1, 0, 0.16], [-1, 0, 0.16], [0, 1, 0.16], [0, -1, 0.16]] as const) {
      let open = true;
      for (let n = 1; n < 14 && open; n++) { const x = i + dx * n, z = k + dz * n; if (x < 0 || z < 0 || x >= nx || z >= nz || j + n >= ny) break; open = !solid[at(x, j + n, z)]; }
      if (open) s += w;
    }
    sky[at(i, j, k)] = s;
  }
  // what the walls hand on: both spread through the air, and a little into the stone so no dark seam shows along it
  const spread = (from: Float32Array, own: number) => {
    const out = new Float32Array(from.length);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const o = at(i, j, k);
      let sum = 0, n = 0;
      for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] as const) if (clear(i + a, j + b, k + c)) { sum += from[at(i + a, j + b, k + c)]!; n++; }
      const near = n ? sum / n : 0;
      out[o] = solid[o] ? near : from[o]! * own + near * (1 - own);
    }
    return out;
  };
  let bounce: Float32Array = glow;
  for (let n = 0; n < 4; n++) bounce = spread(bounce, 0.35);
  glow = spread(glow, 0.8); sky = spread(sky, 0.6);
  const data = new Uint8Array(solid.length * 2);
  for (let o = 0; o < solid.length; o++) { data[o * 2] = Math.min(255, Math.sqrt((glow[o]! + bounce[o]! * 0.5) / RANGE) * 255); data[o * 2 + 1] = sky[o]! * 255; }
  // the texture runs x, up, deep
  const t = new THREE.Data3DTexture(data, nx, ny, nz);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  WARMTH.uWarm.value = t; WARMTH.uWarmAt.value.set(y0, W, ny / V, H);
  return { dispose() { t.dispose(); WARMTH.uWarm.value = null; WARMTH.uWarmAt.value.set(0, 0, 0, 0); } };
}
