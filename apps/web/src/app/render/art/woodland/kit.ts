/**
 * The woodland's modelled pieces (Blender kits in assets/models/environment/caravan) drawn as BatchedMesh: one draw call per
 * material whatever the number of pieces, each culled and given its level of detail on its own.
 */
import * as THREE from 'three';
import { loadKit } from '../kit-props';
import { gltfLoader } from '../set-pieces';

const KITS = ['forest_kit', 'den_kit', 'caravan_kit', 'camp_kit', 'chest_kit'] as const;
type Prim = { mat: string; geo: THREE.BufferGeometry };
/** Levels of detail, nearest first; each is one geometry per material it uses. */
export interface Piece { lods: Prim[][]; height: number; radius: number }
export interface Kit { pieces: Map<string, Piece>; materials: Map<string, THREE.MeshStandardMaterial> }

/** BatchedMesh takes only like geometries, and the kits come quantised, each mesh its own way: read everything back as floats. */
function plain(mesh: THREE.Mesh): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), src = mesh.geometry, n = src.getAttribute('position').count;
  for (const [name, size, blank] of [['position', 3, 0], ['normal', 3, 0], ['uv', 2, 0], ['color', 4, 1]] as const) {
    const a = src.getAttribute(name) as THREE.BufferAttribute | undefined, out = new Float32Array(n * size).fill(blank);
    if (a) for (let i = 0; i < n; i++) for (let k = 0; k < Math.min(size, a.itemSize); k++) out[i * size + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(out, size));
  }
  g.setIndex(src.index ? new THREE.BufferAttribute(Uint32Array.from(src.index.array), 1) : new THREE.BufferAttribute(Uint32Array.from({ length: n }, (_, i) => i), 1));
  if (!src.getAttribute('normal')) g.computeVertexNormals();
  g.applyMatrix4(mesh.matrixWorld); // every piece is exported at the origin, so what is left here is the quantisation's own offset and scale
  return g;
}

let kit: Promise<Kit> | null = null;
/** Loaded once per page: the pieces are shared by every board that asks. */
export function loadKits(renderer: THREE.WebGLRenderer): Promise<Kit> {
  return kit ??= (async () => {
    const pieces: Kit['pieces'] = new Map(), materials: Kit['materials'] = new Map(), loader = gltfLoader(renderer);
    await Promise.all(KITS.map(async (file) => {
      const gltf = await loader.loadAsync(`/assets/models/environment/caravan/${file}.glb`).catch((e) => { console.warn('[woodland]', file, e); return null; });
      if (!gltf) return;
      gltf.scene.updateMatrixWorld(true);
      const nodes = gltf.scene.children.length === 1 && !(gltf.scene.children[0] as THREE.Mesh).isMesh && gltf.scene.children[0]!.children.length > 1 ? gltf.scene.children[0]!.children : gltf.scene.children;
      for (const node of nodes) {
        const [, name, lod] = /^(.*?)(?:_lod(\d))?$/.exec(node.name)!, prims = new Map<string, THREE.BufferGeometry[]>();
        node.traverse((o) => {
          const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
          const m = mesh.material as THREE.MeshStandardMaterial, key = `${file}/${m.name}`;
          if (!materials.has(key)) materials.set(key, m);
          prims.set(key, [...(prims.get(key) ?? []), plain(mesh)]);
        });
        if (!prims.size) continue;
        const piece = pieces.get(name!) ?? { lods: [], height: 0, radius: 0 }, list: Prim[] = [];
        for (const [mat, geos] of prims) for (const geo of geos) list.push({ mat, geo });
        piece.lods[Number(lod ?? 0)] = list;
        if (!lod) for (const { geo } of list) { geo.computeBoundingBox(); const b = geo.boundingBox!; piece.height = Math.max(piece.height, b.max.y); piece.radius = Math.max(piece.radius, b.max.x, -b.min.x, b.max.z, -b.min.z); }
        pieces.set(name!, piece);
      }
    }));
    for (const p of pieces.values()) {
      p.lods = p.lods.filter(Boolean);
      // how tall the whole piece is, in the spare channel of the instructions: wood fades as one, not in slices (living.ts)
      for (const { geo } of p.lods.flat()) { const c = geo.getAttribute('color'); if (c) for (let i = 0; i < c.count; i++) c.setW(i, Math.min(1, p.height / 10)); }
    }
    return { pieces, materials };
  })();
}

/** Pieces that come a file each (kit-props.ts), in the form the batches take. */
export async function withWorks(kit: Kit, names: readonly string[]): Promise<Kit> {
  const pieces = new Map(kit.pieces), materials = new Map(kit.materials);
  await Promise.all(names.map(async (name) => {
    const parts = await loadKit(name).catch((e) => { console.warn('[woodland]', name, e); return []; }); if (!parts.length) return;
    const list = parts.map((p): Prim => { const mat = `work/${name.startsWith('mason_') ? p.slot : name}`; materials.set(mat, p.material); return { mat, geo: plain(new THREE.Mesh(p.geometry)) }; }), box = new THREE.Box3();
    for (const { geo } of list) { geo.computeBoundingBox(); box.union(geo.boundingBox!); }
    pieces.set(name, { lods: [list], height: box.max.y, radius: Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z) });
  }));
  return { pieces, materials };
}

/** One piece on the ground. `y` lifts it off the land; `lean` tips it (radians about x and z); `lay` lets it follow the slope. */
export interface Put { p: string; x: number; z: number; yaw?: number; s?: number; /** Stretched to this many times its height. */ tall?: number; y?: number; /** The height it stands at, when that is not the ground's. */ on?: number; lean?: readonly [number, number]; lay?: boolean; tint?: number; /** Shown while the raid counter is inside [from, to). */ raid?: readonly [number, number] }

export interface Batch { group: THREE.Group; detail(eye: THREE.Vector3): void; raid(n: number): void; dispose(): void }

const UP = new THREE.Vector3(0, 1, 0);
export function batch(kit: Kit, puts: readonly Put[], ground: (x: number, z: number) => number, dress: (m: THREE.MeshStandardMaterial, key: string) => THREE.Material, o: { coarse: number; shadows: boolean }): Batch {
  const group = new THREE.Group(); group.name = 'woodland-kit';
  const missing = new Set<string>(), used = puts.filter((q) => kit.pieces.has(q.p) || (missing.add(q.p), false));
  if (missing.size) console.warn('[woodland] sin modelo:', [...missing].join(', '));
  type Slot = { mesh: THREE.BatchedMesh; id: number; geo: (number | undefined)[] };
  const slots: { put: Put; at: THREE.Vector3; reach: number; parts: Slot[]; lod: number; shown: boolean }[] = [];
  const batches = new Map<string, { mesh: THREE.BatchedMesh; ids: Map<THREE.BufferGeometry, number> }>();
  const names = new Set(used.map((q) => q.p)), need = new Map<string, { inst: number; vert: number; index: number }>();
  const keysOf = (p: Piece) => new Set(p.lods.flat().map((x) => x.mat));
  for (const n of names) for (const { mat, geo } of kit.pieces.get(n)!.lods.flat()) { const k = need.get(mat) ?? { inst: 0, vert: 0, index: 0 }; k.vert += geo.getAttribute('position').count; k.index += geo.index!.count; need.set(mat, k); }
  // one instance per piece and per mesh of a material inside it
  const widest = (p: Piece, mat: string) => Math.max(...p.lods.map((l) => l.filter((x) => x.mat === mat).length));
  for (const q of used) { const p = kit.pieces.get(q.p)!; for (const mat of keysOf(p)) need.get(mat)!.inst += widest(p, mat); }
  for (const [mat, k] of need) {
    const mesh = new THREE.BatchedMesh(k.inst, k.vert, k.index, dress(kit.materials.get(mat)!, mat));
    mesh.name = mat; mesh.castShadow = o.shadows; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.raycast = () => {};
    mesh.renderOrder = -1; // near to far, and before the ground: what a crown covers is not shaded
    batches.set(mat, { mesh, ids: new Map() }); group.add(mesh);
  }
  for (const n of names) for (const { mat, geo } of kit.pieces.get(n)!.lods.flat()) { const b = batches.get(mat)!; if (!b.ids.has(geo)) b.ids.set(geo, b.mesh.addGeometry(geo)); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), n = new THREE.Vector3(), col = new THREE.Color();
  for (const put of used) {
    const p = kit.pieces.get(put.p)!, s = put.s ?? 1, at = new THREE.Vector3(put.x, (put.on ?? ground(put.x, put.z)) + (put.y ?? 0), put.z);
    q.setFromEuler(e.set(put.lean?.[0] ?? 0, put.yaw ?? 0, put.lean?.[1] ?? 0, 'YXZ'));
    if (put.lay) { const d = Math.max(0.3, p.radius * s * 0.7); n.set(ground(put.x - d, put.z) - ground(put.x + d, put.z), 2 * d, ground(put.x, put.z - d) - ground(put.x, put.z + d)).normalize(); q.premultiply(new THREE.Quaternion().setFromUnitVectors(UP, n)); at.y = (at.y + (ground(put.x - d, put.z) + ground(put.x + d, put.z) + ground(put.x, put.z - d) + ground(put.x, put.z + d)) / 4 + (put.y ?? 0)) / 2; }
    else if (p.lods.length > 1) for (const [x, z] of [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]] as const) at.y = Math.min(at.y, ground(put.x + x * s, put.z + z * s) + (put.y ?? 0)); // a tree on a bank stands in it, not over its edge
    if (/^(stump|root)/.test(put.p)) at.y -= 0.05 * s; // their roots go into the earth, they do not lie on it
    m.compose(at, q, n.set(s, s * (put.tall ?? 1), s));
    const parts: Slot[] = [];
    for (const mat of keysOf(p)) { const b = batches.get(mat)!; for (let i = 0; i < widest(p, mat); i++) {
      const geo = p.lods.map((l) => { const g = l.filter((x) => x.mat === mat)[i]?.geo; return g && b.ids.get(g); }), id = b.mesh.addInstance(geo.find((g) => g !== undefined)!);
      b.mesh.setMatrixAt(id, m); if (put.tint !== undefined) b.mesh.setColorAt(id, col.set(put.tint)); parts.push({ mesh: b.mesh, id, geo });
    } }
    slots.push({ put, at, reach: Math.max(p.radius, p.height) * s, parts, lod: -1, shown: !put.raid || put.raid[0] <= 0 });
  }
  const last = new THREE.Vector3(1e9, 0, 0); let stage = 0, dirty = true;
  return {
    group,
    detail(eye) {
      if (!dirty && last.distanceToSquared(eye) < 1) return;
      last.copy(eye); dirty = false;
      for (const k of slots) {
        const far = k.at.distanceTo(eye) * o.coarse / Math.max(0.5, k.reach), lod = far > 13 ? 2 : far > 5.5 ? 1 : 0;
        if (lod === k.lod) continue;
        k.lod = lod;
        for (const { mesh, id, geo } of k.parts) { const g = geo[Math.min(lod, geo.length - 1)]; mesh.setVisibleAt(id, k.shown && g !== undefined); if (g !== undefined) mesh.setGeometryIdAt(id, g); }
      }
    },
    raid(v) {
      if (v === stage) return; stage = v;
      for (const k of slots) { const r = k.put.raid; if (!r) continue; const on = v >= r[0] && v < r[1]; if (on !== k.shown) { k.shown = on; k.lod = -1; dirty = true; } }
    },
    dispose() { for (const { mesh } of batches.values()) mesh.dispose(); group.removeFromParent(); },
  };
}
