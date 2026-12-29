/**
 * The people of Saradyn in the escort mission: the acolyte and the wounded clerics (art/scripts/folk_*.py).
 * Each file brings its own clips; here they are chosen, chained and blended. Units are board cells: the acolyte stands 1.25 tall.
 */
import * as THREE from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { gltfLoader } from './set-pieces';
import { loadKits } from './woodland/kit';

/** Units a second at which the acolyte's feet do not slide. */
export const WALK_SPEED = 1, RUN_SPEED = 2.6;
/** The same for those in a habit (art/scripts/bestiary/habit.py). */
export const HABIT_GAIT = { walk: 1.1, run: 2.1 };
export const WOUNDED = ['wounded_cleric_a', 'wounded_cleric_b', 'wounded_cleric_c'] as const;
/** What each clip leads to: `from` plays before it, `to` after it; `loop` until something else is asked for. The last frame of `recover` is held. */
export const FOLK_CLIPS: Record<string, { loop?: boolean; from?: string; to?: string }> = {
  idle: { loop: true }, walk: { loop: true }, run: { loop: true }, help: { loop: true, from: 'help_start' },
  help_start: { to: 'help' }, help_end: { to: 'idle' }, afraid: { to: 'idle' }, unveil: { to: 'idle' }, cast: { to: 'idle' }, hand_over: { to: 'idle' }, interact: { to: 'idle' },
  calm: { to: 'spent' }, spent: { loop: true }, rest: { loop: true }, rest_b: { loop: true }, aid: { loop: true }, recover: {},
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

/** Somebody in a habit, by the name of the file; the hood stays up until `unveil`. */
export const loadHabit = async (renderer: THREE.WebGLRenderer, name: string) => folk(await file(name, renderer), 'idle');
export const readHabit = (renderer: THREE.WebGLRenderer, name: string) => void file(name, renderer).catch(() => undefined);
export const loadAcolyte = async (renderer: THREE.WebGLRenderer) => folk(await file('acolyte', renderer), 'idle');
/** What each cleric's pose rests on, from the camp's kit: the first sits on the ground. Their files hold the person alone. */
const SEATS: ({ piece: string; at: [number, number, number]; scale: [number, number, number] } | undefined)[] = [undefined, { piece: 'cot', at: [0, 0.018, 0.12], scale: [1, 1, 1] }, { piece: 'log_seat', at: [0, 0, -0.045], scale: [0.85, 1.28, 1.15] }];
export async function loadWounded(renderer: THREE.WebGLRenderer, index: number): Promise<Folk> {
  const i = index % WOUNDED.length, seat = SEATS[i], [gltf, kit] = await Promise.all([file(WOUNDED[i]!, renderer), seat && loadKits(renderer)]), f = folk(gltf, index >= WOUNDED.length ? 'rest_b' : 'rest');
  for (const { mat, geo } of (seat && kit?.pieces.get(seat.piece)?.lods[0]) ?? []) {
    const m = new THREE.Mesh(geo, kit!.materials.get(mat)); // shared with every board: not disposed of with the figure
    m.castShadow = m.receiveShadow = true; m.position.set(...seat!.at); m.scale.set(...seat!.scale); m.userData['stays'] = true; f.root.add(m);
  }
  f.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.name === 'folk_body') m.color.setScalar(0.76); }); // worn linen: under this sun the paint's white would burn out
  if (index >= WOUNDED.length) disguise(f.root);
  return f;
}

/** One of the people of a village: the acolyte's figure in homespun, with no lamp lit. `i` picks the dye, the hair and which hand is which. */
export async function loadVillager(renderer: THREE.WebGLRenderer, i: number): Promise<Folk> {
  const f = folk(await file('acolyte', renderer), 'run'), dye = [[0.24, 0.1, 0.05], [0.1, 0.13, 0.07], [0.06, 0.09, 0.17], [0.3, 0.19, 0.09]][i % 4] as [number, number, number], hair = [[0.24, 0.13, 0.07], [0.75, 0.6, 0.42], [0.1, 0.08, 0.07]][i % 3] as [number, number, number];
  if (i % 2) f.root.children[0]!.scale.x *= -1;
  f.root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.name === 'folk_light') o.visible = false;
    if (m?.name === 'folk_hair') { m.color.setRGB(...hair); m.emissive.multiply(m.color); }
    if (m?.name === 'folk_body') m.onBeforeCompile = (s) => { // cloth is dyed; skin, warmer than any of it, keeps its own
      s.uniforms['dye'] = { value: new THREE.Color(...dye) };
      s.fragmentShader = 'uniform vec3 dye;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{ float g = dot(diffuseColor.rgb, vec3(.3, .59, .11)), warm = (diffuseColor.r - diffuseColor.b) / max(diffuseColor.r, .02); diffuseColor.rgb = mix(g * dye, diffuseColor.rgb, smoothstep(.54, .6, warm) * smoothstep(.45, .55, diffuseColor.b / max(diffuseColor.g, .02))); }');
    };
  });
  return f;
}

/** A second man out of the same file: turned left to right, brown-haired, his mantle undyed. */
function disguise(root: THREE.Object3D) {
  root.children[0]!.scale.x *= -1;
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
    if (m?.name === 'folk_hair') { m.color.setRGB(0.3, 0.17, 0.1); m.emissive.multiply(m.color); }
    if (m?.name === 'folk_body') m.onBeforeCompile = (s) => { // ochre is the one colour here with little blue beside its green; skin and madder keep theirs
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.g * vec3(0.95, 0.8, 0.62), 1.0 - smoothstep(0.4, 0.6, diffuseColor.b / max(diffuseColor.g, 1e-3)));');
    };
  });
}

const UP = new THREE.Vector3(0, 1, 0);
/** Sets a wounded cleric down on uneven land: leaning with most of its slope and pressed into it a little, so nothing hangs in the air. `ground` is the height of the land at a point of the board. */
export function settle(root: THREE.Object3D, ground: (x: number, z: number) => number) {
  const { x, z } = root.position, r = 0.35, e = ground(x + r, z), w = ground(x - r, z), s = ground(x, z + r), n = ground(x, z - r), turn = new THREE.Quaternion().setFromAxisAngle(UP, root.rotation.y); // read before the tilt overwrites it
  root.position.y = (e + w + s + n) / 4 - 0.015;
  root.quaternion.setFromUnitVectors(UP, new THREE.Vector3((0.7 * (w - e)) / (2 * r), 1, (0.7 * (n - s)) / (2 * r)).normalize()).multiply(turn);
}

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
  // The hood of a habit hangs on a bone of its own and lies on the back on another; no clip moves them. It is up until `unveil`, then down for good.
  const up = body.getObjectByName('Capuz'), down = body.getObjectByName('Caida'), mop = body.getObjectByName('Mata'); // Mata: hair too big for the hood, pressed flat under it
  let bare = 0;
  function drape() {
    if (!up || !down) return;
    if (now?.name === 'unveil') bare = Math.max(bare, THREE.MathUtils.smoothstep(now.action.time / now.action.getClip().duration, 0.36, 0.62));
    up.rotation.x = -1.5 * bare; up.scale.setScalar(Math.max(1e-3, 1 - THREE.MathUtils.smoothstep(bare, 0.45, 1)));
    down.scale.setScalar(Math.max(1e-3, THREE.MathUtils.smoothstep(bare, 0.4, 1)));
    mop?.scale.setScalar(0.82 + 0.18 * THREE.MathUtils.smoothstep(bare, 0.05, 0.4));
  }
  drape();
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
      mixer.update(dt); drape(); time += dt;
      if (flame) flame.emissiveIntensity = 2.6 + 0.3 * Math.sin(time * 11) + 0.22 * Math.sin(time * 17.3 + 1) + 0.16 * Math.sin(time * 29.7);
    },
    dispose() { now?.done?.(); mixer.stopAllAction(); mixer.uncacheRoot(body); root.removeFromParent(); own.forEach((d) => d.dispose()); },
  };
}
