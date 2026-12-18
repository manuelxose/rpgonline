import type {
  AttackBreakdown, CampaignState, Cell, CommandResult, GameCommand, GameEvent, GameState, HeroStats, LogEntry, MapObject,
  Phase, StatusEffect, StatusId, Target, Unit,
} from './types';
import { ABILITIES, ability as abilityDef, weaponCard, type AbilityDef } from './content/abilities';
import { HEROES, HERO_IDS, UNIT_DEFS } from './content/units';
import { BARREL_LOOT, ITEMS, restoreClassGear, startingLoadout } from './content/items';
import { GameMap, chebyshev, getMap, givesCover, isWalkable, objectAt } from './map';
import { computeReach, hasLineOfSight, pathFromReach } from './pathfinding';
import { attackValue, countSymbols, rollDice } from './dice';
import { randomInt } from './rng';
import {
  NEGATIVE_STATUSES, STATUS_INFO, abilityRange, attackDiceOf, defenseDiceOf, hasStatus, healBonusOf, maxHpOf,
  cooldownOf, isBoss, movementOf, unitDef,
} from './stats';
import { runEnemyTurn } from './ai';
import { ref, renderMsg, type Msg, type MsgKey } from './i18n';

export interface Ctx {
  s: GameState;
  map: GameMap;
  events: GameEvent[];
  debug: boolean;
}

export class RuleError extends Error {
  constructor(readonly msg: Msg) { super(renderMsg('es', msg)); }
}
const fail = (key: MsgKey, args?: Msg['args']): never => { throw new RuleError({ key, args }); };
/** Content references for messages: each client names them in its own language. */
const U = (u: Unit) => ref.unit(u.defId);
const A = (id: string) => ref.ability(id);
const I = (id: string) => ref.item(id);

// ====================================================================== setup

export interface NewGameOptions {
  seed: number;
  owners: Record<string, string>;
  mapId?: string;
  /** Campaign games: heroes enter with the levels, upgrades and gear stored in `campaign.party`. */
  campaign?: CampaignState;
  /** 'camp' opens the dungeon with the level-up choice; default 'heroes'. */
  phase?: Phase;
}

export function createGame(opts: NewGameOptions): GameState {
  const map = getMap(opts.mapId ?? 'crypt_of_ashes');
  const s: GameState = {
    revision: 0, mapId: map.def.id, seed: opts.seed, rngState: opts.seed | 0, round: 1, phase: opts.phase ?? 'heroes',
    activeHeroId: null, units: {}, objects: {}, revealedAreas: [], owners: { ...opts.owners },
    objective: { id: map.def.objectives[0].id, progress: 0, total: map.def.objectives[0].total },
    flags: {}, telegraphs: [], stats: {}, enemiesKilled: 0, log: [], aiTrace: [],
  };
  HERO_IDS.forEach((id, i) => {
    const sp = map.def.heroSpawns[i];
    const u = makeUnit(id, id, sp.x, sp.y);
    const p = opts.campaign?.party[id];
    if (p) {
      u.level = p.level;
      u.upgrades = [...p.upgrades];
      u.equipment = { ...p.equipment };
      u.inventory = [...p.inventory];
      u.maxHp = u.hp = maxHpOf(u);
    } else Object.assign(u,startingLoadout(id));
    s.units[id] = u;
    s.stats[id] = { damageDealt: 0, damageBlocked: 0, healing: 0, kills: 0, loot: 0 };
  });
  if (opts.campaign) {
    s.campaign = structuredClone(opts.campaign);
    restoreClassGear(s);
  }
  map.def.enemies.forEach((e, i) => {
    const id = `e${i + 1}_${e.defId}`;
    s.units[id] = makeUnit(id, e.defId, e.x, e.y);
  });
  for (const o of map.initialObjects()) s.objects[o.id] = o;
  const ctx: Ctx = { s, map, events: [], debug: false };
  revealArea(ctx, map.def.startArea);
  pushLog(ctx, 'mapIntro', { text: ref.intro(map.def.id) }, 'system');
  if (s.phase === 'camp') pushLog(ctx, 'campIntro', {}, 'system');
  s.revision = 1;
  return s;
}

function makeUnit(id: string, defId: string, x: number, y: number): Unit {
  const d = UNIT_DEFS[defId];
  return {
    id, defId, side: d.side, x, y, hp: d.maxHp, maxHp: d.maxHp, ap: d.ap, move: 0, activated: false,
    downed: false, dead: false, statuses: [], cooldowns: {}, equipment: {}, inventory: [], heroicUsed: false,
    awake: d.side === 'hero', facing: d.side === 'hero' ? Math.PI : 0, usedThisActivation: [],
  };
}

// ====================================================================== public API

export interface ApplyOptions { debug?: boolean }

/** Validates and applies a command on a copy of the state. The input state is never mutated. */
export function applyCommand(state: GameState, playerId: string, cmd: GameCommand, opts: ApplyOptions = {}): CommandResult & { state: GameState } {
  const s = structuredClone(state);
  const ctx: Ctx = { s, map: getMap(s.mapId), events: [], debug: !!opts.debug };
  try {
    if (s.phase === 'victory' || s.phase === 'defeat') fail('gameOver');
    execute(ctx, playerId, cmd);
    s.revision++;
    return { ok: true, events: ctx.events, state: s };
  } catch (e) {
    if (e instanceof RuleError) return { ok: false, error: e.message, errorMsg: e.msg, events: [], state };
    throw e;
  }
}

function execute(ctx: Ctx, playerId: string, cmd: GameCommand): void {
  const { s } = ctx;
  if (cmd.type === 'debug') {
    if (!ctx.debug) fail('debugOff');
    debugCommand(ctx, playerId, cmd.op);
    return;
  }
  if (cmd.type === 'upgrade') return chooseUpgrade(ctx, playerId, cmd.heroId, cmd.abilityId);
  if (cmd.type === 'endRound') {
    if (s.phase !== 'heroes') fail('notHeroPhase');
    const pending = heroes(s).filter((h) => !h.activated && !h.downed);
    if (pending.some((h) => s.owners[h.id] !== playerId)) fail('othersPending');
    for (const h of pending) finishActivation(ctx, h);
    s.activeHeroId = null;
    pushLog(ctx, 'heroesEndRound', {}, 'info');
    afterHeroAction(ctx);
    return;
  }
  const hero = s.units[cmd.heroId];
  if (!hero || hero.side !== 'hero') fail('unknownHero');
  if (s.owners[hero.id] !== playerId) fail('notYourHero');
  // inventory management is free, does not activate the hero and also works in camp
  if (cmd.type === 'equip' || cmd.type === 'unequip') {
    if (s.phase !== 'heroes' && s.phase !== 'camp') fail('waitEnemyPhase');
    return cmd.type === 'equip' ? equip(ctx, hero, cmd.itemId) : unequip(ctx, hero, cmd.slot);
  }
  if (s.phase === 'camp') fail('campFirst');
  if (s.phase !== 'heroes') fail('waitEnemyPhase');

  if (hero.downed) fail('heroDowned', { hero: U(hero) });
  if (cmd.type === 'activate') { ensureActive(ctx, hero); return; }
  if (cmd.type === 'endActivation') {
    if (hero.activated) fail('alreadyActed', { hero: U(hero) });
    finishActivation(ctx, hero);
    s.activeHeroId = null;
    afterHeroAction(ctx);
    return;
  }
  ensureActive(ctx, hero);
  switch (cmd.type) {
    case 'move': doMove(ctx, hero, cmd.to); break;
    case 'ability': doAbility(ctx, hero, cmd.abilityId, cmd.target); break;
    case 'interact': doInteract(ctx, hero, cmd.objectId); break;
    case 'useItem': doUseItem(ctx, hero, cmd.itemId, cmd.targetId); break;
    case 'revive': doRevive(ctx, hero, cmd.targetId); break;
    case 'defend': doDefend(ctx, hero); break;
    case 'search': doSearch(ctx, hero); break;
  }
  checkEnd(ctx);
  // a hero with nothing left to do ends automatically
  if (s.phase === 'heroes' && hero.ap <= 0 && hero.move <= 0 && !hero.activated) {
    finishActivation(ctx, hero);
    s.activeHeroId = null;
  }
  afterHeroAction(ctx);
}

// ====================================================================== campaign camp

/** Abilities a hero may perfect at a level-up: everything but the heroic one. */
export function upgradeOptions(hero: Unit): AbilityDef[] {
  const cards = unitDef(hero).abilities.map((id) => ABILITIES[id]).filter((a) => !a.heroic);
  const weapon = weaponCard(hero.equipment.weapon);
  if (weapon) cards.push(weapon);
  return cards;
}

function chooseUpgrade(ctx: Ctx, playerId: string, heroId: string, abilityId: string): void {
  const { s } = ctx;
  if (s.phase !== 'camp' || !s.campaign) fail('campOnly');
  const hero = s.units[heroId];
  if (!hero || hero.side !== 'hero') fail('unknownHero');
  if (s.owners[heroId] !== playerId) fail('notYourHero');
  if (!s.campaign!.pending.includes(heroId)) fail('alreadyUpgraded', { hero: U(hero!) });
  if (!upgradeOptions(hero).some((a) => a.id === abilityId)) fail('cannotUpgrade');
  hero.upgrades = [...(hero.upgrades ?? []), abilityId];
  s.campaign!.pending = s.campaign!.pending.filter((h) => h !== heroId);
  // recorded in the checkpoint at once, so a campaign resumed mid-camp keeps the choices already made
  const entry = s.campaign!.party[heroId];
  if (entry) s.campaign!.party[heroId] = { ...entry, upgrades: [...hero.upgrades] };
  ctx.events.push({ type: 'upgrade', heroId, abilityId });
  pushLog(ctx, 'upgraded', { hero: U(hero), ability: A(abilityId) }, 'loot');
  if (s.campaign!.pending.length) return;
  // the party as it now enters the dungeon is what a retry after defeat restores
  s.campaign!.party = partyOf(s);
  s.phase = 'heroes';
  ctx.events.push({ type: 'phase', phase: 'heroes', round: s.round });
  pushLog(ctx, 'enterDungeon', { map: ref.map(ctx.map.def.id) }, 'system');
}

export function partyOf(s: GameState): CampaignState['party'] {
  return Object.fromEntries(heroes(s).map((h) => [h.id, {
    level: h.level ?? 1, upgrades: [...(h.upgrades ?? [])], equipment: { ...h.equipment }, inventory: [...h.inventory],
  }]));
}

// ====================================================================== helpers

export const name = (u: Unit) => unitDef(u).name;
export const heroes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'hero');
export const enemies = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy');
export const living = (u: Unit) => !u.dead && !u.downed;

/** Chronicle line: `text` is the Spanish rendering (logs, tests); clients render `msg` in their language. */
export function pushLog(ctx: Ctx, key: MsgKey, args: Msg['args'] = {}, kind: LogEntry['kind'] = 'info'): void {
  const msg: Msg = { key, args };
  const entry: LogEntry = { round: ctx.s.round, text: renderMsg('es', msg), kind, msg };
  ctx.s.log.push(entry);
  if (ctx.s.log.length > 80) ctx.s.log.splice(0, ctx.s.log.length - 80);
  ctx.events.push({ type: 'log', entry });
}

export function unitAt(s: GameState, x: number, y: number): Unit | undefined {
  return Object.values(s.units).find((u) => !u.dead && u.x === x && u.y === y);
}

function face(u: Unit, to: Cell): void {
  if (to.x === u.x && to.y === u.y) return;
  u.facing = Math.atan2(to.x - u.x, to.y - u.y);
}

function ensureActive(ctx: Ctx, hero: Unit): void {
  const { s } = ctx;
  if (hero.activated) fail('alreadyActed', { hero: U(hero) });
  if (hasStatus(hero, 'stunned')) fail('heroStunnedFail', { hero: U(hero) });
  if (s.activeHeroId === hero.id) return;
  if (s.activeHeroId) {
    const cur = s.units[s.activeHeroId];
    const untouched = cur.ap === unitDef(cur).ap && cur.move === 0 && cur.usedThisActivation.length === 0;
    if (!untouched) fail('finishActivation', { hero: U(cur) });
  }
  s.activeHeroId = hero.id;
  hero.ap = unitDef(hero).ap;
  hero.move = 0;
  hero.usedThisActivation = [];
  ctx.events.push({ type: 'activated', unitId: hero.id });
}

function finishActivation(ctx: Ctx, hero: Unit): void {
  hero.activated = true;
  hero.ap = 0;
  hero.move = 0;
}

function spendAp(hero: Unit, n = 1): void {
  if (hero.ap < n) fail('noAp');
  hero.ap -= n;
}

export function addStatus(ctx: Ctx, u: Unit, id: StatusId, rounds: number, value?: number): void {
  if (u.dead) return;
  const cur = u.statuses.find((x) => x.id === id);
  if (cur) {
    cur.rounds = Math.max(cur.rounds, rounds);
    if (value !== undefined) cur.value = Math.max(cur.value ?? 0, value);
  } else {
    const st: StatusEffect = { id, rounds };
    if (value !== undefined) st.value = value;
    u.statuses.push(st);
  }
  const final = u.statuses.find((x) => x.id === id)!;
  ctx.events.push({ type: 'status', targetId: u.id, status: id, added: true, rounds: final.rounds, value: final.value });
}

function removeStatus(ctx: Ctx, u: Unit, id: StatusId): void {
  const i = u.statuses.findIndex((x) => x.id === id);
  if (i < 0) return;
  u.statuses.splice(i, 1);
  ctx.events.push({ type: 'status', targetId: u.id, status: id, added: false });
}

function stat(s: GameState, id: string): HeroStats | undefined { return s.stats[id]; }

/** Applies damage after dice (shielded absorbs first). Returns damage actually taken. */
export function dealDamage(ctx: Ctx, target: Unit, raw: number, source: string, emit: boolean): { taken: number; absorbed: number } {
  let absorbed = 0;
  const sh = hasStatus(target, 'shielded');
  if (sh && raw > 0) {
    absorbed = Math.min(sh.value ?? 0, raw);
    sh.value = (sh.value ?? 0) - absorbed;
    if ((sh.value ?? 0) <= 0) removeStatus(ctx, target, 'shielded');
  }
  const taken = Math.max(0, raw - absorbed);
  target.hp = Math.max(0, target.hp - taken);
  const killed = target.hp <= 0;
  if (killed) onZeroHp(ctx, target);
  if (emit) ctx.events.push({ type: 'damage', targetId: target.id, amount: taken, hpAfter: target.hp, source, killed: target.dead, downed: target.downed });
  if (target.side === 'hero') { const st = stat(ctx.s, target.id); if (st) st.damageBlocked += absorbed; }
  if (isBoss(target) && !target.dead) checkBossPhases(ctx, target);
  return { taken, absorbed };
}

function onZeroHp(ctx: Ctx, u: Unit): void {
  if (u.side === 'hero') {
    if (!u.downed) {
      u.downed = true;
      u.statuses = [];
      pushLog(ctx, 'fallsUnconscious', { unit: U(u) }, 'danger');
      if (ctx.s.activeHeroId === u.id) { ctx.s.activeHeroId = null; finishActivation(ctx, u); }
    }
  } else if (!u.dead) {
    u.dead = true;
    u.statuses = [];
    ctx.s.enemiesKilled++;
    pushLog(ctx, 'destroyed', { unit: U(u) }, 'combat');
  }
}

export function heal(ctx: Ctx, source: Unit, target: Unit, amount: number, dice?: AttackBreakdown['attackDice']): number {
  if (target.dead || target.downed) return 0;
  const before = target.hp;
  target.hp = Math.min(maxHpOf(target), target.hp + amount);
  const healed = target.hp - before;
  ctx.events.push({ type: 'heal', sourceId: source.id, targetId: target.id, amount: healed, hpAfter: target.hp, dice });
  const st = stat(ctx.s, source.id);
  if (st && source.side === 'hero') st.healing += healed;
  return healed;
}

// ====================================================================== combat

export function coverBetween(s: GameState, map: GameMap, attacker: Cell, target: Cell): boolean {
  if (chebyshev(attacker, target) <= 1) return false;
  const dx = Math.sign(attacker.x - target.x), dy = Math.sign(attacker.y - target.y);
  const cells: Cell[] = [];
  if (dx) cells.push({ x: target.x + dx, y: target.y });
  if (dy) cells.push({ x: target.x, y: target.y + dy });
  if (dx && dy) cells.push({ x: target.x + dx, y: target.y + dy });
  return cells.some((c) => givesCover(s, map, c.x, c.y));
}

export function resolveAttack(ctx: Ctx, attacker: Unit, target: Unit, a: AbilityDef, opts: { ignoreCover?: boolean } = {}): number {
  const { s, map } = ctx;
  face(attacker, target);
  const attackDice = attackDiceOf(attacker, a, s);
  const cover = a.style !== 'melee' && !opts.ignoreCover && coverBetween(s, map, attacker, target);
  const defDice = defenseDiceOf(target) + (cover ? 1 : 0);
  const atk = rollDice(s, attackDice);
  const def = rollDice(s, Array(defDice).fill('steel'));
  const ac = countSymbols(atk);
  const dc = countSymbols(def);
  const attack = attackValue(atk);
  const pierce = ac.accuracy;
  const defense = dc.shield;
  const effDef = Math.max(0, defense - pierce);
  const raw = Math.max(0, attack - effDef);
  const { taken, absorbed } = dealDamage(ctx, target, raw, attacker.id, false);
  const breakdown: AttackBreakdown = {
    attackDice: atk, defenseDice: def, attack, defense, pierce, crit: ac.crit > 0, shieldAbsorbed: absorbed, damage: taken, cover,
  };
  ctx.events.push({
    type: 'attack', attackerId: attacker.id, targetId: target.id, abilityId: a.id,
    style: a.style === 'support' ? 'magic' : a.style, breakdown, hpAfter: target.hp, killed: target.dead, downed: target.downed,
  });
  if (attacker.side === 'hero') {
    const st = stat(s, attacker.id)!;
    st.damageDealt += taken;
    if (target.dead) st.kills++;
  }
  if (target.side === 'hero') {
    const st = stat(s, target.id);
    if (st) st.damageBlocked += Math.min(attack, effDef);
  }
  pushLog(ctx, 'attack', {
    attacker: U(attacker), ability: A(a.id), target: U(target), attack, defense: effDef,
    cover: cover ? { msg: { key: 'coverSuffix' } } : '', crit: ac.crit ? { msg: { key: 'critSuffix' } } : '',
    result: { msg: taken > 0 ? { key: 'dealsDamage', args: { n: taken } } : { key: 'noHarm' } },
  }, 'combat');
  if (a.applies && !target.dead && !target.downed && (!a.applies.onlyOnDamage || taken > 0)) {
    addStatus(ctx, target, a.applies.status, a.applies.rounds, a.applies.value);
  }
  if (a.special === 'knockback' && taken > 0 && !target.dead && !target.downed) knockback(ctx, attacker, target);
  if (isBoss(target) && target.dead) bossDefeated(ctx, target);
  return taken;
}

function knockback(ctx: Ctx, from: Unit, target: Unit): void {
  const dx = Math.sign(target.x - from.x), dy = Math.sign(target.y - from.y);
  const nx = target.x + dx, ny = target.y + dy;
  const diagOk = !(dx && dy) || (isWalkable(ctx.s, ctx.map, target.x + dx, target.y) && isWalkable(ctx.s, ctx.map, target.x, target.y + dy));
  if (isWalkable(ctx.s, ctx.map, nx, ny) && !unitAt(ctx.s, nx, ny) && diagOk) {
    const path = [{ x: target.x, y: target.y }, { x: nx, y: ny }];
    target.x = nx; target.y = ny;
    ctx.events.push({ type: 'moved', unitId: target.id, path, mode: 'knockback' });
    pushLog(ctx, 'knockedBack', { unit: U(target) }, 'combat');
    pickupLoot(ctx, target);
  } else {
    pushLog(ctx, 'slams', { unit: U(target) }, 'combat');
    dealDamage(ctx, target, 1, from.id, true);
  }
}

function checkBossPhases(ctx: Ctx, boss: Unit): void {
  const { s } = ctx;
  const ratio = boss.hp / maxHpOf(boss);
  if (ratio <= 0.7 && !s.flags['bossDefensive']) {
    s.flags['bossDefensive'] = true;
    ctx.events.push({ type: 'bossPhase', unitId: boss.id, phase: 'defensive' });
    bossLine(ctx, boss, 'defensive', 'bossDefensiveGeneric', 'danger');
    addStatus(ctx, boss, 'shielded', 2, 5);
    summon(ctx, boss, 2);
  }
  if (ratio <= 0.4 && !s.flags['bossEnraged']) {
    s.flags['bossEnraged'] = true;
    ctx.events.push({ type: 'bossPhase', unitId: boss.id, phase: 'enraged' });
    bossLine(ctx, boss, 'enraged', 'bossEnragedGeneric', 'danger');
  }
}

function bossLine(ctx: Ctx, boss: Unit, line: 'intro' | 'defensive' | 'enraged' | 'defeated', generic: MsgKey, kind: LogEntry['kind']): void {
  if (unitDef(boss).bossText) pushLog(ctx, 'bossLine', { text: ref.boss(boss.defId, line) }, kind);
  else pushLog(ctx, generic, { unit: U(boss) }, kind);
}

function bossDefeated(ctx: Ctx, boss: Unit): void {
  bossLine(ctx, boss, 'defeated', 'bossDefeatedGeneric', 'system');
  setObjective(ctx, 'boss', 1);
  ctx.s.phase = 'victory';
  ctx.events.push({ type: 'gameOver', result: 'victory' });
}

export function summon(ctx: Ctx, by: Unit, count: number): number {
  const { s, map } = ctx;
  const defId = unitDef(by).summon ?? 'hollow_guard';
  let n = 0;
  for (const sp of map.def.reinforcementSpawns) {
    if (n >= count) break;
    if (unitAt(s, sp.x, sp.y) || !isWalkable(s, map, sp.x, sp.y)) continue;
    const idx = Object.keys(s.units).length + 1;
    const id = `r${idx}_${defId}`;
    s.units[id] = makeUnit(id, defId, sp.x, sp.y);
    s.units[id].awake = true;
    ctx.events.push({ type: 'spawned', unitId: id, x: sp.x, y: sp.y });
    n++;
  }
  if (n) pushLog(ctx, 'summons', { unit: U(by), n, summon: ref.unit(defId) }, 'danger');
  return n;
}

// ====================================================================== targeting (shared with UI previews)

export function isUnitVisible(s: GameState, map: GameMap, u: Unit): boolean {
  if (u.side === 'hero') return true;
  const area = map.areaAt(u.x, u.y);
  if (area && !s.revealedAreas.includes(area)) return false;
  if (u.dead) return true;
  return heroes(s).some((h) => !h.downed && ((area && map.areaAt(h.x, h.y) === area) || hasLineOfSight(s, map, h, u)));
}

/** Throws a RuleError describing why the ability cannot be used now on that target. */
export function validateAbility(s: GameState, map: GameMap, hero: Unit, a: AbilityDef, target: Target): void {
  if (a.weapon ? hero.equipment.weapon !== a.weapon : !unitDef(hero).abilities.includes(a.id)) fail('unknownToHero');
  if (a.heroic && hero.heroicUsed) fail('heroicUsed');
  if ((hero.cooldowns[a.id] ?? 0) > 0) fail('cooldown', { ability: A(a.id), n: hero.cooldowns[a.id]! });
  if (hero.ap < a.cost) fail('noAp');
  if (a.oncePerActivation !== false && hero.usedThisActivation.includes(a.id)) fail('oncePerActivation', { ability: A(a.id) });
  const range = abilityRange(hero, a);
  switch (a.targeting) {
    case 'enemy': {
      const t = target.unitId ? s.units[target.unitId] : undefined;
      if (!t || t.side !== 'enemy' || t.dead) fail('pickEnemy');
      if (!isUnitVisible(s, map, t!)) fail('cannotSeeEnemy');
      if (chebyshev(hero, t!) > range) fail('targetOutOfRange');
      if (a.los && !hasLineOfSight(s, map, hero, t!)) fail('noLos');
      break;
    }
    case 'ally': case 'allyOrSelf': {
      const t = target.unitId ? s.units[target.unitId] : undefined;
      if (!t || t.side !== 'hero') fail('pickAlly');
      if (a.targeting === 'ally' && t!.id === hero.id) fail('otherAlly');
      if (t!.downed) fail('allyDowned', { hero: U(t!) });
      if (chebyshev(hero, t!) > range) fail('allyOutOfRange');
      if (a.los && t!.id !== hero.id && !hasLineOfSight(s, map, hero, t!)) fail('noLos');
      break;
    }
    case 'cell': case 'area': {
      const c = target.cell;
      if (!c || !map.inBounds(c.x, c.y)) fail('pickCell');
      if (chebyshev(hero, c!) > range) fail('cellOutOfRange');
      if (a.los && !(c!.x === hero.x && c!.y === hero.y) && !hasLineOfSight(s, map, hero, c!)) fail('noLos');
      const area = map.areaAt(c!.x, c!.y);
      if (area && !s.revealedAreas.includes(area)) fail('unexplored');
      if (a.special === 'teleport') {
        if (!isWalkable(s, map, c!.x, c!.y) || unitAt(s, c!.x, c!.y)) fail('cellMustBeFree');
      }
      if (a.special === 'disengage') {
        const reach = computeReach(s, map, hero, 3);
        if (!pathFromReach(map, reach, c!) || unitAt(s, c!.x, c!.y)) fail('cannotReach');
      }
      break;
    }
    case 'self': break;
  }
}

export function areaCells(map: GameMap, c: Cell, r: number): Cell[] {
  const out: Cell[] = [];
  for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) if (map.inBounds(x, y)) out.push({ x, y });
  return out;
}

// ====================================================================== hero actions

function doMove(ctx: Ctx, hero: Unit, to: Cell): void {
  const { s, map } = ctx;
  if (hasStatus(hero, 'frozen')) fail('frozenNoMove', { hero: U(hero) });
  const speed = movementOf(hero, s);
  const budget = hero.move + (hero.ap > 0 ? speed : 0);
  if (budget <= 0) fail('noMovement');
  const reach = computeReach(s, map, hero, budget);
  const path = pathFromReach(map, reach, to);
  if (!path || path.length < 2) fail('unreachable');
  if (unitAt(s, to.x, to.y)) fail('occupied');
  const cost = reach.get(to.y * map.width + to.x)!.cost;
  if (cost > hero.move) {
    spendAp(hero);
    hero.move += speed;
  }
  hero.move -= cost;
  walkPath(ctx, hero, path!, 'walk');
}

/** Moves along a path, triggering traps, picking up loot and revealing areas. */
function walkPath(ctx: Ctx, u: Unit, path: Cell[], mode: 'walk' | 'teleport' | 'leap'): void {
  const { s } = ctx;
  let stopAt = path.length - 1;
  let trap: MapObject | undefined;
  if (u.side === 'hero') {
    for (let i = 1; i < path.length; i++) {
      const t = objectAt(s, path[i].x, path[i].y, ['trap']);
      if (t && t.state === 'armed' && (mode === 'walk' || i === path.length - 1)) { stopAt = i; trap = t; break; }
    }
  }
  const final = path.slice(0, stopAt + 1);
  const last = final[final.length - 1];
  if (final.length >= 2) {
    const prev = final[final.length - 2];
    u.facing = Math.atan2(last.x - prev.x, last.y - prev.y);
  }
  u.x = last.x; u.y = last.y;
  ctx.events.push({ type: 'moved', unitId: u.id, path: final, mode });
  if (u.side === 'hero') {
    for (const c of final) {
      const area = ctx.map.areaAt(c.x, c.y);
      if (area) revealArea(ctx, area);
    }
    pickupLoot(ctx, u);
  }
  if (trap) triggerTrap(ctx, u, trap);
}

function triggerTrap(ctx: Ctx, u: Unit, trap: MapObject): void {
  trap.state = 'triggered';
  trap.detected = true;
  ctx.events.push({ type: 'object', objectId: trap.id, state: 'triggered', byId: u.id });
  pushLog(ctx, 'spikeTrap', { unit: U(u) }, 'danger');
  const { taken } = dealDamage(ctx, u, 3, trap.id, false);
  ctx.events.push({ type: 'trap', unitId: u.id, objectId: trap.id, damage: taken });
  ctx.events.push({ type: 'damage', targetId: u.id, amount: taken, hpAfter: u.hp, source: trap.id, killed: false, downed: u.downed });
  if (u.side === 'hero' && !u.downed) u.move = 0;
}

function pickupLoot(ctx: Ctx, u: Unit): void {
  if (u.side !== 'hero') return;
  const o = objectAt(ctx.s, u.x, u.y, ['loot']);
  if (!o || o.state === 'taken' || !o.loot?.length) return;
  giveLoot(ctx, u, o.loot, o.id);
  o.loot = [];
  o.state = 'taken';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: u.id });
}

function giveLoot(ctx: Ctx, hero: Unit, items: string[], objectId?: string): void {
  if (!items.length) return;
  hero.inventory.push(...items);
  ctx.s.stats[hero.id].loot += items.length;
  ctx.events.push({ type: 'loot', heroId: hero.id, itemIds: [...items], objectId });
  pushLog(ctx, 'obtains', { hero: U(hero), items: { list: items.map(I) } }, 'loot');
}

function markUsed(hero: Unit, a: AbilityDef): void {
  hero.ap -= a.cost;
  const cd = cooldownOf(hero, a);
  if (cd) hero.cooldowns[a.id] = cd;
  if (a.heroic) hero.heroicUsed = true;
  hero.usedThisActivation.push(a.id);
}

function doAbility(ctx: Ctx, hero: Unit, abilityId: string, target: Target): void {
  const { s, map } = ctx;
  const a = ABILITIES[abilityId] ?? fail('unknownAbility');
  validateAbility(s, map, hero, a, target);
  markUsed(hero, a);
  const tUnit = target.unitId ? s.units[target.unitId] : undefined;
  const cell = target.cell;
  ctx.events.push({
    type: 'abilityCast', unitId: hero.id, abilityId: a.id, style: a.style,
    center: a.targeting==='area' && cell ? {x:cell.x,y:cell.y} : undefined,
    targetId: tUnit?.id, cells: a.radius !== undefined ? areaCells(map, a.targeting === 'self' ? hero : cell!, a.radius) : cell ? [cell] : undefined,
  });
  if (a.heroic) pushLog(ctx, 'unleashes', { hero: U(hero), ability: A(a.id) }, 'system');

  switch (a.special) {
    case 'double':
      resolveAttack(ctx, hero, tUnit!, a);
      if (!tUnit!.dead) resolveAttack(ctx, hero, tUnit!, a);
      return;
    case 'interception': {
      if (chebyshev(hero, tUnit!) > 1) {
        const free = areaCells(map, tUnit!, 1)
          .filter((c) => isWalkable(s, map, c.x, c.y) && !unitAt(s, c.x, c.y))
          .sort((p, q) => chebyshev(hero, p) - chebyshev(hero, q))[0];
        if (!free) fail('noRoomByAlly');
        walkPath(ctx, hero, [{ x: hero.x, y: hero.y }, free], 'leap');
      }
      addStatus(ctx, tUnit!, 'shielded', a.applies!.rounds, a.applies!.value);
      pushLog(ctx, 'intercepts', { hero: U(hero), target: U(tUnit!) }, 'info');
      return;
    }
    case 'unbreakable':
      heal(ctx, hero, hero, 6);
      addStatus(ctx, hero, 'shielded', 2, 4);
      addStatus(ctx, hero, 'taunting', 2);
      break;
    case 'disengage': {
      const reach = computeReach(s, map, hero, 3);
      walkPath(ctx, hero, pathFromReach(map, reach, cell!)!, 'walk');
      return;
    }
    case 'teleport':
      walkPath(ctx, hero, [{ x: hero.x, y: hero.y }, cell!], 'teleport');
      return;
    case 'detect': {
      let found = 0;
      for (const o of Object.values(s.objects)) {
        if (chebyshev(hero, o) > (a.radius ?? 5)) continue;
        if (o.kind === 'trap' && o.state === 'armed') { o.state = 'disarmed'; o.detected = true; found++; ctx.events.push({ type: 'object', objectId: o.id, state: 'disarmed', byId: hero.id }); }
        if (o.kind === 'trapped_chest' && !o.detected && o.state === 'closed') { o.detected = true; found++; ctx.events.push({ type: 'object', objectId: o.id, state: 'disarmed', byId: hero.id }); }
      }
      pushLog(ctx, found === 1 ? 'disarmsOne' : found ? 'disarmsMany' : 'noTrapsNear', { hero: U(hero), n: found }, 'info');
      return;
    }
    case 'sacred': {
      resolveAttack(ctx, hero, tUnit!, a);
      const last = ctx.events.filter((e) => e.type === 'attack').pop();
      const healAmt = last && last.type === 'attack' ? countSymbols(last.breakdown.attackDice).heal : 0;
      if (healAmt > 0) {
        const ally = heroes(s).filter((h) => living(h) && chebyshev(h, hero) <= 3).sort((p, q) => (p.hp - maxHpOf(p)) - (q.hp - maxHpOf(q)))[0];
        if (ally) heal(ctx, hero, ally, healAmt + healBonusOf(hero));
      }
      return;
    }
    case 'heal': {
      const dice = rollDice(s, attackDiceOf(hero, a, s));
      const amount = 1 + countSymbols(dice).heal + healBonusOf(hero);
      const healed = heal(ctx, hero, tUnit!, amount, dice);
      pushLog(ctx, 'channelsLight', { hero: U(hero), target: U(tUnit!), n: healed }, 'info');
      return;
    }
    case 'purify': {
      for (const h of heroes(s)) {
        if (!living(h) || chebyshev(h, hero) > (a.radius ?? 2)) continue;
        for (const st of NEGATIVE_STATUSES) removeStatus(ctx, h, st);
        heal(ctx, hero, h, 1 + healBonusOf(hero));
      }
      pushLog(ctx, 'purifies', { hero: U(hero) }, 'info');
      return;
    }
    case 'second_dawn': {
      for (const h of heroes(s)) {
        if (h.downed) {
          h.downed = false;
          h.hp = Math.ceil(maxHpOf(h) / 2);
          ctx.events.push({ type: 'revived', unitId: h.id, byId: hero.id, hpAfter: h.hp });
        } else heal(ctx, hero, h, 4 + healBonusOf(hero));
        addStatus(ctx, h, 'blessed', 2);
      }
      break;
    }
  }

  // generic behaviours
  if (a.targeting === 'enemy') {
    resolveAttack(ctx, hero, tUnit!, a);
    return;
  }
  if (a.targeting === 'area' || (a.targeting === 'self' && a.dice)) {
    const center = a.targeting === 'self' ? { x: hero.x, y: hero.y } : cell!;
    const cells = areaCells(map, center, a.radius ?? 0);
    const victims = enemies(s).filter((e) => !e.dead && cells.some((c) => c.x === e.x && c.y === e.y) && isUnitVisible(s, map, e)
      && !(a.targeting==='self' && a.los && !hasLineOfSight(s,map,hero,e)));
    for (const v of victims) resolveAttack(ctx, hero, v, a, { ignoreCover: a.special === 'ignoreCover' });
    for (const o of Object.values(s.objects)) {
      if (o.kind === 'barrel' && o.state === 'intact' && cells.some((c) => c.x === o.x && c.y === o.y) && a.targeting === 'area') breakBarrel(ctx, o, hero, true);
    }
    if (!victims.length && !(a.heroic && a.targeting==='self')) pushLog(ctx, 'missesAll', { ability: A(a.id) }, 'info');
    return;
  }
  if (a.applies) {
    const t = a.targeting === 'self' ? hero : tUnit!;
    addStatus(ctx, t, a.applies.status, a.applies.rounds, a.applies.value);
    pushLog(ctx, t !== hero ? 'usesAbilityOn' : 'usesAbility', { hero: U(hero), ability: A(a.id), target: U(t) }, 'info');
  }
}

function breakBarrel(ctx: Ctx, o: MapObject, hero: Unit, dropOnFloor: boolean): void {
  o.state = 'broken';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'broken', byId: hero.id });
  const item = BARREL_LOOT[randomInt(ctx.s, BARREL_LOOT.length)];
  if (!item) { pushLog(ctx, 'barrelDust', {}, 'info'); return; }
  if (dropOnFloor) {
    const id = `loot_${o.x}_${o.y}`;
    ctx.s.objects[id] = { id, kind: 'loot', x: o.x, y: o.y, state: 'present', loot: [item] };
    ctx.events.push({ type: 'object', objectId: id, state: 'present' });
    pushLog(ctx, 'barrelGlint', {}, 'loot');
  } else giveLoot(ctx, hero, [item], o.id);
}

function doInteract(ctx: Ctx, hero: Unit, objectId: string): void {
  const { s } = ctx;
  const o = s.objects[objectId] ?? fail('unknownObject');
  if (chebyshev(hero, o) > 1) fail('mustBeByObject');
  const area = ctx.map.areaAt(o.x, o.y);
  if (area && !s.revealedAreas.includes(area)) fail('cannotSeeObject');
  switch (o.kind) {
    case 'door': {
      if (o.state === 'open') fail('doorAlreadyOpen');
      spendAp(hero);
      o.state = 'open';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'open', byId: hero.id });
      pushLog(ctx, 'opensDoor', { hero: U(hero) }, 'info');
      for (const a of ctx.map.areasAround(o.x, o.y)) revealArea(ctx, a);
      return;
    }
    case 'gate':
      fail(o.state === 'open' ? 'gateAlreadyOpen' : 'gateSealed');
      return;
    case 'chest': case 'trapped_chest': {
      if (o.state === 'open') fail('chestEmpty');
      spendAp(hero);
      o.state = 'open';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'open', byId: hero.id });
      if (o.kind === 'trapped_chest' && !o.detected) {
        o.detected = true;
        pushLog(ctx, 'trappedChest', { hero: U(hero) }, 'danger');
        ctx.events.push({ type: 'trap', unitId: hero.id, objectId: o.id, damage: 3 });
        dealDamage(ctx, hero, 3, o.id, true);
        if (!hero.downed) addStatus(ctx, hero, 'poisoned', 2);
      }
      if (!hero.downed) giveLoot(ctx, hero, o.loot ?? [], o.id);
      o.loot = [];
      return;
    }
    case 'barrel':
      if (o.state === 'broken') fail('barrelBroken');
      spendAp(hero);
      breakBarrel(ctx, o, hero, false);
      return;
    case 'shrine': {
      if (o.state === 'used') fail('shrineUsed');
      spendAp(hero);
      o.state = 'used';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'used', byId: hero.id });
      pushLog(ctx, 'shrineGlows', {}, 'info');
      heal(ctx, hero, hero, 5);
      for (const h of heroes(s)) if (h !== hero && living(h) && chebyshev(h, o) <= 2) heal(ctx, hero, h, 2);
      return;
    }
    case 'lever': {
      if (o.state === 'pulled') fail('leverDown');
      spendAp(hero);
      o.state = 'pulled';
      s.flags['drained'] = true;
      ctx.events.push({ type: 'object', objectId: o.id, state: 'pulled', byId: hero.id });
      pushLog(ctx, 'leverDrains', {}, 'info');
      return;
    }
    case 'seal': {
      if (o.state === 'active') fail('sealActive');
      spendAp(hero);
      o.state = 'active';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'active', byId: hero.id });
      const active = Object.values(s.objects).filter((x) => x.kind === 'seal' && x.state === 'active').length;
      const total = Object.values(s.objects).filter((x) => x.kind === 'seal').length;
      pushLog(ctx, 'activatesSeal', { hero: U(hero), n: active, total }, 'info');
      if (s.objective.id === 'explore') setObjective(ctx, 'seals', active);
      else if (s.objective.id === 'seals') setObjective(ctx, 'seals', active);
      if (active >= total) {
        for (const g of Object.values(s.objects)) {
          if (g.kind !== 'gate' || g.state === 'open') continue;
          g.state = 'open';
          ctx.events.push({ type: 'object', objectId: g.id, state: 'open', byId: hero.id });
          pushLog(ctx, 'gateRises', {}, 'system');
          for (const a of ctx.map.areasAround(g.x, g.y)) revealArea(ctx, a);
        }
        setObjective(ctx, 'boss', 0);
      }
      return;
    }
    case 'sarcophagus': {
      if (o.state === 'searched') fail('sarcophagusSearched');
      spendAp(hero);
      o.state = 'searched';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'searched', byId: hero.id });
      if (o.loot?.length) giveLoot(ctx, hero, o.loot, o.id);
      else pushLog(ctx, 'sarcophagusDust', { hero: U(hero) }, 'info');
      o.loot = [];
      return;
    }
    case 'loot':
      spendAp(hero, 0);
      pickupAt(ctx, hero, o);
      return;
    default:
      fail('cannotInteract');
  }
}

function pickupAt(ctx: Ctx, hero: Unit, o: MapObject): void {
  if (o.state === 'taken' || !o.loot?.length) fail('nothingLeft');
  giveLoot(ctx, hero, o.loot!, o.id);
  o.loot = [];
  o.state = 'taken';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
}

function doSearch(ctx: Ctx, hero: Unit): void {
  spendAp(hero);
  let found = 0;
  for (const o of Object.values(ctx.s.objects)) {
    if (chebyshev(hero, o) > 2) continue;
    if ((o.kind === 'trap' && o.state === 'armed' && !o.detected) || (o.kind === 'trapped_chest' && !o.detected && o.state === 'closed')) {
      o.detected = true;
      found++;
      ctx.events.push({ type: 'object', objectId: o.id, state: o.kind === 'trap' ? 'revealed' : 'disarmed', byId: hero.id });
      if (o.kind === 'trapped_chest') o.detected = true;
    }
  }
  pushLog(ctx, found === 1 ? 'searchFoundOne' : found ? 'searchFoundMany' : 'searchNothing', { hero: U(hero), n: found }, 'info');
}

export function canApplyItem(hero: Unit, itemId: string, target: Unit): boolean {
  const use = ITEMS[itemId]?.use;
  if (!use || !hero.inventory.includes(itemId) || target.side !== 'hero' || target.dead || chebyshev(hero,target) > 1) return false;
  return !!((use.heal && (target.downed || target.hp < maxHpOf(target))) ||
    (use.cleanse && target.statuses.some(st => ['burning','weakened','poisoned'].includes(st.id))));
}

function doUseItem(ctx: Ctx, hero: Unit, itemId: string, targetId?: string): void {
  const idx = hero.inventory.indexOf(itemId);
  if (idx < 0) fail('noSuchItem');
  const item = ITEMS[itemId];
  if (item.kind !== 'consumable') fail('notConsumable');
  const target = targetId ? ctx.s.units[targetId] : hero;
  if (!target || target.side !== 'hero' || target.dead) fail('invalidTarget');
  if (chebyshev(hero, target!) > 1) fail('allyMustBeAdjacent');
  if (!canApplyItem(hero,itemId,target!)) fail('invalidTarget');
  spendAp(hero);
  hero.inventory.splice(idx, 1);
  ctx.events.push({ type: 'itemUsed', heroId: hero.id, itemId, targetId: target!.id });
  if (item.use?.cleanse) for (const st of ['poisoned', 'burning', 'weakened'] as StatusId[]) removeStatus(ctx, target!, st);
  if (target!.downed && item.use?.heal) {
    target!.downed = false;
    target!.hp = Math.min(maxHpOf(target!), item.use.heal);
    ctx.events.push({ type: 'revived', unitId: target!.id, byId: hero.id, hpAfter: target!.hp });
    pushLog(ctx, 'revivesWith', { hero: U(hero), target: U(target!), item: I(item.id) }, 'info');
    return;
  }
  if (item.use?.heal) heal(ctx, hero, target!, item.use.heal);
  pushLog(ctx, target !== hero ? 'usesItemOn' : 'usesItem', { hero: U(hero), item: I(item.id), target: U(target!) }, 'info');
}

function equip(ctx: Ctx, hero: Unit, itemId: string): void {
  const idx = hero.inventory.indexOf(itemId);
  if (idx < 0) fail('noSuchItem');
  const item = ITEMS[itemId];
  if (item.kind !== 'equipment' || !item.slot) fail('notEquippable');
  const before = maxHpOf(hero);
  hero.inventory.splice(idx, 1);
  const prev = hero.equipment[item.slot!];
  if (prev) hero.inventory.push(prev);
  hero.equipment[item.slot!] = itemId;
  const after = maxHpOf(hero);
  if (after > before && !hero.downed) hero.hp += after - before;
  hero.hp = Math.min(hero.hp, after);
  hero.maxHp = after;
  ctx.events.push({ type: 'equipment', heroId: hero.id });
  pushLog(ctx, 'equips', { hero: U(hero), item: I(item.id) }, 'loot');
}

function unequip(ctx: Ctx, hero: Unit, slot: keyof Unit['equipment']): void {
  const itemId = hero.equipment[slot] ?? fail('slotEmpty');
  delete hero.equipment[slot];
  hero.inventory.push(itemId);
  hero.maxHp = maxHpOf(hero);
  hero.hp = Math.min(hero.hp, hero.maxHp);
  ctx.events.push({ type: 'equipment', heroId: hero.id });
  pushLog(ctx, 'unequips', { hero: U(hero), item: I(itemId) }, 'info');
}

function doRevive(ctx: Ctx, hero: Unit, targetId: string): void {
  const t = ctx.s.units[targetId];
  if (!t || t.side !== 'hero' || !t.downed) fail('reviveOnlyDowned');
  if (chebyshev(hero, t!) > 1) fail('mustBeByAlly');
  spendAp(hero);
  t!.downed = false;
  t!.hp = Math.min(4, maxHpOf(t!));
  ctx.events.push({ type: 'revived', unitId: t!.id, byId: hero.id, hpAfter: t!.hp });
  pushLog(ctx, 'revives', { hero: U(hero), target: U(t!) }, 'info');
}

function doDefend(ctx: Ctx, hero: Unit): void {
  if (hero.usedThisActivation.includes('defend')) fail('alreadyDefended');
  spendAp(hero);
  hero.usedThisActivation.push('defend');
  addStatus(ctx, hero, 'shielded', 1, 2);
  pushLog(ctx, 'defends', { hero: U(hero) }, 'info');
}

// ====================================================================== exploration and objectives

export function revealArea(ctx: Ctx, areaId: string): void {
  const { s, map } = ctx;
  if (s.revealedAreas.includes(areaId)) return;
  s.revealedAreas.push(areaId);
  const found: string[] = [];
  for (const u of enemies(s)) {
    if (!u.dead && map.areaAt(u.x, u.y) === areaId) { u.awake = true; found.push(u.id); }
  }
  ctx.events.push({ type: 'areaRevealed', areaId, enemyIds: found });
  const area = map.def.areas.find((a) => a.id === areaId)!;
  if (s.round > 1 || s.revealedAreas.length > 1) pushLog(ctx, found.length ? 'discoverAreaEnemies' : 'discoverArea', { area: ref.area(map.def.id, area.id), n: found.length }, found.length ? 'danger' : 'info');
  if (areaId === map.def.keyArea && s.objective.id === 'explore') setObjective(ctx, 'seals', 0);
  const boss = enemies(s).find((u) => isBoss(u) && !u.dead && map.areaAt(u.x, u.y) === areaId);
  if (boss) {
    ctx.events.push({ type: 'bossIntro', unitId: boss.id });
    bossLine(ctx, boss, 'intro', 'bossIntroGeneric', 'danger');
    if (s.objective.id !== 'boss') setObjective(ctx, 'boss', 0);
  }
}

function setObjective(ctx: Ctx, id: string, progress: number): void {
  const def = ctx.map.def.objectives.find((o) => o.id === id)!;
  ctx.s.objective = { id, progress, total: def.total };
  ctx.events.push({ type: 'objective', id, progress, total: def.total });
}

// ====================================================================== phases

function checkEnd(ctx: Ctx): void {
  const { s } = ctx;
  if (s.phase === 'victory' || s.phase === 'defeat') return;
  if (heroes(s).every((h) => h.downed)) {
    s.phase = 'defeat';
    pushLog(ctx, 'allFallen', {}, 'danger');
    ctx.events.push({ type: 'gameOver', result: 'defeat' });
  }
}

function afterHeroAction(ctx: Ctx): void {
  const { s } = ctx;
  checkEnd(ctx);
  if (s.phase !== 'heroes') return;
  const pending = heroes(s).filter((h) => !h.downed && !h.activated);
  if (pending.length === 0) runEnemyAndEnvironment(ctx);
}

export function runEnemyAndEnvironment(ctx: Ctx): void {
  const { s, map } = ctx;
  s.activeHeroId = null;
  s.phase = 'enemies';
  s.aiTrace = [];
  ctx.events.push({ type: 'phase', phase: 'enemies', round: s.round });

  // telegraphed attacks resolve first so heroes had a full hero phase to dodge
  for (const t of [...s.telegraphs]) {
    if (t.resolveRound > s.round) continue;
    const src = s.units[t.sourceId];
    s.telegraphs = s.telegraphs.filter((x) => x.id !== t.id);
    ctx.events.push({ type: 'telegraphResolved', telegraphId: t.id });
    if (!src || src.dead) continue;
    const a = abilityDef(t.abilityId ?? 'ash_eruption');
    const victims = heroes(s).filter((h) => !h.downed && t.cells.some((c) => c.x === h.x && c.y === h.y));
    if (!victims.length) pushLog(ctx, 'eruptsEmpty', { ability: A(a.id) }, 'info');
    // the ability's own `applies` (burning, frozen…) lands through resolveAttack
    for (const v of victims) resolveAttack(ctx, src, v, a, { ignoreCover: true });
    checkEnd(ctx);
    if (s.phase !== 'enemies') return;
  }

  const order = enemies(s).filter((e) => !e.dead && e.awake);
  for (const e of order) {
    if (e.dead) continue;
    if (hasStatus(e, 'stunned')) { pushLog(ctx, 'enemyStunned', { unit: U(e) }, 'info'); continue; }
    const actions = isBoss(e) && s.flags['bossEnraged'] ? 2 : 1;
    for (let i = 0; i < actions; i++) {
      runEnemyTurn(ctx, e);
      checkEnd(ctx);
      if (s.phase !== 'enemies') return;
    }
  }

  // environment phase
  s.phase = 'environment';
  ctx.events.push({ type: 'phase', phase: 'environment', round: s.round });
  for (const u of Object.values(s.units)) {
    if (u.dead || u.downed) continue;
    for (const st of ['burning', 'poisoned'] as StatusId[]) {
      if (!hasStatus(u, st) || u.dead || u.downed) continue;
      pushLog(ctx, 'statusDamage', { unit: U(u), status: ref.status(st) }, 'combat');
      dealDamage(ctx, u, 1, st, true);
      if (isBoss(u) && u.dead) { bossDefeated(ctx, u); return; }
    }
  }
  checkEnd(ctx);
  if (s.phase !== 'environment') return;
  const boss = enemies(s).find((e) => isBoss(e) && !e.dead && e.awake);
  if (boss && s.round % 3 === 0) summon(ctx, boss, 1);

  // round resolution
  for (const u of Object.values(s.units)) {
    for (const st of [...u.statuses]) {
      st.rounds--;
      if (st.rounds <= 0) removeStatus(ctx, u, st.id);
    }
    for (const k of Object.keys(u.cooldowns)) u.cooldowns[k] = Math.max(0, u.cooldowns[k] - 1);
    if (u.side === 'hero') {
      u.activated = false;
      u.heroicUsed = false;
      u.ap = HEROES[u.defId].ap;
      u.move = 0;
      u.usedThisActivation = [];
    }
  }
  s.round++;
  s.phase = 'heroes';
  ctx.events.push({ type: 'phase', phase: 'heroes', round: s.round });
  for (const h of heroes(s)) {
    if (!h.downed && hasStatus(h, 'stunned')) {
      h.activated = true;
      pushLog(ctx, 'heroStunned', { unit: U(h) }, 'danger');
    }
  }
  pushLog(ctx, 'roundHeader', { n: s.round }, 'system');
  if (heroes(s).every((h) => h.downed || h.activated)) runEnemyAndEnvironment(ctx);
}

// ====================================================================== debug

function debugCommand(ctx: Ctx, playerId: string, op: string): void {
  const { s } = ctx;
  switch (op) {
    case 'revealAll':
      for (const a of ctx.map.def.areas) revealArea(ctx, a.id);
      break;
    case 'killEnemies':
      for (const e of enemies(s)) if (!e.dead && !isBoss(e) && e.awake) { e.hp = 0; onZeroHp(ctx, e); ctx.events.push({ type: 'damage', targetId: e.id, amount: 99, hpAfter: 0, source: 'debug', killed: true, downed: false }); }
      break;
    case 'healParty':
      for (const h of heroes(s)) { h.downed = false; h.hp = maxHpOf(h); ctx.events.push({ type: 'heal', sourceId: h.id, targetId: h.id, amount: 99, hpAfter: h.hp }); }
      break;
    case 'bossLow': {
      const boss = enemies(s).find((e) => isBoss(e));
      if (boss) { boss.hp = 1; s.flags['bossDefensive'] = true; s.flags['bossEnraged'] = true; }
      break;
    }
    case 'skipToBoss': {
      for (const o of Object.values(s.objects)) if (o.kind === 'door' || o.kind === 'gate' || o.kind === 'seal') { o.state = o.kind === 'seal' ? 'active' : 'open'; ctx.events.push({ type: 'object', objectId: o.id, state: o.state }); }
      for (const a of ctx.map.def.areas) revealArea(ctx, a.id);
      for (const e of enemies(s)) if (!e.dead && !isBoss(e)) { e.dead = true; e.hp = 0; }
      const boss = enemies(s).find((e) => isBoss(e) && !e.dead);
      if (boss) {
        // free cells three steps from the boss, inside its area
        const spots: Cell[] = [];
        for (const a of ctx.map.def.areas.filter((x) => x.id === ctx.map.def.bossArea)) {
          for (let y = a.rect.y0; y <= a.rect.y1; y++) for (let x = a.rect.x0; x <= a.rect.x1; x++) {
            if (chebyshev({ x, y }, boss) === 3 && isWalkable(s, ctx.map, x, y) && !unitAt(s, x, y)) spots.push({ x, y });
          }
        }
        heroes(s).forEach((h, i) => { const c = spots[i]; if (!c) return; h.x = c.x; h.y = c.y; ctx.events.push({ type: 'moved', unitId: h.id, path: [c], mode: 'teleport' }); });
      }
      setObjective(ctx, 'boss', 0);
      break;
    }
    case 'downParty':
      for (const h of heroes(s)) { h.hp = 0; onZeroHp(ctx, h); }
      checkEnd(ctx);
      break;
    case 'autoplay':
      // implemented in bot.ts to avoid a circular import; the room calls it directly
      fail('autoplayServer');
  }
  void playerId;
  pushLog(ctx, 'debugOp', { op }, 'system');
}
