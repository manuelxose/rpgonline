/**
 * Ways up (`<`) climb the same way toward a door in a tower: treads rising to an arched door in the face of a stone tower
 * that stands beyond the run's far end, its foot sunk into the rock below and its crenellated, roofed top high above.
 *
 * Ways down (`>`): an exit that sinks into the ground as a stairwell to a crypt or a lower level. The terrain steps the
 * cells down away from the side they are entered from (`descentRuns`) and lines the pit with ashlar; this module closes
 * the far end with a masonry wall pierced by an arched doorway into the dark, and rims the opening with coping stones and
 * two posts under a lintel. Any map can use it: paint `>` at the end of a path.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GameMap } from '@aoth/game-core';

/** How far a way down sinks below the ground it opens from (world units). */
export const DESCENT_DEPTH = 1.4;

/** How high a way up climbs over the ground it starts from (world units). */
export const ASCENT_RISE = 1.0;

export interface DescentRun { x0: number; y0: number; dx: number; dy: number; width: number; length: number; base: number; up: boolean }
export interface DescentCell { dx: number; dy: number; i: number; n: number; base: number; up: boolean }

/** Each `>` and `<` cell's place in its flight: the direction it goes, its step along it and the run's length. */
export function descentRuns(map: GameMap): { cells: Map<number, DescentCell>; runs: DescentRun[] } {
  const W = map.width, cells = new Map<number, DescentCell>(), runs: DescentRun[] = [];
  for (const ch of ['>', '<']) {
  const up = ch === '<';
  const down = (x: number, y: number) => map.inBounds(x, y) && map.char(x, y) === ch;
  const walk = (x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).walk;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) {
    if (!down(x, y) || cells.has(y * W + x)) continue;
    // entered from a walkable neighbour that is not itself part of the flight, the one whose flight ends against
    // something nobody walks (the wall with the door, the islet's edge)
    const run = (ex: number, ey: number) => { let n = 1; while (down(x - ex * n, y - ey * n)) n++; return n; };
    const entries = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).filter(([ex, ey]) => walk(x + ex, y + ey) && !down(x + ex, y + ey));
    const entry = entries.find(([ex, ey]) => !walk(x - ex * run(ex, ey), y - ey * run(ex, ey))) ?? entries[0];
    if (!entry) continue;
    const dx = -entry[0], dy = -entry[1], base = map.groundY(x, y);
    const n = run(entry[0], entry[1]);
    // the run's width: neighbours across, entered from the same side
    const sx = -dy, sy = dx;
    let a = 0, b = 0;
    while (down(x - sx * (a + 1), y - sy * (a + 1)) && !cells.has((y - sy * (a + 1)) * W + x - sx * (a + 1))) a++;
    while (down(x + sx * (b + 1), y + sy * (b + 1))) b++;
    for (let k = -a; k <= b; k++) for (let i = 0; i < n; i++) {
      const cx = x + sx * k + dx * i, cy = y + sy * k + dy * i;
      if (down(cx, cy)) cells.set(cy * W + cx, { dx, dy, i, n, base, up });
    }
    runs.push({ x0: x - sx * a, y0: y - sy * a, dx, dy, width: a + b + 1, length: n, base, up });
  }
  }
  return { cells, runs };
}

/** Steps per cell of a stairwell, and the height of the tread at `t` (0 at the entry, 1 at the far end of the run). */
export const DESCENT_STEPS = 3;
export function descentTread(c: DescentCell, t: number) {
  const S = DESCENT_STEPS * c.n, k = Math.min(S - 1, Math.floor(((c.i + Math.min(t, 0.999)) / c.n) * S));
  return c.up ? c.base + ASCENT_RISE * (k + 1) / S : c.base - DESCENT_DEPTH * (k + 1) / S;
}

function block(w: number, h: number, d: number, x: number, y: number, z: number, col: THREE.Color, rand: () => number, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  const n = g.getAttribute('position').count, c = col.clone().multiplyScalar(0.82 + rand() * 0.3), arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function buildDescents(map: GameMap, ashlar?: THREE.Material) {
  const group = new THREE.Group();
  group.name = 'descents';
  const { runs } = descentRuns(map);
  const disposables: { dispose(): void }[] = [];
  let seed = 71;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const stone = new THREE.Color(0x6f675b), dark = new THREE.Color(0x4a443c);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
  const voidMat = new THREE.ShaderMaterial({
    uniforms: { uGlow: { value: new THREE.Color(0x1d2a33) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // the dark of the crypt: black above, a cold breath of light low in the middle
    side: THREE.DoubleSide,
    fragmentShader: 'uniform vec3 uGlow; varying vec2 vUv; void main() { float g = (1. - smoothstep(0., .55, vUv.y)) * (1. - smoothstep(.1, .5, abs(vUv.x - .5))); gl_FragColor = vec4(uGlow * g * .9, 1.); }',
  });
  disposables.push(mat, voidMat);
  for (const r of runs) {
    const parts: THREE.BufferGeometry[] = [];
    // a way up: the wall is the tower's doorway, taller than the stairwell's end wall, with a taller door
    const w = r.width, n = r.length, D = r.up ? 2.4 : DESCENT_DEPTH, T = 0.24, course = 0.21;
    const doorW = Math.min(r.up ? 1.3 : 1.1, w * 0.55), rad = doorW / 2, doorH = r.up ? 1.35 : D - 0.42 - rad; // rectangle up to the springing, then the arch
    const inDoor = (x: number, y: number) => y < doorH ? Math.abs(x) < rad : Math.hypot(x, y - doorH) < rad;
    // far wall in courses of blocks, local frame: x across, y up from the bottom tread, z toward the far edge (0)
    for (let row = 0, y = 0; y < D + 0.02; row++, y += course) {
      let x = -w / 2 + (row % 2 ? 0.18 : 0);
      if (row % 2) parts.push(block(0.18 - 0.012, course - 0.012, T, -w / 2 + 0.09, y + course / 2, -T / 2, row % 3 ? stone : dark, rand));
      while (x < w / 2 - 0.01) {
        const len = Math.min(0.34 + rand() * 0.24, w / 2 - x);
        const cx = x + len / 2, cy = y + course / 2;
        if (!inDoor(cx, cy) && !inDoor(cx - len / 2 + 0.05, cy) && !inDoor(cx + len / 2 - 0.05, cy))
          parts.push(block(len - 0.012, course - 0.012, T, cx, cy, -T / 2, (row + Math.floor(x * 3)) % 4 ? stone : dark, rand));
        x += len;
      }
    }
    // the arch: voussoirs round the door head, a keystone, and the jambs' quoins
    for (let k = 0; k <= 8; k++) {
      const a = Math.PI * (k / 8), big = k === 4;
      const g = block(0.16, big ? 0.3 : 0.24, T + 0.04, 0, 0, 0, big ? stone.clone().multiplyScalar(1.1) : stone, rand);
      g.rotateZ(a - Math.PI / 2).translate(Math.cos(a) * (rad + 0.1), doorH + Math.sin(a) * (rad + 0.1), -T / 2);
      parts.push(g);
    }
    for (let y = 0; y < doorH; y += 0.26) for (const s of [-1, 1]) parts.push(block(0.2, 0.24, T + 0.04, s * (rad + 0.1), y + 0.13, -T / 2, stone, rand));
    // the sill and a worn step at the threshold
    parts.push(block(doorW + 0.3, 0.06, 0.36, 0, 0.03, -T - 0.1, dark, rand));
    // coping round the opening, at ground level: both long sides and the far end
    const top = D + 0.02;
    if (!r.up) {
    for (let z = -n; z < 0; z += 0.46) for (const s of [-1, 1]) parts.push(block(0.3, 0.12, 0.44, s * (w / 2), top + 0.06, z + 0.23, stone, rand, (rand() - 0.5) * 0.06));
    for (let x = -w / 2 - 0.15; x < w / 2 + 0.15; x += 0.46) parts.push(block(0.44, 0.12, 0.32, x + 0.23, top + 0.06, -0.08, stone, rand, (rand() - 0.5) * 0.06));
    // two posts at the far corners under a lintel: the crypt's gate, readable from afar
    for (const s of [-1, 1]) {
      parts.push(block(0.26, 0.7, 0.26, s * (w / 2 + 0.02), top + 0.47, -0.1, dark, rand));
      parts.push(block(0.32, 0.08, 0.32, s * (w / 2 + 0.02), top + 0.86, -0.1, stone, rand));
    }
    parts.push(block(w + 0.5, 0.14, 0.3, 0, top + 0.97, -0.1, stone, rand));
    }
    const geo = mergeGeometries(parts.map((g) => g.toNonIndexed()));
    parts.forEach((g) => g.dispose());
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.raycast = () => {};
    // the doorway's dark, a hair behind the wall's face
    const shape = new THREE.Shape();
    shape.moveTo(-rad, 0); shape.lineTo(rad, 0); shape.lineTo(rad, doorH); shape.absarc(0, doorH, rad, 0, Math.PI, false); shape.lineTo(-rad, 0);
    const dg = new THREE.ShapeGeometry(shape, 16);
    const uv = dg.getAttribute('uv') as THREE.BufferAttribute, pos = dg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / doorW + 0.5, pos.getY(i) / (doorH + rad));
    dg.translate(0, 0, -T * 0.6);
    const door = new THREE.Mesh(dg, voidMat);
    door.raycast = () => {};
    const frame = new THREE.Group();
    frame.add(mesh, door);
    // local z = 0 is the far edge of the run, +z points down the stairs: turn it onto (dx, dy)
    const cx = r.x0 + 0.5 + (-r.dy) * (w - 1) / 2 + r.dx * (n - 0.5), cz = r.y0 + 0.5 + r.dx * (w - 1) / 2 + r.dy * (n - 0.5);
    frame.position.set(cx, r.up ? r.base + ASCENT_RISE : r.base - D, cz);
    if (r.up) { const t = towerMesh(ashlar ?? mat, rand); frame.add(t); disposables.push(t.geometry); }
    frame.rotation.y = Math.atan2(r.dx, r.dy);
    group.add(frame);
    disposables.push(geo, dg);
  }
  return { group, dispose() { disposables.forEach((d) => d.dispose()); group.removeFromParent(); } };
}

/**
 * The tower a way up climbs into, in the doorway's frame (z = 0 its face, +z into it): an octagon of ashlar on a battered
 * plinth sunk into the rock below, string courses, arrow slits, a crenellated parapet and a slate cone.
 */
function towerMesh(mat: THREE.Material, rand: () => number) {
  const R = 3, ap = R * Math.cos(Math.PI / 8), parts: THREE.BufferGeometry[] = [];
  const stone = new THREE.Color(0x8d8576), dark = new THREE.Color(0x2a2522), slate = new THREE.Color(0x3d4148);
  const oct = (r0: number, r1: number, h: number, y: number, col: THREE.Color) => {
    const g = new THREE.CylinderGeometry(r1, r0, h, 8, Math.max(1, Math.round(h / 1.2)), true).rotateY(Math.PI / 8).translate(0, y + h / 2, ap);
    return paint(g, col, rand);
  };
  parts.push(oct(R * 1.14, R * 1.04, 9.4, -9.4, stone.clone().multiplyScalar(0.85))); // plinth, battered, down into the rock
  parts.push(oct(R, R, 10, 0, stone));
  for (const y of [3.4, 6.8]) parts.push(oct(R * 1.05, R * 1.05, 0.16, y, stone.clone().multiplyScalar(1.1)));
  parts.push(oct(R * 1.1, R * 1.1, 0.9, 9.4, stone)); // the parapet's wall, corbelled out
  // merlons round the parapet
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + Math.PI / 16;
    parts.push(block(0.55, 0.55, 0.4, Math.sin(a) * R * 1.07, 10.55, ap + Math.cos(a) * R * 1.07, stone, rand, a));
  }
  parts.push(paint(new THREE.ConeGeometry(R * 0.98, 4.6, 8).rotateY(Math.PI / 8).translate(0, 10.3 + 2.3, ap), slate, rand));
  // arrow slits on every face but the door's, and one high over the door
  for (let f = 0; f < 8; f++) {
    const a = Math.PI + (f / 8) * Math.PI * 2; // f = 0 faces the doorway (-z)
    for (const y of f ? [2.6, 5.6, 8.4] : [5.6, 8.4]) parts.push(block(0.14, 0.7, 0.08, Math.sin(a) * ap * 1.005, y, ap + Math.cos(a) * ap * 1.005, dark, rand, a));
  }
  const geo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  parts.forEach((g) => g.dispose());
  // world-scaled UVs for the ashlar: round the octagon and up
  const pos = geo.getAttribute('position') as THREE.BufferAttribute, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i) - ap; uv[i * 2] = Math.atan2(x, z) * R; uv[i * 2 + 1] = y; } // finer than the board's walls: a tower this tall in big blocks reads as a chimney
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  m.raycast = () => {};
  m.name = 'tower';
  return m;
}

function paint(g: THREE.BufferGeometry, col: THREE.Color, rand: () => number) {
  const n = g.getAttribute('position').count, c = col.clone().multiplyScalar(0.9 + rand() * 0.15), arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
