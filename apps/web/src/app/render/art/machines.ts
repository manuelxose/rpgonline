import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { fluidMaterial, masonSlot } from './masonry';

/**
 * Machines (art/scripts/masonry/machines.py): a figure of a few rigid parts, a bone to each, and a clip for everything it does.
 * A line of KIT (kit-props.ts) names one and says which clips each state of the game plays.
 */
export interface MachineSpec {
  model: string;
  /** Raised this much over its cell. */
  lift?: number;
  /** By state: the last clip goes on for good, those before it are seen once, when the state changes. The first state is the one for any other. */
  plays: Record<string, string[]>;
  /** What is in its glass, by state; without it, what it was modelled with. */
  fluid?: Record<string, number>;
  /** How hard that boils, by state. */
  boil?: Record<string, number>;
  /** It shows a part `fill1`, `fill2`… for each thing handed in, up to that many. */
  fills?: number;
  /** It follows the first gauge of the encounter, by stages '0' to '3', and 'done' when all is over. */
  staged?: boolean;
  /** What a clip lets out, that many seconds in; and again every so often while it lasts. */
  puffs?: Record<string, { at: [number, number, number]; kind: 'steam' | 'fire' | 'dust'; size: number; after?: number; every?: number }[]>;
  /** Where a load is set down to be worked on. */
  seat?: [number, number, number];
}
export interface Puff { at: THREE.Vector3; kind: 'steam' | 'fire' | 'dust'; size: number }

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = new Map<string, Promise<GLTF>>();
function load(model: string) {
  let f = files.get(model);
  if (!f) { files.set(model, f = loader.loadAsync(`/assets/models/environment/crisol_${model}.glb`)); f.catch(() => files.delete(model)); }
  return f;
}
/** The game goes on after this long, though a machine still has some way to run. */
const PATIENCE = 1300;
const BLEND = 0.14;

/** The clips a state plays, and the one it ends in. */
export const playsOf = (spec: MachineSpec, state: string): string[] => spec.plays[state] ?? spec.plays[state.replace(/:.*$/, '')] ?? Object.values(spec.plays)[0]!;

export function buildMachine(spec: MachineSpec, holder: THREE.Object3D) {
  const parts = new Map<string, THREE.Object3D>(), actions = new Map<string, THREE.AnimationAction>(), puffs: Puff[] = [], due: { in: number; every?: number; clip: string; puff: Puff }[] = [];
  const tint = { value: new THREE.Vector4() }, boil = { value: 1 }, own: THREE.Material[] = [];
  let mixer: THREE.AnimationMixer | undefined, gone = false, state = '', queue: string[] = [], on = '', left = Infinity, settled: (() => void) | undefined;
  const hue = new THREE.Color(), goal = { tint: new THREE.Vector4(), boil: 1 };

  const start = (clip: string, blend: boolean) => {
    const a = actions.get(clip), was = actions.get(on), last = !queue.length;
    due.splice(0, due.length, ...(spec.puffs?.[clip] ?? []).map((p) => ({ in: p.after ?? 0, every: p.every, clip, puff: { at: new THREE.Vector3(p.at[0], p.at[1] + (spec.lift ?? 0), p.at[2]), kind: p.kind, size: p.size } })));
    on = clip;
    left = last ? Infinity : a?.getClip().duration ?? 0;
    if (last) { settled?.(); settled = undefined; }
    if (!a) return;
    a.reset().setLoop(last ? THREE.LoopRepeat : THREE.LoopOnce, Infinity).play();
    a.clampWhenFinished = true;
    if (was && was !== a) { if (blend) { a.fadeIn(BLEND); was.fadeOut(BLEND); } else was.stop(); }
  };

  void load(spec.model).then((gltf) => {
    if (gone) return;
    const root = clone(gltf.scene);
    root.position.y = spec.lift ?? 0;
    const fluid = spec.fluid ? fluidMaterial(tint, boil) : undefined;
    if (fluid) own.push(fluid);
    root.traverse((o) => {
      parts.set(o.name, o);
      if (!(o instanceof THREE.Mesh)) return;
      const slot = (o.material as THREE.Material).name, clear = slot === 'glass' || slot === 'fluid' || slot === 'glow';
      o.material = slot === 'fluid' && fluid ? fluid : masonSlot(slot);
      o.castShadow = !clear; o.receiveShadow = slot !== 'glow'; o.renderOrder = slot === 'glass' ? 4 : 0; o.raycast = () => {};
      if (o instanceof THREE.SkinnedMesh) { o.computeBoundingSphere(); o.boundingSphere!.radius += 2.2; } // its parts travel
    });
    holder.add(root);
    mixer = new THREE.AnimationMixer(root);
    for (const c of gltf.animations) actions.set(c.name, mixer.clipAction(c));
    const clip = queue.at(-1) ?? on; queue = []; on = '';
    if (clip) start(clip, false);
    mixer.update(0);
  }).catch((e) => console.error('[machine]', spec.model, e));

  return {
    model: spec.model, puffs, parts, /** Things handed in (`fills`). */ held: 0,
    get playing() { return on; },
    set(next: string, animate: boolean): Promise<void> {
      const clips = playsOf(spec, next), end = clips.at(-1)!, bound = queue.at(-1) ?? on, first = !state;
      state = next;
      const at = <T>(by?: Record<string, T>) => by?.[next] ?? by?.[next.replace(/:.*$/, '')];
      const c = at(spec.fluid);
      if (c !== undefined) { hue.set(c); goal.tint.set(hue.r, hue.g, hue.b, 1); }
      goal.boil = at(spec.boil) ?? 1;
      if (first || !animate) { tint.value.copy(goal.tint); boil.value = goal.boil; }
      if (clips.length === 1 && bound === end) return Promise.resolve(); // on its way there already
      settled?.(); settled = undefined;
      queue = animate && !first ? clips.slice(1) : [];
      start(animate && !first ? clips[0]! : end, animate && !first);
      if (!queue.length) return Promise.resolve();
      return new Promise((done) => { settled = done; setTimeout(done, PATIENCE); });
    },
    update(dt: number) {
      const k = 1 - Math.exp(-dt * 2.2);
      tint.value.lerp(goal.tint, k); boil.value += (goal.boil - boil.value) * k;
      if (!mixer) return;
      for (const d of [...due]) if ((d.in -= dt) <= 0) { puffs.push({ ...d.puff, at: d.puff.at.clone() }); if (d.every) d.in += d.every; else due.splice(due.indexOf(d), 1); }
      if ((left -= dt) <= 0 && queue.length) start(queue.shift()!, true);
      mixer.update(dt);
      for (let i = 1; i <= (spec.fills ?? 0); i++) { const f = parts.get(`fill${i}`); f?.scale.setScalar(THREE.MathUtils.lerp(f.scale.x, i <= this.held ? 1 : 0.001, k)); }
    },
    dispose() { gone = true; mixer?.stopAllAction(); own.forEach((m) => m.dispose()); settled?.(); },
  };
}
