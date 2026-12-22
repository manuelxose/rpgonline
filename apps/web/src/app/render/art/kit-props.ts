import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Blender pieces placed on a cell: the decor a map lists (MapDef.decor) and the things of an encounter (encounter.ts), the
 * abbey's kit of art/scripts/rellegar_kit.py and the camp and tower furniture made before it. Adding a piece to the game, and
 * to the world creator's palette, is adding a line here.
 */
interface Piece { model: string; width?: number; scale?: number; yaw?: number; lift?: number; back?: boolean; at?: [number, number] }
export interface KitSpec { states: Record<string, Piece | null>; fire?: [number, number, number]; ring?: number }

const one = (model: string, more: Omit<Piece, 'model'> = {}): KitSpec['states'] => ({ '': { model, ...more } });
const COFFER = { closed: { model: 'rellegar_coffer_closed' }, open: { model: 'rellegar_coffer_open' } };
const BUNDLE = { closed: { model: 'rellegar_bundle_closed' }, open: { model: 'rellegar_bundle_open' }, carried: null };

/** Scenery a map may place, in the order the world creator shows it. */
export const DECOR = {
  archive_shelf: { states: one('rellegar_shelf') },
  archive_table: { states: one('rellegar_table'), fire: [0.34, 0.66, -0.16] },
  weapon_rack: { states: one('raven_rack', { width: 0.95, back: true }) },
  armour_stand: { states: one('raven_armour', { width: 0.72, back: true }) },
  barrels: { states: one('raven_barrels', { width: 0.78, back: true }) },
  camp_tent: { states: one('forest/camp_tent') },
  camp_fire: { states: one('forest/camp_fire'), fire: [0, 0.3, 0] },
  camp_bench: { states: one('forest/camp_bench', { scale: 0.8 }) },
  camp_wagon: { states: one('forest/camp_wagon', { scale: 0.8 }) },
  sunken_boat: { states: one('rellegar_boat', { yaw: 0.35, lift: 0.24 }) },
  portico: { states: one('rellegar_portico', { at: [1.5, 0.45] }) },
} satisfies Record<string, KitSpec>;

/** Encounter props by how they look (PROP_LOOKS), pillars and what a collapse leaves. The scout is a figure (board.ts). */
const THINGS = {
  cache_bundle: { states: BUNDLE }, cache_coffer: { states: COFFER }, cache_satchel: { states: one('rellegar_satchel') },
  cache_shelf: { states: one('rellegar_shelf') }, cache_rack: { states: one('raven_rack', { width: 0.95, back: true }) },
  cache_tracks: { states: one('rellegar_tracks', { lift: 0.01 }) }, cache_lectern: { states: one('rellegar_lectern'), fire: [0.3, 0.95, -0.13] },
  cache_winch: { states: one('rellegar_winch') }, cache_charm: { states: one('raven_shrine', { width: 0.6 }) },
  support: { states: { whole: { model: 'rellegar_pillar_whole' }, cracked: { model: 'rellegar_pillar_cracked' }, fallen: { model: 'rellegar_pillar_fallen' } }, ring: 0.52 },
  debris: { states: { '': { model: 'rellegar_debris', scale: 1.15 }, cut: null } },
} satisfies Record<string, KitSpec>;

export const KIT: Record<KitKind, KitSpec> = { ...DECOR, ...THINGS };
export type DecorKind = keyof typeof DECOR;
export type KitKind = DecorKind | keyof typeof THINGS;
export const isKit = (kind: string): kind is KitKind => kind in KIT;

export interface KitPart { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }

const slots = new Map<string, THREE.MeshStandardMaterial>();
/** The materials the Blender slots stand for: painted PBR sets tinted by the baked occlusion, plain colour, or light. */
function slot(name: string): THREE.MeshStandardMaterial {
  let m = slots.get(name);
  if (m) return m;
  if (name === 'ashlar' || name === 'oak') {
    const tex = (f: string) => {
      const t = new THREE.TextureLoader().load(`/assets/textures/tower/${name}-${f}.webp`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      return t;
    };
    const map = tex('color');
    map.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshStandardMaterial({ vertexColors: true, map, normalMap: tex('normal'), roughnessMap: tex('roughness'), color: name === 'oak' ? new THREE.Color(1.05, 1.25, 1.4) : new THREE.Color().setScalar(1.9) });
  } else if (name === 'glow') m = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa040, emissiveIntensity: 2 });
  else m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  slots.set(name, m);
  return m;
}

/** Texture coordinates by box projection, a tile per 2 cells: the pieces carry none. */
function boxUv(g: THREE.BufferGeometry) {
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [u, v] = ax >= ay && ax >= az ? [p.getZ(i), p.getY(i)] : ay >= az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / 2; uv[i * 2 + 1] = v / 2;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

const library = new Map<string, Promise<KitPart[]>>();
/** A model's parts in cells, shared by every board like the other props' geometry (props.ts keeps its own for good too). */
export function loadKit(model: string): Promise<KitPart[]> {
  let ready = library.get(model);
  if (!ready) library.set(model, ready = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/assets/models/environment/${model}.glb`).then(({ scene }) => {
    scene.updateMatrixWorld(true);
    const ours = model.startsWith('rellegar_'), parts: KitPart[] = [];
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const src = o.geometry as THREE.BufferGeometry, g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(src.attributes)) { // quantized in the file; world units need floats
        const out = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
        g.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
      }
      g.setIndex(src.index);
      g.applyMatrix4(o.matrixWorld);
      const own = o.material as THREE.MeshStandardMaterial;
      if (ours) boxUv(g); else own.flatShading = !own.map;
      parts.push({ geometry: g, material: ours ? slot(own.name) : own });
    });
    if (model.startsWith('raven_')) { // the tower's furniture comes at any size: one cell wide, centred on its feet
      const box = new THREE.Box3();
      for (const p of parts) { p.geometry.computeBoundingBox(); box.union(p.geometry.boundingBox!); }
      const c = box.getCenter(new THREE.Vector3()), k = 1 / (box.max.x - box.min.x);
      for (const p of parts) { p.geometry.translate(-c.x, -box.min.y, -c.z); p.geometry.scale(k, k, k); }
    }
    return parts;
  }));
  ready.catch(() => library.delete(model)); // a failed download is asked for again
  return ready;
}

/** A piece's meshes, there as soon as its file is. */
export function kitPiece(piece: Piece): THREE.Group {
  const g = new THREE.Group();
  g.rotation.y = piece.yaw ?? 0;
  g.position.set(piece.at?.[0] ?? 0, piece.lift ?? 0, piece.at?.[1] ?? 0);
  g.scale.setScalar(piece.width ?? piece.scale ?? 1);
  loadKit(piece.model).then((parts) => {
    for (const p of parts) {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.castShadow = m.receiveShadow = true;
      m.raycast = () => {};
      g.add(m);
    }
    if (piece.back) { // pushed against what stands behind it
      const box = new THREE.Box3().setFromObject(g, true).getSize(new THREE.Vector3());
      g.position.z = -Math.max(0, 0.47 - Math.min(box.x, box.z) / 2);
    }
  }).catch((e) => console.error('[kit]', piece.model, e));
  return g;
}
