import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** Blender-authored wall sections (art/scripts/dungeon_section.py). Units are cells; the model's origin is the
 *  west end of the wall's inner face at floor level and it faces +z, so `side` turns it like any wall piece. */
type SetPiece = { model: string; area: string; x: number; z: number; side: number; cells: number };
const SET_PIECES: Record<string, SetPiece[]> = {
  // Entrance, north wall cells x=4..6 (row 11): inner face at z=12, between the door and the corner.
  crypt_of_ashes: [{ model: 'ossuary_wall', area: 'entrance', x: 4, z: 12, side: 0, cells: 3 }],
};

/** True when a north-wall set piece covers cells start..end of the area, so the procedural arcade stays out of its way. */
export const hasNorthSetPiece = (mapId: string, area: string, start: number, end: number) =>
  (SET_PIECES[mapId] ?? []).some((p) => p.area === area && p.side === 0 && p.x <= start && end < p.x + p.cells);

let ktx2: KTX2Loader | null = null;
/** Basis transcoder copied to public/assets/libs/basis (tools/optimize-glb.mjs); one worker pool per session. */
export const ktxLoader = (renderer: THREE.WebGLRenderer) => ktx2 ??= new KTX2Loader().setTranscoderPath('/assets/libs/basis/').detectSupport(renderer);
export const gltfLoader = (renderer: THREE.WebGLRenderer) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktxLoader(renderer));

/** Blender wall blocks (art/scripts/stone_kit.py) per stone family: a cell wide, WALL_H tall, origin at the base. */
const KIT_WALLS: Partial<Record<string, string>> = { limestone: 'crypt_wall', basalt: 'forge_wall' };

/** The family's wall block as a float geometry in cell units (for the board's InstancedMesh) and its material, or null. */
export async function loadKitWall(family: string, renderer: THREE.WebGLRenderer, detailed: boolean) {
  const model = KIT_WALLS[family];
  if (!model) return null;
  const gltf = await gltfLoader(renderer).loadAsync(`/assets/models/environment/${model}.glb`);
  const mesh = gltf.scene.getObjectByName('WALL') as THREE.Mesh | undefined;
  if (!mesh?.isMesh) throw new Error(`${model}.glb has no WALL mesh`);
  gltf.scene.updateMatrixWorld(true);
  // Instances need the dequantized block itself: read every attribute back as float, then bake the node transform in.
  const geometry = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(mesh.geometry.attributes)) {
    const a = attr as THREE.BufferAttribute, out = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
    geometry.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
  }
  geometry.setIndex(mesh.geometry.index);
  geometry.applyMatrix4(mesh.matrixWorld);
  const material = mesh.material as THREE.MeshStandardMaterial;
  if (!detailed) material.normalMap = null; // same rule as the painted masonry it replaces
  return { geometry, material };
}

/** Loads the map's set pieces as wall pieces ({area, mesh}); `low` takes the LOD1 node. */
export async function loadSetPieces(mapId: string, renderer: THREE.WebGLRenderer, low: boolean) {
  const list = SET_PIECES[mapId] ?? [];
  if (!list.length) return [];
  const loader = gltfLoader(renderer);
  const out: { area: string; mesh: THREE.Mesh }[] = [];
  for (const p of list) {
    const gltf = await loader.loadAsync(`/assets/models/environment/${p.model}.glb`);
    const lod = gltf.scene.getObjectByName(low ? 'LOD1' : 'LOD0');
    if (!lod) throw new Error(`${p.model}.glb has no ${low ? 'LOD1' : 'LOD0'} node`);
    const place = new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.side), new THREE.Vector3(1, 1, 1));
    gltf.scene.updateMatrixWorld(true);
    lod.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      // Keep the transform on the mesh: meshopt quantizes positions to normalized integers, which applyMatrix4 would clamp to ±1.
      new THREE.Matrix4().multiplyMatrices(place, mesh.matrixWorld).decompose(mesh.position, mesh.quaternion, mesh.scale);
      const emissive = (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity > 0 && (mesh.material as THREE.MeshStandardMaterial).emissive.getHex() !== 0;
      mesh.castShadow = !emissive;
      mesh.receiveShadow = true;
      mesh.userData['side'] = p.side;
      out.push({ area: p.area, mesh });
    });
  }
  return out;
}
