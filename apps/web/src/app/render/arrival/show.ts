/**
 * The party's entrance: reads the plan the server (or the local game) decided and draws each hero's moment of it from the clock alone.
 * It moves figures and light, never the units: their cells, stats and turns are already where the rules put them.
 */
import * as THREE from 'three';
import { ARRIVAL, blocksLos, HEROES, isHeroId, LEVEL_HEIGHT, DECK_THICKNESS, objectBlocksMove, type ArrivalPlan, type GameMap, type GameState, type Unit } from '@aoth/game-core';
import { CLIPS } from '../art/clips';
import { stanceOf } from '../art/archetypes';
import type { Miniature, Quality } from '../art/contracts';
import { NATURAL } from '../art/terrain';
import type { Effects } from '../effects';
import { Haze } from './haze';
import { GATES, Mist, TORCHES } from './mist';
import { MistField, OPEN, reachable, SINK, SOLID } from './mist-field';
import { DUST, INHALE, Motes, ORBIT, SHARD } from './motes';
import { noiseVolume } from './noise';
import { ARRIVAL_QUALITY, arrivalKind, ARRIVALS, type ArrivalProfile } from './profiles';
import { Rift } from './rift';
import { beat, RELEASED, type Beat } from './timeline';
import { Weave } from './weave';

/** What the board lends to the show. */
export interface ArrivalStage {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; fx: Effects; map: GameMap; state: GameState; quality: Quality;
  /** No shake, no drifting camera, fewer particles. */
  calm: boolean;
  /** Fog colour where no light reaches it. */
  air: THREE.Color;
  /** Open sky over the party. */
  open: boolean;
  mini(id: string): Miniature | undefined;
  /** Ground under a point of the cell (deck when `upper`), and where a unit's feet stand. */
  ground(x: number, y: number, u: number, v: number, upper: boolean): number;
  spot(u: Unit): THREE.Vector3;
  torches(): { light: THREE.PointLight }[];
  /** The hero may be seen from now on. */
  reveal(id: string): void;
  shake(amount: number): void;
  /** Draws the camera towards a point; `back` (0..1) takes it home, to the view the game opens with. */
  look(at: THREE.Vector3, back: number, dt: number): void;
}
/** Told once per hero, `late` seconds after its start (0 when on time) and where it is as seen from the eye, so the sound can be laid on its own clock. */
export type ArrivalCue = (kind: keyof typeof ARRIVALS, at: THREE.Vector3, late: number) => void;

interface Entry {
  id: string; at: number; mini: Miniature; profile: ArrivalProfile; kind: keyof typeof ARRIVALS; clip: string; spot: THREE.Vector3; drop: number; yaw: number;
  weave: Weave; rift: Rift; light: ReturnType<Effects['acquireLight']>; phase: 'waiting' | 'arriving' | 'landed' | 'done'; last: number; owed: number[]; hue: THREE.Color; core: THREE.Color;
}

const HOME = 1.05; // seconds the camera takes to go home once everyone stands in guard
const REACH = 3.4; // cells of ground kept round the party for the fog

/** Free height over a cell: what hangs above it is never crossed. */
export function headroom(map: GameMap, u: Pick<Unit, 'x' | 'y' | 'z'>, feet: number): number {
  if (u.z) return Infinity;
  if (map.hasRoof(u.x, u.y)) return map.surfaceY(u.x, u.y, 1) - DECK_THICKNESS - feet;
  if (map.hasDeck(u.x, u.y)) return map.surfaceY(u.x, u.y, 1) - DECK_THICKNESS - feet;
  return map.storeySolid(u.x, u.y) ? (map.def.storeyLevel! * LEVEL_HEIGHT) - DECK_THICKNESS - feet : Infinity;
}
/** Whether the party lands on slabs, with joints for the light to run in. shortcut: one answer for the whole party; ask cell by cell if a map ever mixes earth and slabs at its start. */
export const jointed = (map: GameMap, party: { x: number; y: number }[]) => !party.some((u) => NATURAL.has(map.groundAt(u.x, u.y) ?? ''));

/** How far above its cell a hero of this height appears: about twice its size where there is room. */
export const dropOf = (tall: number, room: number) => Math.max(.12, Math.min(1.9 * tall, room - tall * 1.05));

/** Ground, walls and columns round the party, on the fog's grid. */
export function survey(map: GameMap, state: GameState, party: Pick<Unit, 'x' | 'y' | 'z'>[], res: number, ground: ArrivalStage['ground']) {
  const x0 = Math.floor(Math.min(...party.map((u) => u.x)) - REACH), z0 = Math.floor(Math.min(...party.map((u) => u.y)) - REACH);
  const w = Math.ceil(Math.max(...party.map((u) => u.x)) + 1 + REACH) - x0, d = Math.ceil(Math.max(...party.map((u) => u.y)) + 1 + REACH) - z0;
  const nx = w * res, nz = d * res, floor = new Float32Array(nx * nz), blocked = new Uint8Array(nx * nz);
  const upper = party.some((u) => !!u.z); // shortcut: a party split between two floors shares the upper one's fog, survey one field per floor if a map ever does that
  const standing = new Map<number, 'cell' | 'round'>();
  for (const o of Object.values(state.objects)) if (objectBlocksMove(o)) standing.set(o.y * map.width + o.x, blocksLos(state, map, o.x, o.y) ? 'cell' : 'round');
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const n = j * nx + i, wx = x0 + (i + .5) / res, wz = z0 + (j + .5) / res, x = Math.floor(wx), y = Math.floor(wz), u = wx - x, v = wz - y;
    if (!map.inBounds(x, y)) { blocked[n] = SINK; continue; }
    const deck = upper && map.hasDeck(x, y), t = map.terrainAt(x, y), column = Math.hypot(u - .5, v - .5) < .37;
    floor[n] = ground(x, y, u, v, deck);
    if (deck) continue;
    const thing = standing.get(y * map.width + x);
    if (upper && map.storeySolid(x, y)) blocked[n] = SOLID;
    else if (t.kind === 'void') blocked[n] = SINK;
    else if (t.kind === 'wall' || t.kind === 'falls' || t.kind === 'thicket' || thing === 'cell') blocked[n] = SOLID;
    else if (column && (thing || (!t.walk && t.kind !== 'deep'))) blocked[n] = SOLID;
  }
  const from = party.map((u) => Math.floor((u.y + .5 - z0) * res) * nx + Math.floor((u.x + .5 - x0) * res));
  return { x0, z0, w, d, floor, kind: reachable(nx, nz, floor, blocked, from) };
}

export class ArrivalShow {
  private entries: Entry[];
  private noise = noiseVolume();
  private mist: Mist;
  private motes: Motes;
  readonly haze: Haze;
  private group = new THREE.Group();
  /** Its clock stands still until it begins: counted from the opening of the page it would be over before it started, and never cleared away. */
  private epoch = Infinity;
  private fogAt = 0;
  private last = 0;
  /** What the camera looks at while they come in. */
  readonly centre = new THREE.Vector3();
  private grit: THREE.Color;
  private strength: number;
  private over = false;

  constructor(private stage: ArrivalStage, private plan: ArrivalPlan, private cue: ArrivalCue) {
    const q = ARRIVAL_QUALITY[stage.quality], units = plan.entries.map((e) => stage.state.units[e.hero]).filter((u): u is Unit => !!u);
    this.strength = stage.fx.intensity;
    this.entries = plan.entries.flatMap((e, i) => {
      const u = stage.state.units[e.hero], mini = u && stage.mini(e.hero);
      if (!u || !mini || !isHeroId(e.hero)) return [];
      const stance = stanceOf(u.equipment.weapon), kind = arrivalKind(HEROES[e.hero].archetype!, stance), profile = ARRIVALS[kind], spot = stage.spot(u), tall = mini.height;
      const drop = dropOf(tall, headroom(stage.map, u, spot.y)) * (stage.calm ? .4 : 1);
      const carried = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== mini.root; p = p.parent) if (/^(Weapon[LR]$|gear:)/.test(p.name)) return true; return false; };
      const weave = new Weave(mini.root, carried, tall, profile, this.noise), rift = new Rift(profile, this.noise, spot, drop + tall * 1.25, i * .37);
      this.group.add(rift.mesh);
      return [{ id: e.hero, at: e.at, mini, profile, kind, clip: `arrive_${stance}`, spot, drop, yaw: mini.root.rotation.y, weave, rift, light: null, phase: 'waiting', last: 0, owed: [0, 0, 0], hue: new THREE.Color(profile.hue), core: new THREE.Color(profile.core) } satisfies Entry];
    });
    const s = survey(stage.map, stage.state, units, q.cells, stage.ground);
    this.mist = new Mist(new MistField(s.w, s.d, q.cells, s.floor, s.kind), s.x0, s.z0, s.floor, s.kind, q.shells, q.octaves, stage.air, stage.open ? .6 : 1, jointed(stage.map, units), this.noise);
    this.motes = new Motes(q.motes);
    this.haze = new Haze(this.noise);
    this.grit = stage.air.clone().lerp(new THREE.Color(0x6b5a48), .5);
    this.group.add(this.mist.mesh, this.motes.points);
    for (const e of this.entries) this.centre.add(e.spot).add(new THREE.Vector3(0, (e.drop + e.mini.height) * .58, 0)); // between the slab and where they appear
    this.centre.divideScalar(this.entries.length || 1);
    stage.scene.add(this.group);
  }

  /** Puts on the materials of the entrance, so the board can prepare its shaders before the first hero comes. */
  dress() { for (const e of this.entries) e.weave.wear(); }

  /** Everything it draws, on or off, for the rehearsal while the board loads. */
  offstage(on: boolean) { for (const o of this.group.children) o.visible = on; this.haze.enabled = on; }

  /** Every hero at the top and at the foot of its descent, for the camera. */
  get extent() { return this.entries.flatMap((e) => [e.spot.clone(), e.spot.clone().setY(e.spot.y + e.drop + e.mini.height)]); }

  begin(elapsed: number) { this.epoch = performance.now() - elapsed * 1000; this.last = elapsed; }
  get clock() { return (performance.now() - this.epoch) / 1000; }

  /** False once the formation is complete and the fog has gone. */
  update(): boolean {
    if (this.over) return false;
    const now = this.clock, was = this.last, dt = Math.min(.1, Math.max(0, now - was)); this.last = now;
    const { stage, mist } = this;
    let live = false, tears = 0, waves = 0, eye: THREE.Vector3 | null = null, pull = 0;
    for (const w of [...this.haze.uniforms['tear']!.value, ...this.haze.uniforms['wave']!.value] as THREE.Vector4[]) w.w = 0;
    this.entries.forEach((e, i) => {
      const t = now - e.at, gate = mist.gates[i % GATES]!;
      if (t < 0 || e.phase === 'done') return;
      if (e.phase === 'waiting') {
        e.phase = 'arriving'; e.last = t;
        if (t < ARRIVAL.impact + 1) this.cue(e.kind, e.spot.clone().setY(e.spot.y + 1).applyMatrix4(stage.camera.matrixWorldInverse), t);
      }
      const clip = CLIPS[e.clip], b = beat(t, e.profile.float), root = e.mini.root, figure = e.mini.figure, dur = clip?.dur ?? 0;
      if (t >= RELEASED && b.clip >= dur - .2) { this.finish(e); gate.at.w = gate.shock.w = gate.omen = gate.lid.y = 0; return; }
      live = true;
      if (b.clip >= 0) stage.reveal(e.id);
      root.position.set(e.spot.x, e.spot.y + e.drop * b.drop, e.spot.z);
      if (figure) figure.scrub = clip && b.clip < dur - .2 ? { clip: e.clip, t: Math.max(0, b.clip), plant: true } : null; // the last fifth of a second blends into the stance
      e.weave.set(b, root.position, now);
      e.rift.set(b.open, b.burn, t);
      this.shine(e, b, t, gate);
      const after = t - ARRIVAL.impact, r = .3 + (1.5 + 1.3 * e.profile.weight) * (1 - Math.exp(-Math.max(0, after) * 3.4)), force = after < 0 || after > 1.4 ? 0 : Math.exp(-after * 3.2) * (.45 + .6 * e.profile.weight);
      gate.shock.set(e.spot.x, e.spot.z, r, force); gate.omen = b.omen * (.5 + .5 * e.profile.light); gate.lid.set(e.mini.height * .15, b.lid);
      if (this.strength > 0) this.shed(e, b, t, dt);
      if (e.phase === 'arriving' && after >= 0) { e.phase = 'landed'; if (after < .25) { this.land(e); if (!stage.calm) stage.shake(.16 + .5 * e.profile.weight); } }
      const warp = Math.max(b.open * b.burn, b.omen * .6); // the air gives before it tears
      if (warp > .01 && tears < 2) this.bend(this.haze.uniforms['tear']!.value[tears++], e, warp, 0);
      if (force > .02 && waves < 2) this.bend(this.haze.uniforms['wave']!.value[waves++], e, force, r);
      const want = Math.min(1, t / .4) * (1 - Math.min(1, Math.max(0, after - .35) / .6));
      if (want > pull) { pull = want; eye = e.spot.clone().setY(this.centre.y); }
      e.last = t;
    });
    // every landing pushes the fog at its own instant, however the frames fall
    for (const e of this.entries) { const hit = e.at + ARRIVAL.impact; if (hit > this.fogAt && hit <= now) { this.tide(hit, live); this.mist.field.land({ x: e.spot.x - mist.x, z: e.spot.z - mist.z, yaw: e.yaw, ...e.profile.mist }); } }
    this.tide(now, live);
    stage.torches().slice(0, TORCHES).forEach(({ light }, i) => { mist.torches.at[i]!.set(light.position.x, light.position.y, light.position.z, light.distance || 5); const c = light.color, k = light.intensity * .32; mist.torches.tint[i]!.set(c.r * k, c.g * k, c.b * k); });
    this.motes.update(now, innerHeight * devicePixelRatio / (2 * Math.tan(stage.camera.fov * Math.PI / 360)));
    this.haze.enabled = !stage.calm && this.strength > .3 && tears + waves > 0;
    this.haze.uniforms['time']!.value = now; this.haze.uniforms['aspect']!.value = stage.camera.aspect;
    if (!stage.calm && was < this.plan.duration) stage.look( // home once, and the view is the player's: the fog alone must not hold it
      eye ? this.centre.clone().lerp(eye, .3 * pull) : this.centre, Math.min(1, Math.max(0, (now - this.plan.duration) / HOME + 1)), dt);
    if (now >= this.plan.duration && mist.field.still && !live) { this.dispose(); return false; }
    return true;
  }
  /** The rules may go on: everyone stands on their cell, and has been drawn there. By the clock alone a slow frame would still take the view home after handing it over. The fog can outlast this. */
  get complete() { return this.over || this.last >= this.plan.duration; }

  private tide(to: number, live: boolean) { this.mist.update(Math.max(0, to - this.fogAt), to, live); this.fogAt = Math.max(this.fogAt, to); }

  private shine(e: Entry, b: Beat, t: number, gate: (typeof this.mist.gates)[number]) {
    e.light ??= this.stage.fx.acquireLight(e.profile.hue);
    const low = Math.min(1, Math.max(0, (t - ARRIVAL.impact + .3) / .3)), flicker = .88 + .12 * Math.sin(t * 41) * Math.sin(t * 17.3);
    const y = e.spot.y + .3 + (1 - low) * (e.drop * .55 + e.mini.height * .4), power = (b.light * 5.5 * flicker + b.flash * (4 + 5 * e.profile.weight)) * e.profile.light, warm = .35 + .5 * b.flash;
    const c = e.hue.clone().lerp(e.core, warm);
    if (e.light) { e.light.light.color.copy(c); e.light.light.distance = 7; e.light.light.decay = .6; e.light.light.intensity = power * .55; e.light.light.position.set(e.spot.x, y, e.spot.z).addScaledVector(this.towardsEye(e), -1.1); } // from behind it draws the outline and rakes the slabs; with a soft falloff a cape that brushes it does not burn
    gate.at.set(e.spot.x, y, e.spot.z, power * .15); gate.tint.set(c.r, c.g, c.b);
  }
  private towardsEye(e: Entry) { return this.stage.camera.position.clone().sub(e.spot).setY(0).normalize(); }

  /** What leaves the air, the tear and the body, moment by moment. */
  private shed(e: Entry, b: Beat, t: number, dt: number) {
    const { profile: p, spot, hue, core, drop } = e, tall = e.mini.height, R = Math.random, k = this.motes.size / 1100 * p.motes * this.strength * (this.stage.calm ? .5 : 1), now = this.last, m = this.motes;
    const due = (slot: number, rate: number) => { const n = (e.owed[slot]! += rate * k * dt) | 0; e.owed[slot]! -= n; return n; };
    if (t < .6) for (let n = due(0, 340); n > 0; n--) { // the air is drawn in, and takes the dust off the slabs with it
      const a = R() * 6.283, r = .7 + R() * 1.3, dusty = R() < .55;
      m.add(INHALE, spot.x + Math.cos(a) * r, spot.y + .02 + R() * R() * .9, spot.z + Math.sin(a) * r, spot.x, spot.y + drop * .5 + tall * (.3 + R() * .8), spot.z, dusty ? this.grit : hue, dusty ? .9 : 1, now, .45 + R() * .4, dusty ? .06 : .036);
    }
    if (b.open > .05) for (let n = due(1, 170 * b.open); n > 0; n--) m.add(ORBIT, spot.x, spot.y + R() * (drop + tall), spot.z, .18 + R() * .55, (.5 + R() * .9) * (R() < .85 ? 1 : -1), .3 + R() * 1.5, R() < .3 ? core : hue, .85, now, .5 + R() * .6, .022 + R() * .024, R() * 6.283);
    if (b.clip >= 0 && t < ARRIVAL.impact + .5) for (let n = due(2, t < ARRIVAL.impact ? 260 : 90); n > 0; n--) { // the falling body leaves its light behind
      const a = R() * 6.283, r = .1 + R() * .2, side = p.mist.side * (R() - .5) * 2.4;
      m.add(SHARD, spot.x + Math.cos(a) * r, e.mini.root.position.y + R() * tall * .95, spot.z + Math.sin(a) * r, Math.cos(a) * .35 + side * Math.cos(e.yaw), .5 + R() * 1.1, Math.sin(a) * .35 - side * Math.sin(e.yaw), R() < .4 ? core : hue, 1.4, now, .25 + R() * .4, .022 + R() * .025, spot.y);
    }
  }
  /** The blow on the slab: dust pushed out along the ground, splinters of light above it. */
  private land(e: Entry) {
    const { profile: p, spot, hue, core } = e, R = Math.random, k = this.motes.size / 1100 * this.strength * (this.stage.calm ? .5 : 1), m = this.motes, now = this.last;
    for (let n = 120 * p.dust * k; n > 0; n--) {
      const a = R() * 6.283, v = (1.6 + R() * 3.6) * (.5 + .5 * p.weight) * (1 + p.mist.side * (2 * Math.abs(Math.cos(a + e.yaw)) - 1) * .6), r = .12 + R() * .15;
      m.add(DUST, spot.x + Math.cos(a) * r, spot.y + .04 + R() * .08, spot.z + Math.sin(a) * r, Math.cos(a) * v, .25 + R() * R() * 1.6, Math.sin(a) * v, this.grit, .75 + R() * .5, now, .7 + R() * .9, .09 + R() * .16, spot.y);
    }
    for (let n = 85 * p.motes * k; n > 0; n--) {
      const a = R() * 6.283, v = (.8 + R() * 3) * (.6 + .5 * p.weight), r = .2 + R() * .35; // round the feet, not out of one point
      m.add(SHARD, spot.x + Math.cos(a) * r, spot.y + .06 + R() * .2, spot.z + Math.sin(a) * r, Math.cos(a) * v, .6 + R() * 2.4, Math.sin(a) * v, R() < .5 ? core : hue, 2.2, now, .3 + R() * .55, .025 + R() * .035, spot.y);
    }
  }
  private bend(to: THREE.Vector4, e: Entry, strength: number, radius: number) {
    const cam = this.stage.camera, uv = (v: THREE.Vector3) => v.project(cam).multiplyScalar(.5).addScalar(.5), high = e.drop * .5 + e.mini.height * .55;
    const c = uv(e.spot.clone().setY(e.spot.y + (radius ? .05 : high))), rim = uv(radius ? e.spot.clone().add(new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(radius)) : e.spot.clone().setY(e.spot.y + high * 2));
    to.set(c.x, c.y, radius ? Math.abs(rim.x - c.x) * cam.aspect : Math.abs(rim.y - c.y), strength * this.strength);
  }

  /** Hands the hero back exactly as the board had it. */
  private finish(e: Entry) {
    if (e.phase === 'done') return;
    e.phase = 'done';
    this.stage.reveal(e.id);
    e.weave.end(); e.rift.dispose(); e.light?.release(); e.light = null;
    if (e.mini.figure) { e.mini.figure.scrub = null; e.mini.figure.rest += Math.max(0, this.plan.duration - this.last); } // stands still for the ones to come
    e.mini.root.position.copy(e.spot);
  }
  /** Ends it wherever it is: skipped, map changed or board gone. */
  dispose() {
    if (this.over) return;
    this.over = true;
    this.entries.forEach((e) => this.finish(e));
    this.mist.dispose(); this.motes.dispose(); this.haze.enabled = false; this.haze.dispose(); this.noise.dispose(); this.group.removeFromParent();
  }
}
