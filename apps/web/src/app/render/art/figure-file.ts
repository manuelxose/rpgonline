// The figures as the game loads them, read from disk for the tests: the skeleton and its clips, without the skin.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const open = async (name: string): Promise<GLTF> => {
  const file = readFileSync(new URL(`../../../../public/assets/models/characters/${name}.glb`, import.meta.url)), len = file.readUInt32LE(12), json = JSON.parse(file.subarray(20, 20 + len).toString());
  delete json.materials; delete json.textures; delete json.images; delete json.samplers; // no canvas here, and nothing of the surface is measured
  for (const m of json.meshes ?? []) for (const p of m.primitives) delete p.material;
  const doc = Buffer.from(JSON.stringify(json)), pad = Buffer.alloc((4 - doc.length % 4) % 4, 32), head = Buffer.alloc(20), rest = file.subarray(20 + len);
  head.write('glTF'); head.writeUInt32LE(2, 4); head.writeUInt32LE(20 + doc.length + pad.length + rest.length, 8); head.writeUInt32LE(doc.length + pad.length, 12); head.write('JSON', 16);
  const all = Buffer.concat([head, doc, pad, rest]);
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer, '');
};
/** The skeleton of a figure at any moment of a clip. */
export function poser(scene: THREE.Object3D, clip: THREE.AnimationClip) {
  const mixer = new THREE.AnimationMixer(scene), action = mixer.clipAction(clip); action.setLoop(THREE.LoopOnce, 1).clampWhenFinished = true; action.play();
  return { at: (t: number) => { action.time = t; mixer.update(0); scene.updateMatrixWorld(true); }, pos: (b: string) => scene.getObjectByName(b)!.getWorldPosition(new THREE.Vector3()), done: () => { mixer.stopAllAction(); mixer.uncacheRoot(scene); } };
}
