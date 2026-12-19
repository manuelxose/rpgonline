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

/** Tripo textures are painted for a studio: metal reads black in a dim dungeon. Keep the painting, lift it to the concept art. */
function heroic(m: THREE.MeshStandardMaterial) {
  m.metalness *= .35;
  m.color.setScalar(1.75);
  m.emissiveMap = m.map;
  m.emissive.setScalar(.7);
  m.roughness = Math.min(1, m.roughness);
  // Image-to-3D bakes muted, greyed colour; the title painting is saturated (red cape, royal blue, white and gold).
  m.onBeforeCompile = shader => {
    const sat = (v:string) => `${v}.rgb = max(vec3(0.), mix(vec3(dot(${v}.rgb, vec3(.2126,.7152,.0722))), ${v}.rgb, ${SATURATION.toFixed(2)}));`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + sat('diffuseColor'))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + sat('totalEmissiveRadiance'));
  };
  m.customProgramCacheKey = () => 'heroic';
}
const SATURATION = 1.3; // the textures are regraded at build time (art/scripts/texture_grade.py)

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
  /** The board crosses a cell in 0.28 s or less: a textured, life-size figure keeps its feet on the floor only if the gait follows its real speed. */
  private readonly paced: boolean;
  private last = new THREE.Vector3();
  private speed = 0;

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
      else heroic(material);
      height = Math.max(height, obj.geometry.boundingBox!.max.y);
      // The material groups share the position buffer. Use a fixed envelope for motion.
      obj.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,height*.45,0),height*1.1);
    });
    this.height = height;
    this.paced = [...this.materials].some(m=>m.map);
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
    if (this.paced) {
      const at = this.root.parent?.position;
      if (at && dt > 0) {
        this.speed += (Math.hypot(at.x - this.last.x, at.z - this.last.z) / dt - this.speed) * Math.min(1, dt * 12);
        this.last.copy(at);
      }
      // metres per second of one authored cycle: walk ~0.9 m in 0.83 s, run ~1.2 m in 0.58 s
      if (this.current && (state === 'walk' || state === 'run')) this.current.timeScale = Math.min(5, Math.max(1, this.speed / (state === 'walk' ? 1.1 : 2.1)));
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
