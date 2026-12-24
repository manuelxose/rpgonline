/**
 * Caves under the ground (MapDef.roof): a lower level stacked under the outdoor terrain. The terrain draws the rock over a
 * cave as a mesh of its own (Terrain.roof) and leaves only a lintel over each mouth; this module draws what lies under it:
 * the floor (flat, or stepped where a stair runs inside), the walls up to the top of the rock, the Blender kit
 * (art/scripts/raven_grotto.py: wall boulders, stalagmites, the arch round each mouth) and a dim fill light. The board shows
 * it by cutting the roof away (Board.setViewLevel): walls facing away from the camera then fold away like the dungeon's.
 */
import * as THREE from 'three';
import { castlePlan } from './modelled-castle';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { GameMap } from '@aoth/game-core';
import { rockSurface, sliced } from './fortress';
import { loadKit } from './kit-props';
import { ashlarDetail, caveCeiling, rockDetail, type TerrainShape } from './terrain';

/** One side of a cave cell facing solid rock (a wall) or the open air it steps out to (a mouth). */
interface Side { x: number; y: number; dx: number; dy: number; floor: number; ceil: number; top: number }

const N = 4; // floor subdivisions per cell: enough for the four treads of a stair
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;

/** The sides of every cave cell, split into walls and mouths. */
export function caveSides(map: GameMap, shape: Pick<TerrainShape, 'caveFloor'>) {
  const walls: Side[] = [], mouths: Side[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (!map.hasRoof(x, y)) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (map.hasRoof(nx, ny)) continue;
      const side = { x, y, dx, dy, floor: shape.caveFloor(x, y, 0.5 + dx * 0.5, 0.5 + dy * 0.5), ceil: caveCeiling(map, x, y), top: map.surfaceY(x, y, 1) };
      const mouth = map.inBounds(nx, ny) && map.terrainAt(nx, ny).walk && map.terrainAt(x, y).walk && map.canClimb(x, y, nx, ny);
      (mouth ? mouths : walls).push(side);
    }
  }
  return { walls, mouths };
}

export interface Cave {
  group: THREE.Group;
  /** The cave floor, for picking a cell inside the cave (z 0) while the roof is cut away. */
  floor: THREE.Mesh;
  /** Lights and the near walls follow the view: `open` when the roof is cut away. */
  update(t: number, eye: THREE.Vector3, open: boolean): void;
  dispose(): void;
}

export function buildCave(map: GameMap, shape: TerrainShape): Cave | null {
  const W = map.width, cells: [number, number][] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < W; x++) if (map.hasRoof(x, y)) cells.push([x, y]);
  if (!cells.length) return null;
  const group = new THREE.Group();
  group.name = 'cave';
  const disposables: { dispose(): void }[] = [];
  const crag = !!map.def.upper; // under a castle's crags: the same rock, and pools that lie in it
  const pooled = (x: number, y: number) => (crag && ['water', 'deep'].includes(map.terrainAt(x, y).kind) ? 0.4 : 0);
  const pos: number[] = [], col: number[] = [], uv: number[] = [];
  const dark = new THREE.Color(0x3a352f), damp = new THREE.Color(0x2a2724);
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, k: number[], scale = 1.2) => {
    for (const [i, p] of [[0, a], [1, b], [2, c], [0, a], [2, c], [3, d]] as const) {
      pos.push(p.x, p.y, p.z);
      const g = k[i]!;
      col.push(dark.r * g, dark.g * g, dark.b * g);
      uv.push((p.x + p.z) * scale, p.y * scale);
    }
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ---- floor: N x N flat pieces at the floor's height, risers wherever two pieces (in this cell or the next) differ
  const h = (x: number, y: number, i: number, j: number) => shape.caveFloor(x, y, (i + 0.5) / N, (j + 0.5) / N) - pooled(x, y);
  const sub = (gx: number, gy: number) => { const x = Math.floor(gx / N), y = Math.floor(gy / N); return map.hasRoof(x, y) ? h(x, y, gx - x * N, gy - y * N) : null; };
  const fpos: number[] = [], fcol: number[] = [], fuv: number[] = [];
  const fquad = (pts: THREE.Vector3[], g: number) => { // the floor material is double-sided: risers face either way
    for (const i of [0, 1, 2, 0, 2, 3]) { const p = pts[i]!; fpos.push(p.x, p.y, p.z); fcol.push(0.5 * g, 0.47 * g, 0.42 * g); fuv.push(p.x * 1.3, p.z * 1.3 + p.y); }
  };
  for (const [x, y] of cells) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const gx = x * N + i, gy = y * N + j, y0 = sub(gx, gy)!, s = 1 / N, wx = x + i * s, wz = y + j * s;
    const g = 0.85 + ((gx * 7 + gy * 13) % 5) * 0.05;
    fquad([V(wx, y0, wz), V(wx, y0, wz + s), V(wx + s, y0, wz + s), V(wx + s, y0, wz)], g);
    // risers toward +x and +z (each shared edge once)
    const rx = sub(gx + 1, gy), rz = sub(gx, gy + 1);
    if (rx !== null && Math.abs(rx - y0) > 0.01) { const lo = Math.min(rx, y0), hi = Math.max(rx, y0); fquad([V(wx + s, lo, wz), V(wx + s, lo, wz + s), V(wx + s, hi, wz + s), V(wx + s, hi, wz)], 0.7); }
    if (rz !== null && Math.abs(rz - y0) > 0.01) { const lo = Math.min(rz, y0), hi = Math.max(rz, y0); fquad([V(wx, lo, wz + s), V(wx + s, lo, wz + s), V(wx + s, hi, wz + s), V(wx, hi, wz + s)], 0.7); }
  }
  const rd = rockDetail(); // cached and shared with the terrain: never disposed here
  const floorGeo = new THREE.BufferGeometry();
  floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(fpos, 3));
  floorGeo.setAttribute('color', new THREE.Float32BufferAttribute(fcol, 3));
  floorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
  floorGeo.computeVertexNormals();
  const twilight = map.def.environment?.look === 'twilight', slab = twilight ? new THREE.TextureLoader().load('/assets/textures/twilight/slab.webp') : null;
  if (slab) { slab.wrapS = slab.wrapT = THREE.RepeatWrapping; slab.repeat.setScalar(0.24); slab.colorSpace = THREE.SRGBColorSpace; slab.anisotropy = 8; disposables.push(slab); }
  const fd = ashlarDetail(); // flagstones: the rock's strata laid flat read as planks
  const floorMat = crag ? sliced(rockSurface(new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.42, 1.3), side: THREE.DoubleSide }))) : new THREE.MeshStandardMaterial({ vertexColors: true, ...(slab ? { map: slab, roughness: 0.62, color: new THREE.Color(1.5, 1.42, 1.3) } : { map: fd.map, normalMap: fd.normalMap, roughness: 0.86, color: 0x9a948a }), side: THREE.DoubleSide });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.name = 'cave-floor';
  floor.receiveShadow = floor.castShadow = true;
  group.add(floor);

  // ---- walls: from the floor to the top of the rock, facing into the cave; the crust above the ceiling reads as the cut
  const { walls, mouths } = caveSides(map, shape);
  const wallFace = (s: Side, b: number, t: number, k: number[]) => {
    // the edge of the cell on side (dx, dy), seen from inside: left to right
    const ex = s.x + 0.5 + s.dx * 0.5, ez = s.y + 0.5 + s.dy * 0.5, ax = -s.dy * 0.5, az = s.dx * 0.5;
    quad(V(ex - ax, b, ez - az), V(ex + ax, b, ez + az), V(ex + ax, t, ez + az), V(ex - ax, t, ez - az), k);
  };
  for (const s of walls) {
    wallFace(s, s.floor - 0.05, s.ceil, [0.45, 0.45, 0.8, 0.8]);
    wallFace(s, s.ceil, s.top, [1.1, 1.1, 1.3, 1.3]); // the crust: paler, it is what a cut through the hill shows
  }
  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  wallGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  wallGeo.computeVertexNormals();
  const wallMat = crag ? sliced(rockSurface(new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color().setScalar(9), side: THREE.FrontSide }))) : new THREE.MeshStandardMaterial({ vertexColors: true, map: rd.map, normalMap: rd.normalMap, roughness: 0.9, side: THREE.FrontSide });
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.name = 'cave-walls';
  wallMesh.receiveShadow = wallMesh.castShadow = true; // the sun stays out of the hill
  group.add(wallMesh);
  disposables.push(floorGeo, floorMat, wallGeo, wallMat);

  // ---- the Blender kit: boulders on every wall, stalagmites in corners against the rock, an arch round every mouth
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const panels: { mesh: THREE.InstancedMesh; normals: THREE.Vector3[]; centres: THREE.Vector3[]; base: THREE.Matrix4[] }[] = [];
  let disposed = false;
  const place = (model: string, mats: THREE.Matrix4[], track?: { normals: THREE.Vector3[]; centres: THREE.Vector3[] }) => {
    if (!mats.length) return;
    loader.loadAsync(`/assets/models/environment/${model}.glb`).then((gltf) => {
      if (disposed) return;
      let src: THREE.Mesh | null = null;
      gltf.scene.traverse((o) => { if (!src && (o as THREE.Mesh).isMesh) src = o as THREE.Mesh; });
      if (!src) return;
      const m = src as THREE.Mesh;
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.flatShading = true;
      const inst = new THREE.InstancedMesh(m.geometry, mat, mats.length);
      mats.forEach((x, i) => inst.setMatrixAt(i, x));
      inst.castShadow = inst.receiveShadow = true;
      inst.raycast = () => {};
      inst.name = `cave-${model}`;
      group.add(inst);
      disposables.push(m.geometry, mat);
      if (track) panels.push({ mesh: inst, ...track, base: mats.map((x) => x.clone()) });
    }).catch((e) => console.error('[cave]', model, e));
  };
  /** The same for the abbey's masonry (kit-props.ts): a piece has several materials and its geometry is shared. */
  const build = (model: string, mats: THREE.Matrix4[], track?: { normals: THREE.Vector3[]; centres: THREE.Vector3[] }) => {
    if (mats.length) loadKit(`rellegar_${model}`).then((parts) => {
      if (disposed) return;
      for (const p of parts) {
        const inst = new THREE.InstancedMesh(p.geometry, p.material, mats.length);
        mats.forEach((x, i) => inst.setMatrixAt(i, x));
        inst.castShadow = inst.receiveShadow = true;
        inst.raycast = () => {};
        inst.name = `masonry-${model}`;
        group.add(inst);
        disposables.push(inst);
        if (track) panels.push({ mesh: inst, ...track, base: mats });
      }
    }).catch((e) => console.error('[cave]', model, e));
  };
  const masonry = map.def.roofKit === 'masonry';
  const turn = (dx: number, dy: number) => Math.atan2(-dx, -dy); // the piece's +z (into the cave) points away from the rock
  const wallMats: THREE.Matrix4[] = [], normals: THREE.Vector3[] = [], centres: THREE.Vector3[] = [];
  const key = (x: number, y: number, dx: number, dy: number) => `${x},${y},${dx},${dy}`;
  const sides = new Map(walls.map((s) => [key(s.x, s.y, s.dx, s.dy), s]));
  const crustMats: THREE.Matrix4[] = [], pierMats: THREE.Matrix4[] = [], pierNormals: THREE.Vector3[] = [], pierCentres: THREE.Vector3[] = [];
  for (const s of walls) {
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn(s.dx, s.dy));
    // the piece's origin is its left foot at the wall plane: from inside, left is (-dy, dx) rotated with it
    const ex = s.x + 0.5 + s.dx * 0.5, ez = s.y + 0.5 + s.dy * 0.5;
    const local = new THREE.Vector3(-0.5, 0, 0).applyQuaternion(q);
    if (masonry) {
      const at = (y: number, k: number) => new THREE.Matrix4().compose(V(ex + local.x, y, ez + local.z), q, V(1, k, 1));
      wallMats.push(at(s.floor - 0.02, (s.ceil - s.floor + 0.02) / 1.75));
      crustMats.push(at(s.ceil, s.top - s.ceil));
      normals.push(V(-s.dx, 0, -s.dy));
      centres.push(V(ex, (s.floor + s.ceil) / 2, ez));
      // a pier on every other joint of a straight stretch of wall
      const nx = s.x - s.dy, ny = s.y + s.dx, next = sides.get(key(nx, ny, s.dx, s.dy));
      if (next && Math.abs(next.floor - s.floor) < 0.1 && (s.x + s.y) % 2 === 0) {
        const jx = ex - s.dy / 2, jz = ez + s.dx / 2;
        pierMats.push(new THREE.Matrix4().compose(V(jx, s.floor, jz), q, V(1, (s.ceil - s.floor) / 1.75, 1)));
        pierNormals.push(V(-s.dx, 0, -s.dy));
        pierCentres.push(V(jx, s.floor, jz));
      }
      continue;
    }
    // courses of the 1-tall piece stacked up to the ceiling, never stretched past 1.15
    const hgt = s.ceil - s.floor + 0.05, rows = Math.ceil(hgt / 1.15), k = hgt / rows;
    for (let r = 0; r < rows; r++) {
      wallMats.push(new THREE.Matrix4().compose(V(ex + local.x, s.floor - 0.03 + r * k, ez + local.z), q, V(1, k, 1)));
      normals.push(V(-s.dx, 0, -s.dy));
      centres.push(V(ex, (s.floor + s.ceil) / 2, ez));
    }
  }
  if (masonry) {
    build('wall', wallMats, { normals, centres });
    build('crust', crustMats, { normals, centres });
    build('buttress', pierMats, { normals: pierNormals, centres: pierCentres });
  } else place('cave_wall', wallMats, { normals, centres });
  const hash = (x: number, y: number) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const mites: THREE.Matrix4[] = [];
  if (!masonry) for (const [x, y] of cells) {
    if (map.terrainAt(x, y).kind !== 'floor' || map.char(x, y) !== '.' || hash(x, y) > 0.55 || mouths.some((s) => s.x === x && s.y === y)) continue; // a mouth stays clear
    // a corner where two walls meet, or the middle of a wall's foot
    const near = DIRS.filter(([dx, dy]) => !map.hasRoof(x + dx, y + dy) && !(map.inBounds(x + dx, y + dy) && map.terrainAt(x + dx, y + dy).walk && map.canClimb(x, y, x + dx, y + dy)));
    if (!near.length) continue;
    const ox = near.reduce((a, [dx]) => a + dx, 0), oy = near.reduce((a, [, dy]) => a + dy, 0);
    const cx = x + 0.5 + Math.sign(ox) * 0.3, cz = y + 0.5 + Math.sign(oy) * 0.3;
    const s = 0.8 + hash(y, x) * 0.5;
    mites.push(new THREE.Matrix4().compose(V(cx, shape.caveFloor(x, y), cz), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), hash(x + 3, y) * 6.3), V(s, s, s)));
  }
  place('cave_stalagmites', mites);
  // the rooms of a modelled castle have mouths of their own
  (masonry ? (m: THREE.Matrix4[]) => build('doorway', m) : (m: THREE.Matrix4[]) => place('cave_arch', m))((castlePlan(map) ? [] : mouths).map((s) => {
    const q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), turn(s.dx, s.dy));
    return new THREE.Matrix4().compose(V(s.x + 0.5 + s.dx * 0.5, s.floor, s.y + 0.5 + s.dy * 0.5), q, V(1, (s.ceil - s.floor) / 1.75, 1));
  }));

  // ---- light: a warm glow at the back while the cave is open to view, and torchlight at each mouth, always on so the way in
  // shows from outside
  let cx = 0, cy = 0, cz = 0;
  for (const [x, y] of cells) { cx += x + 0.5; cz += y + 0.5; cy += caveCeiling(map, x, y) - 0.4; }
  const fill = new THREE.PointLight(0xffb070, 0, 7, 1.4);
  fill.position.set(cx / cells.length, cy / cells.length, cz / cells.length);
  group.add(fill);
  // covered water shines in the twilight look (twilightWater in terrain.ts): a cold light over every few cells of it
  const pools = twilight ? cells.filter(([x, y]) => ['water', 'deep'].includes(map.terrainAt(x, y).kind)).filter((_, i) => i % 7 === 3).slice(0, 4).map(([x, y]) => {
    const l = new THREE.PointLight(0x3fb4ff, 0, 6.5, 1.6);
    l.position.set(x + 0.5, shape.caveFloor(x, y) + 1.7, y + 0.5);
    group.add(l);
    return l;
  }) : [];
  const glows = mouths.map((s) => {
    const l = new THREE.PointLight(0xffa860, 0, 4, 1.5);
    l.position.set(s.x + 0.5 + s.dx * 0.35, s.floor + 0.9, s.y + 0.5 + s.dy * 0.35);
    group.add(l);
    return l;
  });

  const zero = new THREE.Matrix4().makeScale(0, 0, 0), to = new THREE.Vector3();
  return {
    group, floor,
    update(t, eye, open) {
      fill.intensity = open && !twilight ? 3.2 * (0.92 + Math.sin(t * 2.3) * 0.05 + Math.sin(t * 7.1) * 0.03) : 0;
      for (const l of pools) l.intensity = open ? 3.4 * (0.9 + Math.sin(t * 0.9 + l.position.z) * 0.1) : 0;
      for (const l of glows) l.intensity = (open ? 1.6 : 2.4) * (0.9 + Math.sin(t * 5.3 + l.position.x) * 0.06);
      // boulders on a wall the camera looks at from behind would stand in front of the cave: fold them away
      for (const p of panels) {
        for (let i = 0; i < p.base.length; i++) {
          const facing = p.normals[i]!.dot(to.copy(eye).sub(p.centres[i]!)) > 0;
          p.mesh.setMatrixAt(i, facing ? p.base[i]! : zero);
        }
        p.mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      disposed = true;
      disposables.forEach((d) => d.dispose());
      group.removeFromParent();
    },
  };
}
