/**
 * A hero on the shared skeleton: the state machine that chooses, blends and times the clips of hero-clips.glb.
 * What it shows, from the strongest down: one-shot (attack, reaction, fall, rise) > on the floor > moving > turning > condition > idle.
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { HeroId } from '@aoth/game-core';
import { CarriedGear, type Loadout } from './loadout';
import { CLIPS } from './clips';
import { CLIP_STANCE, LOOKS, stanceOf, type Stance } from './archetypes';
import type { FigureEvent } from './contracts';

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const once = new Map<string, Promise<GLTF>>();
export function load(path: string) {
  let g = once.get(path);
  if (!g) { g = loader.loadAsync('/assets/models/' + path); g.catch(() => once.delete(path)); once.set(path, g); }
  return g;
}
export interface HeroAsset { figure: GLTF; clips: Map<string, THREE.AnimationClip>; gear: THREE.Object3D; belt: number }
/** How far the body reaches in front of the pelvis where the flasks hang, in the rest pose. */
function belt(scene: THREE.Object3D) {
  const hip = scene.getObjectByName('Pelvis')!.getWorldPosition(new THREE.Vector3()), p = new THREE.Vector3();
  let z = .06;
  scene.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    for (let i = 0, n = o.geometry.getAttribute('position').count; i < n; i++) {
      o.getVertexPosition(i, p).applyMatrix4(o.matrixWorld).sub(hip);
      if (Math.abs(Math.abs(p.x) - .11) < .03 && Math.abs(p.y + .05) < .04) z = Math.max(z, p.z);
    }
  });
  return z;
}
/** The exporter also writes the library skeleton's own bone offsets and scales: played as they are, every hero would get its limb lengths. */
const SHARED = /\.quaternion$|^Nock\.position$|^Arrow\.scale$/;
/** A library clip on another figure: shared rotations, and the pelvis travelling from its own height (`to`) in proportion to its legs. */
export function fitClip(c: THREE.AnimationClip, from: number[], to: number[], k: number) {
  return new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => SHARED.test(t.name) || t.name === 'Pelvis.position').map((t) => {
    if (t.name !== 'Pelvis.position') return t;
    const own = t.clone(); own.values = t.values.map((v, i) => to[i % 3]! + (v - from[i % 3]!) * k); return own;
  }));
}
const fitted = new Map<string, Promise<HeroAsset>>();
/** Figure, clips fitted to its leg length, and the class weapons. */
export function loadHero(hero: HeroId): Promise<HeroAsset> {
  const kind = LOOKS[hero].stand ?? hero;
  let a = fitted.get(kind);
  if (!a) {
    a = Promise.all([load(`characters/${kind}.glb`), load('characters/hero-clips.glb'), load('gear/class-gear.glb')]).then(([figure, library, gear]) => {
      for (const b of ['Pelvis', 'Chest', 'Head', 'HandR', 'WeaponR', 'WeaponL', 'FootR', 'Nock', 'Arrow']) if (!figure.scene.getObjectByName(b)) throw Error(`Incomplete rig: ${kind} has no ${b}`);
      const measure = (g: GLTF) => { g.scene.updateMatrixWorld(true); const at = (n: string) => g.scene.getObjectByName(n)!; return { hip: at('Pelvis').position.clone(), foot: at('FootR').getWorldPosition(new THREE.Vector3()).y, thigh: at('ThighR').position.y, leg: at('ShinR').position.length() + at('FootR').position.length() }; };
      const from = measure(library), to = measure(figure), k = to.leg / from.leg, a = from.hip.toArray(), b = to.hip.toArray();
      // the ankles keep this figure's own height, so the soles stay on the floor
      const lift = to.foot - to.thigh + (a[1]! + from.thigh - from.foot) * k + .02; // the lower foot of every stance sat about 2 cm deep
      const clips = new Map(library.animations.map((c) => [c.name, fitClip(c, a, [b[0]!, lift, b[2]!], k)]));
      return { figure, clips, gear: gear.scene, belt: belt(figure.scene) };
    });
    a.catch(() => fitted.delete(kind));
    fitted.set(kind, a);
  }
  return a;
}

/** Tripo textures are painted for a studio: metal reads black in a dim dungeon. Keep the painting, lift it to the concept art. */
export function heroic(m: THREE.MeshStandardMaterial) {
  m.metalness *= .35;
  m.color.setScalar(1.2);
  m.emissiveMap = m.map; // the turnarounds are painted bright (title painting): a little self-light keeps them so in the crypt
  m.emissive.setScalar(.35);
  m.roughness = Math.min(1, m.roughness);
}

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

export interface Shot { clip: string; t: number; dur: number }
const REACT = /^(hit|stagger|knockback|block|dodge)_/;

export class HeroFigure {
  readonly root: THREE.Object3D;
  readonly muzzle: THREE.Object3D;
  readonly height: number;
  readonly gear: CarriedGear;
  /** Conditions shown while idle, set by the board. */
  statuses: readonly string[] = [];
  onEvent?: (e: FigureEvent) => void;
  /** What is playing, for the laboratory. */
  state = '';
  get clock() { return this.current?.time ?? 0; }
  /** Laboratory and entrance: holds this clip at this moment, whatever else happens. `plant` keeps a deep crouch from pushing soles and hems through the slab. */
  scrub: { clip: string; t: number; plant?: boolean } | null = null;
  private soles?: { mesh: THREE.SkinnedMesh; at: number[] };
  private stance: Stance = 'guard';
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current?: THREE.AnimationAction;
  private shot: Shot | null = null;
  private materials = new Set<THREE.MeshStandardMaterial>();
  private skeletons = new Set<THREE.Skeleton>();
  private last?: { at: THREE.Vector3; yaw: number };
  private speed = 0;
  private slope = 0;
  private spin = 0;
  /** Seconds until it next stretches or looks about. */
  rest = 4 + Math.random() * 8;
  private fidget: Shot | null = null;
  private fallen: boolean | null = null;
  private fall: Shot | null = null;
  private phase = 0;
  private readonly ink = { value: 0 };

  constructor(private asset: HeroAsset, private hero: HeroId) {
    this.root = clone(asset.figure.scene);
    this.mixer = new THREE.AnimationMixer(this.root);
    let height = 0;
    this.root.traverse((o) => {
      if (!(o instanceof THREE.SkinnedMesh)) return;
      this.skeletons.add(o.skeleton);
      o.castShadow = o.receiveShadow = true;
      const m = o.material = o.material.clone() as THREE.MeshStandardMaterial;
      this.materials.add(m); heroic(m);
      if (hero === 'silvia') inked(o, m, this.ink);
      height = Math.max(height, o.geometry.boundingBox!.max.y);
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height * .45, 0), height * 1.1); // fixed envelope for motion
    });
    this.height = height;
    this.gear = new CarriedGear(this.root, hero, asset.gear, asset.belt);
    this.muzzle = this.root.getObjectByName('WeaponR')!;
  }

  setLoadout(l: Loadout) { this.stance = stanceOf(l.equipment.weapon); this.gear.update(l); }
  has(clip: string) { return this.asset.clips.has(clip); }

  private show(name: string, shot: Shot | null) {
    let next = this.actions.get(name);
    if (!next) {
      const clip = this.asset.clips.get(name);
      if (!clip) { console.warn('Missing hero clip', name); if (this.current) return; name = `idle_${this.stance}`; }
      this.actions.set(name, next = this.mixer.clipAction(this.asset.clips.get(name)!));
    }
    const prev = this.current, info = CLIPS[name], gait = /^(walk|run|climb|descend)_/;
    next.reset();
    next.timeScale = 1; next.setEffectiveWeight(1);
    next.clampWhenFinished = !!shot;
    next.setLoop(shot || !info?.loop ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    if (shot) { next.timeScale = next.getClip().duration / shot.dur; next.time = Math.max(0, shot.t) * next.timeScale; }
    else if (prev && gait.test(name) && gait.test(this.state)) next.time = prev.time / prev.getClip().duration * next.getClip().duration; // feet keep their place between gaits
    if (prev && prev !== next) next.crossFadeFrom(prev, REACT.test(name) ? .05 : shot ? Math.min(.12, shot.dur * .15) : gait.test(name) ? .12 : .2, false);
    this.current = next.play();
    this.state = name; this.shot = shot; this.phase = next.time;
  }

  private want(moving: boolean): string {
    const s = this.stance, has = (x: string) => this.statuses.includes(x);
    if (moving && this.speed > .15) return this.slope > .25 ? `climb_${s}` : this.slope < -.25 ? `descend_${s}` : this.speed > 1.7 ? `run_${s}` : `walk_${s}`;
    if (this.spin > 1.2) return `turn_${s}`;
    return has('stunned') ? `stunned_${s}` : has('immobilized') ? `held_${s}` : has('poisoned') || has('burning') ? `sick_${s}` : `idle_${s}`;
  }

  update(dt: number, moving: boolean, down: boolean, shot: Shot | null) {
    if (this.scrub) {
      if (this.state !== this.scrub.clip || this.current!.paused) { this.mixer.stopAllAction(); this.current = undefined; this.show(this.scrub.clip, null); }
      this.current!.time = this.scrub.t; this.mixer.update(0); this.gear.pose();
      this.root.position.y = this.scrub.plant ? this.sunk() : 0;
      this.shot = null; this.last = undefined;
      return;
    }
    this.root.position.y = 0;
    const at = this.root.parent, now = at && { at: at.position.clone(), yaw: at.rotation.y };
    if (now && this.last && dt > 0) {
      const k = Math.min(1, dt * 14), go = Math.hypot(now.at.x - this.last.at.x, now.at.z - this.last.at.z), yaw = Math.abs(Math.atan2(Math.sin(now.yaw - this.last.yaw), Math.cos(now.yaw - this.last.yaw)));
      this.speed += ((go < 1 ? go / dt : 0) - this.speed) * k; // a jump of a whole cell in one frame is a placement, not a step
      this.slope += ((go > 1e-4 ? (now.at.y - this.last.at.y) / go : 0) - this.slope) * k;
      this.spin += (yaw / dt - this.spin) * k;
    }
    if (now) this.last = now;
    if (this.fallen === null) this.fallen = down; // first sight of the figure: it already lies or stands
    else if (this.fallen !== down) { this.fallen = down; const clip = down ? 'down' : 'rise'; this.fall = shot ? null : { clip, t: 0, dur: CLIPS[clip]!.dur }; }
    if (shot) { this.fall = null; this.fidget = null; }
    for (const own of [this.fall, this.fidget]) if (own) own.t += dt;
    if (this.fall && this.fall.t >= this.fall.dur) this.fall = null;
    const calm = !shot && !this.fall && !down ? this.want(moving) : '';
    if (this.fidget && (this.fidget.t >= this.fidget.dur || !calm.startsWith('idle'))) this.fidget = null;
    if (calm.startsWith('idle') && !this.fidget && (this.rest -= dt) <= 0) {
      this.rest = 9 + Math.random() * 11;
      const pick = LOOKS[this.hero].fidgets.filter((f) => (CLIP_STANCE[f] ?? this.stance) === this.stance), clip = pick[Math.floor(Math.random() * pick.length)];
      if (clip) this.fidget = { clip, t: 0, dur: CLIPS[clip]!.dur * 1.25 };
    }
    this.ink.value = down ? 0 : .15 + (shot && !REACT.test(shot.clip) ? 2.6 * Math.sin(Math.PI * Math.min(1, shot.t / shot.dur)) : 0);
    const own = shot ?? this.fall ?? this.fidget, name = own?.clip ?? (down ? 'downed' : calm);
    if (own ? own !== this.shot : name !== this.state || this.shot) this.show(name, own);
    const info = CLIPS[this.state], action = this.current!;
    if (!own && info?.move) action.timeScale = Math.min(2.4, Math.max(.6, this.speed / info.move));
    else if (!own) action.timeScale = this.state.startsWith('idle') ? LOOKS[this.hero].tempo : 1;
    const before = action.time;
    this.mixer.update(dt);
    this.gear.pose();
    if (info && dt > 0) this.emit(info, before, action.time);
  }

  /** How far the lowest of its soles and hems lies under its cell: every body bends the shared skeleton a little differently. */
  private sunk(): number {
    const p = new THREE.Vector3();
    if (!this.soles) {
      let mesh!: THREE.SkinnedMesh;
      this.root.traverse((o) => { if (o instanceof THREE.SkinnedMesh) mesh ??= o; });
      const { position, skinIndex, skinWeight } = mesh.geometry.attributes, trails = mesh.skeleton.bones.map((b) => /^(Cape|Hem|Hair|Locks)$/.test(b.name)), at: number[] = [];
      for (let i = 0; i < position!.count; i++) {
        if (position!.getY(i) > this.height * .02) continue;
        let loose = 0;
        for (let k = 0; k < 4; k++) if (trails[skinIndex!.getComponent(i, k)]) loose += skinWeight!.getComponent(i, k);
        if (loose < .3) at.push(i);
      }
      const every = Math.ceil(at.length / 90);
      this.soles = { mesh, at: at.filter((_, n) => n % every === 0) };
    }
    const { mesh, at } = this.soles, floor = this.root.parent!.getWorldPosition(p).y;
    this.root.position.y = 0; this.root.updateMatrixWorld(true); // not updateWorldMatrix: skinned meshes refresh their bind matrix only here
    let low = 0;
    for (const i of at) low = Math.min(low, mesh.localToWorld(mesh.getVertexPosition(i, p)).y - floor);
    return Math.max(0, -low - .012); // a sole rests in the slab's grain, as it does in every stance
  }

  /** Footfalls and swings, read off the clip that is playing. */
  private emit(info: (typeof CLIPS)[string], from: number, to: number) {
    const passed = (t: number) => from <= to ? t >= from && t < to : t >= from || t < to;
    if (info.steps?.some(passed)) this.onEvent?.({ type: 'step', heavy: this.speed > 1.7 });
    if (info.swing && passed(info.swing[0]!)) this.onEvent?.({ type: 'swing', seconds: (info.swing[1]! - info.swing[0]!) / (this.current!.timeScale || 1), edge: (a, b) => this.gear.edge(a, b) });
  }

  markDead() { this.ink.value = 0; this.materials.forEach((m) => { m.color.setScalar(.45); m.emissiveIntensity = 0; }); }
  dispose() {
    this.gear.dispose();
    this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root);
    this.skeletons.forEach((s) => s.dispose()); this.materials.forEach((m) => m.dispose());
    this.root.removeFromParent();
  }
}
