/** Modelled dice (art/scripts/dice.py). Today only the research dice have a GLB; the six of ASHES are painted by dice-tray. */
import * as THREE from 'three';
import { REFERENCE_DICE, type DieId } from '@aoth/game-core';
import { gltfLoader } from './art/set-pieces';

export interface DieModel { geometry: THREE.BufferGeometry; materials: THREE.MeshStandardMaterial[] }

/**
 * Float copy of a die with one group per side of the cube, in the order of BoxGeometry. The side comes from where each
 * triangle lies, so a model exported with its axes turned shows up as a wrong face in the tests and not in a game.
 */
export function splitBySide(mesh: THREE.Mesh): THREE.BufferGeometry {
  const src = mesh.geometry, out = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(src.attributes)) { // meshopt stores quantized integers: read them back as numbers
    const a = attr as THREE.BufferAttribute, data = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) data[i * a.itemSize + k] = a.getComponent(i, k);
    out.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  mesh.updateWorldMatrix(true, false);
  out.applyMatrix4(mesh.matrixWorld);
  const p = out.getAttribute('position'), sides: number[][] = [[], [], [], [], [], []];
  const at = (i: number) => src.index?.getX(i) ?? i;
  for (let i = 0; i < (src.index?.count ?? p.count); i += 3) {
    const tri = [at(i), at(i + 1), at(i + 2)];
    const c = [p.getX.bind(p), p.getY.bind(p), p.getZ.bind(p)].map((get) => tri.reduce((n, v) => n + get(v), 0));
    const axis = c.reduce((best, v, k) => (Math.abs(v) > Math.abs(c[best]!) ? k : best), 0);
    sides[axis * 2 + (c[axis]! < 0 ? 1 : 0)]!.push(...tri);
  }
  out.setIndex(sides.flat());
  let start = 0;
  sides.forEach((s, side) => { out.addGroup(start, s.length, side); start += s.length; });
  return out;
}

const cache = new Map<DieId, Promise<DieModel | null>>();
/** The modelled die, or null when it has none or it cannot be read (the painted one is shown instead). */
export function loadDieModel(die: DieId, renderer: THREE.WebGLRenderer): Promise<DieModel | null> {
  if (!(die in REFERENCE_DICE)) return Promise.resolve(null);
  let p = cache.get(die);
  if (!p) {
    p = gltfLoader(renderer).loadAsync(`/assets/models/dice/${die}.glb`).then((g) => {
      let mesh: THREE.Mesh | undefined; // the node has the face marks as children, so quantizing leaves its mesh in one more child
      g.scene.getObjectByName(`die_${die}`)?.traverse((o) => { if ((o as THREE.Mesh).isMesh) mesh ??= o as THREE.Mesh; });
      if (!mesh) throw new Error(`no die_${die} mesh`);
      const material = mesh.material as THREE.MeshStandardMaterial;
      for (const map of [material.map, material.normalMap, material.roughnessMap]) if (map) map.anisotropy = 8;
      return { geometry: splitBySide(mesh), materials: Array<THREE.MeshStandardMaterial>(6).fill(material) };
    }).catch((e: unknown) => { console.warn(`die model ${die}: painted die shown instead`, e); cache.delete(die); return null; });
    cache.set(die, p);
  }
  return p;
}
