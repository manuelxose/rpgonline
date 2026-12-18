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

/** Loads the map's set pieces as wall pieces ({area, mesh}); `low` takes the LOD1 node. */
export async function loadSetPieces(mapId: string, renderer: THREE.WebGLRenderer, low: boolean) {
  const list = SET_PIECES[mapId] ?? [];
  if (!list.length) return [];
  // Basis transcoder copied to public/assets/libs/basis (tools/optimize-glb.mjs); one worker pool per session.
  ktx2 ??= new KTX2Loader().setTranscoderPath('/assets/libs/basis/').detectSupport(renderer);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx2);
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
