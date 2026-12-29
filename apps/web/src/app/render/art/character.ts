import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { CAST, castAsset, dressCast } from './cast-figure';
import { Cloth, ROBES } from './cloth';
import { fitLegs } from './shanks';
import { Dangle } from './dangle';
import { Drape } from './drape';
import { FOES, FoeMoves } from './foe-moves';
import { heroic, load as loadGear } from './hero-figure';
import { dress } from './loadout';
import { advance, stride } from './stride';
import type { CharacterFile, MiniatureKind, Mood, OneShotAnim } from './contracts';

const loaded = new Map<CharacterFile, Promise<GLTF>>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); // GLBs from tools/compress-character.mjs

/** `timing`: length and moment of impact of every gesture the figure must have. */
export function loadCharacter(kind: CharacterFile, timing: Partial<Record<string, [number, number]>>) {
  let asset = loaded.get(kind);
  if (!asset) {
    const cutter = (kind as string) === 'goblin_cutter'; // the archer's own body, with a hatchet instead of the bow and the arrows
    const load = (file: string) => loader.loadAsync(`/assets/models/characters/${file}.glb`), cast = CAST[kind];
    asset = (cast ? Promise.all([load(cast.file), load('hero-clips')]).then(([figure, library]) => castAsset(kind, figure, library, timing)) : load(cutter ? 'goblin_archer' : kind)).then(async gltf => {
      if (ROBES.has(kind)) fitLegs(gltf.scene, kind);
      if (kind.replace(/_captain$/, '') in FOES) gltf.userData['moves'] = new FoeMoves(kind, gltf, await loadGear('characters/hero-clips.glb'), timing as Record<string, [number, number]>);
      if (cutter) {
        const bow: THREE.Object3D[] = [];
        gltf.scene.traverse(o => { if (o instanceof THREE.SkinnedMesh && (o.material as THREE.MeshStandardMaterial).name.startsWith('GoblinBow')) bow.push(o); });
        bow.forEach(o => o.removeFromParent());
        const gear = (await loadGear('gear/class-gear.glb')).scene;
        dress(gear);
        const hatchet = gear.getObjectByName('road_hatchet')!.clone();
        hatchet.position.set(0, 0, 0);
        gltf.scene.getObjectByName('WeaponR')!.add(hatchet);
      }
      const clips = new Set(gltf.animations.map(clip=>clip.name));
      if (!['idle', 'walk', 'run', ...Object.keys(timing)].every(name=>clips.has(name)) ||
          !['WeaponL','WeaponR','Head','Chest'].every(name=>gltf.scene.getObjectByName(name))) {
        throw Error('Incomplete rig: ' + kind);
      }
      return gltf;
    }).catch(error=>{loaded.delete(kind); throw error;});
    loaded.set(kind, asset);
  }
  return asset;
}

/** Bestiary figures have true metal, relief and glow maps: only their darkest cloth and iron lifted, and a little light of their own, so they read in a dim crypt. */
function selfLit(m: THREE.MeshStandardMaterial) {
  const heat = m.userData['heat'] = { value: 0 }; // a keeper that runs too hot: its pale ceramic goes red
  m.onBeforeCompile = s => { s.uniforms['heat'] = heat; s.fragmentShader = 'uniform float heat;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = pow(diffuseColor.rgb, vec3(.82));\nfloat hot = heat * smoothstep(.12, .5, dot(diffuseColor.rgb, vec3(.3, .6, .1)));\ndiffuseColor.rgb *= mix(vec3(1.), vec3(.8, .13, .03), hot);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .16 + vec3(1.1, .17, .015) * hot;'); };
}

/** How bright the embers of a keeper burn in each stance (gauge.ts). */
const EMBERS: Record<string, number> = { channel: 1.9, overheat: 2.6, exposed: .25 };

type State = OneShotAnim | Mood | 'idle' | 'walk' | 'run' | 'fallen';

/** Shared geometry, separate skeletons and materials for each animated combatant. */
export class Character {
  readonly root: THREE.Object3D;
  readonly muzzle: THREE.Object3D;
  readonly height: number;
  private mixer: THREE.AnimationMixer;
  private state?: State;
  private current?: THREE.AnimationAction;
  private actions = new Map<string, THREE.AnimationAction>();
  /** The heroes' blows on this body (foe-moves.ts), for those who fight on two legs. */
  private moves?: FoeMoves;
  private readonly drape: Drape; private readonly cloth: Cloth; private readonly dangle: Dangle; private under = new THREE.Vector3();
  private materials = new Set<THREE.MeshStandardMaterial>();
  private skeletons = new Set<THREE.Skeleton>();
  private carried: { dispose(): void }[] = [];
  /** The board crosses a cell in 0.28 s or less: a textured, life-size figure keeps its feet on the floor only if the gait follows its real speed. */
  private readonly paced: boolean;
  private last = new THREE.Vector3();
  private speed = 0;
  private galloping = false;
  private mood: Mood | null = null;
  private temper: Mood | null = null;
  private embers = 1;

  constructor(asset: GLTF, kind: MiniatureKind, paint: (material: THREE.MeshStandardMaterial) => void) {
    this.root = clone(asset.scene);
    this.moves = asset.userData['moves']; this.drape = new Drape(this.root);
    this.mixer = new THREE.AnimationMixer(this.root);
    for (const clip of asset.animations) this.actions.set(clip.name,this.mixer.clipAction(clip));
    let height = 0;
    this.root.traverse(obj=>{
      if (!(obj instanceof THREE.SkinnedMesh)) return;
      this.skeletons.add(obj.skeleton);
      obj.castShadow = obj.receiveShadow = true;
      const material = obj.material = obj.material.clone() as THREE.MeshStandardMaterial;
      this.materials.add(material);
      if (!material.map) paint(material);
      else if (material.userData['sculpted']) { selfLit(material); material.userData['glow'] = material.emissiveIntensity; }
      else heroic(material); // textured figures (Tripo) carry their own surface
      height = Math.max(height, obj.geometry.boundingBox!.max.y);
      // The material groups share the position buffer. Use a fixed envelope for motion.
      obj.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,height*.45,0),height*1.1);
    });
    this.cloth = new Cloth(this.root, kind); this.dangle = new Dangle(this.root, kind);
    if (CAST[kind]) this.carried = dressCast(kind, this.root);
    this.height = height;
    this.paced = [...this.materials].some(m=>m.map);
    this.muzzle = this.root.getObjectByName('Orrery') ??
      this.root.getObjectByName(FOES[kind]==='bow'?'WeaponL':'WeaponR')!;
  }

  /** What the figure does instead of idling, until null. A figure without that clip keeps idling. */
  setMood(mood: Mood | null) { this.mood = mood && this.actions.has(mood) ? mood : null; }

  /** The stance a keeper shows: its own loop, if the figure has one, and how hot its embers burn. */
  setTemper(is: string) { this.temper = this.actions.has(is) && is in EMBERS ? is as Mood : null; if (this.embers) this.embers = EMBERS[is] ?? 1; }

  /** Ground speed at which the feet of a clip do not slide; the newer rigs carry it in the file. */
  private pace(gait: 'walk' | 'run') { return this.actions.get(gait)!.getClip().userData['pace'] as number | undefined; }

  update(dt: number, state: State, shot?: {dur: number; t: number; clip?: string; away?: number} | null) {
    const at = this.root.parent?.position;
    if (this.paced && at && dt > 0) {
      this.speed += (Math.hypot(at.x - this.last.x, at.z - this.last.z) / dt - this.speed) * Math.min(1, dt * 12);
      this.last.copy(at);
    }
    if (state === 'idle') state = this.mood ?? this.temper ?? state;
    if (this.embers) for (const m of this.materials) {
      const own = m.userData['glow'] as number | undefined ?? 1, to = this.embers * own; // some figures burn brighter than others at rest
      if (!m.emissiveMap || Math.abs(m.emissiveIntensity - to) <= .01) continue;
      m.emissiveIntensity += (to - m.emissiveIntensity) * Math.min(1, dt * 3);
      const heat = m.userData['heat'] as { value: number } | undefined; if (heat) heat.value = Math.max(0, m.emissiveIntensity / own - 1.9) / .7; // 0 at rest, 1 at the embers of `overheat`
    }
    const walk = this.pace('walk'), run = this.pace('run');
    if (state === 'walk' && walk && run) { // the board asks for a walk at any speed: past a trot these figures run
      this.galloping = this.speed > (this.galloping ? walk * 1.3 : Math.sqrt(walk * run));
      if (this.galloping) state = 'run';
    }
    if (this.state !== state || (shot && shot.t <= dt)) {
      const fallen = state === 'fallen';
      const next = shot?.clip && this.moves ? this.action(shot.clip, state as OneShotAnim) : this.actions.get(fallen ? 'death' : state)!;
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
      if (previous && next!==previous) next.crossFadeFrom(previous, state === this.temper ? .4 : Math.min(.13,(shot?.dur ?? 1)*.15), false);
      this.current = next.play();
      this.state = state;
    }
    // metres per second of one authored cycle: walk ~0.9 m in 0.83 s, run ~1.2 m in 0.58 s
    if (this.paced && this.current && (state === 'walk' || state === 'run')) {
      const pace = this.pace(state);
      this.current.timeScale = Math.min(5, Math.max(pace ? .5 : 1, this.speed / (pace ?? (state === 'walk' ? 1.1 : 2.1))));
    }
    if (this.moves) this.root.position.z = advance(this.root.position.z, shot?.clip ? stride({ clip: shot.clip, t: shot.t, dur: shot.dur, away: shot.away }, this.moves.arrival(shot.clip, state as OneShotAnim)) : null, dt);
    this.mixer.update(dt);
    if (this.moves && this.root.parent) { const floor = this.root.parent.getWorldPosition(this.under).y; this.drape.settle(floor); this.cloth.step(dt, floor); this.dangle.step(dt, Cloth.calm); }
  }

  private action(name: string, as: OneShotAnim) {
    const clip = this.moves!.get(name, as); let a = this.actions.get(clip.name);
    if (!a) this.actions.set(clip.name, a = this.mixer.clipAction(clip));
    return a;
  }

  /** Replaces the figure's clips by others of the same names on the same rig (hound-clips.ts). */
  restage(clips: THREE.AnimationClip[]) {
    this.mixer.stopAllAction();
    for (const clip of clips) this.actions.set(clip.name, this.mixer.clipAction(clip));
    this.state = this.current = undefined;
  }

  markDead() {
    this.embers = 0;
    this.materials.forEach(m=>{m.color.setScalar(.45);m.emissiveIntensity=0; if (m.userData['heat']) m.userData['heat'].value=0;});
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.skeletons.forEach(s=>s.dispose());
    this.materials.forEach(m=>m.dispose());
    this.carried.forEach(x=>x.dispose()); this.cloth.dispose(); this.dangle.dispose();
    this.root.removeFromParent();
  }
}
