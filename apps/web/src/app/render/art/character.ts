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
  m.color.setScalar(1.2);
  m.emissiveMap = m.map;  // the turnarounds are painted bright (title painting): a little self-light keeps them so in the crypt
  m.emissive.setScalar(.35);
  m.roughness = Math.min(1, m.roughness);
}

const INK_SHOTS = new Set<string>(['cast', 'heal', 'melee', 'critical', 'heavy', 'block', 'phase', 'victory']);

/** Silvia's magic comes out of her tattoos: the turquoise painted on whatever follows an arm bone lights up with `glow`. */
function inked(mesh: THREE.SkinnedMesh, m: THREE.MeshStandardMaterial, glow: { value: number }) {
  const g = mesh.geometry;
  if (!g.hasAttribute('inkArm')) { // the geometry is shared between copies
    const { skinIndex, skinWeight, position } = g.attributes, arm = mesh.skeleton.bones.map(b => /^(Arm|Forearm|Hand)[LR]$/.test(b.name) ? 1 : 0);
    const on = new Float32Array(position!.count);
    for (let i = 0; i < on.length; i++) for (let k = 0; k < 4; k++) on[i]! += arm[skinIndex!.getComponent(i, k)]! * skinWeight!.getComponent(i, k);
    g.setAttribute('inkArm', new THREE.BufferAttribute(on, 1));
  }
  m.onBeforeCompile = shader => {
    shader.uniforms['inkGlow'] = glow;
    shader.vertexShader = 'attribute float inkArm; varying float vInk;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvInk = inkArm;');
    shader.fragmentShader = 'uniform float inkGlow; varying float vInk;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      float onArm = smoothstep(.5, .9, vInk), ink = onArm * smoothstep(.04, .3, min(diffuseColor.g, diffuseColor.b) - diffuseColor.r), lit = min(inkGlow, 1.);
      diffuseColor.rgb *= 1. - onArm * lit * .4;
      totalEmissiveRadiance *= 1. - onArm * lit * .6;
      totalEmissiveRadiance += inkGlow * (vec3(0., .95, .78) * ink + vec3(0., .025, .02) * onArm); // the skin catches some of the light`);
  };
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
  /** The board crosses a cell in 0.28 s or less: a textured, life-size figure keeps its feet on the floor only if the gait follows its real speed. */
  private readonly paced: boolean;
  private last = new THREE.Vector3();
  private speed = 0;
  private readonly ink = { value: 0 };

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
      if (kind === 'silvia') inked(obj, material, this.ink);
      height = Math.max(height, obj.geometry.boundingBox!.max.y);
      // The material groups share the position buffer. Use a fixed envelope for motion.
      obj.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,height*.45,0),height*1.1);
    });
    this.height = height;
    this.paced = [...this.materials].some(m=>m.map);
    this.muzzle = this.root.getObjectByName('Orrery') ??
      this.root.getObjectByName(kind==='sylra' || kind==='grave_archer' || kind==='goblin_archer'?'WeaponL':'WeaponR')!;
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
    this.ink.value = state === 'fallen' ? 0 : .15 + (shot && INK_SHOTS.has(state) ? 2.6 * Math.sin(Math.PI * Math.min(1, shot.t / shot.dur)) : 0);
    this.mixer.update(dt);
  }

  markDead() {
    this.ink.value = 0;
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
