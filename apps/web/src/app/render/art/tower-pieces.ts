import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { GameMap } from '@aoth/game-core';
import type { Prop } from './contracts';

type Model = 'warden' | 'winch' | 'bell' | 'throne' | 'portal' | 'curtain' | 'vault' | 'flight' | 'maingate' | 'spire';
type Placement = { model: Model; width: number; yaw: number; dz?: number; height?: number; depth?: number };

/** A contiguous 3×2 cluster carries one large piece. Its six cells all block movement. */
export function towerPiece(map: GameMap, x: number, y: number): Placement | null {
  const ch = map.char(x, y);
  if (ch !== 'T' && ch !== 'K') return null;
  if (map.char(x - 1, y) === ch || map.char(x + 1, y) === ch) {
    if (map.char(x - 1, y) !== ch || map.char(x + 1, y) !== ch || map.char(x, y + 1) !== ch) return null;
    if (ch === 'K') return { model: 'throne', width: 2.82, yaw: 0, dz: .45 };
    if (map.def.id === 'raven_tower_2') return { model: 'bell', width: 2.75, yaw: 0, dz: .5 };
    return { model: 'winch', width: 2.85, yaw: y < 10 ? 0 : Math.PI, dz: .5 };
  }
  return { model: 'warden', width: 1.09, yaw: Math.atan2(map.width / 2 - x - .5, map.height / 2 - y - .5) };
}

// Wardens and hoists share the decoded mesh and texture until their last instance leaves the board.
const library = new Map<Model, { users: number; ready: Promise<THREE.Group> }>();
async function loadModel(model: Model) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const { scene } = await loader.loadAsync(`/assets/models/environment/raven_${model}.glb`);
  scene.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = o.receiveShadow = true;
    for (const mat of [o.material].flat() as THREE.MeshStandardMaterial[]) {
      mat.roughness = .86;
      mat.metalness = .05;
      if (model === 'curtain' || model === 'maingate' || model === 'vault') {
        mat.color.multiplyScalar(1.55);
        mat.emissiveMap = mat.map;
        mat.emissive.setHex(0xf0cdac).multiplyScalar(.23);
      }
    }
  });
  const bounds = new THREE.Box3().setFromObject(scene, true);
  const centre = bounds.getCenter(new THREE.Vector3());
  scene.position.set(-centre.x, -bounds.min.y, -centre.z);
  const pivot = new THREE.Group();
  pivot.name = 'raven-' + model;
  pivot.add(scene);
  const size = bounds.getSize(new THREE.Vector3());
  pivot.scale.setScalar(1 / size.x);
  pivot.userData.size = size.toArray();
  return pivot;
}

function disposeModel(root: THREE.Group) {
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const mat of [o.material].flat() as THREE.MeshStandardMaterial[]) {
      mat.map?.dispose();
      mat.dispose();
    }
  });
}

export function mountTowerPiece(parent: THREE.Group, fallback: THREE.Object3D | null, piece: Placement) {
  const { model } = piece;
  const entry = library.get(model) ?? { users: 0, ready: loadModel(model) };
  library.set(model, entry);
  entry.users++;
  let gone = false;
  entry.ready.then(template => {
    if (gone) return;
    const pivot = template.clone();
    pivot.traverse(o => { o.raycast = () => {}; });
    pivot.scale.multiplyScalar(piece.width);
    const [, height, depth] = template.userData.size;
    if (piece.height) pivot.scale.y = piece.height / height;
    if (piece.depth) pivot.scale.z = piece.depth / depth;
    pivot.rotation.y = piece.yaw;
    pivot.position.set(0, -.025, piece.dz ?? 0);
    parent.add(pivot);
    if (fallback) fallback.visible = false;
  }).catch(error => console.warn('Raven Tower', model, error));
  return () => {
    if (gone) return;
    gone = true;
    if (--entry.users === 0) {
      library.delete(model);
      void entry.ready.then(disposeModel, () => {});
    }
  };
}

export function dressTowerProp(prop: Prop, piece: Placement) {
  // Fog and cutaway affect this shared parent, including assets that arrive after a reveal.
  const holder = new THREE.Group(), fallback = new THREE.Group();
  fallback.add(...prop.root.children.slice());
  holder.add(fallback);
  prop.root.add(holder);
  const release = mountTowerPiece(holder, fallback, piece);
  const dispose = prop.dispose.bind(prop);
  prop.dispose = () => { holder.removeFromParent(); prop.root.add(...fallback.children.slice()); release(); dispose(); };
}
