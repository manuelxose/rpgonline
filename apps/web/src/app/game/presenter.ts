/**
 * Plays authoritative updates back as animation, dice, sound and HUD changes, strictly in
 * event order. The HUD reads `view`, which advances with the playback (no spoilers).
 */
import { signal } from '@angular/core';
import {
  ABILITIES, ITEMS, ROSTER, UNIT_DEFS, countSymbols, getMap,
  type AttackBreakdown, type Cell, type DieRoll, type Family, type GameEvent, type GameMap, type GameState, type Unit, type UpdateMessage,
  blazeOf, bulwarkOf, bulwarkStage, burnsAway, cargoOf, cellsOf, chebyshev, encounterOf, endingOf, gaugesOf, gaugeStage, handIns, keeperBreaks, levelGap, mattersIn, riteOf, ritePhase, tokensOf, toldIn, zoneAt,
} from '@aoth/game-core';
import { t, tc, tm, unitName, type I18nKey } from '../core/i18n';
import { CASTS, lookOf } from '../render/art/archetypes';
import { isPlant } from '../render/art/root-figures';
import type { BoardRenderer } from '../render/board';
import type { DiceTray, TrayRoll } from '../render/dice-tray';
import type { AudioService, Sfx } from '../core/audio';
import type { Settings } from '../core/settings';
import { REACH, type BurstKind, type ProjectileKind, type Stuff } from '../render/effects';
import { voiceOf, type Stage } from '../render/spells/book';
import type { Barks, Situation } from './barks';
import { CUES, type Cue } from './cues';

export interface Banner { title: string; sub?: string; tone: 'gold' | 'red' | 'blue'; id: number }
/** The units as they were: whoever shot may be out of sight, and out of the view, a moment later. */
export interface Breakdown { attacker: Unit; target: Unit; ability: string; b: AttackBreakdown; killed: boolean; downed: boolean }
/** The last throw that was not an attack: an attribute test, or the 2 dice of standing up. */
export type Check = Extract<GameEvent, { type: 'test' }> | Extract<GameEvent, { type: 'revived' }>;
/** The way from one cell to another over what `ok` lets through, both ends included; straight there when there is none. */
function wayTo(map: GameMap, from: Cell, to: Cell, ok: (x: number, y: number) => boolean): Cell[] {
  const key = (c: Cell) => c.y * map.width + c.x, came = new Map<number, Cell | null>([[key(from), null]]), open: Cell[] = [from];
  for (const c of open) {
    if (c.x === to.x && c.y === to.y) { const out: Cell[] = []; for (let at: Cell | null = c; at; at = came.get(key(at))!) out.unshift(at); return out; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const n = { x: c.x + dx, y: c.y + dy };
      if (map.inBounds(n.x, n.y) && !came.has(key(n)) && (ok(n.x, n.y) || (n.x === to.x && n.y === to.y))) { came.set(key(n), c); open.push(n); }
    }
  }
  return [from, to];
}

const MAX_ANIMATED_EVENTS = 220;
/** Thrown by a beat of a staged moment that somebody cut short. */
const CUT = Symbol('cut');
type Struck = Extract<GameEvent, { type: 'attack' }>;
type Healed = Extract<GameEvent, { type: 'heal' }>;
/** Dice on the table: when they will have come to rest, and when they have. */
interface Throw { e: Struck | Healed; dice: Promise<void>; settled: Promise<number> }
/** What comes off each creature when it is struck; anyone else bleeds. */
const STUFF_OF: Record<string, Stuff> = {
  hollow_guard: 'bone', grave_archer: 'bone', crypt_brute: 'bone', hollow_maw: 'bone', hollow_throne: 'bone', ash_hound: 'ember', ember_crow: 'feather', living_slag: 'stone', crucible: 'stone', echo_mirror: 'stone',
  bridge_root: 'wood', ash_root: 'wood', sap_heart: 'sap', brasal_cart: 'wood', palanquin: 'wood',
};
/** What is not drunk or eaten, by family. */
export const USE_SOUND: Partial<Record<Family, Sfx>> = { bomb: 'shatter', device: 'device', tool: 'tool', scroll: 'whisper', map: 'parchment' };
const VOICE: Record<string, Sfx> = { ash_hound: 'growl', barghest: 'growl', ember_crow: 'caw' };
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Why an attack did no harm: a ✕, too little range, a defence that held, or faces that carried no ♥ (which is not a miss). */
export const noHarmKey = (b: AttackBreakdown) => (b.miss ? (countSymbols(b.attackDice).miss ? 'miss' : 'shortNote') : b.defense > 0 || b.shieldAbsorbed > 0 ? 'blocked' : 'noHarmLbl');

export class Presenter {
  readonly view = signal<GameState | null>(null);
  readonly busy = signal(false);
  readonly banner = signal<Banner | null>(null);
  readonly breakdown = signal<Breakdown | null>(null);
  readonly check = signal<Check | null>(null);
  readonly rolling = signal(false);
  readonly finale = signal<{unitId:string; abilityId:string} | null>(null);
  private queue: UpdateMessage[] = [];
  private running = false;
  private bannerSeq = 0;
  /** Roots still coming up: nothing else happens until they stand. */
  private growing: Promise<unknown>[] = [];
  private cur: GameState | null = null;
  private areaCast: { unitId: string; abilityId: string; stage: Stage; /** Its dice are already asked for. */ thrown: boolean } | null = null;
  /** What is still to be shown of this update: a spell looks there for the throw it has to wait for. */
  private ahead: GameEvent[] = [];
  /** Whoever a spell of its own lifts from the ground: they need no other light. */
  private raised?: GameEvent;
  /** Dice already rolling for an event that has not come yet. */
  private early?: Throw;
  /** The healing dice last shown: a bell heals everyone with a single throw. */
  private shared = '';
  /** Blows already shown of the card being played, so a second arrow or stab gets its own gesture. */
  private blow = { key: '', n: 0 };
  /** Attacks each figure has thrown: its plain blows take turns. */
  private thrown = new Map<string, number>();

  constructor(
    private board: BoardRenderer,
    private tray: DiceTray,
    private audio: AudioService,
    private settings: () => Settings,
    readonly barks?: Barks,
    /** Whether the player at this screen throws this figure's dice; the rest are thrown by themselves. */
    private byHand: (unitId: string) => boolean = () => false,
  ) {}

  /** Whose turn is being shown while events play back, for the turn bar. */
  readonly acting = signal<string | null>(null);
  /** What a chest has just given. */
  readonly prize = signal<{ items: string[]; gold: number; found: string } | null>(null);

  /** The section is over: how it ended, until the party goes on to the next one. */
  readonly interlude = signal<{ title: string; text: string; won: boolean; goals: { id: string; text: string; done: boolean }[] } | null>(null);
  /** Set once an update takes the game to another map: this board only has its last moments left to show. */
  leaving = false;
  /** Puts the next section's board on the table. */
  onLeft: () => void = () => {};

  enqueue(u: UpdateMessage) {
    if (this.leaving) return; // the next board starts from the latest state
    this.leaving = u.events.some((e) => e.type === 'section');
    this.queue.push(u);
    if (!this.running) void this.drain();
  }

  /** A hero's foot touched the ground (called by the board, from the clip on show). */
  footfall(unitId: string) {
    const u = this.cur?.units[unitId];
    if (!u || !this.cur) return;
    const at = this.board.unitWorld(unitId, 0);
    this.tread(getMap(this.cur.mapId), at, u.defId);
  }
  private tread(map: GameMap, at: ReturnType<BoardRenderer['unitWorld']>, unit: string) {
    const x = Math.floor(at.x), y = Math.floor(at.z), deck = map.def.environment?.rails === 'iron' && map.hasSurface(x, y, 1) && Math.abs(at.y - map.surfaceY(x, y, 1)) < 0.5;
    this.audio.footstep(deck ? 'platform' : map.terrainAt(x, y).kind, unit, at.project(this.board.camera).x, deck ? 'iron' : (map.def.environment && map.groundAt(x, y)) || undefined);
  }

  /** The sap hearts beat in turn, each from where it stands; the room goes quiet as they die. */
  heartbeat(turn: number) {
    const s = this.view(), hearts = s && s.phase !== 'victory' && s.phase !== 'defeat' ? Object.values(s.units).filter((u) => u.defId === 'sap_heart' && !u.dead) : [];
    if (hearts.length) this.sfx('beat', hearts[turn % hearts.length]!.id);
  }

  private get speed() { const d = this.settings().diceSpeed; return d === 'fast' ? 2 : d === 'skip' ? 3 : 1; }
  private get cinematic() { const s = this.settings(); return s.cinematicCamera && !s.reducedMotion; }
  private get diceSpeed() { const s = this.settings(); return s.reducedMotion || s.diceSpeed === 'skip' ? 0 : s.diceSpeed === 'fast' ? 2.5 : 1; }

  /** A moment told with the camera, until it ends or somebody cuts it short. */
  readonly staging = signal(false);
  private cut: () => void = () => {};
  skipScene() { this.cut(); }
  /** `beat` waits, and stops the telling there if it was cut; the camera goes back to where it was either way. */
  private async staged(tell: (beat: (ms: number) => Promise<void>) => Promise<unknown>) {
    if (!this.cinematic) return;
    let over = false;
    const cut = new Promise<void>((r) => { this.cut = () => { over = true; r(); }; }), back = this.board.saveCamera();
    this.staging.set(true);
    try { await tell(async (ms) => { if (!over) await Promise.race([sleep(ms / this.speed), cut]); if (over) throw CUT; }); }
    catch (e) { if (e !== CUT) throw e; }
    finally { this.staging.set(false); this.cut = () => {}; await back(); }
  }
  private cue(name: Cue, sourceId?: string) { for (const s of CUES[name]) this.sfx(s, sourceId); }

  private async drain() {
    this.running = true;
    this.busy.set(true);
    while (this.queue.length) {
      const u = this.queue.shift()!;
      if (this.leaving && !this.queue.length) { // still busy: nothing is played on a board that is over
        await this.leaveSection(u).catch((e) => console.error('playback error', e));
        if (!this.interlude()) this.onLeft();
        return;
      }
      try {
        await this.play(u);
      } catch (e) {
        console.error('playback error', e);
      } finally {
        this.finale.set(null);
      }
      this.cur = structuredClone(u.snapshot);
      this.board.sync(u.snapshot);
      this.view.set(u.snapshot);
    }
    this.running = false;
    this.acting.set(null);
    this.busy.set(false);
  }

  private async play(u: UpdateMessage) {
    this.audio.setDungeon(u.snapshot.mapId);
    if (!this.cur || u.events.length > MAX_ANIMATED_EVENTS || u.events.length === 0) {
      // first snapshot, reconnection, or a debug autoplay: jump straight to the result
      if (u.events.some((e) => e.type === 'gameOver')) this.onGameOver(u.events.find((e) => e.type === 'gameOver') as Extract<GameEvent, { type: 'gameOver' }>);
      return;
    }
    // Support effects and damage events may occur between hits of the same cast.
    this.areaCast = null;
    this.early = undefined;
    const entries = u.snapshot.log;
    for (const [i, e] of u.events.entries()) {
      this.ahead = u.events.slice(i + 1);
      await this.playEvent(e, u.snapshot);
      if (e.type === 'log') continue; // written once what it tells has been shown: the chronicle must not give a throw away (a test's own line comes right behind it)
      const ahead = u.events.slice(i + (e.type === 'test' ? 2 : 1)).filter((x) => x.type === 'log').length;
      this.view.set({ ...this.cur!, log: entries.slice(0, Math.max(0, entries.length - ahead)), revision: this.cur!.revision });
    }
    await Promise.all(this.growing.splice(0));
    await this.settle();
  }

  /** The section ends in this update: it is seen to the end on its own board. */
  private async leaveSection(u: UpdateMessage) {
    const here = this.cur, last = u.events.findIndex((e) => e.type === 'section');
    if (!here) return;
    const snap = { ...u.snapshot, mapId: here.mapId, units: here.units, objects: here.objects }, map = getMap(here.mapId);
    if (last <= MAX_ANIMATED_EVENTS) for (const [i, e] of u.events.slice(0, last).entries()) {
      this.ahead = u.events.slice(i + 1, last);
      await this.playEvent(e, snap);
      this.view.set({ ...here, log: u.snapshot.log });
    }
    await this.settle();
    this.finale.set(null);
    const end = endingOf(snap, map), won = !u.events.some((e) => e.type === 'log' && e.entry.msg?.key === 'sectionLost');
    if (!end?.title) return;
    this.sfx(won ? 'victory' : 'defeat');
    await this.playEnding(snap);
    const told = (id?: string) => (id ? tc(`text:${here.mapId}/${id}`) : '');
    this.interlude.set({ title: told(end.title), text: told(end.text), won, goals: end.goals.map((g) => ({ id: g.id, text: told(g.text), done: g.done })) });
  }

  /** Stones still in the air and bundles the water is moving: they overlap one another, and playback waits for all of them at the end. */
  private falling: Promise<void>[] = [];
  private async settle() { await Promise.all(this.falling.splice(0)); }

  private showBanner(title: string, sub?: string, tone: Banner['tone'] = 'gold', ms = 1600) {
    const id = ++this.bannerSeq;
    this.banner.set({ title, sub, tone, id });
    setTimeout(() => { if (this.banner()?.id === id) this.banner.set(null); }, ms);
  }

  /** What the encounter tells: one passage at a time over the board, long enough to read; the chronicle keeps them all. */
  readonly story = signal<{ text: string; kind: string } | null>(null);
  private tales: { text: string; kind: string }[] = [];
  private tell(text: string, kind: string) {
    this.tales.push({ text, kind });
    if (!this.story()) this.nextTale();
  }
  private nextTale() {
    const s = this.tales.shift() ?? null;
    this.story.set(s);
    if (s) setTimeout(() => this.nextTale(), Math.max(2600, s.text.length * 48));
  }

  private pan(sourceId?: string) { return sourceId && this.board.hasUnit(sourceId) ? this.board.unitWorld(sourceId).project(this.board.camera).x : 0; }
  private sfx(s: Sfx, sourceId?: string) { this.audio.play(s, this.pan(sourceId)); }
  /** A spell gathers in the hand of whoever casts it, with the sound of what it is made of… */
  private charge(id: string, unitId: string, stage: Stage, lead: number, sp: number) { this.board.fx.charge(id, stage, lead, sp); this.audio.cast(voiceOf(id), 'charge', lead, this.pan(unitId)); }
  /** …and falls: the light, the sound and the ground at once. */
  private land(id: string, unitId: string | undefined, stage: Stage, sp: number) { const quake = this.board.fx.land(id, stage, sp); this.audio.cast(voiceOf(id), 'land', 0, this.pan(unitId)); if (quake) this.board.shake(quake); }

  /** Development only: a throw that changes nothing in the game, to review the dice presentation. */
  async previewRoll(groups: TrayRoll[], speed: number) {
    if (this.running || this.rolling()) return;
    this.rolling.set(true);
    this.sfx('dice');
    try { await this.tray.roll(groups, speed, () => this.sfx('diceSettle')); }
    finally { this.rolling.set(false); }
  }

  private say(unitId: string | undefined, situation: Situation, chance: number | 'must' = 1) {
    const u = unitId && this.cur!.units[unitId];
    if (u) this.barks?.say(u.defId, situation, chance, u.name);
  }

  /** Someone still standing on the heroes' side speaks, other than `but`. */
  private partySays(situation: Situation, chance: number | 'must', but?: string) {
    const up = Object.values(this.cur!.units).filter((u) => u.side === 'hero' && !u.downed && !u.dead && u.id !== but);
    this.say(up[Math.floor(Math.random() * up.length)]?.id, situation, chance);
  }

  /** What a wound makes the wounded say. Enemies only speak when they fall (see kill). */
  private cry(id: string, damage: number, downed: boolean) {
    const u = this.cur!.units[id];
    if (!u || u.side === 'enemy' || damage <= 0) return;
    if (downed) { this.say(id, 'down', 'must'); setTimeout(() => { if (this.cur?.units[id]?.downed) this.partySays('ally', 'must', id); }, 3500); }
    else if (u.side === 'hero' && u.hp <= u.maxHp * .3) this.say(id, 'low', .7);
    else this.say(id, 'hurt', damage >= 3 ? .6 : .2);
  }

  private mark(id: string, unitId: string) {
    const at = this.board.unitWorld(unitId, 0);
    this.board.fx.signature(id, at, at, this.speed);
  }

  private ensure(id: string, snap: GameState) {
    const u = this.cur!.units[id] ?? snap.units[id];
    if (u) { this.board.ensureUnit(u); if (!this.cur!.units[id]) this.cur!.units[id] = structuredClone(u); }
    return this.board.hasUnit(id);
  }

  private patch(id: string, p: Partial<GameState['units'][string]>) {
    const u = this.cur!.units[id];
    if (!u) return;
    Object.assign(u, p);
    this.board.patchUnit(u);
  }

  /** The dice on the table are the player's, and what they are for: nothing goes on until they are thrown. */
  readonly waiting = signal<string | null>(null);
  private letGo: () => void = () => {};
  throwDice() { this.letGo(); }
  private async hand(unitId: string, groups: TrayRoll[], what: string) {
    if (!this.byHand(unitId)) return;
    this.tray.hold(groups, this.settings().reducedMotion);
    this.waiting.set(`${unitName(this.cur!.units[unitId]!)} · ${what}`);
    await new Promise<void>((r) => (this.letGo = r));
    this.waiting.set(null);
  }

  /** The dice of a blow or a healing start to roll, once their player lets go of them; whoever comes for them later finds them already on their way. */
  private async throwFor(e: Struck | Healed, asked = false): Promise<Throw> {
    if (this.early?.e === e) { const t = this.early; this.early = undefined; return t; }
    this.breakdown.set(null);
    this.check.set(null);
    this.rolling.set(true);
    const groups: TrayRoll[] = e.type === 'heal' ? [{ rolls: e.dice!, group: 'support' }] : [{ rolls: e.breakdown.attackDice, group: 'attack', rerolls: e.breakdown.rerolls }, { rolls: e.breakdown.defenseDice, group: 'defense' }];
    if (!asked) await this.hand(e.type === 'heal' ? e.sourceId : e.attackerId, groups, e.type === 'heal' ? t('healBonus') : tc('ability:' + e.abilityId));
    this.sfx('dice');
    let timed!: (at: number) => void;
    const known = new Promise<number>((r) => (timed = r));
    const dice = this.tray.roll(groups, this.diceSpeed, () => this.sfx('diceSettle'), (ms) => timed(performance.now() + ms));
    return { e, dice, settled: Promise.race([known, dice.then(() => performance.now())]) };
  }
  /** The throw a card of `unitId` is about to be judged by, if the next thing it does is one. */
  private owed(unitId: string, abilityId: string): Struck | Healed | undefined {
    const next = this.ahead.find((x): x is Struck | Healed | Extract<GameEvent, { type: 'abilityCast' }> => x.type === 'abilityCast' || x.type === 'attack' || (x.type === 'heal' && !!x.dice?.length));
    return next?.type === 'attack' ? (next.attackerId === unitId && next.abilityId === abilityId && this.board.hasUnit(next.targetId) ? next : undefined) : next?.type === 'heal' && next.sourceId === unitId ? next : undefined;
  }
  /** Waits until whatever takes `seconds` to arrive will do so just as these dice clear the table. */
  private async clear(t: Throw, seconds: number) {
    void t.dice.then(() => this.rolling.set(false));
    await sleep(Math.max(0, await t.settled + 180 / this.speed - seconds * 1000 - performance.now()));
  }
  /** Those whom a spell is taking from one place to another: it has already shown them leave. */
  private passage = new Set<string>();
  /** Where a spell happens on this board. */
  private stage(unitId: string, abilityId: string, on: { targetId?: string; cell?: Cell }): Stage {
    const from = this.board.unitWorld(unitId, 0), held = on.targetId && this.board.hasUnit(on.targetId) ? on.targetId : undefined, to = held ? this.board.unitWorld(held, 0) : on.cell ? this.board.cellWorld(on.cell, 0) : from.clone();
    const chest = held ? this.board.unitWorld(held, .55) : to.clone().setY(to.y + .6);
    let at = -1, hand = from;
    const onto = held ?? (on.targetId || on.cell ? undefined : unitId), side = this.cur?.units[unitId]?.side, r = REACH[abilityId] ?? 0;
    const source = this.board.fx.sourceOf(abilityId), reached = (whose: (u: GameState['units'][string]) => boolean) => Object.values(this.cur!.units).filter((u) => whose(u) && !u.dead && !u.hidden && this.board.hasUnit(u.id)).map((u) => this.board.unitWorld(u.id, 0)).filter((p) => p.distanceTo(from) <= r + .3);
    return { from, to, chest, r, nth: this.blow.n,
      ...(onto && { body: () => this.board.unitWorld(onto, 0), limb: (bone: string) => this.board.muzzleWorld(onto, true, [bone]) }), shape: (who, live) => { const id = who === 'from' ? unitId : onto; return id ? this.board.shape(id, live) : null; },
      near: () => reached((u) => u.side === side), foes: () => reached((u) => u.side !== side),
      part: (bone) => this.board.muzzleWorld(unitId, true, [bone]), hand: () => { const now = performance.now(); if (now - at > 5) { at = now; hand = this.board.muzzleWorld(unitId, true, source); } return hand.clone(); } }; // many ask for it in one frame
  }

  /** Dice that strike nobody: healing, tests and standing up. */
  private async supportRoll(rolls: DieRoll[], unitId: string, what: string) {
    const groups: TrayRoll[] = [{ rolls, group: 'support' }];
    this.rolling.set(true);
    await this.hand(unitId, groups, what);
    this.sfx('dice');
    await this.tray.roll(groups, this.diceSpeed);
    this.rolling.set(false);
  }
  /** Those same dice when they decide something: the panel tells the result once they have stopped. */
  private async playCheck(e: Check) {
    this.breakdown.set(null);
    this.check.set(null);
    if (e.type === 'test') await this.supportRoll(e.dice, e.unitId, t('testLbl', { attribute: tm({ key: `attr_${e.attribute}` }) }));
    else await this.supportRoll(e.dice!, e.byId, t(e.byId === e.unitId ? 'stand' : 'revive'));
    this.check.set(e);
  }

  private async playEvent(e: GameEvent, snap: GameState) {
    const sp = this.speed;
    if (e.type !== 'spawned' && this.growing.length) await Promise.all(this.growing.splice(0));
    switch (e.type) {
      case 'phase': {
        this.cur!.phase = e.phase;
        this.cur!.round = e.round;
        if (e.phase === 'enemies') { this.showBanner(t('phaseEnemies'), `${t('round')} ${e.round}`, 'red', 1300); this.sfx('turn'); await sleep(500 / sp); }
        else if (e.phase === 'heroes') { this.showBanner(`${t('round')} ${e.round}`, t('phaseHeroes'), 'gold', 1300); this.sfx('turn'); }
        break;
      }
      case 'activated': {
        if (!this.ensure(e.unitId, snap)) break;
        this.acting.set(e.unitId);
        const u = this.cur!.units[e.unitId]!;
        if (u.side === 'hero') { this.cur!.activeHeroId = e.unitId; this.board.setSelected(e.unitId); void this.board.play(e.unitId, 'select', sp); this.say(e.unitId, 'select', .4); }
        if (this.cinematic) this.board.follow(u.hidden ?? e.unitId); // out of sight a hero is off the board: look at the token
        break;
      }
      case 'moved': {
        if (!this.ensure(e.unitId, snap)) break;
        const end = e.path[e.path.length - 1]!;
        const carried = e.mode === 'teleport' && this.passage.delete(e.unitId);
        if (e.mode === 'teleport' && !carried) this.sfx('magic');
        if (e.mode === 'swept') { this.sfx('frost'); if (this.cinematic) await this.board.focusOn(e.path[0]!); void this.board.play(e.unitId, 'stagger', sp); }
        const unit = this.cur!.units[e.unitId]!;
        if (this.cinematic) this.board.follow(e.unitId);
        const map = getMap(snap.mapId);
        if (unit.falling) this.patch(e.unitId, { falling: undefined, hidden: undefined, x: end.x, y: end.y }); // seen again as it comes down
        if (e.mode === 'fall' || e.mode === 'fly') void this.board.focusOn(end); // the blow or the landing is at the other end
        if (e.mode === 'knockback' || e.mode === 'fall') void this.board.play(e.unitId, 'knockback', sp);
        if (carried) await this.board.slip(e.unitId, end, sp);
        else await this.board.moveUnit(e.unitId, e.path, e.mode, sp * (unit.side === 'enemy' ? 1.3 : 1), () => {
          if (this.board.hasFootfalls(e.unitId)) return;
          this.tread(map, this.board.unitWorld(e.unitId, 0), unit.defId);
        });
        if (e.mode === 'fall') this.sfx('heavy', e.unitId);
        this.patch(e.unitId, { x: end.x, y: end.y, z: end.z, hidden: undefined });
        break;
      }
      case 'abilityCast': await this.playCast(e, snap); break;
      case 'attack': await this.playAttack(e, snap); break;
      case 'heal': {
        if (!this.ensure(e.targetId, snap)) break;
        const at = this.board.unitWorld(e.targetId, 0.5), of = this.areaCast?.unitId === e.sourceId ? this.areaCast : undefined, thrown = e.dice?.length ? e.sourceId + JSON.stringify(e.dice) : '';
        if (thrown && !(of && thrown === this.shared)) { await (await this.throwFor(e)).dice; this.rolling.set(false); }
        this.shared = thrown;
        if (of) this.board.fx.touch(of.abilityId, this.board.unitWorld(e.targetId, 0), of.stage, sp);
        this.board.fx.burst(at, 'heal');
        this.board.fx.floatText(this.board.unitWorld(e.targetId, 1.05), `+${e.amount}`, '#8fe8a0');
        this.sfx('heal');
        this.patch(e.targetId, { hp: e.hpAfter, downed: false });
        this.say(e.targetId, 'heal', .4);
        await sleep(350 / sp);
        break;
      }
      case 'damage': {
        if (!this.ensure(e.targetId, snap)) break;
        const at = this.board.unitWorld(e.targetId, 0.5);
        const kind: BurstKind = e.source.includes('burning') || e.source === 'telegraph' ? 'fire' : e.source.includes('poison') ? 'poison' : 'hit';
        const paid = e.source === 'rite'; // her own hand: she does not flinch
        this.board.fx.burst(at, paid || e.source === 'blood' ? 'blood' : kind);
        this.board.fx.floatText(this.board.unitWorld(e.targetId, 1.05), `-${e.amount}`, '#ff8a6a');
        this.sfx(paid ? 'beat' : 'hit');
        if (!paid && !e.downed && !e.killed) void this.board.play(e.targetId, 'hit', sp);
        this.patch(e.targetId, { hp: e.hpAfter, downed: e.downed, dead: e.killed });
        this.cry(e.targetId, e.amount, e.downed);
        if (e.killed) await this.kill(e.targetId);
        else await sleep(300 / sp);
        break;
      }
      case 'status': {
        if (!this.ensure(e.targetId, snap)) break;
        const u = this.cur!.units[e.targetId]!;
        if (e.added) {
          u.statuses = [...u.statuses.filter((s) => s.id !== e.status), { id: e.status, rounds: e.rounds ?? 1, value: e.value }];
          if (e.status !== 'taunting') this.board.fx.floatText(this.board.unitWorld(e.targetId, 1.25), tc('status:' + e.status), e.status === 'shielded' || e.status === 'blessed' ? '#bfe0ff' : '#e6b36a');
          if (e.status === 'shielded') { this.sfx('shield'); this.board.fx.burst(this.board.unitWorld(e.targetId, 0.5), 'shield'); }
          if (e.status === 'immobilized') this.board.fx.burst(this.board.unitWorld(e.targetId, 0.5), 'frost');
          if (e.status === 'poisoned') this.mark('poison', e.targetId);
        } else u.statuses = u.statuses.filter((s) => s.id !== e.status);
        this.board.patchUnit(u);
        await sleep(120 / sp);
        break;
      }
      case 'test': {
        await this.playCheck(e);
        if (this.areaCast && !e.passed && e.unitId !== this.areaCast.unitId && this.ensure(e.unitId, snap)) this.board.fx.touch(this.areaCast.abilityId, this.board.unitWorld(e.unitId, 0), this.areaCast.stage, sp); // what it did to whoever could not stand it
        if (this.ensure(e.unitId, snap)) this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.25), t(e.passed ? 'testPass' : 'testFail'), e.passed ? '#8fe8a0' : '#e6b36a');
        await sleep(320 / sp);
        break;
      }
      case 'strikes': {
        const o = this.cur!.objects[e.objectId];
        if (!o || !this.ensure(e.unitId, snap)) break;
        if (this.cinematic) await this.board.focusOn(o, false, 11);
        await this.board.faceToward(e.unitId, o, sp);
        const blow = this.board.play(e.unitId, 'cast', sp);
        await blow.impact;
        this.sfx('fire', e.unitId);
        const at = this.board.cellWorld(o, 0.95);
        await this.board.fx.projectile(this.board.muzzleWorld(e.unitId, true), at, 'fire', sp);
        this.board.fx.burst(at, 'fire'); this.board.fx.flash(at, 0xff6a1a, 9, 0.7);
        this.board.fx.plume(this.board.cellWorld(o, 0.1), 'fire', 1.1);
        break;
      }
      case 'object': {
        const o = this.cur!.objects[e.objectId] ?? snap.objects[e.objectId];
        if (o && (o.kind === 'support' || (o.kind === 'bramble' && !e.byId && encounterOf(getMap(snap.mapId))) || (o.look === 'sunken' && !e.byId && o.state === e.state))) { await this.playStones(e, o); break; }
        if (o?.kind === 'token' && e.byId) { // a monk gets up and goes with them
          await this.board.faceToward(e.byId, o, sp);
          void this.board.play(e.byId, 'interact', sp);
          this.audio.play('rescue', this.board.cellWorld(o).project(this.board.camera).x);
          await this.board.setObjectState(o.id, 'taken');
          delete this.cur!.objects[o.id];
          this.patch(e.byId, { tokens: snap.units[e.byId]?.tokens });
          break;
        }
        if (o && (o.kind === 'load' || o.kind === 'lift' || e.state === 'works')) { await this.machinery(e, o, snap); break; }
        if (o) {
          if (o.look === 'seal' && e.state === 'open') this.cue('seal_disabled');
          const s: Record<string, Sfx> = { door: 'door', gate: 'gate', chest: 'chest', trapped_chest: 'chest', barrel: 'barrel', lever: 'lever', seal: 'seal', shrine: 'heal', wounded: 'rescue', sarcophagus: 'door', loot: 'loot', trap: 'trap', bell: 'bell', cache: 'chest', support: 'barrel', bramble: 'barrel' };
          if (e.byId && this.board.hasUnit(e.byId)) {
            const action = o.kind === 'door' || o.kind === 'gate' ? 'door'
              : o.kind === 'chest' || o.kind === 'trapped_chest' || o.look === 'coffer' ? 'chest' : o.kind === 'lever' || o.kind === 'bell' ? 'lever' : 'interact';
            await this.board.faceToward(e.byId, o, sp);
            await this.board.play(e.byId, action, sp).impact;
          }
          const works: Partial<Record<string, Sfx>> = { panel: 'lever', thermal: 'valve', cooling: 'sluice', purge: 'steam' };
          this.audio.play((o.look && works[o.look]) || (s[o.kind] ?? 'click'), this.board.cellWorld(o).project(this.board.camera).x);
          if (this.cur!.objects[e.objectId]) this.cur!.objects[e.objectId]!.state = e.state;
          const map = getMap(snap.mapId), shown = !e.byId && o.kind === 'gate' && this.cinematic && !!encounterOf(map), back = shown ? this.board.saveCamera() : null, under = shown && map.underground(o.x, o.y), floor = this.board.pose.floor;
          if (under) { this.board.setFloorView(-1, o); await sleep(850 / sp); }
          if (shown) await this.board.focusOn(o, false, under ? 8 : 11, 0, this.facing(map, o));
          await this.board.setObjectState(e.objectId, e.state);
          if (back) { await sleep(500 / sp); if (under) this.board.setFloorView(floor); await back(); }
          if (o.kind === 'seal') { this.board.fx.burst(this.board.cellWorld(o, 1), 'magic'); this.board.shake(0.4); }
          if (o.kind === 'gate') { this.board.shake(0.6); if (shown && this.sealed(map, o)) this.cue('sanctuary_unsealed'); }
          if (o.kind === 'bell') { this.board.fx.burst(this.board.cellWorld(o, 1), 'heal'); this.board.shake(0.5); }
          if (o.look === 'seal' && e.state === 'open') await this.unseal(o, map);
          if (e.state === 'cracked' || o.kind === 'bramble') { this.board.fx.burst(this.board.cellWorld(o, 0.6), 'dust'); this.board.shake(0.3); }
        }
        break;
      }
      case 'terrain': {
        const c = this.cur!, sinks = e.effect === 'sink', back = sinks && this.cinematic ? this.board.saveCamera() : null;
        if (sinks) this.sfx('crash');
        await this.board.breakGround(e.cells, e.effect, sp);
        this.sfx('crash');
        if (sinks) { // whoever and whatever stood on it went with it
          const on = (o: { x: number; y: number }) => e.cells.some((k) => k.x === o.x && k.y === o.y);
          for (const u of Object.values(c.units)) if (on(u) && !u.dead && !UNIT_DEFS[u.defId]?.flying) this.patch(u.id, { falling: true });
          for (const o of Object.values(c.objects)) if (on(o)) { const to = snap.objects[o.id]; if (to) c.objects[o.id] = { ...o, x: to.x, y: to.y }; else delete c.objects[o.id]; }
        }
        if (e.effect === 'collapse') c.gone = [...c.gone ?? [], ...e.cells.map((k) => `${k.x},${k.y},${k.z}`)];
        else c.terrain = { ...c.terrain, ...Object.fromEntries(e.cells.map((k) => [`${k.x},${k.y}`, snap.terrain?.[`${k.x},${k.y}`] ?? '.'])) };
        this.board.sync(c);
        await sleep(700 / sp);
        await back?.();
        break;
      }
      case 'traded': for (const id of [e.heroId, e.withId]) this.patch(id, { tokens: snap.units[id]?.tokens }); this.sfx('step', e.heroId); await sleep(200 / sp); break;
      case 'token': {
        if (!this.ensure(e.heroId, snap)) break;
        const u = this.cur!.units[e.heroId]!, left = [...u.tokens ?? []], shown = tokensOf(getMap(snap.mapId))?.shown[e.colour], bad = e.colour === 'white';
        if (this.cinematic) await this.board.focusOn(u, false, 8, 1.2);
        if (this.ensure(e.byId, snap)) await this.board.faceToward(e.byId, u, sp);
        left.splice(left.indexOf(e.colour), 1);
        if (shown) await this.board.unhood(e.heroId, shown.figure, e.colour === 'green' ? ['unveil', 'cast'] : bad ? ['unveil', 'afraid'] : ['unveil']);
        this.patch(e.heroId, { tokens: left });
        const at = this.board.unitWorld(e.heroId, 0.6), tint = { red: 0xd8604f, blue: 0x6c9be0, green: 0x9dffb0, white: 0xffffff }[e.colour];
        this.board.fx.ring(at.clone().setY(at.y - 0.5), 0.9, tint, 0.9); this.board.fx.flash(at, tint, bad ? 14 : 7, 0.8);
        this.sfx(bad ? 'roar' : e.colour === 'green' ? 'magic' : 'click', e.heroId);
        this.showBanner(shown ? tc(`text:${snap.mapId}/${shown.text}`) : e.colour, t(bad || e.colour === 'green' ? 'hoodFalls' : 'hoodDecoy', { name: unitName(u) }), bad ? 'red' : 'gold', 2400);
        await sleep((bad || e.colour === 'green' ? 2300 : 900) / sp); // what comes next is seen without the title over it
        break;
      }
      case 'burst': {
        if (!this.ensure(e.unitId, snap)) break;
        const at = this.board.unitWorld(e.unitId, 0.6), floor = at.clone().setY(at.y - 0.52);
        this.board.fx.gather(() => at, 0xd8ffe0, 0.6 / sp);
        await sleep(600 / sp);
        for (const r of [0.5, 0.75, 1]) this.board.fx.ring(floor, e.reach * r, 0xd8ffe0, 1.1 / sp);
        this.board.fx.burst(at, 'holy'); this.board.fx.flash(at, 0xe9ffe8, 26, 1.4); this.board.shake(0.6);
        this.sfx('heal', e.unitId);
        await sleep(500 / sp);
        break;
      }
      case 'plunged': {
        const u = this.cur!.units[e.unitId];
        if (!u) break;
        if (!u.falling) { if (this.cinematic) this.board.follow(e.unitId); await this.board.plungeUnit(e.unitId, sp); }
        this.patch(e.unitId, { falling: true, hidden: snap.units[e.unitId]?.hidden ?? { x: u.x, y: u.y } });
        break;
      }
      case 'areaRevealed': {
        if (!this.cur!.revealedAreas.includes(e.areaId)) this.cur!.revealedAreas = [...this.cur!.revealedAreas, e.areaId];
        for (const id of e.enemyIds) this.ensure(id, snap);
        this.board.revealFogNow(this.cur!);
        if (riteOf(getMap(snap.mapId))?.area === e.areaId) { this.cue('sanctuary_reveal'); this.board.sync({ ...this.cur! }); }
        this.say(e.enemyIds.find((id) => !UNIT_DEFS[this.cur!.units[id]?.defId ?? '']?.boss), 'spot', .8);
        const mapDef = getMap(snap.mapId).def;
        const area = mapDef.areas.find((a) => a.id === e.areaId);
        if (area && e.areaId !== mapDef.startArea) this.showBanner(tc(`area:${mapDef.id}/${area.id}`), e.enemyIds.length ? t('areaEnemies', { n: e.enemyIds.length }) : t('areaExplored'), 'gold', 2000);
        await sleep(600 / sp);
        break;
      }
      case 'loot': {
        if (!this.board.hasUnit(e.heroId)) break;
        if (e.found) { // a draw from the chest's pool: its card stays up while the game goes on
          const prize = { items: e.itemIds, gold: e.gold ?? 0, found: e.found };
          this.prize.set(prize);
          setTimeout(() => { if (this.prize() === prize) this.prize.set(null); }, 4500);
        }
        const names = [...e.itemIds.map((i) => tc('item:' + i)), ...(e.gold ? [t('priceGold', { n: e.gold })] : [])].join(', ');
        for (const i of e.itemIds) if (mattersIn(encounterOf(getMap(snap.mapId)), i)) await this.playFind(e.heroId, i);
        if (names) { this.say(e.heroId, 'loot', .6); this.board.fx.floatText(this.board.unitWorld(e.heroId, 1.3), names, '#ffd27a'); this.sfx('loot'); }
        await sleep(400 / sp);
        break;
      }
      case 'trap': {
        if (!this.ensure(e.unitId, snap)) break;
        this.sfx('trap');
        this.say(e.unitId, 'trap', 'must');
        this.board.fx.burst(this.board.unitWorld(e.unitId, 0.2), 'crit');
        this.board.shake(0.5);
        break;
      }
      case 'revived': {
        if (!this.ensure(e.unitId, snap)) break;
        if (e.dice?.length) await this.playCheck(e);
        const lay = this.cur!.units[e.unitId]!, foe = lay.side === 'enemy'; // one that lay off the board (undying.ts of the rules) gets up where it fell, unless it was moved first
        if (foe && this.cinematic) await this.board.focusOn(lay.hidden ?? lay, false, 9);
        this.patch(e.unitId, { hp: e.hpAfter, downed: false, ...(lay.hidden && { hidden: undefined, ...(lay.x < 0 ? { ...lay.hidden } : {}) }) });
        if (e !== this.raised) { this.board.fx.burst(this.board.unitWorld(e.unitId, 0.4), foe ? 'summon' : 'holy'); this.mark('revive', e.unitId); }
        this.say(e.unitId, 'revived', 'must');
        this.sfx(foe ? 'roar' : 'heal', e.unitId);
        await this.board.play(e.unitId, 'revive', sp).done;
        break;
      }
      case 'spawned': {
        const u = snap.units[e.unitId];
        if (!u) break;
        this.cur!.units[e.unitId] = structuredClone(u);
        if (e.from) {
          if (this.cinematic) await this.board.focusOn(e);
          this.board.ensureUnit({ ...u, x: e.x, y: e.y });
          const risen = riteOf(getMap(snap.mapId))?.blood.rises === u.defId;
          if (risen) { this.cue('revenant_spawned', e.unitId); this.board.fx.burst(this.board.cellWorld(e, 0.15), 'blood'); this.board.fx.ring(this.board.cellWorld(e, 0.06), 0.7, 0xff2f45, 0.8 / sp); }
          else this.sfx(e.from === 'flame' ? 'fire' : e.from === 'grave' ? 'door' : 'step');
          await this.board.arrive(e.unitId, e.from, sp);
          if (UNIT_DEFS[u.defId]?.boss) { this.sfx('roar'); this.board.shake(0.7); await this.board.play(e.unitId, 'entrance', sp).done; }
          break;
        }
        this.board.ensureUnit(u);
        if (isPlant(u.defId)) { // it screws itself out of the wood it grows on
          if (this.cinematic) this.board.follow({ x: u.x, y: (e.y + getMap(snap.mapId).height / 2) / 2 }, 1, 2.4);
          this.sfx('grow', u.id);
          this.board.fx.burst(this.board.cellWorld(e, 0.1), 'dust');
          this.board.shake(0.45);
          const grown = this.board.play(u.id, 'entrance', sp);
          void grown.impact.then(() => this.board.fx.burst(this.board.cellWorld(e, 0.7), 'sap'));
          this.growing.push(grown.done);
          await sleep(260 / sp); // a whole row comes up almost at once
          break;
        }
        this.board.fx.burst(this.board.cellWorld(e, 0.3), 'summon');
        this.sfx('fire');
        await sleep(450 / sp);
        break;
      }
      case 'telegraph': {
        await this.settle(); // drawing the warning drops from the board whatever is already gone, even in mid-air
        this.cur!.telegraphs = [...this.cur!.telegraphs, e.telegraph];
        this.board.sync({ ...this.cur!, telegraphs: this.cur!.telegraphs });
        this.showBanner(tc('ability:' + (e.telegraph.abilityId ?? 'ash_eruption')), t('telegraphHint'), 'red', 2400);
        this.sfx('fire');
        await sleep(700 / sp);
        break;
      }
      case 'marks': {
        const stained = (ms: GameState['marks']) => new Map((ms ?? []).filter((m) => m.kind === 'blood').flatMap((m) => m.cells.map((c) => [`${c.x},${c.y}`, c] as const)));
        const was = stained(this.cur!.marks), is = stained(e.marks), fresh = [...is].filter(([k]) => !was.has(k)).map(([, c]) => c), gone = [...was].filter(([k]) => !is.has(k)).map(([, c]) => c);
        const old = new Set(this.cur!.marks?.map((m) => m.id)), blow = e.marks.find((m) => !old.has(m.id) && (m.kind === 'blow' || m.kind === 'charge'));
        this.cur!.marks = e.marks;
        this.board.sync({ ...this.cur! });
        if (blow) this.showBanner(tc('ability:' + blow.ability), t('blowHint'), 'red', 2200);
        if (fresh.length) this.cue('corruption_created');
        for (const c of fresh) { const w = this.board.cellWorld(c, 0.12); this.board.fx.burst(w, 'blood'); this.board.fx.ring(w, 0.62, 0xff2f45, 0.7 / sp); }
        if (gone.length) this.cue('corruption_consumed');
        for (const c of gone) this.board.fx.burst(this.board.cellWorld(c, 0.12), 'blood');
        await sleep((blow || fresh.length ? 600 : 180) / sp);
        break;
      }
      case 'telegraphResolved': {
        const t = this.cur!.telegraphs.find((x) => x.id === e.telegraphId);
        if (t) {
          const id = t.abilityId ?? 'ash_eruption', cell = t.cells[Math.floor(t.cells.length / 2)]!, source = this.board.hasUnit(t.sourceId) ? t.sourceId : undefined, owed = this.owed(t.sourceId, id);
          const center = this.board.cellWorld(cell, 0), stage = source ? this.stage(source, id, { cell }) : { hand: () => center.clone().setY(center.y + .9), from: center, to: center, chest: center.clone().setY(center.y + .6), r: REACH[id] ?? 1.5 };
          if (this.cinematic) this.board.follow({ x: cell.x, y: cell.y }, 1, 2.2);
          if (owed) await this.clear(this.early = await this.throwFor(owed), 0); // it breaks as the dice of the first one it catches come to rest
          this.land(id, source, stage, sp);
          this.board.shake(1);
          this.areaCast = { unitId: t.sourceId, abilityId: id, stage, thrown: !!owed };
          if (owed) { this.cur!.telegraphs = this.cur!.telegraphs.filter((x) => x.id !== e.telegraphId); this.board.sync({ ...this.cur! }); break; }
        }
        this.cur!.telegraphs = this.cur!.telegraphs.filter((x) => x.id !== e.telegraphId);
        await this.settle();
        this.board.sync({ ...this.cur! });
        await sleep(500 / sp);
        break;
      }
      case 'bossIntro': {
        if (!this.ensure(e.unitId, snap)) break;
        const b = this.cur!.units[e.unitId]!;
        this.audio.setMusic('boss');
        const restore = this.cinematic ? this.board.saveCamera() : null;
        if (restore) await this.board.focusOn(b, false, 9);
        this.showBanner(b.name ?? `${unitName(b)}, ${tc('unit.title:' + b.defId)}`, t('bossAwakens'), 'red', 3200);
        this.sfx('roar');
        this.board.shake(1.2);
        this.say(e.unitId, 'spot', 'must');
        setTimeout(() => this.partySays('boss', 'must'), 5500);
        this.board.fx.burst(this.board.unitWorld(e.unitId, 0.5), 'summon');
        this.mark(b.defId, e.unitId);
        await this.board.play(e.unitId, 'entrance', 1).done;
        await sleep(300);
        if (restore && this.cinematic) await restore();
        break;
      }
      case 'bossPhase': {
        if (!this.ensure(e.unitId, snap)) break;
        if (e.phase === 'turn') { // a change of heart told by the chronicle: here it is only seen
          if (this.cinematic) await this.board.focusOn(this.cur!.units[e.unitId]!, false, 9);
          this.sfx('roar');
          this.say(e.unitId, 'phase', 'must');
          this.board.fx.plume(this.board.unitWorld(e.unitId, 0), 'fire', 0.9);
          this.board.shake(0.6);
          await this.board.play(e.unitId, 'phase', sp).done;
          break;
        }
        const bn = { name: unitName(this.cur!.units[e.unitId]!) };
        this.showBanner(e.phase === 'enraged' ? t('bossEnraged', bn) : t('bossShielded', bn), e.phase === 'enraged' ? t('bossEnragedSub') : t('bossShieldedSub'), 'red', 2200);
        this.sfx('roar');
        this.say(e.unitId, 'phase', 'must');
        this.board.shake(0.8);
        this.mark(this.cur!.units[e.unitId]!.defId, e.unitId);
        await this.board.play(e.unitId, 'phase', sp).done;
        break;
      }
      case 'omen': {
        const target = e.targetId ? snap.units[e.targetId] : undefined;
        this.showBanner(tc(`omen:${e.omenId}`), tc(`omen.desc:${e.omenId}`), 'red', 1900);
        if (target) this.board.fx.burst(this.board.unitWorld(target.id, 0.5), 'magic');
        await sleep(450 / sp);
        break;
      }
      case 'gauge': {
        const g = gaugesOf(getMap(snap.mapId)).find((x) => x.id === e.id), st = ((this.cur!.gauges ??= {})[e.id] ??= { n: e.n - e.by });
        if (!g) break;
        const was = gaugeStage(g, st.n), warned = !!st.warned, name = tc(`text:${snap.mapId}/${g.name}`);
        st.n = e.n; if (e.n < g.max) delete st.breaks;
        if (g.warn) { if (e.n >= g.warn.at) st.warned = true; else if (e.n < g.warn.below) delete st.warned; }
        const now = gaugeStage(g, e.n);
        this.board.syncGauges(this.cur!, false);
        if (now > was) this.sfx(now >= 2 ? 'pressure' : 'boil');
        if (now === 3 && was < 3) { this.showBanner(t('gaugeTop', { name }), `${e.n} / ${g.max}`, 'red', 2000); this.board.shake(1); await sleep(500 / sp); }
        else if (now === 2 && was < 2) { this.showBanner(t('gaugeWarned', { name }), `${e.n} / ${g.max}`, 'red', 1700); this.board.shake(0.5); await sleep(300 / sp); }
        else if (warned && !st.warned) { this.showBanner(t('gaugeCalmed', { name }), `${e.n} / ${g.max}`, 'blue', 1700); await sleep(300 / sp); }
        break;
      }
      case 'blaze': {
        const map = getMap(snap.mapId), b = blazeOf(map)?.sites.find((x) => x.id === e.id), st = this.cur!.blaze;
        if (!b || !st) break;
        const out = e.saved - st.saved, r = map.def.areas.find((a) => a.id === b.area)!.rect, mid = { x: Math.round((r.x0 + r.x1) / 2), y: Math.round((r.y0 + r.y1) / 2) }, at = this.board.cellWorld(mid, 2.2), name = tc(`text:${snap.mapId}/${b.name}`);
        const Name = name[0]!.toUpperCase() + name.slice(1);
        if (e.byId && this.board.hasUnit(e.byId)) await this.board.play(e.byId, 'interact', sp).impact;
        else if (e.why === 'help' && blazeOf(map)?.help?.stands) {
          if (this.cinematic) await this.board.focusOn(blazeOf(map)!.help!.stands!, false, 9);
          await this.board.callHelper(mid);
          if (this.cinematic) await this.board.focusOn(mid, false, 13);
        } else if (this.cinematic && e.why !== 'grows') await this.board.focusOn(mid, false, 13);
        st.sites[e.id] = { left: e.left, ruin: e.ruin, ...(e.out ? { out: true as const } : {}) }; st.saved = e.saved;
        if (e.why === 'help') st.helped = true;
        this.board.syncBlaze(this.cur!, false);
        switch (e.why) {
          case 'grows': this.sfx('fire'); this.board.fx.burst(at, 'fire'); await sleep(260 / sp); break;
          case 'burns': this.sfx('crash'); this.sfx('fire'); this.board.shake(0.8); this.board.fx.burst(at, 'fire'); this.board.fx.plume(at, 'fire', 1.6); this.showBanner(t('blazeBurnt', { name: Name }), t('blazeInside', { n: e.left }), 'red', 2100); await sleep(700 / sp); break;
          case 'help': this.sfx('spill'); this.board.fx.plume(at, 'steam', 1.4); this.showBanner(t('blazeHelped', { name: Name }), `${e.ruin} / ${b.limit}`, 'blue', 1900); await sleep(500 / sp); break;
          case 'smothered': this.sfx('spill'); this.sfx('steam'); this.board.fx.plume(at, 'steam', 2); this.showBanner(t('blazeSmothered', { name: Name }), t('blazeAgain'), 'blue', 2100); await sleep(700 / sp); break;
          case 'saved': this.sfx('spill'); this.sfx('rescue'); this.board.fx.plume(at, 'steam', 1.6); this.board.fx.burst(at, 'heal'); this.showBanner(t('blazeSaved', { n: out }), Name, 'gold', 2300); {
            const door = this.board.evacuate(b.area, out);
            if (door && this.cinematic) { await this.board.focusOn(door, false, 13); await sleep(1800 / sp); }
          } await sleep(900 / sp); break;
        }
        break;
      }
      case 'bulwark': {
        const map = getMap(snap.mapId), def = bulwarkOf(map), st = this.cur!.bulwark, leaves = (def?.gates ?? []).flatMap((id) => this.cur!.objects[id] ?? []), by = this.cur!.units[e.byId];
        if (!def || !st || !leaves.length) break;
        const beside = by && e.why === 'struck' ? [...leaves].sort((a, b) => Math.hypot(a.x - by.x, a.y - by.y) - Math.hypot(b.x - by.x, b.y - by.y))[0]! : leaves[0]!, at = this.board.cellWorld(beside, 1.2), name = tc(`text:${snap.mapId}/${def.name}`), was = bulwarkStage(st);
        if (e.why === 'struck' && this.ensure(e.byId, snap)) {
          if (this.cinematic) await this.board.focusOn(beside, false, 11);
          await this.board.faceToward(e.byId, beside, sp);
          if (e.dice?.length) await this.supportRoll(e.dice, e.byId, t('attackLbl'));
          await this.board.play(e.byId, 'melee', sp).impact;
        } else if (e.why === 'flanked') { if (this.cinematic) await this.board.focusOn(by ?? beside, false, 13); this.patch(e.byId, { dead: true, escaped: true }); await sleep(260 / sp); }
        st.hp = e.hp;
        const now = bulwarkStage(st);
        this.board.syncBulwark(this.cur!, false);
        this.sfx(e.n ? 'crash' : 'heavy');
        if (e.n) { this.board.shake(now ? 0.35 : 1); this.board.fx.burst(at, 'debris'); this.board.fx.floatText(this.board.cellWorld(beside, 1.9), `−${e.n}`, '#ff8a6a'); }
        if (!now && was) { for (const o of leaves) { this.board.fx.burst(this.board.cellWorld(o, 0.6), 'debris'); this.board.fx.plume(this.board.cellWorld(o, 0), 'dust', 1.8); } this.showBanner(t('bulwarkDown', { name: name[0]!.toUpperCase() + name.slice(1) }), t('bulwarkDownSub'), 'red', 2300); await sleep(900 / sp); }
        else if (e.why === 'flanked') { this.showBanner(t('bulwarkFlank', { who: by ? unitName(by) : '' }), `${name}: ${e.hp} / ${e.max}`, 'red', 1700); await sleep(500 / sp); }
        else if (now < was) { this.showBanner(t(now === 2 ? 'bulwarkCracks' : 'bulwarkHangs'), `${e.hp} / ${e.max}`, 'red', 1700); await sleep(500 / sp); }
        else await sleep(220 / sp);
        break;
      }
      case 'bucket': {
        const u = this.cur!.units[e.unitId];
        if (!u) break;
        if (this.cur!.blaze) this.cur!.blaze.buckets += e.has ? -1 : 1;
        if (e.has) u.bucket = true; else delete u.bucket;
        this.board.syncBlaze(this.cur!, false);
        this.sfx(e.has ? 'sluice' : 'spill', e.unitId);
        if (e.has && this.board.hasUnit(e.unitId)) this.board.fx.burst(this.board.unitWorld(e.unitId, 0.2), 'splash');
        break;
      }
      case 'temper': {
        if (!this.ensure(e.unitId, snap)) break;
        const u = this.cur!.units[e.unitId]!, g = gaugesOf(getMap(snap.mapId)).find((x) => x.keeper?.by === u.defId);
        if (e.is === 'guard') delete u.temper; else u.temper = { is: e.is, until: 0, ...(e.is === 'channel' ? { hurt: 0 } : {}) };
        this.board.setTemper(e.unitId, e.is);
        if (e.is === 'guard' || !g) break;
        if (this.cinematic) await this.board.focusOn(u, false, 11);
        const at = this.board.unitWorld(e.unitId, 0.6);
        this.sfx(e.is === 'channel' ? 'boil' : e.is === 'exposed' ? 'steam' : 'pressure', e.unitId);
        this.board.fx.burst(at, e.is === 'exposed' ? 'block' : 'fire'); this.board.fx.plume(at, e.is === 'overheat' ? 'fire' : 'steam', 1);
        this.showBanner(t(({ channel: 'keeperChannel', overheat: 'keeperOverheat', exposed: 'keeperExposed' } as const)[e.is], { name: unitName(u), n: keeperBreaks(this.cur!, g.keeper!), gain: g.keeper!.gain }), undefined, e.is === 'exposed' ? 'gold' : 'red', 1900);
        await sleep(700 / sp);
        break;
      }
      case 'clock': {
        const before = ritePhase(this.cur!.clock ?? { progress: 0, limit: e.limit });
        this.cur!.clock = { progress: e.progress, limit: e.limit };
        const raid = getMap(snap.mapId).def.clock?.rule === 'raid';
        if (riteOf(getMap(snap.mapId))) { this.board.pour(e.progress / e.limit); if (ritePhase(e) > before) await this.riteGrows(snap); break; }
        if (raid) { this.sfx('plunder'); this.board.raid(e.progress); }
        if (e.limit - e.progress <= 2) this.showBanner(t(raid ? 'raidBanner' : 'clockBanner'), `${e.progress} / ${e.limit}`, 'red', 1600);
        break;
      }
      case 'rite': {
        if (!this.ensure(e.unitId, snap)) break;
        const u = this.cur!.units[e.unitId]!, cup = this.board.cup, great = !!e.dice;
        if (this.cinematic) await this.board.focusOn(u, false, 9);
        this.showBanner(tc('ability:' + e.abilityId), t('riteCost', { n: e.cost, gain: e.gain }), 'red', 2000);
        if (cup) await this.board.faceToward(u.id, { x: cup.x - 0.5, y: cup.z - 0.5 }, sp);
        this.board.fx.gather(() => this.board.muzzleWorld(u.id), 0xff2f45, (great ? 1.1 : 0.7) / sp);
        const hand = this.board.play(u.id, great ? 'roar' : 'cast', sp);
        await hand.impact;
        this.mark(e.abilityId, u.id);
        if (cup) void this.board.fx.projectile(this.board.muzzleWorld(u.id), cup, 'blood', sp).then(() => { this.board.pour((this.cur!.clock?.progress ?? 0) / (this.cur!.clock?.limit ?? 1), great ? 1 : 0.5); this.board.fx.flash(cup, 0xff2f45, great ? 16 : 9, 1); });
        this.sfx(great ? 'chant' : 'spill', u.id);
        if (great) this.board.shake(0.5);
        await sleep(520 / sp);
        break;
      }
      case 'link': {
        if (!this.ensure(e.unitId, snap) || !this.ensure(e.targetId, snap)) break;
        const from = this.board.unitWorld(e.targetId, 0.6), to = this.board.unitWorld(e.unitId, 0.6);
        this.board.fx.signature('blood_link', from, to, sp);
        this.board.fx.flash(to, 0xff2f45, 5);
        this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.3), t('riteShare'), '#ff9aa6');
        this.sfx('beat', e.unitId);
        await sleep(360 / sp);
        break;
      }
      case 'marked': {
        this.cur!.marked = e.objectId;
        const o = this.cur!.objects[e.objectId];
        if (o) { this.board.fx.ring(this.board.cellWorld(o, 0.1), 0.85, 0x8fe6ff, 0.9); this.sfx('seal'); }
        break;
      }
      case 'drifted': {
        const o = this.cur!.objects[e.objectId], map = getMap(snap.mapId);
        delete this.cur!.marked;
        if (!o) break;
        const back = this.cinematic ? this.board.saveCamera() : null;
        if (back) await this.board.focusOn(e.from, false, 13);
        this.sfx('frost');
        this.board.fx.burst(this.board.cellWorld(e.from, 0.1), 'splash');
        await this.board.drift(o.id, wayTo(map, e.from, e.to, (x, y) => { const k = map.terrainAt(x, y).kind; return k === 'water' || k === 'deep' || k === 'stepstone'; }), !!back, sp);
        this.board.fx.burst(this.board.cellWorld(e.to, 0.1), 'splash');
        this.cur!.objects[o.id] = { ...o, x: e.to.x, y: e.to.y, known: true };
        await sleep(500 / sp);
        if (back) await back();
        break;
      }
      case 'log':
        if (e.entry.msg?.key === 'story') this.tell(tm(e.entry.msg, e.entry.text), e.entry.kind);
        if (e.entry.msg?.key === 'relicSilenced') this.sfx('hush');
        break;
      case 'goal': {
        (this.cur!.goals ??= {})[e.id] = e.progress;
        const def = encounterOf(getMap(snap.mapId))?.goals?.find((g) => g.id === e.id);
        if (def && e.progress >= e.total) this.showBanner(t('goalDone'), tc(`text:${snap.mapId}/${def.text}`), 'gold', 2200);
        break;
      }
      case 'collapse': {
        this.showBanner(t('collapseBanner'), undefined, 'red', 1500);
        this.sfx('heavy'); this.sfx('barrel');
        this.board.shake(1.6);
        for (let i = 0; i < 9; i++) this.board.fx.burst(this.board.cellWorld({ x: e.x + (i % 3) - 1, y: e.y + Math.floor(i / 3) - 1 }, 0.2 + (i % 4) * 0.45), 'dust');
        this.board.fx.plume(this.board.cellWorld(e, 0), 'dust', 1.9);
        await sleep(1100 / sp);
        break;
      }
      case 'fire': this.board.ignite(this.cur!.trails = snap.trails); this.sfx(e.lit ? 'fire' : 'steam'); await sleep(500 / sp); break;
      case 'flood': this.board.flood(e.cells); this.sfx('frost'); await sleep(500 / sp); break;
      case 'objective': {
        const isNew = this.cur!.objective?.id !== e.id; // progress updates (seals 1/2, boss slain) only refresh the HUD
        this.cur!.objective = { id: e.id, progress: e.progress, total: e.total };
        const def = getMap(snap.mapId).def.objectives.find((o) => o.id === e.id);
        if (def && isNew) this.showBanner(t('newObjective'), tc(toldIn(`objective:${snap.mapId}/${def.id}`, snap.chapter)), 'blue', 2200);
        break;
      }
      case 'gear': {
        if (!this.ensure(e.unitId, snap)) break;
        const foe = this.cur!.units[e.unitId]?.side === 'enemy';
        this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.3), tc((foe ? 'relic:' : 'item:') + e.itemId), foe ? '#ff9a86' : '#e8cf8a');
        this.board.fx.ring(this.board.unitWorld(e.unitId, .02), .55, foe ? 0xc23a2c : 0xe8cf8a, .4 / sp);
        this.sfx(foe ? 'hollow' : ITEMS[e.itemId]?.relic ? 'relic' : 'gear', e.unitId);
        await sleep(220 / sp);
        break;
      }
      case 'itemUsed': {
        if (!this.board.hasUnit(e.heroId)) break;
        const family = ITEMS[e.itemId]?.family;
        if (family && family !== 'potion' && family !== 'food') { // thrown, unrolled or set to work: nothing is drunk
          const aim = e.targetId !== e.heroId && this.board.hasUnit(e.targetId) ? this.cur!.units[e.targetId] : undefined;
          if (aim) await this.board.faceToward(e.heroId, aim, sp);
          const deed = this.board.play(e.heroId, family === 'bomb' || aim ? 'toss' : 'interact', sp);
          await deed.impact;
          this.board.fx.burst(this.board.unitWorld(e.targetId, .48), aim?.side === 'enemy' ? 'hit' : 'magic');
          this.sfx(USE_SOUND[family as Family] ?? 'loot', e.targetId);
          await deed.done;
          break;
        }
        const toss=e.targetId!==e.heroId && this.board.hasUnit(e.targetId);
        const ally=this.cur!.units[e.targetId];
        if (toss && ally) await this.board.faceToward(e.heroId,ally,sp);
        const hand=this.board.play(e.heroId,toss?'toss':'potion',sp);
        await hand.impact;
        if (!toss) this.sfx(family === 'food' ? 'eat' : 'drink', e.heroId);
        const landing=this.board.unitWorld(e.targetId,.48);
        if (toss && !this.settings().reducedMotion) {
          const vial = this.board.releaseItem(e.heroId,e.itemId);
          try {
            await this.board.fx.projectile(vial.position,landing,e.itemId==='antidote'?'antidote':'potion',sp);
          } finally {
            if (snap.units[e.heroId]?.inventory.includes(e.itemId)) vial.restore();
          }
        }
        this.board.fx.burst(landing,'heal');
        this.sfx('heal', e.targetId);
        await hand.done;
        break;
      }
      case 'capacity': {
        if (!this.ensure(e.unitId, snap)) break;
        this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.3), t(`capacity_${e.capacity}` as I18nKey), '#e8cf8a');
        this.board.fx.ring(this.board.unitWorld(e.unitId, .02), .55, 0xe8cf8a, .4 / sp);
        await sleep(160 / sp);
        break;
      }
      case 'answer': { // a passive or a reaction that played itself
        if (!this.ensure(e.unitId, snap)) break;
        this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.3), tc('ability:' + e.abilityId), '#e8cf8a');
        const own = CASTS[e.abilityId], target = e.targetId && e.targetId !== e.unitId ? this.cur!.units[e.targetId] : undefined;
        if (own && target) await this.board.faceToward(e.unitId, target, sp);
        const stage = this.stage(e.unitId, e.abilityId, target ? { targetId: target.id } : {}), spell = this.board.fx.airOf(e.abilityId, stage.from, stage.to) !== undefined, led = target && this.ahead.find((x) => x.type === 'moved' && x.unitId === target.id);
        if (led?.type === 'moved' && led.path.length) stage.goes = this.board.cellWorld(led.path.at(-1)!, 0);
        if (!spell) this.mark(e.abilityId, e.unitId);
        if (own) {
          if (spell) this.charge(e.abilityId, e.unitId, stage, (this.board.miniature(e.unitId)?.leadTime('cast', { ability: e.abilityId }) ?? 0) / sp, sp);
          else this.sfx(own.sfx, e.unitId);
          await this.board.play(e.unitId, 'cast', sp, { ability: e.abilityId }).impact;
        }
        if (spell) { await this.board.fx.fly(e.abilityId, stage, sp); this.land(e.abilityId, e.unitId, stage, sp); }
        await sleep(220 / sp);
        break;
      }
      case 'zones': {
        this.cur!.zones = structuredClone(snap.zones);
        this.board.sync(this.cur!);
        break;
      }
      case 'gameOver': await this.settle(); this.onGameOver(e); await this.playEnding(snap); await sleep(600); break;
      default: break;
    }
  }

  private onGameOver(e: Extract<GameEvent, { type: 'gameOver' }>) {
    this.audio.setMusic('none');
    this.sfx(e.result === 'victory' ? 'victory' : 'defeat');
    if (e.result === 'victory' && this.cur) this.partySays('victory', 'must');
    if (e.result === 'victory') for (const h of ROSTER) if (this.cur?.units[h] && !this.cur.units[h]!.downed) void this.board.play(h, 'victory', 1);
  }

  /** What the building does by itself: a pillar that gives, debris that comes down or is cleared, bundles the current moves. */
  /** Loads change hands and machines work on them (cargo.ts). A lift has already gone with whoever rode it (board.ts: ride). */
  private async machinery(e: Extract<GameEvent, { type: 'object' }>, o: GameState['objects'][string], snap: GameState) {
    const sp = this.speed, cur = this.cur!, own = (cur.objects[o.id] ??= { ...o }), hero = e.byId ? cur.units[e.byId] : undefined, pan = this.board.cellWorld(o).project(this.board.camera).x;
    const reach = async () => { if (e.byId && this.board.hasUnit(e.byId)) { await this.board.faceToward(e.byId, o, sp); await this.board.play(e.byId, 'interact', sp).impact; } };
    if (o.kind === 'lift') { own.state = e.state; await this.board.setObjectState(o.id, e.state); return; }
    if (e.state === 'works') { // the core leaves their back for the machine's cradle, and the next event says what became of it
      const load = hero?.carries ? cur.objects[hero.carries] : undefined, cargo = cargoOf(getMap(snap.mapId)), terminal = !!cargo && handIns(cargo).includes(o.id);
      await reach();
      if (load) this.board.moveLoad(load, e.byId, false, o.id);
      this.audio.play('glass', pan);
      await sleep(480 / sp);
      this.audio.play(terminal ? 'seal' : 'valve', pan);
      await this.board.setObjectState(o.id, 'works', true);
      await sleep((terminal ? 300 : 1100) / sp);
      return;
    }
    const settled = own.state === 'carried' && e.state === 'carried', last = snap.objects[o.id];
    if (e.state === 'carried' && !settled) await reach();
    own.state = e.state;
    if (settled) own.stable = true;
    for (const u of Object.values(cur.units)) if (u.carries === o.id && e.state !== 'carried') { own.x = u.x; own.y = u.y; delete u.carries; }
    if (last?.state === 'closed' && e.state === 'closed') { own.x = last.x; own.y = last.y; own.scorched = last.scorched; }
    if (e.state === 'carried' && hero) hero.carries = o.id;
    this.board.moveLoad(own, e.state === 'carried' ? e.byId : undefined, false);
    const at = this.board.cellWorld(own, 0.4);
    if (settled) { this.board.fx.burst(at, 'heal'); this.audio.play('boil', pan); }
    else if (cargoOf(getMap(snap.mapId))?.look === 'record') { // paper: it crackles when the fire is at it
      const burns = e.state === 'lost' || own.scorched;
      this.audio.play('parchment', pan); if (burns) { this.audio.play('fire', pan); this.board.fx.burst(at, 'fire'); }
    } else {
      this.audio.play(e.state === 'lost' ? 'snap' : 'glass', pan);
      if (e.state === 'lost') this.board.fx.burst(at, 'magic');
    }
    await sleep(420 / sp);
  }

  private async playStones(e: Extract<GameEvent, { type: 'object' }>, o: GameState['objects'][string]) {
    const at = this.board.cellWorld(o, 0), pan = at.clone().project(this.board.camera).x, fx = this.board.fx;
    if (o.look === 'sunken') {
      fx.burst(this.board.cellWorld(o, 0.1), 'splash'); fx.ring(this.board.cellWorld(o, 0.08), 0.7, 0x8fc6cc, 0.9);
      this.falling.push(this.board.setObjectState(o.id, e.state, true));
      await sleep(140 / this.speed);
      return;
    }
    if (o.kind === 'bramble') {
      const lands = e.state !== 'cleared';
      if (lands) { this.board.ensureObject(o, 'cleared'); this.cur!.objects[o.id] ??= structuredClone(o); }
      else delete this.cur!.objects[o.id];
      this.falling.push((async () => {
        const done = this.board.setObjectState(o.id, lands ? '' : 'cleared');
        await sleep(lands ? 900 : 60);
        this.audio.play('barrel', pan); fx.plume(at, 'dust', 1.2);
        if (lands) this.board.shake(0.5);
        await done;
      })());
      await sleep((lands ? 170 : 60) / this.speed);
      return;
    }
    if (e.byId && this.board.hasUnit(e.byId)) { // propped up: no harm done
      await this.board.faceToward(e.byId, o, this.speed);
      await this.board.play(e.byId, 'interact', this.speed).impact;
    } else {
      if (this.cinematic) await this.board.focusOn(o, false, 12);
      this.board.shake(e.state === 'fallen' ? 1 : 0.45);
      fx.burst(this.board.cellWorld(o, 1.5), 'dust'); fx.plume(at, 'dust', 0.8);
    }
    this.audio.play('barrel', pan);
    const was = this.cur!.objects[o.id];
    if (was) Object.assign(was, { state: e.state, hp: e.state === 'fallen' ? 0 : was.hp });
    const done = this.board.setObjectState(o.id, e.state, !e.byId);
    if (e.state !== 'fallen') { await done; return; }
    this.falling.push(done);
    await sleep(450 / this.speed); // the shaft is already over when the roof answers (see 'collapse')
  }

  /** What an encounter is played for changes hands: everything else holds its breath. */
  private async playFind(heroId: string, itemId: string) {
    const hero = this.cur!.units[heroId];
    this.sfx('seal', heroId);
    this.board.fx.burst(this.board.unitWorld(heroId, 0.9), 'holy');
    if (!hero || this.settings().reducedMotion) return;
    const back = this.cinematic ? this.board.saveCamera() : null;
    void this.board.dim(0.45, 0.6);
    if (back) await this.board.focusOn(hero, false, 8, 2);
    this.showBanner(tc('item:' + itemId), undefined, 'gold', 2600);
    await this.board.faceCamera(heroId);
    void this.board.play(heroId, 'victory', 1);
    await this.board.holdUp(heroId, itemId);
    void this.board.dim(1, 0.7);
    if (back) await back();
  }

  /** A door held by seals (EncounterDef), drawn with one bolt for each. */
  private sealed = (map: GameMap, o: Cell) => map.def.decor.some((d) => d.kind === 'great_door' && d.x === o.x && d.y === o.y);

  /** A seal goes out and, far away, one bolt of the door it held lets go. The last one says nothing: the door opens next. */
  private async unseal(seal: Cell, map: GameMap) {
    const fx = this.board.fx, objects = Object.values(this.cur!.objects), door = objects.find((o) => o.kind === 'gate' && o.state !== 'open' && this.sealed(map, o));
    fx.burst(this.board.cellWorld(seal, 1), 'magic'); fx.ring(this.board.cellWorld(seal, 0.08), 1.3, 0x897add, 1); this.board.shake(0.4);
    if (!door || !objects.some((o) => o.look === 'seal' && o.state === 'closed')) return;
    await this.staged(async (beat) => {
      await beat(500);
      await this.board.focusOn(door, false, 10, 0.6, this.facing(map, door));
      await beat(250);
      this.board.sync({ ...this.cur! });
      fx.flash(this.board.cellWorld(door, 1.4), 0x897add, 14, 1); fx.burst(this.board.cellWorld(door, 1.4), 'magic'); this.sfx('lever');
      await beat(1300);
    });
    this.board.sync({ ...this.cur! });
  }

  /** The rite enters another phase: seen where it is held if the party has got that far, only heard if not. */
  private async riteGrows(snap: GameState) {
    const now = ritePhase(this.cur!.clock!), cup = this.board.cup, r = riteOf(getMap(snap.mapId))!, hand = Object.values(this.cur!.units).find((u) => u.defId === r.by && !u.dead && this.board.hasUnit(u.id));
    this.audio.rite = now / 3;
    this.showBanner(t(`rite${now as 1 | 2 | 3}`), `${this.cur!.clock!.progress} / ${this.cur!.clock!.limit}`, 'red', 2600);
    this.cue(now === 3 ? 'ritual_completed' : 'ritual_state_changed');
    this.board.shake(0.3 + 0.4 * now);
    if (!cup) { await this.board.dim(0.55, 0.5); await sleep(350); await this.board.dim(1, 0.9); return; }
    this.board.pour(this.cur!.clock!.progress / this.cur!.clock!.limit, 1.2);
    if (now === 3) return; // the ending goes on from here
    await this.staged(async (beat) => {
      await this.board.focusOn({ x: cup.x - 0.5, y: cup.z - 0.5 }, false, 9, 1.1);
      this.board.fx.flash(cup, 0xff2f45, 18, 1.4); this.board.fx.ring(cup, 1.6, 0xff2f45, 1.1);
      if (hand) void this.board.play(hand.id, 'phase', this.speed);
      await beat(700);
      for (const m of this.cur!.marks ?? []) if (m.kind === 'blood') for (const c of m.cells) this.board.fx.ring(this.board.cellWorld(c, 0.06), 0.6, 0xff2f45, 0.9);
      await beat(1300);
    });
  }

  /** The angle that shows a door from the side the party comes to it. */
  private facing(map: GameMap, door: Cell, from: Cell | undefined = Object.values(this.cur!.units).find((u) => u.side === 'hero' && !u.dead && !u.downed)): number | undefined {
    const near = (c: Cell) => Math.hypot(c.x - from!.x, c.y - from!.y);
    const step = from && [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([x, y]) => ({ x: door.x + x!, y: door.y + y! })).filter((c) => map.inBounds(c.x, c.y) && map.terrainAt(c.x, c.y).walk && levelGap(map, c, door) <= 2).sort((a, b) => near(a) - near(b))[0];
    return step && Math.atan2(step.x - door.x, step.y - door.y) + 0.2;
  }

  /** The last thing seen of an encounter, by how it ended (EncounterDef.outcomes). */
  private async playEnding(snap: GameState) {
    const end = endingOf(snap, getMap(snap.mapId)), scene = end?.scene;
    if (!scene || this.settings().reducedMotion) return;
    const units = Object.values(this.cur!.units).filter((u) => !u.dead && this.board.hasUnit(u.id));
    const party = units.filter((u) => u.side === 'hero'), foes = units.filter((u) => u.side === 'enemy');
    const bearer = party.find((u) => !u.downed && !!end.item && u.inventory.includes(end.item)) ?? party.find((u) => !u.downed) ?? party[0];
    if (!bearer) return;
    const fx = this.board.fx, at = bearer.hidden ?? bearer;
    /** The roof over these cells, a stone heap at a time. */
    const cave = async (cells: Cell[], gap: number) => {
      for (const c of cells) {
        const id = `static_ending_${c.x}_${c.y}`; // not the snapshot's: it stays behind the results
        this.board.ensureObject({ id, kind: 'bramble', x: c.x, y: c.y, state: 'cleared' }, 'cleared');
        this.falling.push(this.board.setObjectState(id, ''));
        setTimeout(() => { fx.plume(this.board.cellWorld(c, 0), 'dust', 1.4); this.board.shake(1.1); this.sfx('barrel'); }, 900);
        await sleep(gap);
      }
    };
    const map = getMap(snap.mapId), near = (from: Cell, r0: number, r1: number, n: number) => {
      const out: Cell[] = [];
      for (let y = from.y - r1; y <= from.y + r1; y++) for (let x = from.x - r1; x <= from.x + r1; x++) {
        const c = { x, y }, d = chebyshev(c, from);
        if (d >= r0 && d <= r1 && map.inBounds(x, y) && map.terrainAt(x, y).walk && !units.some((u) => u.x === x && u.y === y) && !Object.values(this.cur!.objects).some((o) => o.x === x && o.y === y)) out.push(c);
      }
      return out.sort(() => Math.random() - 0.5).slice(0, n);
    };
    const door = end.at ? this.cur!.objects[end.at] : undefined;
    const sump = scene === 'descent' && !door ? near(at, 0, 4, 99).concat(party).filter((c) => map.terrainAt(c.x, c.y).kind === 'water' && levelGap(map, c, at) <= 2).sort((a, b) => chebyshev(a, at) - chebyshev(b, at))[0] : undefined, out = door ?? sump;
    const shows = scene === 'descent' && end.item && bearer.inventory.includes(end.item) ? end.item : undefined;
    if (riteOf(map)) this.board.pour(scene === 'light' ? 0 : 1, scene === 'light' ? 0 : 2);
    if (map.underground(at.x, at.y, at.z)) { this.board.setFloorView(-1, at); await sleep(850); }
    await this.board.focusOn(scene === 'blast' && door ? door : at, false, scene === 'buried' ? 14 : scene === 'blast' ? 13 : shows ? 8 : 9, shows ? 1.4 : 0, out && this.facing(map, out, at));
    if (scene === 'descent') { // through the door that opened, or into the water, one after another, and the daylight stays outside
      await this.board.faceCamera(bearer.id);
      void this.board.play(bearer.id, 'victory', 1);
      await (shows ? this.board.holdUp(bearer.id, shows, 1.6) : sleep(900));
      if (out) {
        await this.board.focusOn(out, false, 10);
        if (door) await this.board.setObjectState(door.id, 'open');
        const dark = sleep(door ? 700 : 2200).then(() => this.board.dim(0.06, 3)), up = party.filter((h) => !h.downed && chebyshev(h, out) <= 7).sort((a, b) => chebyshev(a, out) - chebyshev(b, out));
        for (const h of up) {
          void this.board.moveUnit(h.id, wayTo(map, h, out, (x, y) => map.terrainAt(x, y).walk), 'walk', 1)
            .then(() => { if (door) return; this.sfx('frost'); void this.board.moveUnit(h.id, [out], 'swept'); return sleep(1100); })
            .then(() => this.board.removeUnitView(h.id));
          await sleep(door ? 420 : 700);
        }
        await dark;
      }
    } else if (scene === 'ascent') { // all of them on the deck: the chain takes up, and they go from sight with it
      const aboard = party.filter((h) => !h.downed);
      for (const h of aboard) void this.board.play(h.id, 'victory', 1);
      await sleep(900);
      const dark = sleep(1700).then(() => { this.sfx('hoist'); return this.board.dim(0.05, 2.1); });
      await this.board.hoist(party.map((h) => h.id), 3.8);
      await dark;
    } else if (scene === 'blast') { // the barrels against the door, a fuse, and no door
      const by = door ? near(door, 1, 1, 2) : [];
      by.forEach((c, i) => this.board.ensureObject({ id: `static_ending_keg_${i}`, kind: 'barrel', x: c.x, y: c.y, state: 'intact' }, 'intact'));
      for (let i = 0; i < 6; i++) { for (const c of by) fx.burst(this.board.cellWorld(c, 0.8), 'fire'); this.sfx('dice'); await sleep(230); }
      this.board.shake(2.6); this.sfx('heavy'); this.sfx('barrel'); this.sfx('fire');
      by.forEach((_, i) => void this.board.setObjectState(`static_ending_keg_${i}`, 'broken'));
      for (const c of [...by, ...(door ? [door] : [])]) { const w = this.board.cellWorld(c, 0.4); fx.flash(w, 0xff7a1f, 26, 1.1); fx.burst(w, 'fire'); fx.plume(this.board.cellWorld(c, 0), 'fire', 2.2); fx.plume(this.board.cellWorld(c, 0), 'dust', 2.4); }
      if (door) void this.board.setObjectState(door.id, 'open');
      this.board.blowGate();
      await cave(door ? near(door, 1, 3, 5) : [], 110);
      for (const f of foes) void this.board.play(f.id, 'victory', 0.9);
      await sleep(900);
      await this.board.dim(0.3, 2.4);
    } else if (scene === 'light') {
      void this.board.dim(1.35, 2.2);
      await this.board.faceCamera(bearer.id);
      for (const h of party) if (!h.downed) void this.board.play(h.id, 'victory', 1);
      await Promise.all([end.item && this.board.holdUp(bearer.id, end.item, 3), sleep(500).then(() => fx.burst(this.board.unitWorld(bearer.id, 1), 'holy'))]);
    } else if (scene === 'flight') {
      this.board.shake(1.6); this.sfx('heavy');
      await cave(near(at, 2, 4, 6), 260);
      await sleep(900);
      await this.board.dim(0.7, 1.2);
    } else if (scene === 'buried') {
      this.board.shake(2); this.sfx('heavy');
      const dark = this.board.dim(0.12, 3.4);
      for (const h of party) if (!h.downed) void this.board.play(h.id, 'stagger', 0.8);
      await cave(near(at, 1, 5, 12), 170);
      await dark;
    } else {
      const lord = foes.find((u) => UNIT_DEFS[u.defId]?.boss);
      for (const f of foes) void this.board.play(f.id, 'victory', 0.8);
      await sleep(900);
      if (lord) await this.board.focusOn(lord, false, 8);
      await this.board.dim(0.3, 2.6);
    }
    await this.settle();
  }

  /** Beaten, but not dead: throws whoever is closest at the party and runs for it. */
  private async flee(u: Unit, to: Cell, map: GameMap) {
    this.say(u.id, 'death', 'must');
    await this.board.play(u.id, 'stagger', this.speed).done;
    const pushed = Object.values(this.cur!.units).find((x) => x.side === 'enemy' && !x.dead && x.id !== u.id && chebyshev(x, u) <= 2 && this.board.hasUnit(x.id));
    if (pushed) {
      await this.board.faceToward(u.id, pushed, this.speed);
      await this.board.play(u.id, 'melee', this.speed).impact;
      this.sfx('hit', pushed.id);
      void this.board.play(pushed.id, 'knockback', this.speed);
    }
    const way = wayTo(map, u, to, (x, y) => map.terrainAt(x, y).walk);
    if (this.cinematic) void this.board.focusOn(way[Math.min(5, way.length - 1)]!, false, 12);
    await this.board.moveUnit(u.id, way.slice(0, 14), 'walk', 2.4);
    this.board.fx.plume(this.board.unitWorld(u.id, 0), 'dust', 0.8);
    this.board.removeUnitView(u.id);
  }

  private async kill(id: string) {
    const u = this.cur!.units[id];
    if (u && isPlant(u.defId)) { // it bursts: splinters, fibres and sap, and the cell is free
      this.sfx('snap', id);
      this.board.shake(0.7);
      this.board.fx.flash(this.board.unitWorld(id, 0.6), u.defId === 'sap_heart' ? 0x46ffc2 : 0xb9e86a, 7);
      await this.board.play(id, 'death', this.speed).done;
      this.board.killUnit(id);
      return;
    }
    this.sfx('death', id);
    if (u?.side === 'enemy') {
      const boss = UNIT_DEFS[u.defId]?.boss, map = getMap(this.cur!.mapId), enc = encounterOf(map), refuge = enc?.points?.[enc.flees?.[u.defId] ?? '']?.[0];
      if (refuge && !this.settings().reducedMotion) return this.flee(u, refuge, map);
      if (boss) this.mark(u.defId, id);
      if (riteOf(map)?.by === u.defId) { this.cue('boss_defeated', id); this.board.pour(0); this.audio.rite = 0; }
      this.say(id, 'death', boss ? 'must' : .5);
      await this.board.play(id, 'death', this.speed).done;
      this.mark('death', id);
      this.board.fx.burst(this.board.unitWorld(id, 0.2), 'death');
      if (burnsAway(encounterOf(getMap(this.cur!.mapId)), u.defId)) await this.board.consume(id);
      this.board.killUnit(id);
    } else await sleep(300);
  }

  private castVisual(abilityId: string): { anim: 'cast' | 'heal' | 'melee' | 'ranged' | 'block' | 'roar' | 'interact'; proj?: ProjectileKind; burst?: BurstKind; sfx: Sfx } {
    const own = CASTS[abilityId];
    if (own) return { anim: ({ magic: 'cast', support: 'heal', melee: 'melee', ranged: 'ranged' } as const)[ABILITIES[abilityId]!.style], proj: own.proj, burst: own.burst, sfx: own.sfx };
    switch (abilityId) {
      case 'sweeping_blow': return { anim: 'melee', burst: 'hit', sfx: 'heavy' };
      case 'ash_eruption': case 'shadow_fire': return { anim: 'roar', burst: 'fire', sfx: 'roar' };
      case 'summon_hollow': case 'summon_acolytes': return { anim: 'roar', burst: 'summon', sfx: 'roar' };
      case 'molten_pour': return { anim: 'roar', burst: 'fire', sfx: 'roar' };
      case 'void_collapse': return { anim: 'roar', burst: 'magic', sfx: 'roar' };
      case 'dark_mending': return { anim: 'cast', burst: 'poison', sfx: 'magic' };
      default: return { anim: 'cast', sfx: 'magic' };
    }
  }

  private async playCast(e: Extract<GameEvent, { type: 'abilityCast' }>, snap: GameState) {
    const a = ABILITIES[e.abilityId];
    if (!a || !this.ensure(e.unitId, snap)) return;
    // Single-target attacks are animated by their attack events.
    this.blow = { key: '', n: 0 };
    if (a.targeting === 'enemy' && a.style !== 'support') { this.areaCast = null; return; }
    const sp = a.heroic ? Math.min(this.speed,1.5) : this.speed;
    const v = this.castVisual(e.abilityId);
    const due = a.special === 'telegraph' ? undefined : this.owed(e.unitId, e.abilityId), owed = due && await this.throwFor(due); // before anything of it is seen: the player has the dice in their hand
    this.early = owed;
    const laid = a.targeting === 'self' && a.zone ? snap.zones?.find((z) => z.by === e.unitId && z.kind === a.zone!.kind && !this.cur!.zones?.some((o) => o.id === z.id)) : undefined; // what it leaves on the ground may be far from whoever casts it: by the anchor, or by who shares the bond
    const warned = a.special === 'telegraph' ? this.ahead.find((x) => x.type === 'telegraph') : undefined, marked = warned?.type === 'telegraph' ? warned.telegraph.cells[Math.floor(warned.telegraph.cells.length / 2)] : undefined;
    const taken = this.board.fx.carries(e.abilityId) ? this.ahead.filter((x) => x.type === 'moved' && x.mode === 'teleport') as Extract<GameEvent, { type: 'moved' }>[] : [], there = taken.find((x) => x.unitId === e.unitId)?.path.at(-1);
    const focus = there ?? laid ?? marked ?? (a.targeting==='self' ? this.cur!.units[e.unitId] : e.center ?? (e.cells?.length ? e.cells[Math.floor(e.cells.length / 2)]! : e.targetId && this.cur!.units[e.targetId] ? this.cur!.units[e.targetId]! : null));
    if (focus && (laid ? laid.x !== this.cur!.units[e.unitId]!.x || laid.y !== this.cur!.units[e.unitId]!.y : a.targeting !== 'self')) await this.board.faceToward(e.unitId, focus, sp);
    if (a.heroic) {
      this.finale.set({unitId:e.unitId,abilityId:a.id});
      this.say(e.unitId, 'heroic', 'must');
      this.showBanner(tc('ability:' + a.id), unitName(this.cur!.units[e.unitId]!), 'gold', 1800);
      if (!this.settings().reducedMotion) await sleep(220 / sp);
      const origin=this.board.unitWorld(e.unitId,.02);
      const hue=CASTS[a.id]?.hue ?? 0xffdb77;
      this.board.fx.ring(origin,1.05,hue,.55/sp);
      if (!this.settings().reducedMotion) this.board.fx.flash(this.board.unitWorld(e.unitId,.58),hue,4,.65/sp);
    }
    const stage = this.stage(e.unitId, e.abilityId, { targetId: a.targeting === 'self' ? undefined : e.targetId, cell: a.targeting === 'self' ? there ?? laid : focus ?? undefined }), deed = { ability: e.abilityId };
    const spent = this.cur!.zones?.filter((z) => z.by === e.unitId && !snap.zones?.some((o) => o.id === z.id)) ?? []; // seals, a servant, an anchor: it gives them up for this
    stage.spent = spent.map((z) => this.board.cellWorld(zoneAt(this.cur!, z), 0));
    if (a.special === 'detect') stage.found = Object.values(snap.objects).filter((o) => (o.kind === 'trap' || o.kind === 'trapped_chest') && o.detected && !this.cur!.objects[o.id]?.detected).map((o) => this.board.cellWorld(o, 0));
    const air = this.board.fx.airOf(e.abilityId, stage.hand(), stage.chest), spell = air !== undefined, marks = a.special === 'telegraph'; // a warning is only given now: it falls when its mark ends
    const lead = (this.board.miniature(e.unitId)?.leadTime(v.anim, deed) ?? 0) / sp;
    if (owed) await this.clear(owed, lead + (spell ? air : v.proj && focus ? this.board.fx.flight(stage.hand(), stage.to, v.proj, 1) : 0) / sp);
    if (spell) { this.raised = this.ahead.find((x) => x.type === 'revived' && x.unitId === e.targetId); this.charge(e.abilityId, e.unitId, stage, lead, sp); }
    else if (e.style === 'magic') this.board.fx.flash(this.board.unitWorld(e.unitId, .25), 0x759cff, 2.5, .45 / sp);
    const h = this.board.play(e.unitId, v.anim, sp, deed);
    await h.impact;
    if (!spell || v.sfx === 'roar') this.sfx(v.sfx, e.unitId);
    const cells = e.cells ?? (e.targetId && this.cur!.units[e.targetId] ? [this.cur!.units[e.targetId]!] : []);
    if (spell && marks && marked) this.board.fx.warn(e.abilityId, stage, sp);
    if (spell && !marks) {
      await this.board.fx.fly(e.abilityId, stage, sp);
      this.land(e.abilityId, e.unitId, stage, sp);
      if (spent.length || a.zone) { this.cur!.zones = structuredClone(snap.zones); this.board.layZones(snap); }
      if (a.special === 'vanish') { // gone where the smoke is thickest
        await sleep(260 / sp);
        const u = snap.units[e.unitId]; if (u?.hidden) this.patch(e.unitId, { x: u.x, y: u.y, z: u.z, hidden: { ...u.hidden } });
      }
    } else if (!spell) {
      if (v.proj && focus) {
        const to = this.board.cellWorld(focus, 0.3);
        if (v.proj === 'arrow' && e.cells) {
          const high = e.abilityId === 'rain_of_arrows'; // loosed at the sky, or straight at the mark
          await Promise.all(e.cells.slice(0, 9).map((c, i) => sleep(i * 40).then(() => this.board.fx.projectile(high ? this.board.muzzleWorld(e.unitId).setY(2) : this.board.muzzleWorld(e.unitId), this.board.cellWorld(c, 0.1), 'arrow', sp))));
        } else await this.board.fx.projectile(this.board.muzzleWorld(e.unitId, v.proj !== 'arrow' && v.proj !== 'knife'), to, v.proj, sp);
      }
      this.board.fx.signature(e.abilityId, stage.from, focus ? this.board.cellWorld(focus, 0) : stage.from, sp);
      if (v.burst) {
        for (const c of cells.slice(0, 25)) this.board.fx.burst(this.board.cellWorld(c, 0.3), v.burst);
        if (!cells.length) this.board.fx.burst(this.board.unitWorld(e.unitId, 0.5), v.burst);
      }
      if (e.cells && e.cells.length > 1) {
        const center = this.board.cellWorld(focus ?? e.cells[Math.floor(e.cells.length / 2)]!, .03);
        const color = CASTS[a.id]?.hue ?? (v.burst === 'fire' ? 0xff7a2a : v.burst === 'frost' ? 0xbfe6ff : v.burst === 'holy' ? 0xffe2a0 : 0x7fb0ff);
        this.board.fx.ring(center, Math.sqrt(e.cells.length) * 0.6, color, 0.7);
        if (v.burst === 'fire') { this.board.fx.flash(center, color, 9); this.board.shake(0.7); }
      }
    }
    this.areaCast = a.targeting === 'area' || a.targeting === 'self' || e.abilityId === 'sweeping_blow' ? { unitId: e.unitId, abilityId: e.abilityId, stage, thrown: !!owed } : null;
    const end = h.done.then(() => { if (a.heroic) this.finale.set(null); });
    this.passage = new Set(taken.map((x) => x.unitId));
    if (owed || taken.length) return; // the numbers, or whoever is on their way, belong to this instant
    await sleep(200 / sp);
    if (a.heroic) await end;
  }

  private async playAttack(e: Extract<GameEvent, { type: 'attack' }>, snap: GameState) {
    if (!this.ensure(e.attackerId, snap) || !this.ensure(e.targetId, snap)) {
      this.patch(e.targetId, { hp: e.hpAfter, downed: e.downed, dead: e.killed });
      return;
    }
    const sp = this.speed;
    const target = this.cur!.units[e.targetId]!;
    const attacker = this.cur!.units[e.attackerId]!;
    const inArea = this.areaCast && this.areaCast.unitId === e.attackerId && this.areaCast.abilityId === e.abilityId;
    // an ember-charged hit gets the golden flash criticals used to have
    const surge = !e.breakdown.miss && e.breakdown.embers > 0 && e.breakdown.damage > 0;
    const look = attacker.side === 'hero' ? lookOf(e.abilityId, attacker.equipment.weapon) : undefined, melee = e.style === 'melee' && !look?.proj;
    const key = e.attackerId + e.abilityId;
    let cast = false; // the spell has already burst on them
    this.blow = { key, n: this.blow.key === key ? this.blow.n + 1 : 0 };
    const { dice, settled } = await this.throwFor(e, !!inArea && this.areaCast!.thrown); // it runs alongside the wind-up: results are already decided by the server. An area is thrown once, whoever stands in it
    if (inArea) this.areaCast!.thrown = true;
    if (!inArea) {
      this.say(e.attackerId, 'attack', .35);
      if (this.cinematic && (attacker.side === 'enemy' || target.side === 'enemy')) { // both of them in the frame, closer the nearer they stand
        const gap = Math.hypot(attacker.x - target.x, attacker.y - target.y);
        this.board.follow({ x: (attacker.x + target.x) / 2, y: (attacker.y + target.y) / 2 }, Math.min(1.1, 0.72 + gap * 0.05), 2.2);
      }
      await this.board.faceToward(e.attackerId, target, sp);
      const heavy = UNIT_DEFS[attacker.defId]?.large || UNIT_DEFS[attacker.defId]?.boss;
      const anim = e.style === 'ranged' ? 'ranged' : e.style === 'magic' ? 'cast'
        : surge ? 'critical' : heavy ? 'heavy' : 'melee';
      const kind: ProjectileKind = look?.proj ?? (e.style === 'ranged' ? 'arrow' : e.abilityId === 'ember_curse' || e.abilityId === 'ash_hex' ? 'ember' : 'bolt');
      const spell = kind !== 'arrow' && kind !== 'knife', nth = this.thrown.get(e.attackerId) ?? 0, deed = { ability: e.abilityId, blow: this.blow.n, nth, strong: surge, ...(melee && { away: Math.min(...cellsOf(target).map((c) => Math.hypot(c.x - attacker.x, c.y - attacker.y))) }) };
      this.thrown.set(e.attackerId, nth + 1);
      // the blow (or its projectile) lands just after the dice clear the table, so that contact, reaction and number are one moment
      const stage = this.stage(e.attackerId, e.abilityId, { targetId: e.targetId });
      if (e.breakdown.miss) { const aside = stage.to.clone().sub(stage.from).setY(0).normalize().multiplyScalar(.6); aside.set(-aside.z * (nth % 2 ? 1 : -1), 0, aside.x * (nth % 2 ? 1 : -1)).add(stage.to.clone().sub(stage.from).setY(0).normalize().multiplyScalar(.25)); stage.to.add(aside); stage.chest.add(aside); stage.miss = true; } // it goes past them and breaks on the floor
      const flown = this.board.fx.airOf(e.abilityId, stage.hand(), stage.chest);
      const air = flown !== undefined ? flown / sp : e.style === 'melee' ? 0 : this.board.fx.flight(this.board.unitWorld(e.attackerId), this.board.unitWorld(e.targetId), kind, sp);
      void dice.then(() => this.rolling.set(false));
      const lead = (this.board.miniature(e.attackerId)?.leadTime(anim, deed) ?? 0) / sp;
      await sleep(Math.max(0, await settled + 180 / sp - (lead + air) * 1000 - performance.now()));
      if (flown !== undefined) this.charge(e.abilityId, e.attackerId, stage, lead, sp);
      const h = this.board.play(e.attackerId, anim, sp, deed);
      if (VOICE[attacker.defId]) this.sfx(VOICE[attacker.defId]!, e.attackerId);
      await h.impact;
      this.board.startle(e.targetId);
      const from = this.board.unitWorld(e.attackerId, 0);
      if (e.style === 'magic' && spell) { const tip = this.board.muzzleWorld(e.attackerId, true); from.x = tip.x; from.z = tip.z; }
      if (flown === undefined && !(melee && attacker.side === 'hero')) this.board.fx.signature(e.abilityId, from, this.board.unitWorld(e.targetId, 0), sp); // a hero's blade already draws its own path
      if (e.abilityId==='returning_blade') {
        const to=this.board.unitWorld(e.targetId,.55);
        this.sfx('sword',e.attackerId);
        if(!this.settings().reducedMotion) {
          const blade=this.board.releaseItem(e.attackerId,'iron_sword');
          try {
            await this.board.fx.projectile(blade.position,to,'blade',sp);
            this.board.fx.burst(to,surge ? 'crit' : 'hit');
            await this.board.fx.projectile(to,blade.position,'blade',sp);
          } finally { blade.restore(); }
          await dice;
        } else await dice;
      } else if (flown !== undefined) {
        await this.board.fx.fly(e.abilityId, stage, sp);
        this.land(e.abilityId, e.targetId, stage, sp);
        cast = true;
        await dice;
      } else if (e.style !== 'melee') {
        this.sfx(look?.sfx ?? (e.style === 'ranged' ? 'arrow' : 'magic'), e.attackerId);
        const thrown = kind === 'held' && !this.settings().reducedMotion ? this.board.releaseItem(e.attackerId, attacker.equipment.weapon!) : undefined;
        if (kind === 'knife' && attacker.equipment.weapon) { const knife = this.board.releaseItem(e.attackerId, attacker.equipment.weapon); void sleep(450 / sp).then(knife.restore); } // the hand comes back with another
        try { await Promise.all([dice, this.board.fx.projectile(thrown?.position ?? this.board.muzzleWorld(e.attackerId, spell), this.board.unitWorld(e.targetId, 0.55), kind, sp, thrown?.model)]); }
        finally { thrown?.restore(); }
      } else {
        this.sfx(look?.sfx ?? (heavy ? 'heavy' : 'sword'), e.attackerId);
        await dice;
      }
    } else {
      await dice;
      if (e.breakdown.damage > 0) this.board.fx.touch(e.abilityId, this.board.unitWorld(e.targetId, 0), this.areaCast!.stage, sp);
      cast = this.board.fx.airOf(e.abilityId, this.areaCast!.stage.from, this.areaCast!.stage.to) !== undefined;
    }
    this.rolling.set(false);
    this.breakdown.set({ attacker, target, ability: tc('ability:' + e.abilityId), b: e.breakdown, killed: e.killed, downed: e.downed });
    const at = this.board.unitWorld(e.targetId, 0.55);
    const dmg = e.breakdown.damage;
    if (dmg > 0) {
      if (surge || !cast) this.board.fx.burst(at, surge ? 'crit' : look?.burst ?? (look?.proj === 'fire' || look?.proj === 'frost' || look?.proj === 'holy' ? look.proj : e.style === 'magic' ? 'magic' : 'hit'));
      this.board.fx.shards(at, this.board.unitWorld(e.attackerId, .55), STUFF_OF[target.defId] ?? 'blood', surge || e.killed ? 1.6 : .6 + dmg * .15);
      if (melee) this.board.hitStop([e.attackerId, e.targetId], surge || dmg >= 4 ? .1 : .055);
      this.board.fx.floatText(this.board.unitWorld(e.targetId, 1.05), `-${dmg}`, surge ? '#ffd27a' : '#ff8a6a', surge);
      this.sfx(isPlant(target.defId) ? 'wood' : 'hit', e.targetId);
      if (surge || dmg >= 4) this.board.shake(surge ? 0.6 : 0.35);
      if (!e.killed && !e.downed) void this.board.play(e.targetId, surge || dmg >= 4 ? 'stagger' : 'hit', sp);
    } else {
      const blocked = !e.breakdown.miss && (e.breakdown.defense > 0 || e.breakdown.shieldAbsorbed > 0);
      this.board.fx.burst(at, blocked ? 'block' : 'dust');
      this.board.fx.floatText(this.board.unitWorld(e.targetId, 1.05), t(noHarmKey(e.breakdown)), '#cfd6dc');
      this.sfx(!blocked ? 'miss' : isPlant(target.defId) ? 'wood' : 'shield', e.targetId);
      if (blocked && melee) { this.board.hitStop([e.attackerId], .05); this.board.fx.shards(at, this.board.unitWorld(e.attackerId, .55), isPlant(target.defId) ? 'wood' : 'metal', .8); } // steel met steel
      void this.board.play(e.targetId, blocked ? 'block' : 'dodge', sp);
    }
    this.patch(e.targetId, { hp: e.hpAfter, downed: e.downed, dead: e.killed });
    this.cry(e.targetId, dmg, e.downed);
    if (e.killed || e.downed) this.say(e.attackerId, 'kill', .5);
    else if (e.breakdown.miss) this.say(e.attackerId, 'miss', .3);
    if (e.killed) await this.kill(e.targetId);
    else await sleep(320 / sp);
  }
}
