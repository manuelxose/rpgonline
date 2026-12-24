/**
 * Plays authoritative updates back as animation, dice, sound and HUD changes, strictly in
 * event order. The HUD reads `view`, which advances with the playback (no spoilers).
 */
import { signal } from '@angular/core';
import {
  ABILITIES, ITEMS, ROSTER, UNIT_DEFS, countSymbols, getMap,
  type AttackBreakdown, type DieRoll, type GameEvent, type GameState, type UpdateMessage,
} from '@aoth/game-core';
import { t, tc, type I18nKey } from '../core/i18n';
import { CASTS } from '../render/art/archetypes';
import { isPlant } from '../render/art/root-figures';
import type { BoardRenderer } from '../render/board';
import type { DiceTray, TrayRoll } from '../render/dice-tray';
import type { AudioService, Sfx } from '../core/audio';
import type { Settings } from '../core/settings';
import type { BurstKind, ProjectileKind, Stuff } from '../render/effects';
import type { Barks, Situation } from './barks';

export interface Banner { title: string; sub?: string; tone: 'gold' | 'red' | 'blue'; id: number }
/** The last throw that was not an attack: an attribute test, or the 2 dice of standing up. */
export type Check = Extract<GameEvent, { type: 'test' }> | Extract<GameEvent, { type: 'revived' }>;
export interface Breakdown { attacker: string; target: string; ability: string; b: AttackBreakdown; killed: boolean; downed: boolean }

const MAX_ANIMATED_EVENTS = 220;
/** The cult's spells tell themselves apart by the light they gather: ash, ember or rot. */
const HEX: Record<string, number> = { ash_hex: 0xc9b8a8, ember_curse: 0xff4a1c, dark_mending: 0x8fd060 };
/** What comes off each creature when it is struck; anyone else bleeds. */
const STUFF_OF: Record<string, Stuff> = {
  hollow_guard: 'bone', grave_archer: 'bone', crypt_brute: 'bone', hollow_maw: 'bone', hollow_throne: 'bone', ash_hound: 'ember', ember_crow: 'feather', living_slag: 'stone', crucible: 'stone', echo_mirror: 'stone',
  bridge_root: 'wood', ash_root: 'wood', sap_heart: 'sap', brasal_cart: 'wood', palanquin: 'wood',
};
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
  private areaCast: { unitId: string; abilityId: string } | null = null;
  /** Blows already shown of the card being played, so a second arrow or stab gets its own gesture. */
  private blow = { key: '', n: 0 };

  constructor(
    private board: BoardRenderer,
    private tray: DiceTray,
    private audio: AudioService,
    private settings: () => Settings,
    readonly barks?: Barks,
  ) {}

  /** Whose turn is being shown while events play back, for the turn bar. */
  readonly acting = signal<string | null>(null);
  /** What a chest has just given. */
  readonly prize = signal<{ items: string[]; gold: number; found: string } | null>(null);

  enqueue(u: UpdateMessage) {
    this.queue.push(u);
    if (!this.running) void this.drain();
  }

  /** A hero's foot touched the ground (called by the board, from the clip on show). */
  footfall(unitId: string) {
    const u = this.cur?.units[unitId];
    if (!u || !this.cur) return;
    const at = this.board.unitWorld(unitId, 0);
    const map = getMap(this.cur.mapId), cx = Math.floor(at.x), cy = Math.floor(at.z);
    this.audio.footstep(map.terrainAt(cx, cy).kind, u.defId, at.project(this.board.camera).x, (map.def.environment && map.groundAt(cx, cy)) || undefined);
  }

  /** The sap hearts beat in turn, each from where it stands; the room goes quiet as they die. */
  heartbeat(turn: number) {
    const s = this.view(), hearts = s && s.phase !== 'victory' && s.phase !== 'defeat' ? Object.values(s.units).filter((u) => u.defId === 'sap_heart' && !u.dead) : [];
    if (hearts.length) this.sfx('beat', hearts[turn % hearts.length]!.id);
  }

  private get speed() { const d = this.settings().diceSpeed; return d === 'fast' ? 2 : d === 'skip' ? 3 : 1; }
  private get cinematic() { const s = this.settings(); return s.cinematicCamera && !s.reducedMotion; }
  private get diceSpeed() { const s = this.settings(); return s.reducedMotion || s.diceSpeed === 'skip' ? 0 : s.diceSpeed === 'fast' ? 2.5 : 1; }

  private async drain() {
    this.running = true;
    this.busy.set(true);
    while (this.queue.length) {
      const u = this.queue.shift()!;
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
    const entries = u.snapshot.log;
    for (const [i, e] of u.events.entries()) {
      await this.playEvent(e, u.snapshot);
      if (e.type === 'log') continue; // written once what it tells has been shown: the chronicle must not give a throw away (a test's own line comes right behind it)
      const ahead = u.events.slice(i + (e.type === 'test' ? 2 : 1)).filter((x) => x.type === 'log').length;
      this.view.set({ ...this.cur!, log: entries.slice(0, Math.max(0, entries.length - ahead)), revision: this.cur!.revision });
    }
    await Promise.all(this.growing.splice(0));
  }

  private showBanner(title: string, sub?: string, tone: Banner['tone'] = 'gold', ms = 1600) {
    const id = ++this.bannerSeq;
    this.banner.set({ title, sub, tone, id });
    setTimeout(() => { if (this.banner()?.id === id) this.banner.set(null); }, ms);
  }

  private sfx(s: Sfx, sourceId?: string) {
    const pan = sourceId && this.board.hasUnit(sourceId) ? this.board.unitWorld(sourceId).project(this.board.camera).x : 0;
    this.audio.play(s, pan);
  }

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
    if (u) this.barks?.say(u.defId, situation, chance);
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

  /** Dice that strike nobody: healing, tests and standing up. */
  private async supportRoll(rolls: DieRoll[]) {
    this.rolling.set(true);
    this.sfx('dice');
    await this.tray.roll([{ rolls, group: 'support' }], this.diceSpeed);
    this.rolling.set(false);
  }
  /** Those same dice when they decide something: the panel tells the result once they have stopped. */
  private async playCheck(e: Check) {
    this.breakdown.set(null);
    this.check.set(null);
    await this.supportRoll(e.dice!);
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
        if (e.mode === 'teleport') this.sfx('magic');
        const unit = this.cur!.units[e.unitId]!;
        if (this.cinematic) this.board.follow(e.unitId);
        const map = getMap(snap.mapId);
        if (e.mode === 'knockback') void this.board.play(e.unitId, 'knockback', sp);
        await this.board.moveUnit(e.unitId, e.path, e.mode, sp * (unit.side === 'enemy' ? 1.3 : 1), () => {
          if (this.board.hasFootfalls(e.unitId)) return;
          const pos = this.board.unitWorld(e.unitId, 0);
          const cx = Math.floor(pos.x), cy = Math.floor(pos.z);
          this.audio.footstep(map.terrainAt(cx, cy).kind, unit.defId, pos.project(this.board.camera).x, (map.def.environment && map.groundAt(cx, cy)) || undefined);
        });
        this.patch(e.unitId, { x: end.x, y: end.y, hidden: undefined });
        break;
      }
      case 'abilityCast': await this.playCast(e, snap); break;
      case 'attack': await this.playAttack(e, snap); break;
      case 'heal': {
        if (!this.ensure(e.targetId, snap)) break;
        if (e.dice?.length) await this.supportRoll(e.dice);
        const at = this.board.unitWorld(e.targetId, 0.5);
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
        this.board.fx.burst(at, kind);
        this.board.fx.floatText(this.board.unitWorld(e.targetId, 1.05), `-${e.amount}`, '#ff8a6a');
        this.sfx('hit');
        if (!e.downed && !e.killed) void this.board.play(e.targetId, 'hit', sp);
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
      case 'object': {
        const o = this.cur!.objects[e.objectId] ?? snap.objects[e.objectId];
        if (o) {
          const s: Record<string, Sfx> = { door: 'door', gate: 'gate', chest: 'chest', trapped_chest: 'chest', barrel: 'barrel', lever: 'lever', seal: 'seal', shrine: 'heal', wounded: 'rescue', sarcophagus: 'door', loot: 'loot', trap: 'trap' };
          if (e.byId && this.board.hasUnit(e.byId)) {
            const action = o.kind === 'door' || o.kind === 'gate' ? 'door'
              : o.kind === 'chest' || o.kind === 'trapped_chest' ? 'chest' : o.kind === 'lever' ? 'lever' : 'interact';
            await this.board.faceToward(e.byId, o, sp);
            await this.board.play(e.byId, action, sp).impact;
          }
          this.audio.play(s[o.kind] ?? 'click', this.board.cellWorld(o).project(this.board.camera).x);
          if (this.cur!.objects[e.objectId]) this.cur!.objects[e.objectId]!.state = e.state;
          await this.board.setObjectState(e.objectId, e.state);
          if (o.kind === 'seal') { this.board.fx.burst(this.board.cellWorld(o, 1), 'magic'); this.board.shake(0.4); }
          if (o.kind === 'gate') this.board.shake(0.6);
        }
        break;
      }
      case 'areaRevealed': {
        if (!this.cur!.revealedAreas.includes(e.areaId)) this.cur!.revealedAreas = [...this.cur!.revealedAreas, e.areaId];
        for (const id of e.enemyIds) this.ensure(id, snap);
        this.board.revealFogNow(this.cur!);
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
      case 'test': {
        await this.playCheck(e);
        if (this.ensure(e.unitId, snap)) this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.25), t(e.passed ? 'testPass' : 'testFail'), e.passed ? '#8fe8a0' : '#e6b36a');
        await sleep(320 / sp);
        break;
      }
      case 'revived': {
        if (!this.ensure(e.unitId, snap)) break;
        if (e.dice?.length) await this.playCheck(e);
        this.patch(e.unitId, { hp: e.hpAfter, downed: false });
        this.board.fx.burst(this.board.unitWorld(e.unitId, 0.4), 'holy');
        this.mark('revive', e.unitId);
        this.say(e.unitId, 'revived', 'must');
        this.sfx('heal');
        await this.board.play(e.unitId, 'revive', sp).done;
        break;
      }
      case 'spawned': {
        const u = snap.units[e.unitId];
        if (!u) break;
        this.cur!.units[e.unitId] = structuredClone(u);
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
        this.cur!.telegraphs = [...this.cur!.telegraphs, e.telegraph];
        this.board.sync({ ...this.cur!, telegraphs: this.cur!.telegraphs });
        this.showBanner(tc('ability:' + (e.telegraph.abilityId ?? 'ash_eruption')), t('telegraphHint'), 'red', 2400);
        this.sfx('fire');
        await sleep(700 / sp);
        break;
      }
      case 'marks': {
        const old = new Set(this.cur!.marks?.map((m) => m.id)), blow = e.marks.find((m) => !old.has(m.id) && (m.kind === 'blow' || m.kind === 'charge'));
        this.cur!.marks = e.marks;
        this.board.sync({ ...this.cur! });
        if (blow) this.showBanner(tc('ability:' + blow.ability), t('blowHint'), 'red', 2200);
        await sleep((blow ? 600 : 180) / sp);
        break;
      }
      case 'telegraphResolved': {
        const t = this.cur!.telegraphs.find((x) => x.id === e.telegraphId);
        if (t) {
          const voidMagic = t.abilityId === 'void_collapse';
          const center = this.board.cellWorld(t.cells[Math.floor(t.cells.length / 2)]!, 0);
          this.board.fx.signature(t.abilityId ?? 'ash_eruption', center, center, sp);
          for (const c of t.cells) this.board.fx.burst(this.board.cellWorld(c, 0.2), voidMagic ? 'magic' : 'fire');
          this.board.fx.flash(center, voidMagic ? 0xb286ff : 0xff6a1a, 10);
          this.board.shake(1);
          this.sfx(voidMagic ? 'magic' : 'fire');
        }
        this.cur!.telegraphs = this.cur!.telegraphs.filter((x) => x.id !== e.telegraphId);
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
        this.showBanner(`${tc('unit:' + b.defId)}, ${tc('unit.title:' + b.defId)}`, t('bossAwakens'), 'red', 3200);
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
        const bn = { name: tc('unit:' + this.cur!.units[e.unitId]!.defId) };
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
      case 'clock': {
        this.cur!.clock = { progress: e.progress, limit: e.limit };
        const raid = getMap(snap.mapId).def.clock?.rule === 'raid';
        if (raid) { this.sfx('plunder'); this.board.raid(e.progress); }
        if (e.limit - e.progress <= 2) this.showBanner(t(raid ? 'raidBanner' : 'clockBanner'), `${e.progress} / ${e.limit}`, 'red', 1600);
        break;
      }
      case 'objective': {
        const isNew = this.cur!.objective?.id !== e.id; // progress updates (seals 1/2, boss slain) only refresh the HUD
        this.cur!.objective = { id: e.id, progress: e.progress, total: e.total };
        const def = getMap(snap.mapId).def.objectives.find((o) => o.id === e.id);
        if (def && isNew) this.showBanner(t('newObjective'), tc(`objective:${snap.mapId}/${def.id}`), 'blue', 2200);
        break;
      }
      case 'gear': {
        if (!this.ensure(e.unitId, snap)) break;
        const foe = this.cur!.units[e.unitId]?.side === 'enemy';
        this.board.fx.floatText(this.board.unitWorld(e.unitId, 1.3), tc((foe ? 'relic:' : 'item:') + e.itemId), foe ? '#ff9a86' : '#e8cf8a');
        this.board.fx.ring(this.board.unitWorld(e.unitId, .02), .55, foe ? 0xc23a2c : 0xe8cf8a, .4 / sp);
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
          this.sfx(aim?.side === 'enemy' ? 'hit' : 'loot', e.targetId);
          await deed.done;
          break;
        }
        const toss=e.targetId!==e.heroId && this.board.hasUnit(e.targetId);
        const ally=this.cur!.units[e.targetId];
        if (toss && ally) await this.board.faceToward(e.heroId,ally,sp);
        const hand=this.board.play(e.heroId,toss?'toss':'potion',sp);
        await hand.impact;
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
        this.mark(e.abilityId, e.unitId);
        const own = CASTS[e.abilityId];
        if (own) {
          const target = e.targetId && e.targetId !== e.unitId ? this.cur!.units[e.targetId] : undefined;
          if (target) await this.board.faceToward(e.unitId, target, sp);
          this.sfx(own.sfx, e.unitId);
          await this.board.play(e.unitId, 'cast', sp, { ability: e.abilityId }).impact;
        }
        await sleep(220 / sp);
        break;
      }
      case 'zones': {
        this.cur!.zones = structuredClone(snap.zones);
        this.board.sync(this.cur!);
        break;
      }
      case 'gameOver': this.onGameOver(e); await sleep(600); break;
      default: break;
    }
  }

  private onGameOver(e: Extract<GameEvent, { type: 'gameOver' }>) {
    this.audio.setMusic('none');
    this.sfx(e.result === 'victory' ? 'victory' : 'defeat');
    if (e.result === 'victory' && this.cur) this.partySays('victory', 'must');
    if (e.result === 'victory') for (const h of ROSTER) if (this.cur?.units[h] && !this.cur.units[h]!.downed) void this.board.play(h, 'victory', 1);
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
      const boss = UNIT_DEFS[u.defId]?.boss;
      if (boss) this.mark(u.defId, id);
      this.say(id, 'death', boss ? 'must' : .5);
      await this.board.play(id, 'death', this.speed).done;
      this.mark('death', id);
      this.board.fx.burst(this.board.unitWorld(id, 0.2), 'death');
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
    const focus = a.targeting==='self' ? this.cur!.units[e.unitId] : e.center ?? (e.cells?.length ? e.cells[Math.floor(e.cells.length / 2)]! : e.targetId && this.cur!.units[e.targetId] ? this.cur!.units[e.targetId]! : null);
    if (focus && (a.targeting !== 'self')) await this.board.faceToward(e.unitId, focus, sp);
    if (a.heroic) {
      this.finale.set({unitId:e.unitId,abilityId:a.id});
      this.say(e.unitId, 'heroic', 'must');
      this.showBanner(tc('ability:' + a.id), tc('unit:' + this.cur!.units[e.unitId]!.defId), 'gold', 1800);
      if (!this.settings().reducedMotion) await sleep(220 / sp);
      const origin=this.board.unitWorld(e.unitId,.02);
      const hue=CASTS[a.id]?.hue ?? 0xffdb77;
      this.board.fx.ring(origin,1.05,hue,.55/sp);
      if (!this.settings().reducedMotion) this.board.fx.flash(this.board.unitWorld(e.unitId,.58),hue,4,.65/sp);
    }
    if (e.style === 'magic') this.board.fx.flash(this.board.unitWorld(e.unitId, .25), 0x759cff, 2.5, .45 / sp);
    if (HEX[e.abilityId]) this.board.fx.gather(() => this.board.muzzleWorld(e.unitId), HEX[e.abilityId]!, .5 / sp);
    const h = this.board.play(e.unitId, v.anim, sp, { ability: e.abilityId });
    await h.impact;
    this.sfx(v.sfx, e.unitId);
    if (v.proj && focus) {
      const to = this.board.cellWorld(focus, 0.3);
      if (v.proj === 'arrow' && e.cells) {
        const high = e.abilityId === 'rain_of_arrows'; // loosed at the sky, or straight at the mark
        await Promise.all(e.cells.slice(0, 9).map((c, i) => sleep(i * 40).then(() => this.board.fx.projectile(high ? this.board.muzzleWorld(e.unitId).setY(2) : this.board.muzzleWorld(e.unitId), this.board.cellWorld(c, 0.1), 'arrow', sp))));
      } else await this.board.fx.projectile(this.board.muzzleWorld(e.unitId, v.proj !== 'arrow' && v.proj !== 'knife'), to, v.proj, sp);
    }
    const from = this.board.unitWorld(e.unitId, 0);
    this.board.fx.signature(e.abilityId, from, focus ? this.board.cellWorld(focus, 0) : from, sp);
    const cells = e.cells ?? (e.targetId && this.cur!.units[e.targetId] ? [this.cur!.units[e.targetId]!] : []);
    if (v.burst) {
      for (const c of cells.slice(0, 25)) this.board.fx.burst(this.board.cellWorld(c, 0.3), v.burst);
      if (!cells.length) this.board.fx.burst(this.board.unitWorld(e.unitId, 0.5), v.burst);
    }
    if (e.cells && e.cells.length > 1) {
      const center = this.board.cellWorld(focus ?? e.cells[Math.floor(e.cells.length / 2)]!, .03);
      const color = CASTS[a.id]?.hue ?? (v.burst === 'fire' ? 0xff7a2a : v.burst === 'frost' ? 0xbfe6ff : v.burst === 'holy' ? 0xffe2a0 : 0x7fb0ff);
      this.board.fx.ring(center, Math.sqrt(e.cells.length) * 0.6, color, 0.7);
      if (v.burst === 'fire' || e.abilityId === 'arcane_cataclysm') { this.board.fx.flash(center, color, 9); this.board.shake(e.abilityId === 'arcane_cataclysm' ? 1.2 : 0.7); }
    }
    this.areaCast = a.targeting === 'area' || a.targeting === 'self' || e.abilityId === 'sweeping_blow' ? { unitId: e.unitId, abilityId: e.abilityId } : null;
    await sleep(200 / sp);
    if (a.heroic) {await h.done; this.finale.set(null);}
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
    // dice roll runs alongside the wind-up: results are already decided by the server
    this.breakdown.set(null);
    this.check.set(null);
    this.rolling.set(true);
    this.sfx('dice');
    // an ember-charged hit gets the golden flash criticals used to have
    const surge = !e.breakdown.miss && e.breakdown.embers > 0 && e.breakdown.damage > 0;
    const look = attacker.side === 'hero' ? CASTS[e.abilityId] : undefined, melee = e.style === 'melee' && !look?.proj;
    const key = e.attackerId + e.abilityId;
    this.blow = { key, n: this.blow.key === key ? this.blow.n + 1 : 0 };
    let timed!: (at: number) => void;
    const settled = new Promise<number>((r) => (timed = r));
    const dice = this.tray.roll([{ rolls: e.breakdown.attackDice, group: 'attack', rerolls: e.breakdown.rerolls }, { rolls: e.breakdown.defenseDice, group: 'defense' }], this.diceSpeed, () => this.sfx('diceSettle'), (ms) => timed(performance.now() + ms));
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
      const spell = kind !== 'arrow' && kind !== 'knife', deed = { ability: e.abilityId, blow: this.blow.n };
      // the blow (or its projectile) lands just after the dice clear the table, so that contact, reaction and number are one moment
      const air = e.style === 'melee' ? 0 : this.board.fx.flight(this.board.unitWorld(e.attackerId), this.board.unitWorld(e.targetId), kind, sp);
      void dice.then(() => this.rolling.set(false));
      const lead = (this.board.miniature(e.attackerId)?.leadTime(anim, deed) ?? 0) / sp;
      await sleep(Math.max(0, await settled + 180 / sp - (lead + air) * 1000 - performance.now()));
      if (HEX[e.abilityId]) this.board.fx.gather(() => this.board.muzzleWorld(e.attackerId), HEX[e.abilityId]!, .5 / sp);
      const h = this.board.play(e.attackerId, anim, sp, deed);
      if (VOICE[attacker.defId]) this.sfx(VOICE[attacker.defId]!, e.attackerId);
      await h.impact;
      this.board.startle(e.targetId);
      const from = this.board.unitWorld(e.attackerId, 0);
      if (e.style === 'magic' && spell) { const tip = this.board.muzzleWorld(e.attackerId, true); from.x = tip.x; from.z = tip.z; }
      if (!(melee && attacker.side === 'hero')) this.board.fx.signature(e.abilityId, from, this.board.unitWorld(e.targetId, 0), sp); // a hero's blade already draws its own path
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
      } else if (e.style !== 'melee') {
        this.sfx(look?.sfx ?? (e.style === 'ranged' ? 'arrow' : 'magic'), e.attackerId);
        await Promise.all([dice, this.board.fx.projectile(this.board.muzzleWorld(e.attackerId, spell), this.board.unitWorld(e.targetId, 0.55), kind, sp)]);
      } else {
        this.sfx(look?.sfx ?? (heavy ? 'heavy' : 'sword'), e.attackerId);
        await dice;
      }
    } else await dice;
    this.rolling.set(false);
    this.breakdown.set({ attacker: attacker.id, target: target.id, ability: tc('ability:' + e.abilityId), b: e.breakdown, killed: e.killed, downed: e.downed });
    const at = this.board.unitWorld(e.targetId, 0.55);
    const dmg = e.breakdown.damage;
    if (dmg > 0) {
      this.board.fx.burst(at, surge ? 'crit' : look?.burst ?? (look?.proj === 'fire' || look?.proj === 'frost' || look?.proj === 'holy' ? look.proj : e.style === 'magic' ? 'magic' : 'hit'));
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
