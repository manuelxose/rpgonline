/**
 * The people of Saradyn in the escort mission: the acolyte and the wounded clerics (art/scripts/folk_*.py).
 * Each file brings its own clips; here they are chosen, chained and blended. Units are board cells: the acolyte stands 1.25 tall.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { gltfLoader } from './set-pieces';

/** Units a second at which the acolyte's feet do not slide. */
export const WALK_SPEED = 1, RUN_SPEED = 2.6;
export const WOUNDED = ['wounded_cleric_a', 'wounded_cleric_b', 'wounded_cleric_c'] as const;
/** What each clip leads to: `from` plays before it, `to` after it; `loop` until something else is asked for. The last frame of `recover` is held. */
export const FOLK_CLIPS: Record<string, { loop?: boolean; from?: string; to?: string }> = {
  idle: { loop: true }, walk: { loop: true }, run: { loop: true }, help: { loop: true, from: 'help_start' },
  help_start: { to: 'help' }, help_end: { to: 'idle' }, afraid: { to: 'idle' }, hand_over: { to: 'idle' }, interact: { to: 'idle' },
  rest: { loop: true }, aid: { loop: true }, recover: {},
};

export interface Folk {
  readonly root: THREE.Group;
  /** Resolves when a one-shot ends or is cut short, at once for a loop. Asking for the loop that is already playing changes nothing. */
  play(name: string, o?: { loop?: boolean; fade?: number }): Promise<void>;
  update(dt: number): void;
  dispose(): void;
}

const files = new Map<string, Promise<GLTF>>();
function file(name: string, renderer: THREE.WebGLRenderer) {
  let g = files.get(name);
  if (!g) { g = gltfLoader(renderer).loadAsync(`/assets/models/characters/${name}.glb`); g.catch(() => files.delete(name)); files.set(name, g); }
  return g;
}

export const loadAcolyte = async (renderer: THREE.WebGLRenderer) => folk(await file('acolyte', renderer), 'idle');
export const loadWounded = async (renderer: THREE.WebGLRenderer, index: number) => folk(await file(WOUNDED[index % WOUNDED.length]!, renderer), 'rest');

/** One person: skeleton, materials and clock of their own over the shared geometry and textures. */
export function folk(gltf: Pick<GLTF, 'scene' | 'animations'>, rest: string): Folk {
  const root = new THREE.Group(), body = clone(gltf.scene), own: { dispose(): void }[] = [];
  let flame: THREE.MeshStandardMaterial | undefined;
  root.add(body);
  body.traverse((o) => {
    if (!(o instanceof THREE.SkinnedMesh)) return;
    const m = (o.material as THREE.MeshStandardMaterial).clone();
    o.material = m; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; // the clips leave the box of the rest pose
    own.push(m, o.skeleton);
    if (m.name === 'folk_light') { flame = m; o.castShadow = false; return; }
    m.emissiveMap = m.map; m.emissive.setScalar(0.12); // beside heroes that carry some light of their own (hero-figure.ts)
    if (m.name === 'folk_hair') m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal *= faceDirection;'); }; // both sides of a lock take the light of the head
  });
  const mixer = new THREE.AnimationMixer(body), clips = new Map(gltf.animations.map((c) => [c.name, c]));
  let now: { name: string; action: THREE.AnimationAction; done?: () => void } | undefined, time = Math.random() * 9;

  function start(name: string, fade: number, loop: boolean, done?: () => void) {
    const clip = clips.get(name);
    if (!clip) throw Error(`${rest === 'idle' ? 'The acolyte' : 'This cleric'} has no clip ${name}`);
    const before = now, action = mixer.clipAction(clip);
    now = { name, action, done };
    action.reset().setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity).play();
    action.clampWhenFinished = true;
    if (before && before.action !== action) { action.crossFadeFrom(before.action, fade, false); } else action.setEffectiveWeight(1);
    before?.done?.();
  }
  mixer.addEventListener('finished', (e) => {
    if (e.action !== now?.action) return;
    const { name, done } = now, to = FOLK_CLIPS[name]?.to;
    now.done = undefined;
    if (to) start(to, 0.12, !!FOLK_CLIPS[to]?.loop);
    done?.();
  });
  start(rest, 0, true);
  now!.action.time = Math.random() * now!.action.getClip().duration; // no two breathe together

  return {
    root,
    async play(name, { loop = !!FOLK_CLIPS[name]?.loop, fade = 0.25 } = {}) {
      const from = FOLK_CLIPS[name]?.from;
      if (loop && (now?.name === name || (from && now?.name === from))) return;
      if (from && clips.has(from)) return start(from, fade, false);
      if (loop) return start(name, fade, true);
      await new Promise<void>((done) => start(name, fade, false, done));
    },
    update(dt) {
      mixer.update(dt); time += dt;
      if (flame) flame.emissiveIntensity = 1.5 + 0.18 * Math.sin(time * 11) + 0.14 * Math.sin(time * 17.3 + 1) + 0.1 * Math.sin(time * 29.7);
    },
    dispose() { now?.done?.(); mixer.stopAllAction(); mixer.uncacheRoot(body); root.removeFromParent(); own.forEach((d) => d.dispose()); },
  };
}
