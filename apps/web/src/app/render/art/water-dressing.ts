/**
 * What makes still water read as a pond and not a green slab: water clear and pale where it is shallow at the shore,
 * dark where it is deep; banks of wet mud with reeds and pebbles along the edge; and, in every pond big enough, the
 * remains of a cart that went in long ago (wheels, broken bed, the shaft sticking out). Used by terrain.ts for every
 * body of water on the board, so any map painted in the editor gets them.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from '@aoth/game-core';
import type { Quality } from './contracts';
import type { TerrainShape } from './terrain';
import { riverSource } from './waterfall';

type Pred = (x: number, y: number) => boolean;

/** Distance from a point to the nearest cell that passes `pred`, searched `r` cells around (r + 1 when none is found). */
export function distTo(map: GameMap, px: number, pz: number, pred: Pred, r = 3) {
  let best = r + 1;
  const fx = Math.floor(px), fz = Math.floor(pz);
  for (let cy = fz - r; cy <= fz + r; cy++) for (let cx = fx - r; cx <= fx + r; cx++) {
    if (!map.inBounds(cx, cy) || !pred(cx, cy)) continue;
    const dx = Math.max(cx - px, 0, px - cx - 1), dz = Math.max(cy - pz, 0, pz - cy - 1);
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

/** Bodies of water (4-connected) as lists of cell indices. */
export function waterBodies(map: GameMap, isWater: Pred): number[][] {
  const W = map.width, seen = new Uint8Array(W * map.height), out: number[][] = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !isWater(i % W, Math.floor(i / W))) continue;
    const body: number[] = [], stack = [i];
    seen[i] = 1;
    while (stack.length) {
      const c = stack.pop()!, x = c % W, y = Math.floor(c / W);
      body.push(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx = x + dx, ny = y + dy, n = ny * W + nx;
        if (map.inBounds(nx, ny) && !seen[n] && isWater(nx, ny)) { seen[n] = 1; stack.push(n); }
      }
    }
    out.push(body);
  }
  return out;
}

/**
 * Cells of running water: a body with falls in it, one that reaches the board's edge (where a river comes in or goes
 * out), a long thin one (a stream, at most 2 wide and 5 or more long) or a big one. The rest is still water: ponds and pools.
 */
export function riverCells(map: GameMap, isWater: Pred): Set<number> {
  const W = map.width, H = map.height, out = new Set<number>();
  for (const body of map.def.upper ? [] : waterBodies(map, isWater)) {
    const xs = body.map((c) => c % W), ys = body.map((c) => Math.floor(c / W));
    const bw = Math.max(...xs) - Math.min(...xs) + 1, bh = Math.max(...ys) - Math.min(...ys) + 1;
    const running = body.length >= 40 || (Math.max(bw, bh) >= 5 && Math.min(bw, bh) <= 2)
      || body.some((c, i) => xs[i] === 0 || ys[i] === 0 || xs[i] === W - 1 || ys[i] === H - 1 || map.terrainAt(xs[i]!, ys[i]!).kind === 'falls');
    if (running) body.forEach((c) => out.add(c));
  }
  return out;
}

// rivers run blue; ponds are still and darker, a clear peaty teal, never the green of rotten water
const TINTS = {
  river: { shallow: new THREE.Color(0x5b8ea8), deep: new THREE.Color(0x0e2a42), foam: new THREE.Color(0xd8e8f0) },
  pond: { shallow: new THREE.Color(0x46646c), deep: new THREE.Color(0x0d1b22), foam: new THREE.Color(0xbac9cc) },
};
/** The same for a river under the open sky, by how deep it runs at that point. */
export function riverTint(map: GameMap, depth: number): [number, number, number, number] {
  const own = map.def.environment?.water, t = THREE.MathUtils.smoothstep(depth, 0.04, 0.42);
  const c = (own ? new THREE.Color(own.shallow) : TINTS.river.shallow.clone()).lerp(own ? new THREE.Color(own.deep) : TINTS.river.deep, t);
  return [c.r, c.g, c.b, THREE.MathUtils.smoothstep(depth, -0.02, 0.09) * 0.42 + t * 0.5];
}
/** RGBA per vertex of the water sheet: a pale lip at the very edge, clear shallows, dark and opaque in the middle. */
export function waterTint(map: GameMap, isWater: Pred, x: number, z: number, river = false, edged = true): [number, number, number, number] {
  const d = distTo(map, x, z, (cx, cy) => !isWater(cx, cy), 3), k = river ? TINTS.river : TINTS.pond;
  const t = THREE.MathUtils.smoothstep(d, 0, 1.6), lip = edged ? 1 - THREE.MathUtils.smoothstep(d, 0, 0.14) : 0; // no lip along the grid where the bank slopes into the water
  const own = map.def.environment?.water; // the map's own water, else the river's or the pond's
  const c = (own ? new THREE.Color(own.shallow) : k.shallow.clone()).lerp(own ? new THREE.Color(own.deep) : k.deep, t).lerp(k.foam, lip * 0.35);
  return [c.r, c.g, c.b, 0.5 + t * 0.4 + lip * 0.08];
}

/** How much the ground at a point is darkened by the water next to it (0 dry, 1 at the waterline). */
export function wetness(map: GameMap, isWater: Pred, x: number, z: number) {
  return 1 - THREE.MathUtils.smoothstep(distTo(map, x, z, isWater, 1), 0, 0.55);
}

function paint(g: THREE.BufferGeometry, col: THREE.Color, rand: () => number) {
  const n = g.getAttribute('position').count, arr = new Float32Array(n * 3);
  const c = col.clone().multiplyScalar(0.8 + rand() * 0.35);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g.index ? g.toNonIndexed() : g;
}

/** A cart's remains on a riverbed at y = 0, about 2 x 1.4 cells. `deep`: the water is deep enough to hide most of it, so a wheel and the shaft break the surface. */
export function wreckGeometry(seed: number, deep: boolean, depth: number) {
  let s = seed * 7919 + 13;
  const rand = () => ((s = Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const wood = new THREE.Color(0x3a2a1c), slime = new THREE.Color(0x34401f), iron = new THREE.Color(0x3d3430);
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, col: THREE.Color) => paint(new THREE.BoxGeometry(w, h, d), col, rand);
  const wheel = (broken: number) => {
    const g: THREE.BufferGeometry[] = [paint(new THREE.TorusGeometry(0.42, 0.05, 5, 16), iron, rand), paint(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8).rotateX(Math.PI / 2), wood, rand)];
    for (let k = 0; k < 8; k++) if (k >= broken) g.push(box(0.05, 0.4, 0.05, wood).translate(0, 0.21, 0).rotateZ((k / 8) * Math.PI * 2));
    const m = mergeGeometries(g)!;
    g.forEach((p) => p.dispose());
    return m;
  };
  // a wheel lying almost flat on the bed, two spokes gone
  parts.push(wheel(2).rotateX(Math.PI / 2 - 0.18).rotateY(rand() * 3).translate(-0.55, 0.08, 0.35));
  // the bed's planks, broken off at different lengths, settled askew, and one side rail
  for (let k = 0; k < 5; k++) {
    const len = 0.6 + rand() * 0.7;
    parts.push(box(len, 0.05, 0.2, k % 2 ? wood : slime).rotateZ((rand() - 0.5) * 0.25).rotateY((rand() - 0.5) * 0.3).translate(0.25 + (rand() - 0.5) * 0.2, 0.05 + k * 0.012, -0.45 + k * 0.21));
  }
  parts.push(box(1.5, 0.09, 0.09, wood).rotateZ(0.12).translate(0.3, 0.1, -0.6));
  parts.push(box(0.12, 0.12, 1.1, slime).translate(0.05, 0.08, -0.05)); // the axle
  if (deep) {
    // the other wheel still on its stub, leaning, its rim out of the water
    const tilt = 1.15, cy = Math.max(0.2, depth + 0.18 - 0.42 * Math.sin(tilt));
    parts.push(wheel(1).rotateX(Math.PI / 2 - tilt).translate(0.2, cy, 0.52));
    // the shaft, sticking up out of the water at a slant
    parts.push(box(0.08, 0.08, 1.7, wood).rotateX(-0.5).translate(0.95, 0.42, 0.15));
    // a barrel on its side, half sunk in the silt
    parts.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.46, 10).rotateZ(Math.PI / 2), wood, rand).translate(-0.45, 0.14, -0.55));
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  g.computeVertexNormals();
  return g;
}

export function buildWaterDressing(map: GameMap, shape: TerrainShape, quality: Quality, isWater: Pred, kit: { pebble: THREE.BufferGeometry; blades: THREE.Texture }) {
  const group = new THREE.Group();
  group.name = 'water-dressing';
  const W = map.width, disposables: { dispose(): void }[] = [kit.pebble];
  const hash = (x: number, y: number, k = 0) => { let h = (x * 73856093) ^ (y * 19349663) ^ (k * 83492791); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const kind = (x: number, y: number) => map.terrainAt(x, y).kind;
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  // ---- reeds and pebbles along every shore: on the land's rim and in the shallow water's edge, never on a figure's spot
  const reeds: THREE.Matrix4[] = [], pebbles: THREE.Matrix4[] = [];
  const perCell = quality === 'low' ? 2 : quality === 'medium' ? 4 : 7;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    if (map.hasRoof(x, y) || map.def.environment?.look === 'vault') continue; // nothing grows in a covered canal
    const wet = isWater(x, y), k = kind(x, y);
    if (map.groundAt(x, y) === 'stone' || (wet ? k !== 'water' : !['floor', 'tree', 'thicket', 'boulder'].includes(k))) continue; // nothing grows in a paved basin
    if (!wet && distTo(map, x + 0.5, y + 0.5, isWater, 1) > 0.6) continue;
    const walk = map.terrainAt(x, y).walk;
    for (let i = 0; i < perCell; i++) {
      const u = 0.06 + hash(x, y, 100 + i) * 0.88, v = 0.06 + hash(x, y, 200 + i) * 0.88;
      if (walk && Math.abs(u - 0.5) < 0.26 && Math.abs(v - 0.5) < 0.26) continue;
      const d = wet ? distTo(map, x + u, y + v, (cx, cy) => !isWater(cx, cy), 1) : distTo(map, x + u, y + v, isWater, 1);
      if (d > (wet ? 0.3 : 0.35)) continue;
      const h = shape.heightAt(x, y, u, v), r = hash(x, y, 300 + i);
      q.setFromAxisAngle(up, r * Math.PI * 2);
      if (r < 0.55) {
        const s = 0.32 + hash(x, y, 400 + i) * 0.38;
        reeds.push(new THREE.Matrix4().compose(new THREE.Vector3(x + u, wet ? map.groundY(x, y) - 0.12 : h - 0.02, y + v), q, new THREE.Vector3(s * 0.8, s * 1.9, s * 0.8)));
      } else {
        const s = 0.14 + hash(x, y, 500 + i) * 0.16;
        pebbles.push(new THREE.Matrix4().compose(new THREE.Vector3(x + u, (wet ? map.groundY(x, y) - 0.1 : h) - 0.06, y + v), q, new THREE.Vector3(s * 1.3, s * 0.7, s)));
      }
    }
  }
  if (reeds.length) {
    const cross = mergeGeometries([new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(Math.PI / 2)])!;
    const mat = new THREE.MeshStandardMaterial({ map: kit.blades, alphaTest: 0.5, side: THREE.DoubleSide, color: 0x4a5428, roughness: 1 });
    const m = new THREE.InstancedMesh(cross, mat, reeds.length);
    reeds.forEach((x, i) => m.setMatrixAt(i, x));
    m.receiveShadow = true;
    m.raycast = () => {};
    group.add(m);
    disposables.push(cross, mat);
  }
  if (pebbles.length) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const m = new THREE.InstancedMesh(kit.pebble, mat, pebbles.length);
    pebbles.forEach((x, i) => m.setMatrixAt(i, x));
    m.castShadow = m.receiveShadow = true;
    m.raycast = () => {};
    group.add(m);
    disposables.push(mat);
  }
  // ---- a cart gone into each pond: in its deepest cell, the deep part's middle when it has one; none at the head of a castle's falls
  const wmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  disposables.push(wmat);
  for (const body of map.def.upper ? [] : waterBodies(map, isWater)) {
    const still = body.filter((c) => { const kk = kind(c % W, Math.floor(c / W)); return kk === 'water' || kk === 'deep'; });
    if (still.length < 6 || map.def.environment?.look === 'vault' || still.some((c) => map.hasRoof(c % W, Math.floor(c / W))) || map.def.decor.some((d) => d.kind === 'sunken_boat' && body.includes(d.y * W + d.x))) continue; // the map has put its own wreck there
    const room = (c: number) => distTo(map, (c % W) + 0.5, Math.floor(c / W) + 0.5, (cx, cy) => !isWater(cx, cy) || kind(cx, cy) === 'falls', 3);
    // one wreck per pond, and one more for every 60 cells of a long river, spread apart
    const picks: number[] = [];
    const ranked = [...still].sort((a, b) => room(b) - room(a) || hash(a % W, a, 7) - hash(b % W, b, 7));
    for (const c of ranked) {
      if (picks.length >= Math.max(1, Math.floor(still.length / 60))) break;
      if (room(c) < 1 || picks.some((p) => Math.hypot((p % W) - (c % W), Math.floor(p / W) - Math.floor(c / W)) < 8)) continue;
      picks.push(c);
    }
    for (const c of picks) {
      const x = c % W, y = Math.floor(c / W), deep = kind(x, y) === 'deep';
      const bed = shape.heightAt(x, y), depth = map.groundY(x, y) - 0.05 - bed;
      const g = wreckGeometry(c, deep, depth);
      const m = new THREE.Mesh(g, wmat);
      m.position.set(x + 0.5, bed - 0.02, y + 0.5);
      m.rotation.y = hash(x, y, 11) * Math.PI * 2;
      m.scale.setScalar(room(c) < 1.5 ? 0.8 : 1);
      m.castShadow = m.receiveShadow = true;
      m.raycast = () => {};
      group.add(m);
      disposables.push(g);
    }
  }
  // ---- the river breaking on its stepping stones: a ring of foam round each stone and a wake trailing downstream
  const rivers = riverCells(map, isWater), src = riverSource(map)?.edge;
  const stones = [...rivers].filter((c) => (kind(c % W, Math.floor(c / W)) as string) === 'stepstone'); // stepping stones (':'); the cast keeps this building before the kind lands in game-core
  if (stones.length) {
    const mat = breakMaterial(map.def.environment?.look ? 0.24 : 1);
    const geo = new THREE.PlaneGeometry(1.9, 3, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.55); // +z downstream
    for (const c of stones) {
      const x = c % W, y = Math.floor(c / W);
      // downstream: away from the source edge along a river that runs north-south, else along the body's own run
      const ns = !isWater(x - 1, y) || !isWater(x + 1, y) || src !== undefined;
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x + 0.5, map.groundY(x, y) - 0.035, y + 0.5);
      m.rotation.y = ns ? (src === 'S' ? Math.PI : 0) : Math.PI / 2;
      m.renderOrder = 3;
      m.raycast = () => {};
      m.onBeforeRender = () => { mat.uniforms['uTime']!.value = performance.now() / 1000; };
      group.add(m);
    }
    disposables.push(geo, mat);
  }
  return { group, dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };
}

/** Foam where running water meets a stone: bunched against its upstream face, torn into streaks that drift off downstream. */
function breakMaterial(strength = 1) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uStrength: { value: strength } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uTime, uStrength;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() {
        vec2 p = vP;
        // squashed upstream (the water piles against the stone), stretched downstream into a wake
        float r = length(vec2(p.x * (1. + max(p.y, 0.) * 0.25), p.y < 0. ? p.y * 1.5 : p.y * 0.42));
        float ring = smoothstep(0.38, 0.46, r) * (1. - smoothstep(0.46, 0.74, r));
        float flow = n(vec2(p.x * 7., p.y * 2.6 - uTime * 1.6)) * 0.6 + n(vec2(p.x * 15., p.y * 5. - uTime * 2.4)) * 0.4;
        float a = ring * smoothstep(0.45, 0.85, flow + ring * 0.2) * 0.55;
        a *= 1. - smoothstep(0.6, 1.2, p.y); // the wake dies out
        gl_FragColor = vec4(vec3(0.72, 0.8, 0.85), a * uStrength); // below bloom's threshold: foam, not a light
      }`,
  });
}
