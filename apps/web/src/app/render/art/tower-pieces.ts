import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { GameMap } from '@aoth/game-core';
import type { Prop } from './contracts';

type Model = 'warden' | 'winch' | 'bell' | 'throne' | 'portal' | 'curtain' | 'vault' | 'flight' | 'maingate' | 'spire'
  | 'rack' | 'armour' | 'shelf' | 'lectern' | 'bed' | 'chest' | 'table' | 'barrels' | 'roots' | 'shrine' | 'roost' | 'alchemy';
/** `back`: the side of its cell the piece is pushed against, once its depth is known. */
type Placement = { model: Model; width: number; yaw: number; dz?: number; height?: number; depth?: number; back?: readonly [number, number] };

/** Furniture letters of an upper storey's plan (MapDef.deck), from art/scripts/tower-furniture.mjs. `width` is the
 * piece's long side in cells; a long piece takes a whole run of its letter. */
export const FURNITURE: Record<string, { model: Model; width: number; height?: number; depth?: number; long?: true }> = {
  W: { model: 'rack', width: .9 }, A: { model: 'armour', width: .72 }, B: { model: 'shelf', width: .95, height: 1.5 },
  L: { model: 'lectern', width: .6 }, H: { model: 'chest', width: .7 }, R: { model: 'barrels', width: .72 },
  // Stretched over two cells, a bed or a table keeps the depth of one and its own height.
  C: { model: 'bed', width: .9, height: .8, depth: 1, long: true }, M: { model: 'table', width: .9, height: 1, depth: 1.05, long: true },
  P: { model: 'roots', width: 1.25 }, S: { model: 'shrine', width: .95 }, N: { model: 'roost', width: .95 }, Q: { model: 'alchemy', width: .95 },
};

/** Every piece of furniture on the upper storey, by the centre of its cells. Backs go to masonry, else to the floor's edge. */
export function towerFurniture(map: GameMap) {
  const at = (x: number, y: number) => map.def.deck?.[y]?.[x] ?? ' ';
  const pieces: { x: number; z: number; piece: Placement }[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const ch = at(x, y), kind = FURNITURE[ch];
    if (!kind) continue;
    let dx = 0, dy = 0, n = 1;
    if (kind.long) {
      if (at(x - 1, y) === ch || at(x, y - 1) === ch) continue;
      if (at(x + 1, y) === ch) dx = 1; else dy = 1;
      while (at(x + dx * n, y + dy * n) === ch) n++;
    }
    const sides = ([[0, -1], [-1, 0], [1, 0], [0, 1]] as const).filter(([sx, sy]) => n === 1 || !(sx * dx + sy * dy));
    const back = sides.find(([sx, sy]) => at(x + sx, y + sy) === '#') ?? sides.find(([sx, sy]) => at(x + sx, y + sy) === ' ');
    const [bx, by] = back ?? sides[0]!;
    // Nothing was left square by whoever fled these rooms.
    const askew = ((x * 7 + y * 13) % 5 - 2) * .035;
    pieces.push({
      x: x + .5 + dx * (n - 1) / 2, z: y + .5 + dy * (n - 1) / 2,
      piece: { model: kind.model, width: kind.width + n - 1, height: kind.height, depth: kind.depth, yaw: Math.atan2(-bx, -by) + askew, back },
    });
  }
  return pieces;
}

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

/** The texels of a painted texture where red clearly outweighs blue: its embers, without the stone and bark around them. */
function emberMap(map: THREE.Texture) {
  const image = map.image as ImageBitmap;
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height), px = pixels.data;
  for (let i = 0; i < px.length; i += 4) {
    const k = THREE.MathUtils.clamp((px[i]! - 1.7 * px[i + 2]! - 40) / 60, 0, 1);
    px[i] = px[i]! * k; px[i + 1] = px[i + 1]! * k; px[i + 2] = px[i + 2]! * k;
  }
  ctx.putImageData(pixels, 0, 0);
  const embers = new THREE.CanvasTexture(canvas);
  embers.flipY = map.flipY;
  embers.colorSpace = map.colorSpace;
  return embers;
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
      // The corruption burns from inside: the painted embers light themselves, the black bark stays black.
      if ((model === 'roots' || model === 'shrine') && mat.map) {
        mat.emissiveMap = emberMap(mat.map);
        mat.emissive.setRGB(2.2, .8, .2);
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
      mat.emissiveMap?.dispose();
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
    if (piece.back) {
      const slack = Math.max(0, .47 - depth * pivot.scale.z / 2);
      pivot.position.set(piece.back[0] * slack, -.025, piece.back[1] * slack);
    }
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
