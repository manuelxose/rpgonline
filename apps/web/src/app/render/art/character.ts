import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CarriedGear } from './loadout';
import type { MiniatureKind, OneShotAnim } from './contracts';

const loaded = new Map<MiniatureKind, Promise<GLTF>>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // GLBs from tools/compress-character.mjs

export function loadCharacter(kind: MiniatureKind, required: string[]) {
  let asset = loaded.get(kind);
  if (!asset) {
    asset = loader.loadAsync('/assets/models/characters/' + kind + '.glb').then(gltf => {
      const clips = new Set(gltf.animations.map(clip=>clip.name));
      if (!required.every(name=>clips.has(name)) ||
          !['WeaponL','WeaponR','Head','Chest'].every(name=>gltf.scene.getObjectByName(name))) {
        throw Error('Incomplete rig: ' + kind);
      }
      return gltf;
    }).catch(error=>{loaded.delete(kind); throw error;});
    loaded.set(kind, asset);
  }
  return asset;
}

type State = OneShotAnim | 'idle' | 'walk' | 'run' | 'fallen';

/** Shared geometry, separate skeletons and materials for each animated combatant. */
export class Character {
  readonly root: THREE.Object3D;
  readonly muzzle: THREE.Object3D;
  readonly height: number;
  readonly gear: CarriedGear;
  private mixer: THREE.AnimationMixer;
  private state?: State;
  private current?: THREE.AnimationAction;
  private actions = new Map<string, THREE.AnimationAction>();
  private materials = new Set<THREE.MeshStandardMaterial>();
  private skeletons = new Set<THREE.Skeleton>();

  constructor(asset: GLTF, kind: MiniatureKind, paint: (material: THREE.MeshStandardMaterial) => void) {
    this.root = clone(asset.scene);
    this.gear = new CarriedGear(this.root,kind);
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const clip of asset.animations) this.actions.set(clip.name,this.mixer.clipAction(clip));
    let height = 0;
    this.root.traverse(obj=>{
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      this.skeletons.add(obj.skeleton);
      obj.castShadow = obj.receiveShadow = true;
      const material = obj.material = obj.material.clone() as THREE.MeshStandardMaterial;
      this.materials.add(material);
      if (!material.map) paint(material); // textured figures (Tripo Kael) carry their own surface
      height = Math.max(height, obj.geometry.boundingBox!.max.y);
      // The material groups share the position buffer. Use a fixed envelope for motion.
      obj.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,height*.45,0),height*1.1);
    });
    this.height = height;
    this.muzzle = this.root.getObjectByName('Orrery') ??
      this.root.getObjectByName(kind==='sylra' || kind==='grave_archer'?'WeaponL':'WeaponR')!;
  }

  update(dt: number, state: State, shot?: {dur: number; t: number} | null) {
    if (this.state !== state || (shot && shot.t <= dt)) {
      const fallen = state === 'fallen';
      const next = this.actions.get(fallen ? 'death' : state)!;
      const previous = this.current;
      next.reset();
      if (shot || fallen) {
        next.clampWhenFinished = true;
        next.setLoop(THREE.LoopOnce, 1);
        next.setDuration(shot?.dur ?? 1);
        if (fallen) {
          next.time = next.getClip().duration;
          next.paused = true;
        } else if (shot) next.time = Math.max(0,shot.t-dt)*next.timeScale;
      }
      if (previous && next!==previous) next.crossFadeFrom(previous, Math.min(.13,(shot?.dur ?? 1)*.15), false);
      this.current = next.play();
      this.state = state;
    }
    this.mixer.update(dt);
  }

  markDead() {
    this.materials.forEach(m=>{m.color.setScalar(.45);m.emissiveIntensity=0;});
  }

  dispose() {
    this.gear.dispose();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.skeletons.forEach(s=>s.dispose());
    this.materials.forEach(m=>m.dispose());
    this.root.removeFromParent();
  }
}
