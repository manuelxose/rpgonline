/**
 * The escorted of an escort mission (MissionDef.relief), on their own feet: they walk the way the hero carrying the token walked,
 * a step behind, turn to a new escort when handed over, shrink from blows that land close, and kneel by the wounded the hero
 * lifts. They hold no cell: the rules know only the token. Movement is worked out here; the figures come from art/saradyn-folk.ts.
 */
import * as THREE from 'three';

export interface Actor {
  root: THREE.Object3D;
  play(name: string, o?: { loop?: boolean; fade?: number }): Promise<void>;
  update(dt: number): void;
  dispose(): void;
}
/** Units a second at which the figure's feet do not slide. */
export interface Gait { walk: number; run: number }

/** How far behind the hero they stop, and how much farther the hero has to be before they set off again. */
export const GAP = 0.58, SLACK = 0.16;
const TURN = 9;

export class Escort {
  /** The way still to walk: where the hero has been, the oldest first. */
  private trail: THREE.Vector3[] = [];
  private lead: THREE.Object3D | null = null;
  private mood = '';
  private busy = false;
  private hold = 0;
  private guest?: Actor;

  constructor(readonly actor: Actor, private gait: Gait, private ground: (x: number, z: number) => number) {}

  /** The hero they walk with; a new one is walked over to, the first one is simply stood beside, on the side the eye is on. */
  follow(lead: THREE.Object3D | null) {
    if (lead === this.lead) return;
    const first = !this.lead; this.lead = lead; this.trail = [];
    this.actor.root.visible = !!lead;
    if (!lead) return;
    if (first) { const back = new THREE.Vector3(0.6, 0, 0.12).applyAxisAngle(new THREE.Vector3(0, 1, 0), lead.rotation.y); this.actor.root.position.copy(lead.position).add(back); this.actor.root.rotation.y = lead.rotation.y; this.land(); }
    else if (!this.busy) { this.hold = 0.5; void this.gesture('hand_over'); }
  }

  /** Something struck near: shrink, then carry on. */
  startle(at: THREE.Vector3, reach = 2.6) {
    if (this.busy || !this.lead || this.trail.length || at.distanceTo(this.actor.root.position) > reach) return;
    this.hold = 0.9; void this.gesture('afraid');
  }

  /** Walks to a wounded, helps them up and comes back; resolves when they have gone. */
  async tend(wounded: Actor, wait: (s: number) => Promise<void>) {
    const me = this.actor.root, to = wounded.root.position;
    this.busy = true;
    const near = me.position.clone().sub(to).setY(0); if (near.lengthSq() < 0.01) near.set(0, 0, 1);
    this.trail = [to.clone().add(near.setLength(0.5))];
    for (let t = 0; this.trail.length && t < 5; t += 0.1) await wait(0.1); // they may still be catching up with a hero who ran
    this.trail = []; me.rotation.y = Math.atan2(to.x - me.position.x, to.z - me.position.z);
    this.set('help'); void wounded.play('aid', { loop: true });
    await wait(1.5);
    void this.actor.play('help_end').then(() => { this.mood = ''; });
    await wounded.play('recover');
    await fade(wounded.root, wait);
    this.busy = false; this.mood = '';
  }

  /** Whoever this figure turns out to be stands in its place, does what `acts` say, and is gone. Only then do the others who go with the hero show again. */
  async reveal(who: Actor, acts: string[], wait: (s: number) => Promise<void>) {
    const me = this.actor.root;
    if (this.guest || !me.parent) return who.dispose();
    who.root.position.copy(me.position); who.root.quaternion.copy(me.quaternion); me.parent.add(who.root);
    this.guest = who; me.visible = false;
    for (const a of acts) await who.play(a);
    if (this.guest === who) await fade(who.root, wait);
    if (this.guest === who) this.guest = undefined;
    who.dispose(); me.visible = !!this.lead;
  }

  update(dt: number) {
    if (this.guest) { this.guest.update(dt); this.actor.root.visible = false; return; }
    this.actor.update(dt);
    const me = this.actor.root, lead = this.lead;
    if (!lead) return;
    me.visible = lead.visible && (me.visible || lead.position.y - me.position.y < 0.5); // at the party's entrance (arrival/), only once its hero has landed
    if (!this.busy) { const last = this.trail.at(-1); if ((last ?? me.position).distanceTo(lead.position) > (last ? 0.12 : GAP + SLACK)) this.trail.push(lead.position.clone()); }
    this.hold = Math.max(0, this.hold - dt);
    if (this.hold) return;
    let left = 0, from = me.position; for (const p of this.trail) { left += Math.hypot(p.x - from.x, p.z - from.z); from = p; }
    const stop = this.busy ? 0.02 : GAP;
    if (!this.trail.length || left <= stop + 0.01) { this.trail = []; if (!this.busy) this.set('idle'); return; }
    const hurry = left > 1.7, speed = (hurry ? this.gait.run : this.gait.walk) * (left > 4 ? 1.35 : 1);
    this.set(hurry ? 'run' : 'walk');
    stride(me, this.trail, Math.min(speed * dt, left - stop), dt);
    this.land();
  }

  dispose() { const g = this.guest; this.guest = undefined; g?.dispose(); this.actor.root.removeFromParent(); this.actor.dispose(); }

  private land() { const p = this.actor.root.position; p.y = this.ground(p.x, p.z); }
  private set(name: string) { if (this.mood === name) return; this.mood = name; void this.actor.play(name, { loop: true, fade: 0.2 }); }
  private async gesture(name: string) { this.mood = name; await this.actor.play(name, { fade: 0.15 }); if (this.mood === name) this.mood = ''; }
}

/** Moves a figure `step` along its way, turning to it, and drops the points it goes past. */
function stride(me: THREE.Object3D, trail: THREE.Vector3[], step: number, dt: number) {
  while (step > 1e-5 && trail.length) {
    const p = trail[0]!, dx = p.x - me.position.x, dz = p.z - me.position.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { const want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - me.rotation.y), Math.cos(want - me.rotation.y)); me.rotation.y += turn * Math.min(1, dt * TURN); }
    const k = Math.min(1, d ? step / d : 1); me.position.x += dx * k; me.position.z += dz * k; step -= d * k;
    if (k === 1) trail.shift();
  }
}

/** Somebody who runs for their life along `way` and is lost from sight at the end of it. */
export class Runaway {
  private going = false; private wait: number;
  constructor(readonly actor: Actor, private way: THREE.Vector3[], private speed: number, private ground: (x: number, z: number) => number, delay = 0) {
    const [a, b] = way as [THREE.Vector3, THREE.Vector3]; this.wait = delay;
    actor.root.position.copy(a); actor.root.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); actor.root.visible = !delay;
    void actor.play('run', { loop: true });
  }
  /** False once gone. */
  update(dt: number): boolean {
    this.actor.update(dt);
    if ((this.wait -= dt) > 0) return true;
    const me = this.actor.root; me.visible = true;
    stride(me, this.way, this.speed * dt, dt);
    me.position.y = this.ground(me.position.x, me.position.z);
    if (!this.way.length && !this.going) { this.going = true; void fade(me, (s) => new Promise((done) => setTimeout(done, s * 1000))).then(() => { me.visible = false; }); }
    return !this.going || me.visible;
  }
}

/** Somebody who was waiting gets up and is gone. */
export async function joinUp(who: Actor, wait: (s: number) => Promise<void>) { await who.play('hand_over'); await fade(who.root, wait); }

/** A figure with no movement of its own. */
export const still = (root: THREE.Object3D): Actor => ({ root, play: async () => undefined, update: () => undefined, dispose: () => root.removeFromParent() });

/** A figure whose file is still on its way: its place is kept, and once here it takes up the last thing it was asked to do. */
export function arriving(load: Promise<Actor>): Actor {
  const root = new THREE.Group();
  let here: Actor | undefined, gone = false, last: Parameters<Actor['play']> | undefined;
  void load.then((a) => { if (gone) return a.dispose(); here = a; root.add(a.root); if (last?.[1]?.loop) void a.play(...last); });
  return {
    root, update: (dt) => here?.update(dt),
    play: (...what) => { last = what; return here ? here.play(...what) : Promise.resolve(); },
    dispose() { gone = true; here?.dispose(); root.removeFromParent(); },
  };
}

/** Lets a figure go little by little: its own copies of the materials thin out. What it sat or lay on stays. */
async function fade(root: THREE.Object3D, wait: (s: number) => Promise<void>) {
  const mats: THREE.Material[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData['stays']) return; m.castShadow = false; const was = m.material as THREE.Material, own = was.clone(); own.onBeforeCompile = was.onBeforeCompile; own.customProgramCacheKey = was.customProgramCacheKey; own.transparent = true; m.material = own; mats.push(own); });
  for (let i = 1; i <= 16; i++) { await wait(0.05); for (const m of mats) m.opacity = 1 - i / 16; }
  root.visible = false; mats.forEach((m) => m.dispose());
}
