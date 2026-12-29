import type {
  EquipSlot, AttackBreakdown, Cell, CommandResult, DiceProfileId, DieRoll, DieType, GameCommand, GameEvent, GameState, HeroProgress, HeroStats, LogEntry, MapObject,
  Phase, Reroll, SpawnFrom, StatusEffect, StatusId, Target, Unit, FissureAttribute,
} from './types';
import { ABILITIES, ability as abilityDef, weaponCard, type AbilityDef } from './content/abilities';
import { HEROES, HERO_IDS, ROSTER, UNIT_DEFS, type Capacity, type HeroId } from './content/units';
import { BARREL_LOOT, ITEMS, restoreClassGear, startingLoadout, wear, wearBlock } from './content/items';
import { GameMap, LEVEL_HEIGHT, ORTHOGONAL, type MapDef, cellsOf, chebyshev, distance, getMap, hasCover, isWalkable, kindAt, levelGap, meleeReaches, objectAt, standable, terrainNow, type Spot } from './map';
import { computeReach, findPathAStar, hasLineOfSight, linkBetween, pathFromReach, pathToExit, reachKey, rockBetween } from './pathfinding';
import { DICE_PROFILES, TEST_DICE, type EmberPrices, countSymbols, isAttackDie, profileIdOf, rollDice, spendEmbers, stretch } from './dice';
import type { Attribute, MonsterTier } from './content/units';
import { randomInt } from './rng';
import {
  NEGATIVE_STATUSES, TIMED_STATUSES, abilityRange, attackDiceOf, attributeOf, defenseDiceOf, fatigueCostOf, hasStatus, healBonusOf,
  abilitiesOf, groupSize, isBoss, maxHpOf, movementOf, staminaOf, unitDef,
  hasTrait, tierOf, actionCostOf, castAs, resists, weaponSkillOf,
} from './stats';
import { runEnemyTurn } from './ai';
import { considerRelic, planArsenal, silence } from './arsenal';
import { consumed, fieldMoment, gearEmbers, gearReroll, gearStand, gearStruck, handUse, moment, useGear, type UseTarget } from './gear';
import { drawPool, poolOf } from './loot';
import { boardEvents, breakThrough, pullSiegeLever, rescueWounded, runSpawners, setupSiege, siegeFelled } from './siege';
import { drawOmen, omenAfterHeroMove, omenAgainstHeroHit, omenAtActivation, omenAtHeroTurn, omenAtInteract, omenAttackDice, omenMonsterMissed, omensAtHollowStart, setupHollow } from './omens';
import { ref, renderMsg, type Msg, type MsgKey } from './i18n';
import {
  afterCard, afterEnemyAttack, afterHeroAttack, afterSweep, areaSeen, beforeDefence, bonusOf, cannotShield, castSpec, clearSpec, enemyFell, enemyTurn, foeShoved, handled,
  heroFell, heroHurt, heroMoved, hold, laughed, linkedBy, migrateKits, rangeBonusOf, shieldEnded, snareAt, specRoundEnd, specTurnEnd, specTurnStart, spendBonus,
  springSnare, standsFirm, throughBond, unmet, validateSpecTarget, type Bonus,
} from './specialization';
import { afterBlow, afterHarm, afterSteps, beastEmber, beastEnd, beastRound, beastStart, burntPlan, edgeOf, fadeMarks, heldFast, pullCounterweight, reread, snares, soften, startingMove } from './beasts';
import { BEASTS } from './content/beasts';
import { CHAPTERS, FORMER_CAST, castFor, nameFor } from './content/chapters';
import { bySize, gather, muster } from './muster';
import { raiseBlood, riteOf, shareOf, takeShare } from './rite';
import { adrift, carryLoad, crack, dropQuestItems, encounterOf, entryCell, fire, openCache, questItems, runPending, setupEncounter, shore, wakeProps } from './encounter';
import { cargoCount, cargoOf, letGo, liftLoad, workCargo } from './cargo';
import { blazeStep, callHelp, douse, fillBucket, jogBucket } from './blaze';
import { aimFrom, leaves, reserveStep } from './bulwark';
import { dismissLevy, levyOffer, levyWaits, levyYields, orderLevy, rally } from './levy';
import { keeperHurt, keeperTurn, tickGauges } from './gauge';
import { hasSunk, landFallen, onBrink, plunge, sinkBehind, sinkingOf } from './sinking';
import { revealToken, takeToken, tokenAtHand, tradeTokens, walked } from './tokens';
import { comeRound, shrugsOff, swoon, undyingOf } from './undying';
import { blinks, slips } from './gifts';

export interface Ctx {
  s: GameState;
  map: GameMap;
  events: GameEvent[];
  debug: boolean;
  /** A reaction is being resolved: no other one answers to it. */
  answering?: boolean;
  /** An item or a relic is doing its thing: no other one answers to it (gear.ts). */
  gearing?: boolean;
  /** One roll against several figures: gear effects its attacker has already had from it. */
  swept?: Set<string>;
  /** ✦ of the attack in hand that gear has spent. */
  gearEmbers?: number;
  /** Whoever was no longer there when this action's blow came down (gifts.ts): the rest of it is lost too. */
  slipped?: string;
}

export class RuleError extends Error {
  constructor(readonly msg: Msg) { super(renderMsg('es', msg)); }
}
export const fail = (key: MsgKey, args?: Msg['args']): never => { throw new RuleError({ key, args }); };
/** Content references for messages: each client names them in its own language. */
const U = (u: Unit) => ref.unit(u);
const A = (id: string) => ref.ability(id);
const I = (id: string) => ref.item(id);
/** A cell on a surface; `z` is left out on the ground, as saves always had it. */
const at = (x: number, y: number, z = 0): Cell => (z ? { x, y, z } : { x, y });
/** Cells between two figures, height included where the map counts it (rules.verticalRange). */
const far = (s: GameState, a: Spot, b: Spot) => distance(getMap(s.mapId), a, b);

// ====================================================================== setup

export interface NewGameOptions {
  seed: number;
  owners: Record<string, string>;
  mapId?: string;
  /** Campaign: the chapter (`book/place`), for the names it gives the monsters (content/chapters.ts). */
  chapter?: string;
  /** Book missions and epic games: heroes enter with the class, cards and gear stored here. */
  party?: Record<string, HeroProgress>;
  /** Heroes in the party; default all four. Monster groups are sized by this count (§15). */
  heroes?: readonly HeroId[];
  /** Campaign: omens the Hollow bought, shuffled into its deck (§16). */
  omens?: readonly string[];
  /** Campaign: relics of the Hollow; it chooses which ones to bring and who bears them (arsenal.ts, REGLAMENTO §20.5). */
  relics?: readonly string[];
  /** Campaign: missions the party has just lost in a row, and what is left in the chest pools of the act. */
  mercy?: number;
  /** Class gear each hero of the campaign has sold: it does not come back. */
  sold?: Record<string, string[]>;
  bags?: GameState['bags'];
  /** Campaign: Act II puts every monster on its second values (REGLAMENTO §20.6). */
  act?: 1 | 2;
  /** 'camp' opens the dungeon with the level-up choice; default 'heroes'. */
  phase?: Phase;
  /** Dice rules; default those of the campaign. Anything else is for development (docs/dados). */
  dice?: DiceProfileId;
}

export function createGame(opts: NewGameOptions): GameState {
  const map = getMap(opts.mapId ?? 'crypt_of_ashes');
  const s: GameState = {
    revision: 0, mapId: map.def.id, seed: opts.seed, rngState: opts.seed | 0, round: 1, phase: opts.phase ?? 'heroes',
    activeHeroId: null, units: {}, objects: {}, revealedAreas: [], owners: { ...opts.owners },
    objective: { id: map.def.objectives[0].id, progress: 0, total: map.def.objectives[0].total },
    flags: {}, telegraphs: [], stats: {}, enemiesKilled: 0, log: [], aiTrace: [], kits: 2,
  };
  if (opts.dice && opts.dice !== 'ashes-1') s.dice = opts.dice;
  if (opts.chapter && CHAPTERS[opts.chapter]) s.chapter = opts.chapter;
  if (map.def.clock) s.clock = { progress: 0, limit: map.def.clock.limit };
  s.hollow = setupHollow(s, (opts.heroes ?? HERO_IDS).length, opts.omens);
  const party = opts.heroes ?? HERO_IDS;
  party.forEach((id, i) => {
    const sp = map.def.heroSpawns[i];
    const u = makeUnit(id, id, sp.x, sp.y);
    if (sp.z) u.z = sp.z;
    const p = opts.party?.[id];
    if (p) {
      u.level = p.level;
      u.upgrades = [...p.upgrades];
      if (p.cls) { u.cls = p.cls; u.skills = [...(p.skills ?? [])]; }
      u.equipment = { ...p.equipment };
      u.inventory = [...p.inventory];
      u.maxHp = u.hp = maxHpOf(u);
    } else Object.assign(u,startingLoadout(id));
    s.units[id] = u;
    s.stats[id] = { damageDealt: 0, damageBlocked: 0, healing: 0, kills: 0, loot: 0 };
  });
  if (opts.party) restoreClassGear(s, opts.sold);
  if (opts.act === 2) s.act = 2;
  if (opts.relics?.length) s.relics = [...opts.relics];
  if (opts.mercy) s.mercy = opts.mercy;
  if (opts.bags && Object.keys(opts.bags).length) s.bags = structuredClone(opts.bags);
  populate(s, map);
  const ctx: Ctx = { s, map, events: [], debug: false };
  revealArea(ctx, map.def.startArea);
  pushLog(ctx, 'mapIntro', { text: ref.intro(map.def.id, s.chapter) }, 'system');
  fire(ctx, { type: 'start' });
  turnOrder(s);
  s.revision = 1;
  return s;
}

/** What was done before a mission and shows on its board (`Place.odds`). */
export interface Odds {
  /** More rounds on the clock. */
  rounds?: number;
  /** Flags the map or these rules read: `stair`, `relief`, `bell` (its guards look away in rounds 4, 8 and 12)… */
  flags?: Record<string, number>;
  /** Monster that strikes no one until attacked. */
  still?: string;
  /** Monsters that do not come. */
  without?: string[];
  /** Area already seen from outside. */
  scouted?: string;
  /** Told in the chronicle of the board as it opens. */
  note?: MsgKey;
}

export function applyOdds(s: GameState, o: Odds): void {
  const map = getMap(s.mapId);
  Object.assign(s.flags, o.flags);
  if (s.clock) s.clock.limit += o.rounds ?? 0;
  if (o.still && s.units[o.still]) s.units[o.still]!.still = true;
  for (const id of o.without ?? []) delete s.units[id];
  if (o.scouted && !s.revealedAreas.includes(o.scouted)) { s.revealedAreas.push(o.scouted); (s.scouted ??= []).push(o.scouted); }
  if (o.note) pushLog({ s, map, events: [], debug: false }, o.note, {}, 'system');
  delete s.order;
  turnOrder(s);
}

/**
 * Puts a map's monsters, mission figures and objects on the board. Monster groups (§15): each type keeps as many
 * figures as the party size allows; the deepest ones lead as captains. Last, the Hollow hands out its relics.
 */
function populate(s: GameState, map: GameMap): void {
  delete s.order;
  const party = heroes(s).length;
  const kept = new Map<string, number[]>();
  // the Ember's old custodian comes only with the Hollow holding it (MISIONES FIN-A)
  const small = (e: MapDef['enemies'][number]) => (e.party ?? 0) > party; // the extra figures of a bigger party (encounters)
  const absent = map.def.mission?.custodian && !s.relics?.includes('first_ember') ? map.def.mission.custodian : undefined;
  const foes = map.def.enemies.map((e) => ({ ...e, defId: castFor(s, e.defId) }));
  foes.forEach((e, i) => e.defId !== absent && !small(e) && kept.set(e.defId, [...(kept.get(e.defId) ?? []), i]));
  const large: Unit[] = [];
  for (const [defId, idx] of kept) {
    const { commons, captains } = groupSize(defId, party);
    const take = idx.slice(0, commons + captains);
    const lead = Math.min(captains, take.length);
    take.forEach((i, k) => {
      const e = foes[i]!;
      const id = `e${i + 1}_${e.defId}`;
      const u = makeUnit(id, e.defId, e.x, e.y, nameFor(s, map.def, e.defId));
      if (e.z) u.z = e.z;
      if (e.role) u.role = e.role;
      if (k >= take.length - lead) u.captain = true;
      const d = UNIT_DEFS[e.defId]!;
      if (d.hpPerHero) u.bonusHp = d.hpPerHero * party;
      if (e.extraHp) u.bonusHp = e.extraHp[party - 2] ?? e.extraHp[0];
      if (e.defId === map.def.mission?.relief?.tough) u.bonusHp = 2;
      if (s.act === 2 && d.side === 'enemy') u.act = 2;
      if (d.grows) u.bonusHp = Math.ceil(maxHpOf(u) * .25 * Math.max(0, party - 2));
      u.maxHp = u.hp = maxHpOf(u);
      s.units[id] = u;
      if (d.large || d.size) large.push(u);
    });
  }
  for (const u of large) u.tail = tailFor(s, map, u, u) ?? undefined;
  const call = map.def.muster;
  if (call) {
    const free = (c: Cell) => map.inBounds(c.x, c.y) && isWalkable(s, map, c.x, c.y) && !unitAt(s, c.x, c.y) && !map.isExit(c.x, c.y) && !['pit', 'lava'].includes(kindAt(s, map, c.x, c.y));
    muster(s, { heroes: party, act: s.act === 2 ? 2 : 1, biome: call.biome }).sort(bySize).forEach((r, i) => {
      const u = makeUnit(`m${i + 1}_${r.defId}`, r.defId, 0, 0, nameFor(s, map.def, r.defId)), big = !!UNIT_DEFS[r.defId]!.large;
      const at = gather(call.at, call.radius ?? 4, free).find((c) => !big || tailFor(s, map, u, c));
      if (!at) return; // no room for its body here: the fight goes on without it
      Object.assign(u, { x: at.x, y: at.y, ...(big && { tail: tailFor(s, map, u, at)! }), ...(r.captain && { captain: true }), ...(s.act === 2 && { act: 2 }) });
      u.maxHp = u.hp = maxHpOf(u);
      s.units[u.id] = u;
    });
  }
  const cru = map.def.mission?.crucible;
  if (cru) for (const u of Object.values(s.units)) if (u.defId === cru.defId) u.tail = { x: 1, y: 1 }; // 2×2 block
  const hearts = map.def.mission?.hearts;
  if (hearts) for (const u of Object.values(s.units)) if (u.defId === hearts.herald) Object.assign(u, { tail: { x: 1, y: 1 }, rooted: true }); // grown into the tree
  mawGuard(s, map);
  const esc = map.def.mission?.escort;
  if (esc) {
    const cart = makeUnit(`npc_${esc.defId}`, esc.defId, esc.x, esc.y);
    cart.tail = { x: -1, y: 0 }; // offset of the rear cell
    s.units[cart.id] = cart;
  }
  for (const o of map.initialObjects()) if (!map.def.objects?.some((p) => (p.minHeroes ?? 0) > party && p.x === o.x && p.y === o.y && (p.z ?? 0) === (o.z ?? 0))) s.objects[o.id] = o;
  setupEncounter(s, map);
  const rifts = map.def.mission?.fissures;
  if (rifts) {
    // each rift is closed by a different attribute, dealt in secret (MISIONES INT-B)
    const deck: FissureAttribute[] = ['strength', 'knowledge', 'instinct'];
    for (const f of rifts) {
      const attribute = deck.splice(randomInt(s, deck.length), 1)[0];
      const id = `fissure_${f.x}_${f.y}`;
      s.objects[id] = { id, kind: 'fissure', x: f.x, y: f.y, state: 'active', attribute, ruledOut: [], spawns: f.defId };
    }
  }
  const ember = map.def.mission?.ember;
  // the heroes kept the First Ember: one of them brings it down to the altar (MISIONES FIN-A)
  const keeper = map.def.mission?.altar ? heroes(s).find((h) => h.inventory.includes('first_ember') || Object.values(h.equipment).includes('first_ember')) : undefined;
  if (keeper) keeper.inventory.push(EMBER);
  else if (ember) s.objects[EMBER_OBJECT] = { id: EMBER_OBJECT, kind: 'ember', x: ember.x, y: ember.y, state: 'present' };
  const guide = map.def.mission?.guide;
  if (guide) s.units[`npc_${guide.defId}`] = makeUnit(`npc_${guide.defId}`, guide.defId, guide.x, guide.y);
  const plan = map.def.mission?.plan;
  if (plan) {
    const c = plan.chests[randomInt(s, plan.chests.length)]!;
    const o = Object.values(s.objects).find((x) => x.x === c.x && x.y === c.y);
    if (o) o.plan = true;
  }
  const mirrors = map.def.mission?.mirrors;
  if (mirrors) {
    const all = Object.values(s.units).filter((u) => u.defId === mirrors.defId);
    if (all.length) all[randomInt(s, all.length)]!.trueMirror = true;
  }
  const prisoners = map.def.mission?.prisoners;
  if (prisoners) prisoners.cells.forEach((c, i) => {
    s.units[`npc_${prisoners.defId}_${i}`] = makeUnit(`npc_${prisoners.defId}_${i}`, prisoners.defId, c.x, c.y);
    s.objects[`shackle_${i}`] = { id: `shackle_${i}`, kind: 'shackle', x: c.x, y: c.y, state: 'locked' };
  });
  const relief = map.def.mission?.relief;
  if (relief) {
    s.objective.total = enemies(s).filter((u) => u.defId === relief.tough).length;
    relief.wounded.slice(0, party).forEach((c, i) => (s.objects[`wounded_${i}`] = { id: `wounded_${i}`, kind: 'wounded', x: c.x, y: c.y, state: 'waiting' }));
    relief.search.slice(0, party).forEach((c, i) => (s.objects[`search_${i}`] = { id: `search_${i}`, kind: 'chest', x: c.x, y: c.y, state: 'closed', loot: [...c.loot] }));
    const lead = heroes(s)[0];
    if (lead && !heroes(s).some((h) => h.inventory.includes('ward_token'))) lead.inventory.push('ward_token');
    s.revealedAreas = map.def.areas.map((a) => a.id); // an ambush in the open: nothing is hidden and everyone acts
    for (const u of enemies(s)) u.awake = true;
  }
  setupSiege(s, map);
  const ward = map.def.mission?.ward;
  if (ward) s.units[`npc_${ward.defId}`] = makeUnit(`npc_${ward.defId}`, ward.defId, ward.x, ward.y);
  const oil = map.def.mission?.oil;
  if (oil) {
    oil.cells.forEach((c, i) => (s.objects[`oil_${i}`] = { id: `oil_${i}`, kind: 'oil', x: c.x, y: c.y, state: 'loose' }));
    s.objects['lantern'] = { id: 'lantern', kind: 'lantern', x: oil.lantern.x, y: oil.lantern.y, state: 'lit' };
  }
  const charges = map.def.mission?.charges;
  if (charges) {
    charges.loose.forEach((c, i) => (s.objects[`charge_${i}`] = { id: `charge_${i}`, kind: 'charge', x: c.x, y: c.y, state: 'loose' }));
    charges.sockets.forEach((c, i) => (s.objects[`socket_${i}`] = { id: `socket_${i}`, kind: 'charge', x: c.x, y: c.y, state: 'empty' }));
  }
  planArsenal(s);
}

// LAS MINAS DEL LINGOTE (MISIONES II-1a): the Vein Map, the cave-ins, Tavia and the powder charges
export const PLAN = 'vein_map';
export const CHARGE = 'powder_charge';

/** Before the Hollow's turn: the guide walks up to the nearest standing hero, then reads one plan chest within 3 cells. */
function guideStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const g = map.def.mission?.guide;
  const tavia = g && npcs(s).find((u) => u.defId === g.defId && !u.dead);
  if (!tavia) return;
  const near = heroes(s).filter((h) => !h.downed).sort((a, b) => chebyshev(a, tavia) - chebyshev(b, tavia))[0];
  if (near && chebyshev(near, tavia) > 1) {
    const path = findPathAStar(s, map, tavia, near, true);
    if (path && path.length > 1) walkPath(ctx, tavia, path.slice(0, unitDef(tavia).movement + 1), 'walk');
  }
  if (tavia.dead) return;
  const chest = Object.values(s.objects).filter((o) => o.kind === 'chest' && o.state !== 'open' && !o.known && map.def.mission?.plan?.chests.some((c) => c.x === o.x && c.y === o.y) && chebyshev(o, tavia) <= 3)
    .sort((a, b) => chebyshev(a, tavia) - chebyshev(b, tavia))[0];
  if (!chest) return;
  chest.known = true;
  ctx.events.push({ type: 'object', objectId: chest.id, state: chest.state });
  pushLog(ctx, chest.plan ? 'veinFound' : 'veinEmpty', { unit: U(tavia) }, 'info');
}

/** End of the Hollow's turn: the gallery caves in on the free cell that lengthens the heroes' way the most, never sealing it. */
function caveIn(ctx: Ctx): void {
  const { s, map } = ctx;
  const plan = map.def.mission?.plan;
  if (!plan) return;
  const standing = heroes(s).filter((h) => !h.downed);
  const carrier = standing.find((h) => h.inventory.includes(PLAN));
  const exits: Cell[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.isExit(x, y)) exits.push({ x, y });
  const chests = Object.values(s.objects).filter((o) => o.kind === 'chest' && o.state !== 'open' && !(o.known && !o.plan) && plan.chests.some((c) => c.x === o.x && c.y === o.y));
  const goals: Cell[] = carrier ? exits : chests;
  const runner = carrier ?? standing.sort((a, b) => Math.min(...goals.map((g) => chebyshev(a, g))) - Math.min(...goals.map((g) => chebyshev(b, g))))[0];
  if (!runner || !goals.length) return;
  const way = () => goals.map((g) => findPathAStar(s, map, runner, g, !carrier)).filter((p): p is Cell[] => !!p).sort((a, b) => a.length - b.length)[0];
  const base = way();
  if (!base) return;
  let best: { c: Cell; len: number } | undefined;
  for (const c of base.slice(1, -1)) {
    if (!'.='.includes(map.char(c.x, c.y)) || unitAt(s, c.x, c.y) || objectAt(s, c.x, c.y)) continue;
    const id = `bramble_${c.x}_${c.y}`;
    s.objects[id] = { id, kind: 'bramble', x: c.x, y: c.y, state: 'fallen' };
    const len = way()?.length;
    delete s.objects[id];
    if (len && (!best || len > best.len)) best = { c, len };
  }
  if (!best) return;
  const id = `bramble_${best.c.x}_${best.c.y}`;
  s.objects[id] = { id, kind: 'bramble', x: best.c.x, y: best.c.y, state: 'fallen' };
  ctx.events.push({ type: 'object', objectId: id, state: 'fallen' });
  pushLog(ctx, 'caveIn', {}, 'danger');
}

// LA PROCESIÓN DE LOS HUECOS (MISIONES II-2b): the Palanquin and the prisoners
/** End of the Hollow's turn: the Palanquin rolls along the road towards the exit while a monster walks beside it. */
function palanquinStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const pal = map.def.mission?.palanquin;
  const p = pal && enemies(s).find((u) => u.defId === pal.defId && !u.dead);
  if (!p || !enemies(s).some((e) => !e.dead && e !== p && chebyshev(e, p) <= 1)) return;
  const exits: Cell[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.isExit(x, y)) exits.push({ x, y });
  const toExit = (c: Cell) => Math.min(...exits.map((z) => chebyshev(c, z)));
  for (let i = 0; i < pal.steps; i++) {
    const ahead = ORTHOGONAL.map((d) => ({ x: p.x + d.x, y: p.y + d.y }))
      .find((c) => map.inBounds(c.x, c.y) && '=Z'.includes(map.char(c.x, c.y)) && toExit(c) < toExit(p));
    if (!ahead) return;
    const blocker = unitAt(s, ahead.x, ahead.y);
    if (blocker?.side === 'hero') shoveAside(ctx, blocker, ahead, p);
    if (unitAt(s, ahead.x, ahead.y)) return;
    const from = { x: p.x, y: p.y };
    p.x = ahead.x; p.y = ahead.y;
    ctx.events.push({ type: 'moved', unitId: p.id, path: [from, ahead], mode: 'walk' });
    if (i === 0) pushLog(ctx, 'palanquinRolls', {}, 'danger');
    if (map.isExit(p.x, p.y)) {
      p.dead = true; p.escaped = true;
      s.flags['palanquinOut'] = true;
      hollowWins(ctx, 'palanquinEscapes');
      return;
    }
  }
}

/** A hero standing in the way of a figure that rolls along the road steps off it. */
function shoveAside(ctx: Ctx, blocker: Unit, at: Cell, by: Unit): void {
  const { s, map } = ctx;
  const aside = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: at.x + dx, y: at.y + dy })))
    .find((c) => isWalkable(s, map, c.x, c.y) && !'=Z'.includes(map.char(c.x, c.y)) && !unitAt(s, c.x, c.y));
  if (!aside) return;
  ctx.events.push({ type: 'moved', unitId: blocker.id, path: [{ x: blocker.x, y: blocker.y }, aside], mode: 'knockback' });
  blocker.x = aside.x; blocker.y = aside.y;
  pushLog(ctx, 'escortShoves', { unit: U(by), hero: U(blocker) }, 'info');
}

/** An escorted prisoner keeps by their hero (as the pilgrims of I-2): after each move they step next to them, onto a
 *  free exit there if there is one, and so get out. */
function escortFollows(ctx: Ctx, hero: Unit): void {
  const { s, map } = ctx;
  const pr = map.def.mission?.prisoners;
  if (!pr || hero.downed) return;
  for (const u of npcs(s).filter((x) => x.defId === pr.defId && !x.dead && x.follows === hero.id)) {
    const around = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: hero.x + dx, y: hero.y + dy })))
      .filter((c) => (c.x !== hero.x || c.y !== hero.y) && isWalkable(s, map, c.x, c.y) && kindAt(s, map, c.x, c.y) !== 'pit' && !unitAt(s, c.x, c.y));
    const exit = around.find((c) => map.isExit(c.x, c.y));
    if (!exit && chebyshev(u, hero) <= 1) continue;
    const to = exit ?? around.sort((a, b) => chebyshev(a, u) - chebyshev(b, u))[0];
    if (!to) continue;
    ctx.events.push({ type: 'moved', unitId: u.id, path: [{ x: u.x, y: u.y }, to], mode: 'walk' });
    u.x = to.x; u.y = to.y;
    if (exit && rescue(ctx, u)) return;
  }
}

/** A prisoner on an exit is out (MISIONES II-2b); true once enough are out to win. */
function rescue(ctx: Ctx, u: Unit): boolean {
  const { s, map } = ctx;
  const pr = map.def.mission!.prisoners!;
  if (!map.isExit(u.x, u.y)) return false;
  u.dead = true; u.escaped = true;
  const n = (Number(s.flags['rescued']) || 0) + 1;
  s.flags['rescued'] = n;
  setObjective(ctx, 'rescue', n);
  pushLog(ctx, 'prisonerRescued', { unit: U(u), n, total: pr.needed }, 'system');
  if (n < pr.needed) return false;
  heroesWin(ctx);
  return true;
}

/** Before the Hollow's turn: each freed prisoner walks out through an exit in reach, or else after the hero who freed them. */
function prisonerStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const pr = map.def.mission?.prisoners;
  if (!pr) return;
  for (const u of npcs(s).filter((x) => x.defId === pr.defId && !x.dead && x.follows)) {
    const reach = unitDef(u).movement + 1;
    const out = pathToExit(s, map, u);
    if (out && out.length <= reach) {
      walkPath(ctx, u, out, 'walk');
      if (!u.dead && rescue(ctx, u)) return;
      continue;
    }
    const lead = s.units[u.follows!];
    if (!lead || lead.downed || chebyshev(lead, u) <= 1) continue;
    const path = findPathAStar(s, map, u, lead, true);
    if (path && path.length > 1) walkPath(ctx, u, path.slice(0, reach), 'walk');
  }
}

// EL SCRIPTORIUM SUMERGIDO (MISIONES II-2a): the Tomes, the sluices and the mirrors
/** End of the Hollow's turn: a drained wing floods back unless a crimson die shows ♥. */
function refluxStep(ctx: Ctx): void {
  const { s, map } = ctx;
  if (!map.def.mission?.sluice || !s.flags['drained']) return;
  if (countSymbols(rollDice(s, ['crimson'])).damage > 0) return;
  setSluice(ctx, false);
  pushLog(ctx, 'sluiceRefloods', {}, 'danger');
}

/** Every lever of the sluice shows the wing's state. */
export function setSluice(ctx: Ctx, drained: boolean, byId?: string): void {
  ctx.s.flags['drained'] = drained;
  for (const o of Object.values(ctx.s.objects)) {
    if (o.kind !== 'lever') continue;
    o.state = drained ? 'pulled' : 'idle';
    ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId });
  }
}

/** While the true mirror stands, Seradyn's Echo is only a reflection. */
export function echoShielded(s: GameState, map: GameMap, u: Unit): boolean {
  const m = map.def.mission?.mirrors;
  if (m && u.defId === m.herald) return Object.values(s.units).some((x) => x.trueMirror && !x.dead);
  const h = map.def.mission?.hearts; // Morvane in the heart of sap (MISIONES II-3b)
  return !!h && u.defId === h.herald && Object.values(s.units).some((x) => x.defId === h.defId && !x.dead);
}

/** End of the round with the charges set: the countdown goes on; on the blast round, everyone out of the cavern wins, anyone inside loses. */
function blastStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const ch = map.def.mission?.charges;
  const at = Number(s.flags['blast']) || 0;
  if (!ch || !at) return;
  // the round the fuses are lit does not count: three whole rounds follow it
  if (s.round < at) { pushLog(ctx, 'blastCountdown', { n: at - s.round }, 'danger'); return; }
  const r = ch.safe;
  // a vanished hero is where its token lies
  const inside = heroes(s).map((h) => h.hidden ?? h).filter((h) => h.x < r.x0 || h.x > r.x1 || h.y < r.y0 || h.y > r.y1);
  pushLog(ctx, inside.length ? 'blastCaught' : 'blastClear', {}, inside.length ? 'danger' : 'system');
  if (inside.length) hollowWins(ctx, 'blastLost'); else { setObjective(ctx, 'charges', ch.sockets.length); heroesWin(ctx); }
}

// THE EMBER (MISIONES INT-A): an item while carried, an object while on the floor
export const EMBER = 'vault_ember';
const EMBER_OBJECT = 'ember';
export const carriesEmber = (u: Unit) => u.inventory.includes(EMBER);

/** `u` takes the Ember from the floor (the board drops its prop with the object). */
export function takeEmber(ctx: Ctx, u: Unit): void {
  delete ctx.s.objects[EMBER_OBJECT];
  u.inventory.push(EMBER);
  ctx.events.push({ type: 'object', objectId: EMBER_OBJECT, state: 'taken', byId: u.id });
  pushLog(ctx, 'emberTaken', { unit: U(u) }, u.side === 'hero' ? 'loot' : 'danger');
}

/** A carrier knocked down or felled lets the Ember fall where it stood. */
function dropEmber(ctx: Ctx, u: Unit): void {
  if (!carriesEmber(u)) return;
  u.inventory.splice(u.inventory.indexOf(EMBER), 1);
  ctx.s.objects[EMBER_OBJECT] = { id: EMBER_OBJECT, kind: 'ember', x: u.x, y: u.y, state: 'present' };
  ctx.events.push({ type: 'object', objectId: EMBER_OBJECT, state: 'present' });
  pushLog(ctx, 'emberDropped', { unit: U(u) }, 'danger');
}

/** After a move: next to the Ember on the floor a hero or the thief takes it; its carrier on an exit leaves with it. */
function emberAfterMove(ctx: Ctx, u: Unit): void {
  const quest = ctx.map.def.mission?.ember;
  if (!quest || u.dead || u.downed) return;
  const orb = ctx.s.objects[EMBER_OBJECT];
  if (orb && chebyshev(u, orb) <= 1 && (u.side === 'hero' || u.defId === castFor(ctx.s, quest.thief))) takeEmber(ctx, u);
  if (!carriesEmber(u)) return;
  if (ctx.map.def.mission?.altar) {
    // laid on the altar it stays there; what is left is to hold the altar (MISIONES FIN-A)
    if (u.side !== 'hero' || ctx.map.terrainAt(u.x, u.y).kind !== 'rune') return;
    u.inventory.splice(u.inventory.indexOf(EMBER), 1);
    ctx.s.flags['laid'] = true;
    pushLog(ctx, 'emberLaid', { unit: U(u) }, 'system');
    return;
  }
  if (!ctx.map.isExit(u.x, u.y)) return;
  u.inventory.splice(u.inventory.indexOf(EMBER), 1);
  if (u.side === 'hero') {
    pushLog(ctx, 'emberEscapes', { unit: U(u) }, 'system');
    setObjective(ctx, 'ember', 1);
    heroesWin(ctx);
  } else hollowWins(ctx, 'emberStolen', { unit: U(u) });
}

/** Saves from before the Hito 03 rules: no fatigue yet and 'frozen' instead of 'immobilized'. */
export function migrateState(s: GameState): GameState {
  if (s.dice && !(s.dice in DICE_PROFILES)) delete s.dice; // an experiment since retired: back to the campaign's dice
  if ((s.phase as string) === 'environment') s.phase = 'heroes';
  const clock = getMap(s.mapId).def.clock;
  if (!s.clock && clock) s.clock = { progress: 0, limit: clock.limit };
  s.hollow ??= setupHollow(s, heroes(s).length);
  // saves from before each wounded was written down: the ones no longer lying there
  if (s.flags['rescued'] && !s.rescuedIds) s.rescuedIds = getMap(s.mapId).def.mission?.relief?.wounded.slice(0, heroes(s).length).map((_, i) => `wounded_${i}`).filter((id) => !s.objects[id]);
  for (const u of enemies(s)) if ((UNIT_DEFS[u.defId]?.large || UNIT_DEFS[u.defId]?.size) && !u.tail && !u.dead) u.tail = tailFor(s, getMap(s.mapId), u, u) ?? undefined;
  for (const u of Object.values(s.units)) {
    u.defId = FORMER_CAST[s.mapId]?.[u.defId] ?? castFor(s, u.defId);
    u.fatigue ??= 0;
    for (const st of u.statuses) if ((st.id as string) === 'frozen') st.id = 'immobilized';
  }
  migrateKits(s);
  return s;
}

/** `name`: what this game calls that kind of monster (nameFor). */
export function makeUnit(id: string, defId: string, x: number, y: number, name?: string): Unit {
  const d = UNIT_DEFS[defId];
  return {
    id, defId, ...(name && { name }), side: d.side, x, y, hp: d.maxHp, maxHp: d.maxHp, ap: d.ap, move: 0, activated: false,
    downed: false, dead: false, statuses: [], cooldowns: {}, fatigue: 0, equipment: {}, inventory: [], heroicUsed: false,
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
    turnOrder(s);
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
    debugCommand(ctx, playerId, cmd);
    return;
  }
  if (cmd.type === 'endRound') {
    if (s.phase !== 'heroes') fail('notHeroPhase');
    const pending = heroes(s).filter((h) => !h.activated);
    if (pending.some((h) => s.owners[h.id] !== playerId)) fail('othersPending');
    for (const h of pending) finishActivation(ctx, h);
    s.activeHeroId = null;
    if (s.levy) s.levy.spent = true; // whoever ends the round for everybody ends it for them too
    pushLog(ctx, 'heroesEndRound', {}, 'info');
    afterHeroAction(ctx);
    return;
  }
  if (cmd.type === 'mark') {
    if (!Object.values(s.owners).includes(playerId)) fail('notYourHero');
    if (s.phase !== 'heroes') fail('waitEnemyPhase');
    const o = adrift(s, ctx.map).find((x) => x.id === cmd.objectId), def = encounterOf(ctx.map)?.props?.find((p) => p.id === o?.id);
    if (!o || !def) fail('cannotMark');
    s.marked = o!.id;
    ctx.events.push({ type: 'marked', objectId: o!.id });
    pushLog(ctx, 'marksDrift', { name: ref.text(ctx.map.def.id, def!.name) }, 'info');
    return;
  }
  if (cmd.type === 'help') {
    if (!Object.values(s.owners).includes(playerId)) fail('notYourHero');
    if (s.phase !== 'heroes') fail('waitEnemyPhase');
    return callHelp(ctx, cmd.site);
  }
  const hero = s.units[cmd.heroId];
  if (!hero || hero.side !== 'hero') fail('unknownHero');
  if (s.owners[hero.id] !== playerId) fail('notYourHero');
  if (s.phase !== 'heroes') fail('waitEnemyPhase');
  if (cmd.type === 'order' || cmd.type === 'dismiss') {
    if (cmd.type === 'order') orderLevy(ctx, cmd); else dismissLevy(ctx, hero.id);
    afterHeroAction(ctx);
    return;
  }
  // inventory management is free and does not activate the hero
  if (cmd.type === 'equip' || cmd.type === 'unequip') return cmd.type === 'equip' ? equip(ctx, hero, cmd.itemId, cmd.slot) : unequip(ctx, hero, cmd.slot);
  if (cmd.type === 'hold') return hold(ctx, hero, cmd.abilityId, cmd.on);
  if (cmd.type === 'trade') return tradeTokens(ctx, hero, cmd.withId, cmd.give, cmd.take);

  // a knocked-down hero's turn holds only Levantarse (§11)
  if (hero.downed && !['activate', 'stand', 'endActivation'].includes(cmd.type)) fail('heroDowned', { hero: U(hero) });
  // off the board nothing can be done but come back (vanish)
  if (hero.hidden && !['activate', 'endActivation'].includes(cmd.type) && !(cmd.type === 'ability' && cmd.abilityId === 'reappear')) fail('hiddenFirst', { hero: U(hero) });
  if (cmd.type === 'move' && hero.march && s.activeHeroId === hero.march.by) return marchMove(ctx, hero, cmd.to);
  if (cmd.type === 'activate') { ensureActive(ctx, hero); return; }
  if (cmd.type === 'endActivation') {
    if (hero.activated) fail('alreadyActed', { hero: U(hero) });
    if (s.activeHeroId !== hero.id) levyYields(s);
    if (cmd.woundedId !== undefined && !woundedBeside(s, hero.id).some((o) => o.id === cmd.woundedId)) fail('mustBeByWounded');
    finishActivation(ctx, hero, cmd.woundedId);
    s.activeHeroId = null;
    afterHeroAction(ctx);
    return;
  }
  if (cmd.type === 'withdraw') return withdraw(ctx);
  ensureActive(ctx, hero);
  switch (cmd.type) {
    case 'move': doMove(ctx, hero, cmd.to); omenAfterHeroMove(ctx, hero); break;
    case 'ability': doAbility(ctx, hero, cmd.abilityId, cmd.target); break;
    case 'interact': {
      const free = s.objects[cmd.objectId]?.kind === 'token';
      doInteract(ctx, hero, cmd.objectId, cmd.attribute);
      if (!free) { handled(ctx, hero); omenAtInteract(ctx, hero); }
      break;
    }
    case 'useItem': doUseItem(ctx, hero, cmd.itemId, { unitId: cmd.targetId, cell: cmd.cell }); break;
    case 'revive': doRevive(ctx, hero, cmd.targetId); break;
    case 'rest': doRest(ctx, hero); break;
    case 'stand': doStand(ctx, hero); break;
    case 'search': doSearch(ctx, hero); handled(ctx, hero); omenAtInteract(ctx, hero); break;
    case 'leaveName': leaveName(ctx, hero); break;
    case 'douse': douse(ctx, hero); handled(ctx, hero); break;
    case 'plunge': leapDown(ctx, hero); break;
  }
  // a hero with nothing left to do ends automatically, but not with a free feat still in hand, a companion yet to march or
  // several wounded to choose from
  if (s.phase === 'heroes' && woundedBeside(s, hero.id).length < 2 && hero.ap <= 0 && hero.move <= 0 && !hero.activated && !freeFeatLeft(ctx, hero) && !tokenAtHand(s, ctx.map, hero) && !heroes(s).some((h) => h.march?.by === hero.id)) {
    finishActivation(ctx, hero);
    s.activeHeroId = null;
  }
  afterHeroAction(ctx);
}

/** The party as it leaves a dungeon: what the campaign book keeps for the next one. */
export function partyOf(s: GameState): Record<string, HeroProgress> {
  return Object.fromEntries(heroes(s).map((h) => [h.id, {
    level: h.level ?? 1, upgrades: [...(h.upgrades ?? [])], equipment: { ...h.equipment }, inventory: [...h.inventory],
    ...(h.cls ? { cls: h.cls, skills: [...(h.skills ?? [])] } : {}),
  }]));
}

// ====================================================================== helpers

export const name = (u: Unit) => u.name ?? unitDef(u).name;
/** The heroes on the table, in roster order. */
export const rosterOf = (s: GameState): HeroId[] => ROSTER.filter((h) => s.units[h]);
export const heroes = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'hero');
export const enemies = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'enemy');
export const living = (u: Unit) => !u.dead && !u.downed && !u.hidden;
/** Where a hidden hero stands: far from everything, so no range, sight or area ever reaches it (`Unit.hidden`). */
export const OFF_BOARD: Cell = { x: -99, y: -99 };
const has = (u: Unit, c: Capacity) => unitDef(u).capacity === c;
export const npcs = (s: GameState) => Object.values(s.units).filter((u) => u.side === 'npc');
/** What monsters attack: heroes on their feet and the mission's figures (MISIONES §5.3). */
/** Who the Hollow attacks. A chained prisoner (MISIONES II-2b) is its offering, left alone until freed. */
export const foes = (s: GameState) => {
  const chained = getMap(s.mapId).def.mission?.prisoners?.defId;
  return [...heroes(s).filter((h) => !h.downed && !h.hidden), ...npcs(s).filter((u) => !u.dead && !(u.defId === chained && !u.follows))];
};

/** Chronicle line: `text` is the Spanish rendering (logs, tests); clients render `msg` in their language. */
export function pushLog(ctx: Ctx, key: MsgKey, args: Msg['args'] = {}, kind: LogEntry['kind'] = 'info'): void {
  const msg: Msg = { key, args };
  const entry: LogEntry = { round: ctx.s.round, text: renderMsg('es', msg), kind, msg };
  ctx.s.log.push(entry);
  if (ctx.s.log.length > 80) ctx.s.log.splice(0, ctx.s.log.length - 80);
  ctx.events.push({ type: 'log', entry });
}

/** Living figure covering (x,y); with `z`, only on that surface (ground 0, deck 1), else on either. */
export function unitAt(s: GameState, x: number, y: number, z?: number): Unit | undefined {
  return Object.values(s.units).find((u) => !u.dead && (z === undefined || (u.z ?? 0) === z) && cellsOf(u).some((c) => c.x === x && c.y === y));
}

/** Orientation a large monster (§15) can take with its first cell at `at`: the current one if it still fits, else any that does. */
export function tailFor(s: GameState, map: GameMap, u: Unit, at: Cell): Cell | null {
  const free = (c: Cell) => (c.x === at.x && c.y === at.y) || (isWalkable(s, map, c.x, c.y) && [undefined, u].includes(unitAt(s, c.x, c.y, 0)));
  const size = UNIT_DEFS[u.defId]?.size, turns = size ? bodies(size) : ORTHOGONAL;
  return (u.tail ? [u.tail, ...turns] : turns).find((d) => cellsOf({ x: at.x, y: at.y, tail: d }).every(free)) ?? null;
}
/** Every way a block of that size can lie with one corner on its cell. */
const bodies = ([w, l]: [number, number]): Cell[] => [[w - 1, l - 1], ...(w === l ? [] : [[l - 1, w - 1]])].flatMap(([x, y]) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => ({ x: x * i, y: y * j })));

/** Large monsters suffer a pit or lava only when every cell they cover is one (§15). */
function terrainKindOf(ctx: Ctx, u: Unit, at: Cell): string {
  if (at.z) return 'floor'; // a deck stands clear of the water, lava or pit below it
  const kind = kindAt(ctx.s, ctx.map, at.x, at.y);
  if (!u.tail || (kind !== 'pit' && kind !== 'lava')) return kind;
  return cellsOf(u).every((c) => kindAt(ctx.s, ctx.map, c.x, c.y) === kind) ? kind : 'floor';
}

/** Puts a figure on a cell's surface. */
export function land(u: Unit, c: Cell): void { u.x = c.x; u.y = c.y; if (c.z) u.z = c.z; else delete u.z; }

function face(u: Unit, to: Cell): void {
  if (to.x === u.x && to.y === u.y) return;
  u.facing = Math.atan2(to.x - u.x, to.y - u.y);
}

/** Marker in `usedThisActivation`: the start of this hero's turn has already been resolved. */
const TURN = 'turn';
const startAp = (u: Unit) => (hasStatus(u, 'stunned') ? 1 : unitDef(u).ap);

function ensureActive(ctx: Ctx, hero: Unit): void {
  const { s } = ctx;
  if (hero.activated) fail('alreadyActed', { hero: U(hero) });
  if (s.activeHeroId === hero.id) return;
  if (!turnBlock(s).includes(hero.id)) fail('notYourTurn', { hero: U(hero) });
  levyYields(s);
  if (s.activeHeroId) {
    const cur = s.units[s.activeHeroId];
    const untouched = cur.ap === startAp(cur) && cur.move === (cur.gift ?? 0) && cur.usedThisActivation.every((x) => x === TURN);
    if (!untouched) fail('finishActivation', { hero: U(cur) });
  }
  s.activeHeroId = hero.id;
  ctx.events.push({ type: 'activated', unitId: hero.id });
  if (!hero.usedThisActivation.includes(TURN)) startTurn(ctx, hero);
}

/** A free weapon attack, or a feat that costs no action and has something to act on. */
function freeFeatLeft(ctx: Ctx, hero: Unit): boolean {
  if (hero.freeAttack) return true;
  if (hero.heroicUsed || hero.downed || hero.hidden) return false;
  const a = abilitiesOf(hero).map((id) => ABILITIES[id]!).find((x) => x.heroic && !x.cost && x.special !== 'arm');
  if (!a) return false;
  return a.targeting === 'cell' || Object.values(ctx.s.units).some((t) => {
    try { validateAbility(ctx.s, ctx.map, hero, a, { unitId: t.id }); return true; } catch (e) { if (e instanceof RuleError) return false; throw e; }
  });
}

/** Turn start (§4): Stunned leaves 1 action; Poisoned and Burning bite. */
function startTurn(ctx: Ctx, hero: Unit, hexes = true): void {
  hero.ap = startAp(hero);
  hero.move = 0;
  hero.usedThisActivation = [TURN];
  if (hero.downed) return;
  if (carriesEmber(hero)) { hero.fatigue += 1; pushLog(ctx, 'emberBurns', { unit: U(hero) }, 'danger'); }
  if (hasStatus(hero, 'poisoned')) {
    if (attributeTest(ctx, hero, 'strength')) removeStatus(ctx, hero, 'poisoned');
    else { pushLog(ctx, 'statusDamage', { unit: U(hero), status: ref.status('poisoned') }, 'combat'); dealDamage(ctx, hero, 1, 'poisoned', true); }
  }
  if (!hero.downed && hasStatus(hero, 'burning')) {
    pushLog(ctx, 'statusDamage', { unit: U(hero), status: ref.status('burning') }, 'combat');
    dealDamage(ctx, hero, 1, 'burning', true);
  }
  if (!hero.downed) { specTurnStart(ctx, hero); moment(ctx, hero, 'turnStart'); hero.gift = hero.move; }
  if (hexes) omenAtHeroTurn(ctx, hero);
}

/** The wounded this hero would lift by ending the turn here (MissionDef.relief): none without the ward token. With no choice
 *  made it is the first, by id: the order in which the map lists them. */
export function woundedBeside(s: GameState, heroId: string): MapObject[] {
  const hero = s.units[heroId], map = getMap(s.mapId);
  if (!hero || !living(hero) || !hero.inventory.includes('ward_token')) return [];
  return Object.values(s.objects).filter((o) => o.kind === 'wounded' && meleeReaches(map, hero, o)).sort((a, b) => a.id.localeCompare(b.id));
}

/** The hero carrying the ward token, ending a turn next to the wounded, lifts one of them (MissionDef.relief). */
function liftWounded(ctx: Ctx, hero: Unit, chosen?: string): void {
  const { s } = ctx, near = woundedBeside(s, hero.id);
  const o = near.find((x) => x.id === chosen) ?? near[0];
  if (!o) return;
  delete s.objects[o.id];
  (s.rescuedIds ??= []).push(o.id);
  const n = (Number(s.flags['rescued']) || 0) + 1;
  s.flags['rescued'] = n;
  ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
  pushLog(ctx, 'woundedLifted', { hero: U(hero), n, total: n + Object.values(s.objects).filter((x) => x.kind === 'wounded').length }, 'loot');
}

/** Turn end (§4, §8): Descansar clears fatigue, tests end Burning, Immobilized and Weakened, Stunned wears off, lava kills. */
export function finishActivation(ctx: Ctx, hero: Unit, woundedId?: string): void {
  if (!hero.usedThisActivation.includes(TURN)) startTurn(ctx, hero, false); // a skipped turn draws no hexes
  // a skipped turn still brings a hidden hero back, on its token or beside it
  if (hero.hidden && !hero.falling && !hero.usedThisActivation.includes('vanish')) reappear(ctx, hero);
  hero.activated = true;
  hero.ap = 0;
  hero.move = 0;
  delete hero.freeAttack;
  for (const h of heroes(ctx.s)) if (h.march?.by === hero.id) delete h.march;
  levyOffer(ctx.s, hero);
  if (hero.downed) return;
  if (has(hero, 'steady_guard') && !hero.usedThisActivation.includes('moved') && hero.fatigue > 0) {
    hero.fatigue = Math.max(0, hero.fatigue - 2);
    capacity(ctx, hero, 'capGuard');
  }
  specTurnEnd(ctx, hero);
  moment(ctx, hero, 'turnEnd');
  delete hero.slow;
  liftWounded(ctx, hero, woundedId);
  if (hero.usedThisActivation.includes('rest')) hero.fatigue = 0;
  const tests: [StatusId, Attribute][] = [['burning', 'instinct'], ['immobilized', 'strength'], ['weakened', 'will']];
  for (const [st, attr] of tests) if (hasStatus(hero, st) && attributeTest(ctx, hero, attr)) removeStatus(ctx, hero, st);
  removeStatus(ctx, hero, 'stunned');
  endTurnOnLava(ctx, hero);
}

/** Attribute test (§9): heroes roll steel + obsidian and pass with no more ▲ than the attribute; monsters always fail. */
/** `hushed`: the chronicle says nothing of it (somebody out of everyone's sight). */
export function attributeTest(ctx: Ctx, u: Unit, attr: Attribute, hushed = false): boolean {
  if (!unitDef(u).attributes) return false; // plain monsters fail every test (§9)
  const dice = rollDice(ctx.s, TEST_DICE), shields = countSymbols(dice).shield, limit = attributeOf(u, attr);
  const ok = shields <= limit;
  ctx.events.push({ type: 'test', unitId: u.id, attribute: attr, dice, shields, limit, passed: ok });
  if (!hushed) pushLog(ctx, ok ? 'testPassed' : 'testFailed', { unit: U(u), attribute: { msg: { key: `attr_${attr}` as MsgKey } }, n: shields }, 'info');
  return ok;
}

/** Ending a turn in lava defeats the figure (§14); a hero's token goes to the nearest cell without lava. */
function endTurnOnLava(ctx: Ctx, u: Unit): void {
  if (u.dead || terrainKindOf(ctx, u, u) !== 'lava') return;
  pushLog(ctx, 'lavaDeath', { unit: U(u) }, 'danger');
  if (u.side === 'hero') {
    dealDamage(ctx, u, u.hp, 'lava', true);
    const spot = nearestFree(ctx, u, (c) => kindAt(ctx.s, ctx.map, c.x, c.y) !== 'lava');
    if (spot) { ctx.events.push({ type: 'moved', unitId: u.id, path: [at(u.x, u.y, u.z), spot], mode: 'teleport' }); land(u, spot); }
  } else dealDamage(ctx, u, u.hp, 'lava', true);
}

/** Free cells within `r`: on the ground, or with stacked floors on every surface, those nearest in height first. */
export function freeSpots(s: GameState, map: GameMap, c: Cell, r: number): Cell[] {
  const cells = areaCells(map, c, r);
  if (!map.def.upper && !c.z) return cells.filter((p) => isWalkable(s, map, p.x, p.y) && !unitAt(s, p.x, p.y));
  const level = map.surfaceLevel(c.x, c.y, c.z), gap = (p: Cell) => Math.abs(map.surfaceLevel(p.x, p.y, p.z) - level);
  return cells.flatMap((p) => map.surfaces(p.x, p.y).map((z) => at(p.x, p.y, z)))
    .filter((p) => isWalkable(s, map, p.x, p.y, p.z) && !unitAt(s, p.x, p.y, p.z ?? 0) && map.underground(p.x, p.y, p.z) === map.underground(c.x, c.y, c.z)).sort((a, b) => gap(a) - gap(b));
}

/** Within `n` cells, height included where the map counts it, and with no rock in between. */
export const within = (ctx: Ctx, a: Spot, b: Spot, n: number) => distance(ctx.map, a, b) <= n && !rockBetween(ctx.s, ctx.map, a, b);

/** Closest walkable, unoccupied cell to `from` (rings of growing Chebyshev distance) that passes `ok`. */
export function nearestFree(ctx: Ctx, from: Cell, ok: (c: Cell) => boolean = () => true): Cell | undefined {
  const { s, map } = ctx;
  for (let r = 1; r < Math.max(map.width, map.height); r++) {
    const c = freeSpots(s, map, from, r).find((p) => chebyshev(p, from) === r && ok(p));
    if (c) return c;
  }
  return undefined;
}

export function spendAp(hero: Unit, n = 1): void {
  if (hero.ap < n) fail('noAp');
  hero.ap -= n;
}

export function addStatus(ctx: Ctx, u: Unit, id: StatusId, rounds: number, value?: number): void {
  if (u.dead || u.side === 'npc' || (id === 'shielded' && cannotShield(u)) || resists(u, id) || shrugsOff(ctx.map, u, id)) return;
  if (id === 'shielded') delete u.wardBy; // whoever gives it signs it afterwards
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

export function removeStatus(ctx: Ctx, u: Unit, id: StatusId): void {
  const i = u.statuses.findIndex((x) => x.id === id);
  if (i < 0) return;
  u.statuses.splice(i, 1);
  ctx.events.push({ type: 'status', targetId: u.id, status: id, added: false });
}

/** Tells the board and the chronicle that a standing capacity counted (§2). */
function capacity(ctx: Ctx, u: Unit, key: MsgKey, args: Msg['args'] = {}, target?: Unit): void {
  ctx.events.push({ type: 'capacity', unitId: u.id, capacity: unitDef(u).capacity!, targetId: target?.id });
  pushLog(ctx, key, { unit: U(u), ...args }, 'info');
}

/** Field surgeon (§2): whoever this hero brings round, the surgeon recovers 2 ♥ and 2 fatigue. */
function surgeon(ctx: Ctx, by: Unit, target: Unit): void {
  if (by === target || !has(by, 'field_surgeon') || !living(by)) return;
  by.fatigue = Math.max(0, by.fatigue - 2);
  capacity(ctx, by, 'capSurgeon');
  heal(ctx, by, by, 2);
}

/** Captain's debt (§2): when another hero falls within 3 cells of its bearer, the bearer recovers 3 ♥ and 2 fatigue. */
function captainsDebt(ctx: Ctx, fallen: Unit): void {
  for (const h of heroes(ctx.s)) {
    if (h === fallen || !living(h) || !has(h, 'captains_debt') || chebyshev(h, fallen) > 3) continue;
    h.fatigue = Math.max(0, h.fatigue - 2);
    capacity(ctx, h, 'capDebt', { target: U(fallen) }, fallen);
    heal(ctx, h, h, 3);
  }
}

function stat(s: GameState, id: string): HeroStats | undefined { return s.stats[id]; }

/** Whoever attacks or harms it brings a still guard back to its duty. */
function stir(ctx: Ctx, u: Unit): void {
  if (!u.still) return;
  delete u.still;
  pushLog(ctx, 'stillWakes', { unit: U(u) }, 'danger');
}

/** Applies damage after dice (shielded absorbs first). Returns damage actually taken. */
export function dealDamage(ctx: Ctx, target: Unit, raw: number, source: string, emit: boolean): { taken: number; absorbed: number } {
  stir(ctx, target);
  if (raw > 0 && echoShielded(ctx.s, ctx.map, target)) {
    pushLog(ctx, ctx.map.def.mission?.hearts ? 'heartUnharmed' : 'echoUnharmed', { unit: U(target) }, 'info');
    if (emit) ctx.events.push({ type: 'damage', targetId: target.id, amount: 0, hpAfter: target.hp, source, killed: false, downed: false });
    return { taken: 0, absorbed: 0 };
  }
  let absorbed = 0, spent = false;
  const sh = hasStatus(target, 'shielded');
  if (sh && raw > 0) {
    absorbed = Math.min(sh.value ?? 0, raw);
    sh.value = (sh.value ?? 0) - absorbed;
    if ((sh.value ?? 0) <= 0) { removeStatus(ctx, target, 'shielded'); spent = true; }
  }
  const taken = Math.max(0, raw - absorbed), before = ctx.events.length;
  target.hp = Math.max(0, target.hp - taken);
  const killed = target.hp <= 0, was = (target.hp + taken) / maxHpOf(target);
  if (killed) onZeroHp(ctx, target);
  const mirrors = ctx.map.def.mission?.mirrors;
  if (killed && mirrors && target.defId === mirrors.defId) {
    const herald = Object.values(ctx.s.units).find((u) => u.defId === mirrors.herald && !u.dead);
    if (target.trueMirror && herald) pushLog(ctx, 'mirrorTrue', { unit: U(herald) }, 'system');
    else if (!target.trueMirror) pushLog(ctx, 'mirrorFalse', {}, 'info');
  }
  if (emit) ctx.events.splice(before, 0, { type: 'damage', targetId: target.id, amount: taken, hpAfter: target.hp, source, killed: target.dead, downed: target.downed });
  if (target.side === 'hero') { const st = stat(ctx.s, target.id); if (st) st.damageBlocked += absorbed; }
  // a herald whose encounter writes its phases has only those
  if (target.side === 'enemy' && !target.dead && taken) fire(ctx, { type: 'hurt', defId: target.defId, from: was, to: target.hp / maxHpOf(target) });
  if (taken > 0) { heroHurt(ctx, target); jogBucket(ctx, target); }
  if (taken > 0 && target.temper && !target.dead) keeperHurt(ctx, target, taken);
  if (spent) shieldEnded(ctx, target);
  if (isBoss(target) && !target.dead && !target.downed && !encounterOf(ctx.map)?.triggers?.some((t) => t.on.type === 'hurt' && t.on.defId === target.defId)) checkBossPhases(ctx, target);
  if (raw > 0) afterHarm(ctx, target, absorbed > 0 && !hasStatus(target, 'shielded'));
  return { taken, absorbed };
}

function onZeroHp(ctx: Ctx, u: Unit): void {
  if (u.side === 'hero') {
    if (!u.downed) {
      const up = gearStand(ctx, u);
      if (up) { u.hp = Math.min(maxHpOf(u), up); return; }
      dropEmber(ctx, u);
      dropQuestItems(ctx, u);
      letGo(ctx, u);
      u.downed = true;
      u.statuses = [];
      heroFell(ctx, u);
      u.fatigue = staminaOf(u);
      pushLog(ctx, 'fallsUnconscious', { unit: U(u) }, 'danger');
      captainsDebt(ctx, u);
      drawOmen(ctx); // the Hollow draws for every hero it knocks down (§16)
      if (ctx.s.activeHeroId === u.id) { ctx.s.activeHeroId = null; finishActivation(ctx, u); }
    }
  } else if (!u.dead) {
    const up = gearStand(ctx, u);
    if (up) { u.hp = Math.min(maxHpOf(u), up); return; }
    if (swoon(ctx, u)) return;
    if (u.side === 'enemy' && fire(ctx, { type: 'felled', defId: u.defId })) { u.hp = Math.max(1, u.hp); return; }
    dropEmber(ctx, u);
    letGo(ctx, u);
    u.dead = true;
    delete u.temper;
    u.statuses = [];
    // a renamed boss may live on in the story: how it ends is told by bossDefeated
    if ((!u.name || !isBoss(u) || encounterOf(ctx.map)) && !encounterOf(ctx.map)?.flees?.[u.defId]) pushLog(ctx, 'destroyed', { unit: U(u) }, 'combat');
    if (u.side === 'npc' && ctx.map.def.mission?.escort) { hollowWins(ctx, 'escortLost'); return; }
    if (u.side === 'npc' && u.defId === ctx.map.def.mission?.ward?.defId) { hollowWins(ctx, 'wardLost', { unit: U(u) }); return; }
    const pr = ctx.map.def.mission?.prisoners;
    if (u.side === 'npc' && pr && u.defId === pr.defId) {
      const n = (Number(ctx.s.flags['offered']) || 0) + 1;
      ctx.s.flags['offered'] = n;
      const most = Math.min(pr.needed, pr.cells.length - pr.needed + 1);
      pushLog(ctx, 'prisonerDies', { unit: U(u), n, total: most }, 'danger');
      if (n >= most) hollowWins(ctx, 'prisonersLost');
      return;
    }
    if (u.side === 'npc') return;
    ctx.s.enemiesKilled++;
    enemyFell(ctx, u);
    const quiet = silence(ctx.s, u);
    if (quiet) pushLog(ctx, 'relicSilenced', { item: ref.relic(quiet), unit: U(u) }, 'system');
    fieldMoment(ctx, 'fell', { fallen: u });
    if (encounterOf(ctx.map)) { if (isBoss(u)) bossLine(ctx, u, 'defeated', 'bossDefeatedGeneric', 'system'); fire(ctx, { type: 'killed', defId: u.defId }); return; }
    const kind = ctx.map.def.mission?.destroy;
    if (kind === u.defId || kind === '*') {
      const left = enemies(ctx.s).filter((e) => !e.dead && (kind === '*' || e.defId === kind)).length;
      const total = ctx.s.objective.total;
      setObjective(ctx, ctx.s.objective.id, total - left);
      ctx.s.objective.total = total; // a group sized by the party (MissionDef.relief) keeps its own count
      if (!left) heroesWin(ctx);
    }
  }
}

export function heal(ctx: Ctx, source: Unit, target: Unit, amount: number, dice?: AttackBreakdown['attackDice']): number {
  if (target.dead) return 0;
  // any healing of at least 1 raises a knocked-down hero (§11)
  if (target.downed) {
    if (amount < 1) return 0;
    target.downed = false;
    target.hp = 0;
    ctx.events.push({ type: 'revived', unitId: target.id, byId: source.id, hpAfter: Math.min(maxHpOf(target), amount) });
    surgeon(ctx, source, target);
  }
  const before = target.hp;
  target.hp = Math.min(maxHpOf(target), target.hp + amount);
  const healed = target.hp - before;
  ctx.events.push({ type: 'heal', sourceId: source.id, targetId: target.id, amount: healed, hpAfter: target.hp, dice });
  const st = stat(ctx.s, source.id);
  if (st && source.side === 'hero') st.healing += healed;
  if (healed > 0 && target !== source && source.side === 'hero' && living(source)) moment(ctx, source, 'heal', { ally: target });
  return healed;
}

// ====================================================================== combat

/** Rolls an attack once: ivory plus power dice. Blessed is spent on the roll (§8). */
export function rollAttack(ctx: Ctx, attacker: Unit, a: AbilityDef, target?: Unit): DieRoll[] {
  const rolled = rollDice(ctx.s, [...attackDiceOf(attacker, a, ctx.s), ...(target ? omenAttackDice(ctx, attacker, target) : [])]);
  removeStatus(ctx, attacker, 'blessed');
  return rolled;
}

/** Range an attack needs: distance counted from a cell adjacent to the attacker (§7.2); melee and own-area attacks need none. */
export function neededRange(attacker: Cell, target: Cell, a: AbilityDef, map?: GameMap): number {
  if (a.style === 'melee' || a.targeting === 'self') return 0;
  // high ground (ELEVATION_RULES.highGroundRange, 0 by default: REGLAMENTO sets no bonus) shortens the range a shot needs
  if (!map) return Math.max(0, chebyshev(attacker, target) - 1);
  const above = map.surfaceLevel(attacker.x, attacker.y, attacker.z) - map.surfaceLevel(target.x, target.y, target.z);
  return Math.max(0, distance(map, attacker, target) - 1 - (above >= map.rules.highGroundLevels ? map.rules.highGroundRange : 0));
}

/** One roll against several targets (§7.2): each defends on its own; the ✦ fatigue recovery happens once. */
export function attackTargets(ctx: Ctx, attacker: Unit, victims: Unit[], a: AbilityDef, opts: { center?: Cell; ignoreRange?: boolean; bonus?: number } = {}): void {
  if (!victims.length) return;
  const first = opts.center ?? victims[0]!, ease = rangeBonusOf(ctx.s, ctx.map, attacker, a);
  const need = opts.ignoreRange ? 0 : Math.max(0, neededRange(aimFrom(ctx.s, ctx.map, attacker, first, a), first, a, ctx.map) - ease);
  const rerolls: Reroll[] = [];
  const rolled = gearReroll(ctx, attacker, a, secondReading(ctx, attacker, rollAttack(ctx, attacker, a), need, rerolls), need, rerolls);
  const extra = victims.map((v) => bonusOf(ctx.s, ctx.map, attacker, v, a)); // one attack: what it spends counts for all of them
  spendBonus(ctx, attacker, victims, a, isMiss(rolled, need));
  let wounded = 0;
  ctx.swept = new Set();
  victims.forEach((v, i) => { if (!v.dead && resolveAttack(ctx, attacker, v, a, { ...opts, rolled, rerolls, ease, extra: extra[i] }) > 0) wounded++; });
  delete ctx.swept;
  afterSweep(ctx, attacker, wounded);
  recoverByEmber(ctx, attacker, a, rolled, opts.center ?? victims[0], opts.ignoreRange, ease);
}

/** Throws one die of a roll again and writes down what it was. */
export function rerollDie(ctx: Ctx, rolled: DieRoll[], index: number, by: Reroll['by'], log: Reroll[]): DieRoll[] {
  const again = rollDice(ctx.s, [rolled[index]!.die])[0]!;
  log.push({ index, from: rolled[index]!.face, to: again.face, by });
  return rolled.map((r, k) => (k === index ? again : r));
}

function isMiss(rolled: DieRoll[], need: number): boolean {
  const c = countSymbols(rolled);
  return c.miss > 0 || c.range < need;
}

/**
 * Second reading (§2): once per round, after rolling an attack, one of its dice is rolled again and the new face stays.
 * Used on its own when it helps: a ✕, a shot that falls short, or a power die that came up empty.
 */
function secondReading(ctx: Ctx, attacker: Unit, rolled: DieRoll[], need: number, log: Reroll[]): DieRoll[] {
  if (attacker.side !== 'hero' || !has(attacker, 'second_reading') || attacker.usedThisActivation.includes('second_reading')) return rolled;
  const c = countSymbols(rolled), of = (r: DieRoll) => countSymbols([r]);
  const i = c.miss ? rolled.findIndex((r) => of(r).miss > 0)
    : c.range < need ? rolled.reduce((low, r, k) => (of(r).range < of(rolled[low]!).range ? k : low), 0)
    : rolled.findIndex((r) => !isAttackDie(r) && !of(r).damage && !of(r).ember && c.range - of(r).range >= need);
  if (i < 0) return rolled;
  attacker.usedThisActivation.push('second_reading');
  capacity(ctx, attacker, 'capReread');
  return rerollDie(ctx, rolled, i, 'second_reading', log);
}

/** Sidestep (§2): hurt by a monster, the hero slips to the neighbouring cell with the fewest monsters beside it, if that is better. */
function sidestep(ctx: Ctx, hero: Unit, attacker: Unit): void {
  const { s, map } = ctx, z = hero.z ?? 0;
  if (hasStatus(hero, 'immobilized')) return;
  const crowd = (c: Cell) => enemies(s).filter((e) => !e.dead && e.awake && chebyshev(e, c) <= 1).length;
  const score = (c: Cell) => crowd(c) * 10 - Math.min(9, chebyshev(attacker, c));
  const to = areaCells(map, hero, 1)
    .filter((c) => (c.x !== hero.x || c.y !== hero.y) && isWalkable(s, map, c.x, c.y, z) && map.canClimb(hero.x, hero.y, c.x, c.y, z, z) && !unitAt(s, c.x, c.y, z)
      && !['pit', 'lava', 'stepstone', 'water'].includes(kindAt(s, map, c.x, c.y)) && !objectAt(s, c.x, c.y, ['trap'])?.detected)
    .sort((a, b) => score(a) - score(b))[0];
  if (!to || crowd(to) >= crowd(hero)) return;
  capacity(ctx, hero, 'capSidestep');
  walkPath(ctx, hero, [{ x: hero.x, y: hero.y, ...(z ? { z } : {}) }, { x: to.x, y: to.y, ...(z ? { z } : {}) }], 'walk');
}

/** Belly laugh (§2): once per round, a hero who misses within 3 cells of its bearer recovers 1 fatigue. */
function bellyLaugh(ctx: Ctx, attacker: Unit): void {
  const by = attacker.fatigue > 0 && heroes(ctx.s).find((h) => living(h) && has(h, 'belly_laugh') && h.laughed !== ctx.s.round && far(ctx.s, h, attacker) <= 3);
  if (!by) return;
  by.laughed = ctx.s.round;
  attacker.fatigue--;
  capacity(ctx, by, 'capLaugh', { target: U(attacker) }, attacker);
  laughed(ctx, by, attacker);
}

/** A hero may spend one leftover ✦ per attack to recover 1 fatigue (§7.2). */
function recoverByEmber(ctx: Ctx, attacker: Unit, a: AbilityDef, rolled: DieRoll[], target: Cell, ignoreRange?: boolean, ease = 0): void {
  const taken = ctx.gearEmbers ?? 0;
  delete ctx.gearEmbers;
  if (attacker.side !== 'hero') return;
  if (isMiss(rolled, ignoreRange ? 0 : Math.max(0, neededRange(attacker, target, a, ctx.map) - ease))) { bellyLaugh(ctx, attacker); return moment(ctx, attacker, 'miss', { a }); }
  let left = spendEmbers(a, countSymbols(rolled).ember).left - taken;
  // War litany (§2): near the chaplain a ✦ also buys 1 ♥ back
  const chaplain = left > 0 && attacker.hp < maxHpOf(attacker) && heroes(ctx.s).find((h) => living(h) && has(h, 'war_litany') && within(ctx, h, attacker, 3));
  if (chaplain) { left--; capacity(ctx, chaplain, 'capLitany', { target: U(attacker) }, attacker); heal(ctx, chaplain, attacker, 1); }
  if (left > 0 && attacker.fatigue > 0) attacker.fatigue--;
}

/** What a ✦ buys for this attacker: its own sheet's (§15) or the card's. A craven monster spends none away from a captain or a herald. */
export function embersFor(ctx: Ctx, attacker: Unit, a: AbilityDef): (EmberPrices & NonNullable<MonsterTier['ember']>) | undefined {
  const tier = tierOf(attacker);
  if (!tier) return a.ember;
  if (hasTrait(attacker, 'craven') && !enemies(ctx.s).some((x) => !x.dead && x.id !== attacker.id && (x.captain || isBoss(x)) && within(ctx, x, attacker, 3))) return { mute: true };
  return tier.ember;
}
/** Howl (§15): every hero within 3 cells tests Will; forced fatigue that does not fit becomes harm (§6). */
export function howl(ctx: Ctx, e: Unit): void {
  ctx.events.push({ type: 'abilityCast', unitId: e.id, abilityId: 'howl', style: 'support' });
  pushLog(ctx, 'howls', { unit: U(e) }, 'danger');
  for (const h of heroes(ctx.s)) {
    if (!living(h) || !within(ctx, h, e, ABILITIES['howl'].radius ?? 3) || attributeTest(ctx, h, 'will')) continue;
    if (h.fatigue < staminaOf(h)) h.fatigue++; else dealDamage(ctx, h, 1, e.id, true);
  }
}

const weight = (dice: DieType[]) => dice.reduce((n, d) => n + ({ ash: 1, steel: 2, obsidian: 3 } as Partial<Record<DieType, number>>)[d]!, 0);

export function resolveAttack(ctx: Ctx, attacker: Unit, target: Unit, a: AbilityDef, opts: { rolled?: DieRoll[]; rerolls?: Reroll[]; center?: Cell; ignoreRange?: boolean; bonus?: number; ease?: number; extra?: Bonus } = {}): number {
  const { s } = ctx;
  const rerolls = opts.rerolls ?? [];
  stir(ctx, target);
  face(attacker, target);
  if (attacker.side === 'hero' && slips(ctx, attacker, target, a, opts.center)) return 0;
  let atk = opts.rolled ?? rollAttack(ctx, attacker, a, target);
  const edge = edgeOf(ctx, attacker, target, a);
  if (edge.reread) atk = reread(s, atk, rerolls);
  const sheet = embersFor(ctx, attacker, a);
  const em: typeof sheet = sheet && BEASTS[attacker.defId] ? beastEmber(ctx, attacker, target, sheet, atk) : sheet;
  const ease = opts.ease ?? rangeBonusOf(s, ctx.map, attacker, a);
  const reach = opts.ignoreRange ? 0 : Math.max(0, neededRange(aimFrom(s, ctx.map, attacker, opts.center ?? target, a), opts.center ?? target, a, ctx.map) - edge.range - ease);
  if (!opts.rolled) atk = gearReroll(ctx, attacker, a, secondReading(ctx, attacker, atk, reach, rerolls), reach, rerolls);
  const asked = () => reach - stretch(em, countSymbols(atk), reach);
  let needRange = asked();
  // omens on a single-target roll (§16): a missed monster may roll again; a hero's felling blow meets Doubt or Gravestone Skin
  let omenDefense: DieType[] = [];
  if (!opts.rolled) {
    // the whole attack again, without the dice an omen or Blessed had added to the first throw
    if (isMiss(atk, needRange) && omenMonsterMissed(ctx, attacker, target)) {
      const first = atk;
      atk = rollDice(s, attackDiceOf(attacker, a, s));
      atk.forEach((r, index) => { if (first[index]?.die === r.die) rerolls.push({ index, from: first[index]!.face, to: r.face, by: 'omen' }); });
      needRange = asked();
    }
    if (!isMiss(atk, needRange)) {
      const c = countSymbols(atk);
      const o = omenAgainstHeroHit(ctx, attacker, target, atk, c.damage + spendEmbers(a, c.ember).damage >= target.hp);
      if (o.reroll) { atk = rerollDie(ctx, atk, atk.findIndex(isAttackDie), 'omen', rerolls); needRange = asked(); }
      omenDefense = o.defense;
    }
  }
  const ac = countSymbols(atk);
  const miss = isMiss(atk, needRange);
  const extra = opts.extra ?? bonusOf(s, ctx.map, attacker, target, a), linked = attacker.side === 'enemy' ? linkedBy(s, target) : undefined;
  if (!opts.extra) spendBonus(ctx, attacker, [target], a, miss);
  if (!miss) delete target.guard;
  const aid = !miss && attacker.side === 'enemy' && ac.damage > 0 ? beforeDefence(ctx, target) : undefined;
  // Borrowed cover (§2): next to another hero, its best neighbour's defence dice are added to its own
  const cover = !miss && has(target, 'borrowed_cover')
    ? heroes(s).filter((h) => h !== target && living(h) && within(ctx, h, target, 1)).map((h) => ({ h, dice: defenseDiceOf(h, attacker) })).sort((p, q) => weight(q.dice) - weight(p.dice))[0] : undefined;
  if (cover) capacity(ctx, target, 'capCover', { hero: U(cover.h) }, cover.h);
  const def = miss ? [] : rollDice(s, [...defenseDiceOf(target, attacker), ...omenDefense, ...(cover?.dice ?? []), ...(aid?.steel ? ['steel' as const] : [])]);
  const embers = miss || em?.mute ? 0 : ac.ember - (needRange < reach ? 1 : 0);
  // a commander's first ✦ finds out one of the target's tokens (tokens.ts)
  const pries = embers > 0 && attacker.side === 'enemy' && isBoss(attacker) && !!target.tokens?.length;
  const fx = spendEmbers(a, embers - Number(pries), em);
  // Rescoldo (§2): a monster within 3 cells of its bearer loses 1 ♥ from its attack, never below 1; two bearers do not add up
  const hushed = attacker.side === 'enemy' && heroes(s).some((h) => living(h) && has(h, 'ember_hush') && within(ctx, h, attacker, 3));
  const bought = miss ? { damage: 0, pierce: 0, spent: 0 } : gearEmbers(ctx, attacker, target, a, fx.left, countSymbols(def).shield + extra.armor + (aid?.armor ?? 0) - (a.pierce ?? 0) - fx.pierce - edge.pierce - extra.pierce);
  const rolledHarm = ac.damage + fx.damage + edge.damage + (opts.bonus ?? 0) + extra.damage + bought.damage;
  const attack = hushed && rolledHarm > 1 ? rolledHarm - 1 : rolledHarm;
  const pierce = (a.pierce ?? 0) + fx.pierce + edge.pierce + extra.pierce + bought.pierce;
  let defense = miss ? 0 : countSymbols(def).shield + extra.armor + (aid?.armor ?? 0);
  // Storm ward (§2): a blank face among the defence dice is worth 1 ▲
  if (has(target, 'storm_ward') && def.some((r) => !countSymbols([r]).shield)) { defense++; capacity(ctx, target, 'capWard'); }
  // partial cover against shots (rules.coverShields)
  if (!miss && a.style !== 'melee' && !opts.center && hasCover(s, ctx.map, attacker, target)) { defense += ctx.map.rules.coverShields; pushLog(ctx, 'inCover', { unit: U(target), n: ctx.map.rules.coverShields }, 'info'); }
  // Pack (MISIONES §5.1): +1 when another monster of the same kind stands next to the target
  const pack = !miss && a.special === 'pack' && enemies(s).some((x) => x.id !== attacker.id && !x.dead && x.defId === attacker.defId && within(ctx, x, target, 1)) ? 1 : 0;
  if (target.armed === 'eye_of_storm' && !miss && attack + pack > Math.max(0, defense - pierce)) {
    delete target.armed;
    ctx.events.push({ type: 'abilityCast', unitId: target.id, abilityId: 'eye_of_storm', style: 'support' });
    for (const attr of ['knowledge', 'instinct'] as const) if (attributeTest(ctx, target, attr)) defense += 3;
    pushLog(ctx, 'stormEye', { hero: U(target), n: defense }, 'system');
  }
  const effDef = Math.max(0, defense - pierce);
  // an oil flask burns into the next hit on a mission target (MISIONES I-3)
  const oil = !miss && attacker.side === 'hero' && target.defId === ctx.map.def.mission?.destroy ? attacker.inventory.indexOf('oil_flask') : -1;
  if (oil >= 0) attacker.inventory.splice(oil, 1);
  let raw = soften(ctx, target, attacker, a, miss ? 0 : Math.max(0, attack + pack + (oil >= 0 ? 2 : 0) - effDef));
  if (linked) raw = throughBond(ctx, target, raw);
  // River calm (§2): harm from an attack is taken as fatigue while any Aliento is left
  if (has(target, 'river_calm')) {
    const soaked = Math.min(Math.max(0, raw - (hasStatus(target, 'shielded')?.value ?? 0)), staminaOf(target) - target.fatigue);
    if (soaked > 0) { raw -= soaked; target.fatigue += soaked; capacity(ctx, target, 'capRiver', { n: soaked }); }
  }
  const before = ctx.events.length; // the blow is told before all that it brings about
  const share = shareOf(ctx, target, attacker, raw), stood = { x: target.x, y: target.y };
  if (share) raw -= share.n;
  const { taken, absorbed } = dealDamage(ctx, target, raw, attacker.id, false);
  const breakdown: AttackBreakdown = {
    profile: profileIdOf(s), attackDice: atk, defenseDice: def, ...(rerolls.length ? { rerolls } : {}), attack, defense, pierce, embers: ac.ember, range: ac.range + reach - needRange, needRange: reach, miss,
    shieldAbsorbed: absorbed, damage: taken,
  };
  ctx.events.splice(before, 0, {
    type: 'attack', attackerId: attacker.id, targetId: target.id, abilityId: a.id,
    style: a.style === 'support' ? 'magic' : a.style, breakdown, hpAfter: target.hp, killed: target.dead, downed: target.downed,
  });
  if (share) takeShare(ctx, target, share);
  if (attacker.side === 'hero') {
    const st = stat(s, attacker.id)!;
    st.damageDealt += taken;
    if (target.dead) st.kills++;
    if (target.dead && has(attacker, 'blood_rush') && attacker.fatigue > 0) { attacker.fatigue--; capacity(ctx, attacker, 'capRush'); }
  }
  if (target.side === 'hero' && !miss) {
    const st = stat(s, target.id);
    if (st) st.damageBlocked += Math.min(attack, effDef);
  }
  pushLog(ctx, 'attack', {
    attacker: U(attacker), ability: A(a.id), target: U(target), attack, defense: effDef,
    result: { msg: miss ? { key: ac.miss ? 'attackMissed' : 'attackShort' } : taken > 0 ? { key: 'dealsDamage', args: { n: taken } } : { key: 'noHarm' } },
  }, 'combat');
  const here = target.x === stood.x && target.y === stood.y; // felled, an encounter may have taken it elsewhere
  // status on hit: at least 1 ♥ through the defence (§7.3)
  if (a.applies && fx.status && here && taken > 0 && !target.dead && !target.downed) addStatus(ctx, target, a.applies.status, a.applies.rounds, a.applies.value);
  if (fx.heal && attacker.side === 'hero') {
    const ally = heroes(s).filter((h) => living(h) && within(ctx, h, attacker, 3)).sort((p, q) => (p.hp - maxHpOf(p)) - (q.hp - maxHpOf(q)))[0];
    if (ally) heal(ctx, attacker, ally, fx.heal + healBonusOf(attacker));
  }
  if (a.special === 'knockback' && here && taken > 0 && !target.dead && !target.downed) knockback(ctx, attacker, target);
  // ✦ Atraer: a second ember left over after the status drags the target in
  // the Jailer's hook needs a spare ✦; the Drowned's long arms always drag (MISIONES §5.1)
  if (((a.special === 'pull' && fx.left > 0) || a.special === 'drag') && taken > 0 && !target.dead && !target.downed) pull(ctx, attacker, target, a.special === 'drag' ? 1 : 2);
  if (attacker.side === 'hero') afterHeroAttack(ctx, attacker, target, a, taken);
  const paid = bought.spent + gearStruck(ctx, attacker, target, a, taken, fx.left - bought.spent);
  if (paid) ctx.gearEmbers = Math.max(ctx.gearEmbers ?? 0, paid);
  afterBlow(ctx, attacker, target, a, breakdown, fx.left > 0 ? em?.then : undefined);
  if (isBoss(target) && target.dead) bossDefeated(ctx, target);
  if (pries) revealToken(ctx, target, attacker);
  if (!opts.rolled) recoverByEmber(ctx, attacker, a, atk, opts.center ?? target, opts.ignoreRange, ease);
  if (taken > 0 && attacker.side === 'enemy' && living(target) && has(target, 'sidestep') && s.phase === 'enemies') sidestep(ctx, target, attacker);
  if (attacker.side === 'enemy' && target.side === 'hero' && s.phase === 'enemies') afterEnemyAttack(ctx, attacker, target, taken, linked);
  return taken;
}

/** Pushes a figure one square away from `from`; false when it stands its ground or nothing behind it is free. */
export const shove = (ctx: Ctx, from: Unit, target: Unit): boolean =>
  !!unitDef(target).movement && !heldFast(ctx, target) && slide(ctx, target, Math.sign(target.x - from.x), Math.sign(target.y - from.y), from);
export function knockback(ctx: Ctx, from: Unit, target: Unit): void {
  if (!unitDef(target).movement || standsFirm(ctx, from, target) || heldFast(ctx, target)) return; // fixed figures (a root, the Crucible) do not budge
  const dx = Math.sign(target.x - from.x), dy = Math.sign(target.y - from.y), was = { x: target.x, y: target.y };
  if (slide(ctx, target, dx, dy, from)) return;
  if (hasSunk(ctx.s, target.x + dx, target.y + dy) && !target.tail && !unitDef(target).flying && onBrink(ctx.s, ctx.map, target)) {
    pushLog(ctx, 'knockedBack', { unit: U(target) }, 'combat');
    plunge(ctx, target);
    foeShoved(ctx, from, target);
    return;
  }
  if (ctx.map.rules.falls && !target.tail && !unitDef(target).flying && overEdge(ctx, target, target.x + dx, target.y + dy)) {
    pushLog(ctx, 'knockedBack', { unit: U(target) }, 'combat');
    fall(ctx, target, target.x + dx, target.y + dy);
    if (target.side === 'hero') heroMoved(ctx, target, was);
    foeShoved(ctx, from, target);
    return;
  }
  pushLog(ctx, 'slams', { unit: U(target) }, 'combat');
  dealDamage(ctx, target, 1, from.id, true);
}

/** Where a push from `from` would leave `target`, how many levels lower and with what harm: the rules themselves say it, on a copy. Null when it holds its ground. */
export function pushPreview(state: GameState, from: Unit, target: Unit): { to: Cell; levels: number; harm: number; lava: boolean } | null {
  const s = structuredClone(state), map = getMap(s.mapId), t = s.units[target.id]!, was = map.surfaceLevel(t.x, t.y, t.z), full = t.hp = 999;
  const ctx: Ctx = { s, map, events: [], debug: false };
  knockback(ctx, s.units[from.id]!, t);
  if (ctx.events.some((e) => e.type === 'plunged')) return { to: at(target.x + Math.sign(target.x - from.x), target.y + Math.sign(target.y - from.y)), levels: was - map.levelAt(t.hidden!.x, t.hidden!.y), harm: sinkingOf(map)!.harm, lava: false };
  const move = ctx.events.find((e): e is Extract<GameEvent, { type: 'moved' }> => e.type === 'moved' && e.unitId === t.id), to = move ? move.path.at(-1)! : at(t.x, t.y, t.z);
  if (!move && t.hp === full) return null;
  return { to, levels: move?.mode === 'fall' ? was - map.surfaceLevel(to.x, to.y, to.z) : 0, harm: full - t.hp, lava: terrainKindOf(ctx, t, to) === 'lava' };
}

/** Moves a figure one square against its will; false when it does not fit there. `by`: who pushes it. */
export function slide(ctx: Ctx, target: Unit, dx: number, dy: number, by?: Unit): boolean {
  if (!unitDef(target).movement) return false;
  const was = { x: target.x, y: target.y };
  const nx = target.x + dx, ny = target.y + dy;
  // every cell the figure covers slides one square (§15)
  // it slides along its own surface, never over a cliff edge or off a deck
  const z = target.z ?? 0;
  const lands = cellsOf(target).every((c) => isWalkable(ctx.s, ctx.map, c.x + dx, c.y + dy, z) && ctx.map.canClimb(c.x, c.y, c.x + dx, c.y + dy, z, z)
    && [undefined, target].includes(unitAt(ctx.s, c.x + dx, c.y + dy, z)));
  if (!lands) return false;
  {
    const path = [{ x: target.x, y: target.y, ...(z ? { z } : {}) }, { x: nx, y: ny, ...(z ? { z } : {}) }];
    target.x = nx; target.y = ny;
    ctx.events.push({ type: 'moved', unitId: target.id, path, mode: 'knockback' });
    pushLog(ctx, 'knockedBack', { unit: U(target) }, 'combat');
    pickupLoot(ctx, target);
    enterTerrain(ctx, target, [path[1]!]);
    if (target.side === 'hero') heroMoved(ctx, target, was);
    if (by) foeShoved(ctx, by, target);
    springSnare(ctx, target);
    sinkBehind(ctx, target, path);
  }
  return lands;
}

/** Is there nothing but air at body height over (x, y), seen from where `u` stands? Then a push throws it down there. */
function overEdge(ctx: Ctx, u: Unit, x: number, y: number): boolean {
  const { s, map } = ctx, level = map.surfaceLevel(u.x, u.y, u.z);
  if (map.def.parapets?.includes(map.areaAt(u.x, u.y, u.z) ?? '')) return false;
  if (!map.inBounds(x, y) || map.underground(u.x, u.y, u.z) || map.topAt(x, y, terrainNow(s, map, x, y).kind) >= level * LEVEL_HEIGHT) return false;
  if (map.surfaces(x, y).some((z) => map.surfaceLevel(x, y, z) >= level - map.rules.step && standable(s, map, x, y, z))) return false;
  return !map.def.upper?.some((l, k) => map.upperSolid(x, y, k + 2) && l.level > level);
}

/** Drops a figure at (x, y): it lands on the highest surface under it, or by the nearest free one, and is hurt by the height. */
export function fall(ctx: Ctx, u: Unit, x: number, y: number): void {
  const { s, map } = ctx, from = at(u.x, u.y, u.z), level = map.surfaceLevel(u.x, u.y, u.z);
  const under = map.surfaces(x, y).filter((z) => map.surfaceLevel(x, y, z) < level && (!z || standable(s, map, x, y, z)))
    .sort((a, b) => map.surfaceLevel(x, y, b) - map.surfaceLevel(x, y, a))[0] ?? 0;
  const hit = at(x, y, under), other = unitAt(s, x, y, under);
  const to = isWalkable(s, map, x, y, under) && (!other || other === u) ? hit : nearestFree(ctx, hit, (c) => map.surfaceLevel(c.x, c.y, c.z) < level) ?? from;
  const levels = Math.max(0, level - map.surfaceLevel(hit.x, hit.y, hit.z));
  const wet = !under && ['water', 'deep', 'falls'].includes(terrainNow(s, map, x, y).kind);
  land(u, to);
  if (u.side === 'hero') u.move = 0;
  ctx.events.push({ type: 'moved', unitId: u.id, path: to === hit ? [from, hit] : [from, hit, to], mode: 'fall' });
  pushLog(ctx, wet ? 'fallsInWater' : 'fallsDown', { unit: U(u), n: levels }, 'danger');
  if (wet) removeStatus(ctx, u, 'burning');
  // water takes half the blow
  dealDamage(ctx, u, Math.max(1, Math.floor(levels / map.rules.fallLevels / (wet ? 2 : 1))), 'fall', true);
  if (isBoss(u) && u.dead) bossDefeated(ctx, u);
}

/** Surfaces give way (a storey, a bridge): whoever stands on them falls. */
export function collapse(ctx: Ctx, cells: Cell[]): void {
  const { s, map } = ctx, down = cells.filter((c) => c.z && map.hasSurface(c.x, c.y, c.z) && !s.gone?.includes(`${c.x},${c.y},${c.z}`));
  if (!down.length) return;
  (s.gone ??= []).push(...down.map((c) => `${c.x},${c.y},${c.z}`));
  ctx.events.push({ type: 'terrain', cells: down, effect: 'collapse' });
  for (const o of Object.values(s.objects)) if (down.some((c) => c.x === o.x && c.y === o.y && c.z === o.z)) delete s.objects[o.id]; // what stood there is lost
  for (const c of down) { const u = unitAt(s, c.x, c.y, c.z); if (u && !unitDef(u).flying) fall(ctx, u, c.x, c.y); }
}

/** The ground of some cells becomes something else: rubble shuts a way, a breach opens one. */
export function reshape(ctx: Ctx, cells: Cell[], ch: string): void {
  const { s, map } = ctx, kept = cells.filter((c) => map.inBounds(c.x, c.y) && !unitAt(s, c.x, c.y, 0)); // never on top of a figure
  if (!kept.length) return;
  for (const c of kept) (s.terrain ??= {})[`${c.x},${c.y}`] = ch;
  ctx.events.push({ type: 'terrain', cells: kept, effect: terrainNow(s, map, kept[0]!.x, kept[0]!.y).walk ? 'breach' : 'rubble' });
}

function checkBossPhases(ctx: Ctx, boss: Unit): void {
  const { s } = ctx;
  if (ctx.map.def.mission?.siege) return; // its leaders bring no guards of their own: the calendar does
  if (BEASTS[boss.defId]) return; // its phases are its own (beasts.ts)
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

export function bossLine(ctx: Ctx, boss: Unit, line: 'intro' | 'defensive' | 'enraged' | 'defeated', generic: MsgKey, kind: LogEntry['kind']): void {
  if (unitDef(boss).bossText && !boss.name) pushLog(ctx, 'bossLine', { text: ref.boss(boss.defId, line) }, kind);
  else pushLog(ctx, generic, { unit: U(boss) }, kind);
}

/** For harm that does not come from an attack (a hero's trap). */
export const bossFell = (ctx: Ctx, boss: Unit): void => bossDefeated(ctx, boss);

function bossDefeated(ctx: Ctx, boss: Unit): void {
  if (ctx.s.phase === 'victory' || ctx.s.phase === 'defeat') return;
  if (siegeFelled(ctx, boss) || encounterOf(ctx.map)) return; // an encounter's triggers say what a felled herald means
  // where the goal is something else, a felled herald flees and comes back later (MISIONES I-3)
  if ((ctx.map.def.mission?.destroy && !ctx.map.def.mission.crucible) || ctx.map.def.mission?.prisoners || ctx.map.def.mission?.roots || ctx.map.def.mission?.descent) { pushLog(ctx, 'heraldFlees', { unit: U(boss) }, 'system'); return; }
  const maw = ctx.map.def.mission?.maw;
  if (maw && boss.defId !== maw.defId) {
    // only the Maw's fall ends the campaign; with its guard dead the Maw loses its shield (MISIONES FIN-B)
    bossLine(ctx, boss, 'defeated', 'bossDefeatedGeneric', 'system');
    if (boss.defId === maw.guard) for (const u of enemies(ctx.s)) if (u.defId === maw.defId) removeStatus(ctx, u, 'shielded');
    return;
  }
  if (!maw && (ctx.map.def.mission?.ember || ctx.map.def.mission?.fissures)) { pushLog(ctx, 'heraldVanishes', { unit: U(boss) }, 'system'); return; }
  bossLine(ctx, boss, 'defeated', 'bossDefeatedGeneric', 'system');
  setObjective(ctx, ctx.map.def.mission?.crucible ? 'crucible' : 'boss', 1);
  heroesWin(ctx);
}

/** An encounter ends as one of its outcomes: the next section, or the campaign, reads how. */
export function endMission(ctx: Ctx, by: 'heroes' | 'hollow', outcome: string): void {
  if (by === 'heroes') heroesWin(ctx, outcome); else hollowWins(ctx, 'encounterLost', {}, outcome);
}
/** Writes down how this map ended: its outcome, the side objectives done, the quest items still in the party's hands and which of those it hid were found out. */
function recordOutcome(s: GameState, map: GameMap, outcome: string): void {
  const enc = encounterOf(map);
  if (!enc) return;
  s.outcomes = [...(s.outcomes ?? []), `${map.def.id}:${outcome}`, ...(enc.goals ?? []).filter((g) => (s.goals?.[g.id] ?? 0) >= (g.total ?? 1)).map((g) => `${map.def.id}:goal:${g.id}`),
    ...heroes(s).flatMap(questItems).map((i) => `${map.def.id}:carries:${i}`),
    ...(enc.tokens?.carried ?? []).filter((c) => !heroes(s).some((h) => h.tokens?.includes(c))).map((c) => `${map.def.id}:shown:${c}`),
    ...(s.blaze ? [`${map.def.id}:saved:${s.blaze.saved}`] : []), ...(s.bulwark?.leader ? [`${map.def.id}:leader:${s.bulwark.leader}`] : []), ...(cargoOf(map) ? [`${map.def.id}:cargo:${cargoCount(s, 'out')}`] : []), ...Object.entries(s.gauges ?? {}).map(([id, g]) => `${map.def.id}:gauge:${id}:${g.n}`)];
}

function heroesWin(ctx: Ctx, outcome = 'heroes'): void {
  if (ctx.s.phase === 'victory' || ctx.s.phase === 'defeat') return; // a mission ends once
  if (ctx.map.def.mission?.next) { nextSection(ctx, 'heroes', outcome); return; }
  recordOutcome(ctx.s, ctx.map, outcome);
  ctx.s.phase = 'victory';
  ctx.events.push({ type: 'gameOver', result: 'victory' });
}

/**
 * The mission goes on in its next map (MISIONES §6): monsters and objects are those of the new map, heroes keep their
 * wounds and gear, a fallen one gets up with 1 health, and the winner of the section sets what carries over.
 */
function nextSection(ctx: Ctx, by: 'heroes' | 'hollow', outcome: string): void {
  const { s } = ctx;
  const next = ctx.map.def.mission!.next!;
  const carry = next.carry?.[by];
  pushLog(ctx, by === 'heroes' ? 'sectionWon' : 'sectionLost', {}, by === 'heroes' ? 'system' : 'danger');
  const map = getMap(next.mapId);
  const rootDef = ctx.map.def.mission?.roots;
  const roots = rootDef ? new Set(enemies(s).filter((u) => u.defId === rootDef.defId && !u.dead).map((u) => u.x)).size : 0; // each row still held feeds Morvane (MISIONES II-3b)
  // each floodgate left open brings one lava cell round the next section's Crucible (MISIONES II-1b)
  const flow = ctx.map.def.mission?.flow;
  const spilled = flow ? Object.keys(flow.gates).filter((id) => s.objects[id]?.state !== 'pulled').length : 0;
  // an encounter that falls to a wipe or to the clock ends as 'hollow'; its survivors may come after the party
  recordOutcome(s, ctx.map, outcome);
  if (encounterOf(ctx.map)) {
    s.entered = outcome;
    s.left = {};
    for (const e of enemies(s)) if (!e.dead && !isBoss(e)) s.left[e.defId] = (s.left[e.defId] ?? 0) + 1;
  }
  delete s.lava;
  delete s.trails;
  delete s.terrain;
  delete s.gone;
  delete s.zones;
  s.firstMapId ??= s.mapId;
  s.since = s.round;
  s.mapId = map.def.id;
  ctx.map = map;
  for (const [id, u] of Object.entries(s.units)) if (u.side !== 'hero') delete s.units[id];
  s.objects = {};
  s.revealedAreas = [];
  s.telegraphs = [];
  const tomes = Number(s.flags['tomes']) || 0; // each one gives away a false mirror of the next section (MISIONES II-2a)
  const carried = !!s.flags['palanquinOut']; // Seradyn arrives on her Palanquin, shielded (MISIONES II-2b)
  const rescued = Number(s.flags['rescued']) || 0; // each neighbour saved brings a water skin (MISIONES FIN-B)
  s.flags = {};
  s.objective = { id: map.def.objectives[0].id, progress: 0, total: map.def.objectives[0].total };
  if (map.def.clock) s.clock = { progress: 0, limit: map.def.clock.limit }; else delete s.clock;
  if (s.hollow) s.hollow.usedOn = [];
  heroes(s).forEach((h, i) => {
    const sp = entryCell(s, map, i);
    land(h, sp);
    h.inventory = h.inventory.filter((it) => !questItems(h).includes(it));
    if (h.downed) { h.downed = false; h.hp = 1; }
    delete h.carries;
    h.activated = false; h.heroicUsed = false; delete h.hidden; delete h.falling; delete h.armed; delete h.freeAttack; delete h.march; delete h.laughed; clearSpec(h); h.ap = HEROES[h.defId].ap; h.move = 0; h.usedThisActivation = [];
    if (carry?.fatigue) h.fatigue = Math.min(staminaOf(h), h.fatigue + carry.fatigue);
  });
  // carried items go round the party one each
  const party = heroes(s);
  (carry?.items ?? []).forEach((it, i) => party[i % party.length]!.inventory.push(it));
  if (carry?.perRescued) for (let i = 0; i < rescued; i++) party[i % party.length]!.inventory.push(carry.perRescued);
  populate(s, map);
  const mirrors = map.def.mission?.mirrors;
  if (mirrors && tomes) {
    const fakes = Object.values(s.units).filter((u) => u.defId === mirrors.defId && !u.trueMirror).slice(0, tomes);
    for (const u of fakes) { u.hp = 0; u.dead = true; }
    pushLog(ctx, 'mirrorsRevealed', { n: fakes.length }, 'system');
  }
  if (roots && rootDef) for (const b of enemies(s).filter((u) => isBoss(u))) {
    b.maxHp += roots * rootDef.hpBonus; b.hp += roots * rootDef.hpBonus;
    pushLog(ctx, 'rootsFeed', { unit: U(b), n: roots * rootDef.hpBonus }, 'danger');
  }
  if (carry?.halfHerald) for (const b of enemies(s).filter((u) => isBoss(u))) {
    b.hp = Math.ceil(b.maxHp / 2);
    pushLog(ctx, 'heraldHalved', { unit: U(b) }, 'system');
  }
  if (carried) for (const b of enemies(s).filter((u) => isBoss(u))) {
    addStatus(ctx, b, 'shielded', 99, 4);
    pushLog(ctx, 'heraldShielded', { unit: U(b) }, 'danger');
  }
  const far = map.def.mission?.charges?.far;
  if (far && by === 'hollow') far.forEach((c, i) => Object.assign(s.objects[`charge_${i}`]!, c));
  const cru = map.def.mission?.crucible;
  if (cru && spilled) {
    const ring = [[-1, 0], [2, 0], [-1, 1], [2, 1], [0, -1], [1, -1], [0, 2], [1, 2]].map(([dx, dy]) => ({ x: cru.x + dx!, y: cru.y + dy! }));
    const free = ring.filter((c) => map.char(c.x, c.y) === '.' && !unitAt(s, c.x, c.y)).slice(0, spilled);
    for (const c of free) (s.lava ??= {})[`${c.x},${c.y}`] = 0;
    pushLog(ctx, 'crucibleSpilled', { n: free.length }, 'danger');
  }
  s.activeHeroId = null;
  s.phase = 'heroes';
  ctx.events.push({ type: 'section', mapId: map.def.id });
  revealArea(ctx, map.def.startArea);
  pushLog(ctx, 'mapIntro', { text: ref.intro(map.def.id, s.chapter) }, 'system');
  if (carry?.lostTurn) {
    // every hero loses the first turn: the Hollow plays straight away (MISIONES II-3a)
    pushLog(ctx, 'lostTurn', {}, 'danger');
    for (const h of heroes(s)) { h.activated = true; h.ap = 0; }
    runHollowTurn(ctx);
  }
  fire(ctx, { type: 'start' });
}

/** The east end of the bridge (`=` and `-`): beyond it a hero has crossed the gully (MISIONES II-3b). */
export function bridgeEnd(map: GameMap): number {
  let end = -1;
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.terrainAt(x, y).kind === 'platform') end = Math.max(end, x);
  return end;
}

/** End of the Hollow turn on the root bridge (MISIONES II-3b): roots grow across the easternmost row of the bridge with a free cell, one on each; shut end to end, the Hollow wins. */
function rootStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const r = map.def.mission?.roots;
  if (!r || s.phase !== 'enemies') return;
  const grower = enemies(s).find((e) => e.defId === r.grower && !e.dead);
  if (!grower) return;
  const bridge: Cell[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.char(x, y) === '=') bridge.push({ x, y });
  const free = bridge.filter((b) => !unitAt(s, b.x, b.y)), front = Math.max(...free.map((b) => b.x));
  for (const c of free.filter((b) => b.x === front)) {
    const id = `${r.defId}_${c.x}_${c.y}_${s.round}`;
    s.units[id] = makeUnit(id, r.defId, c.x, c.y, nameFor(s, map.def, r.defId));
    s.units[id].awake = true;
    ctx.events.push({ type: 'spawned', unitId: id, x: c.x, y: c.y });
  }
  if (free.length) pushLog(ctx, 'rootGrows', { unit: U(grower) }, 'danger');
  if (bridge.every((b) => unitAt(s, b.x, b.y)?.defId === r.defId)) hollowWins(ctx, 'bridgeBlocked');
}

/** Start of the Hollow turn in the heart of sap (MISIONES II-3b): one fallen heart with a monster beside it beats again. */
function heartStep(ctx: Ctx): void {
  const { s } = ctx;
  const h = ctx.map.def.mission?.hearts;
  if (!h) return;
  const heart = enemies(s).find((u) => u.defId === h.defId && u.dead && !unitAt(s, u.x, u.y)
    && enemies(s).some((e) => !e.dead && e.defId !== h.defId && cellsOf(e).some((c) => chebyshev(c, u) === 1)));
  if (!heart) return;
  Object.assign(heart, { dead: false, hp: h.regrow, statuses: [] });
  ctx.events.push({ type: 'spawned', unitId: heart.id, x: heart.x, y: heart.y });
  pushLog(ctx, 'heartRegrows', {}, 'danger');
}

/** End of round: the escorted cart rolls one cell along the path unless a monster stands next to it (MISIONES I-3). */
function escortStep(ctx: Ctx): boolean {
  const { s, map } = ctx;
  const esc = map.def.mission?.escort;
  const cart = esc && npcs(s).find((u) => u.defId === esc.defId && !u.dead);
  if (!cart) return false;
  if (enemies(s).some((e) => !e.dead && chebyshev(e, cart) <= 1)) { pushLog(ctx, 'escortHeld', { unit: U(cart) }, 'danger'); return false; }
  const ahead = ORTHOGONAL.map((d) => ({ x: cart.x + d.x, y: cart.y + d.y }))
    .find((c) => map.inBounds(c.x, c.y) && '=Z'.includes(map.char(c.x, c.y)) && !cellsOf(cart).some((o) => o.x === c.x && o.y === c.y));
  if (!ahead) return false;
  // a hero in the way steps off the road; a monster holds it there
  const blocker = unitAt(s, ahead.x, ahead.y);
  if (blocker?.side === 'hero') shoveAside(ctx, blocker, ahead, cart);
  if (unitAt(s, ahead.x, ahead.y)) { pushLog(ctx, 'escortBlocked', { unit: U(cart) }, 'info'); return false; }
  const from = { x: cart.x, y: cart.y };
  cart.tail = { x: from.x - ahead.x, y: from.y - ahead.y };
  cart.x = ahead.x; cart.y = ahead.y;
  ctx.events.push({ type: 'moved', unitId: cart.id, path: [from, ahead], mode: 'walk' });
  setObjective(ctx, s.objective.id, Math.min(s.objective.total, s.objective.progress + 1));
  if (!map.isExit(ahead.x, ahead.y)) return false;
  pushLog(ctx, 'escortArrived', { unit: U(cart) }, 'system');
  heroesWin(ctx);
  return true;
}

/** End of each Hollow turn: bramble creeps over one free floor cell next to a living root (MISIONES I-3). */
function overgrow(ctx: Ctx): void {
  const { s, map } = ctx;
  const kind = map.def.mission?.overgrowth;
  if (!kind) return;
  const free: Cell[] = [];
  for (const r of enemies(s)) {
    if (r.dead || r.defId !== kind) continue;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const x = r.x + dx, y = r.y + dy;
      if (!map.inBounds(x, y) || map.char(x, y) !== '.' || unitAt(s, x, y) || objectAt(s, x, y) || free.some((c) => c.x === x && c.y === y)) continue;
      free.push({ x, y });
    }
  }
  if (!free.length) return;
  const c = free[randomInt(s, free.length)]!;
  const o: MapObject = { id: `bramble_${c.x}_${c.y}`, kind: 'bramble', x: c.x, y: c.y, state: 'grown' };
  s.objects[o.id] = o;
  ctx.events.push({ type: 'object', objectId: o.id, state: o.state });
  pushLog(ctx, 'brambleGrows', {}, 'danger');
}

export function summon(ctx: Ctx, by: Unit, count: number, kind?: string): number {
  const defId = kind ?? unitDef(by).summon ?? 'hollow_guard';
  const n = spawnAt(ctx, defId, count);
  if (n) pushLog(ctx, 'summons', { unit: U(by), n, summon: ref.unit({ defId, name: nameFor(ctx.s, ctx.map.def, defId) }) }, 'danger');
  return n;
}

/** The points where up to `count` more of a kind would come in now: free, and never past the group's size for this party (§15). */
export function freeSpawns(s: GameState, defId: string, count: number, points: Cell[] = getMap(s.mapId).def.reinforcementSpawns): Cell[] {
  const map = getMap(s.mapId), size = groupSize(defId, heroes(s).length);
  const room = size.commons + size.captains - enemies(s).filter((x) => !x.dead && x.defId === defId).length;
  const on = (p: Cell) => (map.def.upper ? p.z ?? 0 : undefined);
  return points.filter((p) => map.inBounds(p.x, p.y) && !unitAt(s, p.x, p.y, on(p)) && isWalkable(s, map, p.x, p.y, on(p))).slice(0, Math.max(0, Math.min(count, room)));
}

/** Brings up to `count` monsters of a kind in at free reinforcement points, never past the group's size. */
export function spawnAt(ctx: Ctx, defId: string, count: number, points: Cell[] = ctx.map.def.reinforcementSpawns, from?: SpawnFrom): number {
  const { s, map } = ctx;
  let n = 0;
  for (const sp of points) {
    if (n >= count) break;
    if (sp.z && !map.def.upper ? unitAt(s, sp.x, sp.y, sp.z) || !isWalkable(s, map, sp.x, sp.y, sp.z) : !freeSpawns(s, defId, 1, [sp]).length) continue;
    let idx = Object.keys(s.units).length + 1;
    while (s.units[`r${idx}_${defId}`]) idx++;
    const id = `r${idx}_${defId}`;
    const body = makeUnit(id, defId, sp.x, sp.y, nameFor(s, map.def, defId));
    if (UNIT_DEFS[defId]?.large || UNIT_DEFS[defId]?.size) { const tail = tailFor(s, map, body, sp); if (!tail) continue; body.tail = tail; } // no room for the whole body here
    if (sp.z) body.z = sp.z;
    s.units[id] = body;
    s.units[id].awake = true;
    if (s.act === 2) s.units[id].act = 2;
    // a newcomer shares the relic of its group while any of it still stands
    const shared = isBoss(s.units[id]) ? undefined : enemies(s).find((x) => !x.dead && x.defId === defId && x.relic)?.relic;
    if (shared) s.units[id].relic = shared;
    s.units[id].maxHp = s.units[id].hp = maxHpOf(s.units[id]);
    ctx.events.push({ type: 'spawned', unitId: id, ...at(sp.x, sp.y, sp.z), ...(from ? { from } : {}) });
    n++;
  }
  return n;
}

// ====================================================================== targeting (shared with UI previews)

export function isUnitVisible(s: GameState, map: GameMap, u: Unit): boolean {
  if (u.side === 'hero' || map.def.mission?.relief || map.def.mission?.open) return true; // an ambush in the open hides no one
  if (u.downed && u.hidden) u = { ...u, ...u.hidden }; // off the board, but there it lies (undying.ts)
  const area = map.areaAt(u.x, u.y, u.z);
  if (area && s.scouted?.includes(area)) return true;
  if (area && !s.revealedAreas.includes(area)) return false;
  if (u.dead) return true;
  return heroes(s).some((h) => !h.downed && !h.hidden && ((area && map.areaAt(h.x, h.y, h.z) === area) || hasLineOfSight(s, map, h, u)));
}

/** Throws a RuleError describing why the ability cannot be used now on that target. */
export function validateAbility(s: GameState, map: GameMap, hero: Unit, a: AbilityDef, target: Target): void {
  if (a.weapon ? hero.equipment.weapon !== a.weapon : !abilitiesOf(hero).includes(a.id)) fail('unknownToHero');
  const why = unmet(s, map, hero, a);
  if (why) fail(why, { ability: A(a.id) });
  if (a.heroic && hero.heroicUsed) fail('heroicUsed');
  if ((hero.fatigue ?? 0) + fatigueCostOf(hero, a) > staminaOf(hero)) fail('tooTired', { ability: A(a.id) });
  if (hero.ap < actionCostOf(hero, a)) fail('noAp');
  if (a.oncePerActivation !== false && hero.usedThisActivation.includes(a.id)) fail('oncePerActivation', { ability: A(a.id) });
  validateTarget(s, map, hero, a, target);
}

/** The target half of `validateAbility`, without costs or uses. */
export function validateTarget(s: GameState, map: GameMap, hero: Unit, a: AbilityDef, target: Target): void {
  const range = abilityRange(hero, a) + (a.targeting === 'enemy' && a.range > 1 ? rangeBonusOf(s, map, hero, a) : 0);
  switch (a.targeting) {
    case 'enemy': {
      const t = target.unitId ? s.units[target.unitId] : undefined;
      if (!t || t.side !== 'enemy' || t.dead) fail('pickEnemy');
      if (!isUnitVisible(s, map, t!)) fail('cannotSeeEnemy');
      const from = aimFrom(s, map, hero, t!, a);
      if (far(s, from, t!) > range) fail('targetOutOfRange');
      // a blade does not reach over a cliff edge taller than ELEVATION_RULES.meleeLevels
      if (a.style === 'melee' && levelGap(map, hero, t!) > map.rules.meleeLevels) fail('targetOutOfRange');
      // nor through a gate that only lets shots and steps by
      if (a.los && from === hero && !hasLineOfSight(s, map, a.style === 'melee' ? at(hero.x, hero.y, hero.z) : hero, t!)) fail('noLos');
      if (a.special === 'flock' && isBoss(t!)) fail('notHerald');
      break;
    }
    case 'ally': case 'allyOrSelf': {
      const t = target.unitId ? s.units[target.unitId] : undefined;
      if (!t || t.dead || (t.side !== 'hero' && !(t.levy && a.special === 'heal'))) fail('pickAlly');
      if (a.targeting === 'ally' && t!.id === hero.id) fail('otherAlly');
      if (a.special === 'full_revive' ? !t!.downed : t!.downed && a.special !== 'heal') fail(a.special === 'full_revive' ? 'reviveOnlyDowned' : 'allyDowned', { hero: U(t!) });
      if (far(s, hero, t!) > range) fail('allyOutOfRange');
      if (rockBetween(s, map, hero, t!)) fail('noLos');
      if (a.los && t!.id !== hero.id && !hasLineOfSight(s, map, hero, t!)) fail('noLos');
      break;
    }
    case 'cell': case 'area': {
      const c = target.cell;
      if (!c || !map.inBounds(c.x, c.y)) fail('pickCell');
      const from = aimFrom(s, map, hero, c!, a);
      if (far(s, a.special === 'reappear' ? hero.hidden! : from, c!) > range) fail('cellOutOfRange');
      if (a.los && from === hero && !(c!.x === hero.x && c!.y === hero.y) && !hasLineOfSight(s, map, hero, c!)) fail('noLos');
      const area = map.areaAt(c!.x, c!.y, c!.z);
      if (area && !s.revealedAreas.includes(area)) fail('unexplored');
      if (a.special === 'teleport' || a.special === 'reappear') {
        if (rockBetween(s, map, a.special === 'reappear' ? hero.hidden! : hero, c!)) fail('noLos');
        if (!isWalkable(s, map, c!.x, c!.y, c!.z) || unitAt(s, c!.x, c!.y, c!.z ?? 0)) fail('cellMustBeFree');
      }
      if (a.special === 'disengage') {
        const reach = computeReach(s, map, hero, 3);
        if (!pathFromReach(map, reach, c!) || unitAt(s, c!.x, c!.y, c!.z ?? 0)) fail('cannotReach');
      }
      break;
    }
    case 'self': break;
  }
  validateSpecTarget(s, map, hero, a, target.cell);
}

export function areaCells(map: GameMap, c: Cell, r: number): Cell[] {
  const out: Cell[] = [];
  for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) if (map.inBounds(x, y)) out.push({ x, y });
  return out;
}

// ====================================================================== hero actions

function doMove(ctx: Ctx, hero: Unit, to: Cell): void {
  const { s, map } = ctx;
  if (hasStatus(hero, 'immobilized')) fail('immobilizedNoMove', { hero: U(hero) });
  // climbing out of a pit is an action that leads to an adjacent free cell (§14)
  if (!hero.z && map.terrainAt(hero.x, hero.y).kind === 'pit') {
    if (chebyshev(hero, to) !== 1 || !isWalkable(s, map, to.x, to.y) || unitAt(s, to.x, to.y)) fail('climbAdjacent');
    spendAp(hero);
    hero.usedThisActivation.push('moved');
    walkPath(ctx, hero, [{ x: hero.x, y: hero.y }, to], 'leap');
    return;
  }
  const budget = moveBudgetOf(hero, s);
  if (budget <= 0) fail('noMovement');
  const reach = computeReach(s, map, hero, budget);
  let path = pathFromReach(map, reach, to);
  if (!path || path.length < 2) fail('unreachable');
  // a leap down ends the move where it lands: what was to come after it is another one
  const leap = path!.findIndex((c, i) => i > 0 && linkBetween(map, path![i - 1]!, c)?.fall);
  if (leap > 0) { path = path!.slice(0, leap + 1); to = path[leap]!; }
  if (unitAt(s, to.x, to.y, to.z ?? 0) || !isWalkable(s, map, to.x, to.y, to.z)) fail('occupied');
  payMove(ctx, hero, reach.get(reachKey(map, to))!.cost);
  walkPath(ctx, hero, path!, 'walk');
  escortFollows(ctx, hero);
}

/** Takes the points of a move from what is left of the turn, a further Mover action and fatigue. */
function payMove(ctx: Ctx, hero: Unit, cost: number): void {
  if (cost > hero.move && hero.ap > 0) {
    spendAp(hero);
    hero.move += movementOf(hero, ctx.s);
  }
  // points still missing are bought with fatigue (§5)
  if (cost > hero.move) { hero.fatigue += cost - hero.move; hero.move = cost; }
  hero.move -= cost;
  hero.usedThisActivation.push('moved');
}

/** Beside a floor that fell, one point of movement takes a hero down after it, and ends the turn (sinking.ts). */
function leapDown(ctx: Ctx, hero: Unit): void {
  if (!onBrink(ctx.s, ctx.map, hero)) fail('noBrink');
  if (hasStatus(hero, 'immobilized')) fail('immobilizedNoMove', { hero: U(hero) });
  if (moveBudgetOf(hero, ctx.s) < 1) fail('noMovement');
  payMove(ctx, hero, 1);
  plunge(ctx, hero);
}

/** A move out of turn, paid with the points another hero's feat gave (hold_the_line). */
function marchMove(ctx: Ctx, hero: Unit, to: Cell): void {
  const { s, map } = ctx, m = hero.march!;
  if (hasStatus(hero, 'immobilized')) fail('immobilizedNoMove', { hero: U(hero) });
  if (!hero.z && map.terrainAt(hero.x, hero.y).kind === 'pit') fail('unreachable');
  const reach = computeReach(s, map, hero, m.points), path = pathFromReach(map, reach, to);
  if (!path || path.length < 2 || path.some((c, i) => i > 0 && linkBetween(map, path[i - 1]!, c)?.fall)) fail('unreachable');
  if (unitAt(s, to.x, to.y, to.z ?? 0) || !isWalkable(s, map, to.x, to.y, to.z)) fail('occupied');
  m.points -= reach.get(reachKey(map, to))!.cost;
  const before = ctx.events.length;
  walkPath(ctx, hero, path!, 'walk');
  // a trap or a fall ends the march, as it ends any move
  if (m.points <= 0 || hero.x !== to.x || hero.y !== to.y || ctx.events.slice(before).some((e) => e.type === 'trap')) delete hero.march;
  escortFollows(ctx, hero);
  omenAfterHeroMove(ctx, hero);
  afterHeroAction(ctx);
}

/** Back on the board (vanish): on `to`, or on the token's own cell or the nearest free one. */
function reappear(ctx: Ctx, hero: Unit, to?: Cell): void {
  const token = hero.hidden!;
  delete hero.hidden;
  const free = isWalkable(ctx.s, ctx.map, token.x, token.y, token.z ?? 0) && !unitAt(ctx.s, token.x, token.y, token.z ?? 0);
  const cell = to ?? (free ? token : nearestFree(ctx, token) ?? token);
  hero.x = token.x; hero.y = token.y; if (token.z) hero.z = token.z;
  pushLog(ctx, 'reappears', { hero: U(hero) }, 'info');
  walkPath(ctx, hero, [token, cell], 'teleport');
}

/** Movement points a hero can still reach this turn: the pool, one more Mover action, and fatigue up to the Aliento. */
export function moveBudgetOf(hero: Unit, s: GameState): number {
  if (hasStatus(hero, 'immobilized')) return 0;
  return hero.move + (hero.ap > 0 ? movementOf(hero, s) : 0) + Math.max(0, staminaOf(hero) - (hero.fatigue ?? 0));
}

/** Moves along a path, triggering traps and terrain, picking up loot and revealing areas. Shared with the AI. */
export function walkPath(ctx: Ctx, u: Unit, path: Cell[], mode: 'walk' | 'teleport' | 'leap'): void {
  const { s } = ctx, was = { x: u.x, y: u.y };
  let stopAt = path.length - 1;
  let trap: MapObject | undefined, fell = false, gap: Cell | undefined;
  const here = ctx.map.def.id;
  for (let i = 1; i < path.length; i++) {
    if (u.side === 'enemy' && !unitDef(u).flying && snareAt(s, path[i])) { stopAt = i; break; }
    // a jump that asks for a test and fails it ends in the gap
    if (mode === 'walk' && !unitDef(u).flying && linkBetween(ctx.map, path[i - 1], path[i])?.test && !attributeTest(ctx, u, 'instinct')) {
      stopAt = i - 1; gap = { x: Math.round((path[i - 1].x + path[i].x) / 2), y: Math.round((path[i - 1].y + path[i].y) / 2) }; break;
    }
    const t = u.side === 'hero' ? objectAt(s, path[i].x, path[i].y, ['trap'], path[i].z ?? 0) : undefined;
    if (t && t.state === 'armed' && (mode === 'walk' || i === path.length - 1)) { stopAt = i; trap = t; break; }
    if (path[i].z) continue; // pits and stepping stones lie on the ground, not on a deck over it
    // falling into a pit ends the movement (§14); a large monster walks over it (§15)
    if (!u.tail && !unitDef(u).flying && ctx.map.terrainAt(path[i].x, path[i].y).kind === 'pit') { stopAt = i; break; }
    // every jump onto a stepping stone is an Instinct test; a miss ends the move in the river
    if (mode === 'walk' && snares(ctx, u, path[i])) { stopAt = i; break; }
    if (mode === 'walk' && !u.tail && !unitDef(u).flying && ctx.map.terrainAt(path[i].x, path[i].y).kind === 'stepstone' && !attributeTest(ctx, u, 'instinct')) { stopAt = i; fell = true; break; }
  }
  const final = path.slice(0, stopAt + 1);
  const last = final[final.length - 1];
  if (final.length >= 2) {
    const prev = final[final.length - 2];
    u.facing = Math.atan2(last.x - prev.x, last.y - prev.y);
  }
  // a large monster moves as one cell and then re-places its body in any orientation that fits (§15)
  // shortcut: with no orientation free it keeps the old one, which may overlap; the AI only picks ends that fit
  if (u.tail) u.tail = tailFor(s, ctx.map, u, last) ?? u.tail;
  u.x = last.x; u.y = last.y;
  if (last.z) u.z = last.z; else delete u.z;
  carryLoad(ctx, u);
  const drop = mode === 'walk' && final.length > 1 ? linkBetween(ctx.map, final.at(-2)!, last)?.fall : undefined;
  if (drop && final.length > 2) ctx.events.push({ type: 'moved', unitId: u.id, path: final.slice(0, -1), mode });
  ctx.events.push({ type: 'moved', unitId: u.id, path: drop ? final.slice(-2) : final, mode: drop ? 'leap' : mode });
  // a lift stays where its last passenger got off
  if (ctx.map.def.lifts) for (let i = 1; i < final.length; i++) {
    const l = ctx.map.liftBetween(final[i - 1]!, final[i]!), o = l && s.objects[l.id];
    if (!o) continue;
    o.state = ctx.map.levelAt(final[i]!.x, final[i]!.y) > ctx.map.levelAt(final[i - 1]!.x, final[i - 1]!.y) ? 'high' : 'low';
    ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: u.id });
  }
  if (u.side === 'hero') {
    for (const c of final) {
      const area = ctx.map.areaAt(c.x, c.y, c.z);
      if (area) revealArea(ctx, area);
    }
    pickupLoot(ctx, u);
    walked(ctx, u);
  }
  enterTerrain(ctx, u, mode === 'walk' && !u.tail ? final.slice(1) : [last]);
  if (gap && !u.dead && !u.downed) fall(ctx, u, gap.x, gap.y);
  if (drop) for (const attr of ['strength', 'instinct'] as const) if (!u.downed && !attributeTest(ctx, u, attr)) dealDamage(ctx, u, drop, 'fall', true);
  if (fell && !u.dead && !u.downed) fallIntoRiver(ctx, u, final.length >= 2 ? final[final.length - 2] : last);
  if (trap && !u.dead && !u.downed) triggerTrap(ctx, u, trap);
  springSnare(ctx, u);
  if (u.side === 'hero') heroMoved(ctx, u, was);
  if (unitDef(u).trail) {
    const body = cellsOf(u);
    for (const c of final.slice(0, -1)) if (!body.some((b) => b.x === c.x && b.y === c.y)) (s.trails ??= []).push({ x: c.x, y: c.y, by: u.id });
  }
  afterSteps(ctx, u, final, mode === 'walk');
  sinkBehind(ctx, u, final);
  if (u.side === 'hero' && !u.downed) fire(ctx, { type: 'enters', unit: u }, u);
  if (ctx.map.def.id !== here) return; // the section ended with this step
  emberAfterMove(ctx, u);
  breakOut(ctx, u);
  leaves(ctx, u);
  if (ctx.map.def.id !== here) return;
  allOut(ctx, u);
  if (ctx.map.def.mission?.plan && u.side === 'hero' && !u.downed && u.inventory.includes(PLAN) && ctx.map.isExit(u.x, u.y)) {
    u.inventory.splice(u.inventory.indexOf(PLAN), 1);
    pushLog(ctx, 'planEscapes', { unit: U(u) }, 'system');
    setObjective(ctx, 'plan', 1);
    heroesWin(ctx);
  }
}

/** The Casting Channel (MISIONES II-1b): with every standing hero on an exit, the section is won. */
function allOut(ctx: Ctx, u: Unit): void {
  const m = ctx.map.def.mission;
  if (u.side !== 'hero' || !(m?.flow || m?.summit || m?.roots || m?.descent || m?.ascent)) return;
  const standing = heroes(ctx.s).filter((h) => !h.downed);
  // over the root bridge (MISIONES II-3b) and down the last grate (FIN-A) the far side counts: two exits could never hold the whole party
  const across = m.roots ? (h: Unit) => h.x > bridgeEnd(ctx.map)
    : m.descent ? (h: Unit) => ctx.map.areaAt(h.x, h.y) === m.descent
      : (h: Unit) => ctx.map.isExit(h.x, h.y);
  if (!standing.length || !standing.every(across)) return;
  pushLog(ctx, m.roots ? 'gullyCrossed' : m.descent ? 'descentDone' : m.summit ? 'summitReached' : 'allOut', {}, 'system');
  heroesWin(ctx);
}

/** End of the Hollow turn (MISIONES II-1b): the lava front moves one column east on its rows, unless a floodgate holds it. */
function flowStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const flow = map.def.mission?.flow;
  if (!flow) return;
  const front = (Number(s.flags['lavaFront']) || 0) + 1;
  s.flags['lavaFront'] = front;
  let spread = false;
  for (const row of flow.rows) {
    const held = Object.entries(flow.gates).some(([id, rows]) => rows.includes(row) && s.objects[id]?.state === 'pulled' && s.objects[id]!.x <= front);
    if (held || !map.inBounds(front, row) || map.char(front, row) !== '.' || kindAt(s, map, front, row) === 'lava') continue;
    (s.lava ??= {})[`${front},${row}`] = 0;
    spread = true;
  }
  if (spread) { pushLog(ctx, 'lavaAdvances', {}, 'danger'); ctx.events.push({ type: 'lava' }); }
}

/** The Crucible pours (MISIONES II-1b): straight lines from its sides to the wall turn to lava until the end of next round. */
function pour(ctx: Ctx, pourer: Unit): void {
  const { s, map } = ctx;
  const cru = map.def.mission?.crucible;
  const pot = cru && enemies(s).find((e) => e.defId === cru.defId && !e.dead);
  if (!pot || chebyshev(pourer, pot) > 1) return;
  const body = cellsOf(pot), mine = cellsOf(pourer);
  const xs = [...new Set(body.map((c) => c.x))], ys = [...new Set(body.map((c) => c.y))];
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const lines: Cell[][] = [];
  const run = (x: number, y: number, dx: number, dy: number) => {
    const line: Cell[] = [];
    for (let cx = x, cy = y; map.inBounds(cx, cy) && map.terrainAt(cx, cy).walk; cx += dx, cy += dy) line.push({ x: cx, y: cy });
    lines.push(line);
  };
  for (const x of xs) { run(x, minY - 1, 0, -1); run(x, maxY + 1, 0, 1); }
  for (const y of ys) { run(minX - 1, y, -1, 0); run(maxX + 1, y, 1, 0); }
  // the herald never pours onto the line it stands in
  const cells = lines.filter((l) => !l.some((c) => mine.some((m) => m.x === c.x && m.y === c.y))).flat();
  if (!cells.length) return;
  for (const c of cells) if (map.terrainAt(c.x, c.y).kind !== 'lava') (s.lava ??= {})[`${c.x},${c.y}`] = s.round + 1;
  pushLog(ctx, 'cruciblePours', { unit: U(pourer) }, 'danger');
  ctx.events.push({ type: 'lava' });
  // whoever stands in the stream is caught as if stepping on lava
  for (const h of heroes(s)) if (!h.downed && cells.some((c) => c.x === h.x && c.y === h.y)) enterTerrain(ctx, h, [{ x: h.x, y: h.y }]);
}

/** Chain Jailer (MISIONES §5.1): drags the target up to `n` cells towards it. */
export function pull(ctx: Ctx, from: Unit, target: Unit, n: number): void {
  if (!unitDef(target).movement || standsFirm(ctx, from, target) || heldFast(ctx, target)) return;
  const was = { x: target.x, y: target.y };
  const z = target.z ?? 0;
  const path = [at(target.x, target.y, z)];
  for (let i = 0; i < n && chebyshev(from, target) > 1; i++) {
    const nx = target.x + Math.sign(from.x - target.x), ny = target.y + Math.sign(from.y - target.y);
    if (!isWalkable(ctx.s, ctx.map, nx, ny, z) || !ctx.map.canClimb(target.x, target.y, nx, ny, z, z) || unitAt(ctx.s, nx, ny, z)) break;
    target.x = nx; target.y = ny;
    path.push(at(nx, ny, z));
  }
  if (path.length < 2) return;
  ctx.events.push({ type: 'moved', unitId: target.id, path, mode: 'knockback' });
  pushLog(ctx, 'pulledIn', { unit: U(target), by: U(from) }, 'combat');
  enterTerrain(ctx, target, path.slice(1));
  if (target.side === 'hero') heroMoved(ctx, target, was);
  foeShoved(ctx, from, target);
  springSnare(ctx, target);
  sinkBehind(ctx, target, path);
}

/** A monster (not the herald) on an exit leaves the board through the city gate (MISIONES INT-B). */
function breakOut(ctx: Ctx, u: Unit): void {
  if (breakThrough(ctx, u)) return;
  const total = ctx.map.def.mission?.breakout;
  if (!total || u.side !== 'enemy' || u.dead || isBoss(u) || !ctx.map.isExit(u.x, u.y)) return;
  u.dead = true;
  u.escaped = true;
  ctx.s.escaped = (ctx.s.escaped ?? 0) + 1;
  pushLog(ctx, 'monsterEscapes', { unit: U(u), n: ctx.s.escaped, total }, 'danger');
  if (ctx.s.escaped >= total) hollowWins(ctx, 'breachLost');
}

/** Trying to close a fissure (MISIONES INT-B): only its secret attribute works, and a wrong one is ruled out. */
function closeFissure(ctx: Ctx, hero: Unit, o: MapObject, choice?: FissureAttribute): void {
  const { s } = ctx;
  if (o.state !== 'active') fail('fissureClosed');
  const left = (['strength', 'knowledge', 'instinct'] as const).filter((a) => !o.ruledOut?.includes(a));
  // without a choice (bots), the hero tries its best attribute not yet ruled out
  const attr = choice ?? [...left].sort((a, b) => attributeOf(hero, b) - attributeOf(hero, a))[0];
  if (!left.includes(attr)) fail('fissureRuledOut', { attribute: { msg: { key: `attr_${attr}` as MsgKey } } });
  spendAp(hero);
  if (attr !== o.attribute) {
    (o.ruledOut ??= []).push(attr);
    pushLog(ctx, 'fissureNot', { hero: U(hero), attribute: { msg: { key: `attr_${attr}` as MsgKey } } }, 'info');
    ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: hero.id });
    return;
  }
  if (!attributeTest(ctx, hero, attr)) { pushLog(ctx, 'fissureResists', { hero: U(hero) }, 'info'); return; }
  o.state = 'idle';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'idle', byId: hero.id });
  const closed = Object.values(s.objects).filter((x) => x.kind === 'fissure' && x.state === 'idle').length;
  pushLog(ctx, 'fissureCloses', { hero: U(hero), n: closed, total: ctx.map.def.mission?.fissures?.length ?? closed }, 'system');
  setObjective(ctx, 'fissures', closed);
  if (Object.values(s.objects).every((x) => x.kind !== 'fissure' || x.state === 'idle')) heroesWin(ctx);
}

/** A missed jump onto a stepping stone: the river carries the figure to the nearest free shallows (or back where it jumped
 *  from), hurts 1, puts out Burning and ends its movement. */
function fallIntoRiver(ctx: Ctx, u: Unit, from: Cell): void {
  const { s, map } = ctx;
  const free = (x: number, y: number) => map.inBounds(x, y) && map.terrainAt(x, y).kind === 'water' && isWalkable(s, map, x, y) && !unitAt(s, x, y);
  let to: Cell = from;
  search: for (let r = 1; r <= 4; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !free(u.x + dx, u.y + dy)) continue;
    to = { x: u.x + dx, y: u.y + dy };
    break search;
  }
  ctx.events.push({ type: 'moved', unitId: u.id, path: [{ x: u.x, y: u.y }, to], mode: 'leap' });
  u.x = to.x; u.y = to.y; delete u.z;
  pushLog(ctx, 'stoneFall', { unit: U(u) }, 'danger');
  removeStatus(ctx, u, 'burning');
  if (u.side === 'hero') u.move = 0;
  dealDamage(ctx, u, 1, 'river', true);
  if (isBoss(u) && u.dead) bossDefeated(ctx, u);
}

/** Entering cells (§14): water puts out Burning, lava burns 1, a pit hurts 2. */
const TERRAIN_HARM: Record<string, number> = { lava: 1, pit: 2 };
/** What the ground itself does to a hero who takes this path: harm at once, and whether it sets them alight. */
export function pathHarm(s: GameState, map: GameMap, path: Cell[]): { harm: number; burns: boolean } {
  const ground = path.slice(1).filter((c) => !c.z);
  return { harm: ground.reduce((n, c) => n + (TERRAIN_HARM[kindAt(s, map, c.x, c.y)] ?? 0), 0), burns: ground.some((c) => s.trails?.some((t) => t.x === c.x && t.y === c.y)) };
}
function enterTerrain(ctx: Ctx, u: Unit, cells: Cell[]): void {
  for (const c of cells) {
    if (u.dead || u.downed) return;
    const kind = terrainKindOf(ctx, u, c);
    if (u.side === 'hero' && ctx.s.trails?.some((t) => t.x === c.x && t.y === c.y)) {
      pushLog(ctx, 'slagTrailBurns', { unit: U(u) }, 'danger');
      addStatus(ctx, u, 'burning', 2);
    }
    if (kind === 'water') { removeStatus(ctx, u, 'burning'); fillBucket(ctx, u); }
    else if (kind === 'lava' || kind === 'pit') {
      pushLog(ctx, kind === 'lava' ? 'lavaBurn' : 'pitFall', { unit: U(u) }, 'danger');
      dealDamage(ctx, u, TERRAIN_HARM[kind]!, kind, true);
      if (isBoss(u) && u.dead) bossDefeated(ctx, u);
    }
  }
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
  const o = objectAt(ctx.s, u.x, u.y, ['loot'], u.z ?? 0);
  if (!o || o.state === 'taken' || !o.loot?.length) return;
  emptyChest(ctx, u, o);
  o.loot = [];
  o.state = 'taken';
  ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: u.id });
}

function giveLoot(ctx: Ctx, hero: Unit, items: string[], objectId?: string, told = false): void {
  if (!items.length) return;
  hero.inventory.push(...items);
  (ctx.s.found ??= []).push(...items);
  ctx.s.stats[hero.id].loot += items.length;
  if (!told) ctx.events.push({ type: 'loot', heroId: hero.id, itemIds: [...items], objectId });
  pushLog(ctx, 'obtains', { hero: U(hero), items: { list: items.map(I) } }, 'loot');
}

/** What a chest, a sarcophagus or something lying about holds: fixed things, and results drawn from the pools it names (loot.ts). */
function emptyChest(ctx: Ctx, hero: Unit, o: MapObject): void {
  const { s } = ctx, loot = o.loot ?? [], who = { hero: U(hero) };
  giveLoot(ctx, hero, loot.filter((x) => !poolOf(x)), o.id);
  for (const pool of loot.flatMap((x) => poolOf(x) ?? [])) {
    const d = drawPool(s, pool);
    if (d.kept && d.items.length) {
      hero.inventory.push(...d.items);
      s.stats[hero.id].loot += d.items.length;
      pushLog(ctx, 'findsKept', { ...who, items: { list: d.items.map(I) } }, 'loot');
    } else giveLoot(ctx, hero, d.items, o.id, true);
    if (d.gold) { s.goldFound = (s.goldFound ?? 0) + d.gold; pushLog(ctx, 'findsGold', { ...who, n: d.gold }, 'loot'); }
    ctx.events.push({ type: 'loot', heroId: hero.id, itemIds: d.items, objectId: o.id, ...(d.gold ? { gold: d.gold } : {}), found: d.event ?? d.entry.kind });
    if (d.entry.kind === 'empty') pushLog(ctx, 'findsNothing', who, 'info');
    if (d.event === 'respite') {
      pushLog(ctx, 'findsRespite', who, 'info');
      for (const h of heroes(s)) if (living(h)) { h.fatigue = Math.max(0, h.fatigue - 1); if (h.hp < maxHpOf(h)) heal(ctx, hero, h, 2); }
    } else if (d.event === 'whisper') { pushLog(ctx, 'findsWhisper', who, 'danger'); drawOmen(ctx); } else if (d.event === 'ambush') {
      // whoever was guarding it: one more of the kind there is most of
      const count = new Map<string, number>();
      for (const e of enemies(s)) if (!e.dead && !isBoss(e) && unitDef(e).movement) count.set(e.defId, (count.get(e.defId) ?? 0) + 1);
      const kind = [...count].sort((p, q) => q[1] - p[1] || p[0].localeCompare(q[0]))[0]?.[0];
      pushLog(ctx, kind && spawnAt(ctx, kind, 1) ? 'findsAmbush' : 'findsNoAmbush', who, 'danger');
    }
  }
  moment(ctx, hero, 'chest');
  fieldMoment(ctx, 'chest');
}

function markUsed(hero: Unit, a: AbilityDef): void {
  hero.ap -= actionCostOf(hero, a);
  if (a.id === weaponSkillOf(hero)) delete hero.freeAttack;
  hero.fatigue = (hero.fatigue ?? 0) + fatigueCostOf(hero, a);
  if (a.heroic) hero.heroicUsed = true;
  hero.usedThisActivation.push(a.id);
}

function doAbility(ctx: Ctx, hero: Unit, abilityId: string, target: Target): void {
  const { s, map } = ctx;
  const a = castAs(hero, ABILITIES[abilityId] ?? fail('unknownAbility'));
  validateAbility(s, map, hero, a, target);
  if (target.second) {
    if (a.special !== 'two_targets' || target.second === target.unitId) fail('pickEnemy');
    validateAbility(s, map, hero, a, { unitId: target.second });
  }
  markUsed(hero, a);
  const tUnit = target.unitId ? s.units[target.unitId] : undefined;
  const cell = target.cell;
  ctx.events.push({
    type: 'abilityCast', unitId: hero.id, abilityId: a.id, style: a.style,
    center: a.targeting==='area' && cell ? at(cell.x, cell.y, cell.z) : undefined,
    targetId: tUnit?.id, cells: a.radius !== undefined ? areaCells(map, a.targeting === 'self' ? hero : cell!, a.radius) : cell ? [cell] : undefined,
  });
  if (a.heroic) pushLog(ctx, 'unleashes', { hero: U(hero), ability: A(a.id) }, 'system');
  playCard(ctx, hero, a, target);
  afterCard(ctx, hero, a, tUnit);
}

function playCard(ctx: Ctx, hero: Unit, a: AbilityDef, target: Target): void {
  const { s, map } = ctx, cell = target.cell, tUnit = target.unitId ? s.units[target.unitId] : undefined;
  if (castSpec(ctx, hero, a, tUnit, cell)) return;
  switch (a.special) {
    case 'double':
      resolveAttack(ctx, hero, tUnit!, a);
      if (!tUnit!.dead) resolveAttack(ctx, hero, tUnit!, a);
      return;
    case 'interception': {
      if (far(s, hero, tUnit!) > 1) {
        const free = areaCells(map, tUnit!, 1).flatMap(({ x, y }): Cell[] => map.surfaces(x, y).map((z) => at(x, y, z)))
          .filter((c) => isWalkable(s, map, c.x, c.y, c.z) && !unitAt(s, c.x, c.y, c.z ?? 0) && meleeReaches(map, c, tUnit!))
          .sort((p, q) => far(s, hero, p) - far(s, hero, q))[0];
        if (!free) fail('noRoomByAlly');
        hero.usedThisActivation.push('moved');
        walkPath(ctx, hero, [{ x: hero.x, y: hero.y, z: hero.z }, free], 'leap');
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
      walkPath(ctx, hero, [{ x: hero.x, y: hero.y, z: hero.z }, cell!], 'teleport');
      return;
    // ---- feats of the roster (docs/HEROES.md)
    case 'bell': {
      const dice = rollDice(s, a.dice!), n = countSymbols(dice).damage;
      for (const h of heroes(s)) if (!h.dead && !h.hidden && within(ctx, h, hero, a.radius!)) heal(ctx, hero, h, n, dice);
      pushLog(ctx, 'bellTolls', { hero: U(hero), n }, 'info');
      return;
    }
    case 'last_round':
      for (const h of heroes(s)) if (living(h) && far(s, h, hero) <= a.radius!) h.fatigue = Math.max(0, h.fatigue - 2);
      pushLog(ctx, 'lastRound', { hero: U(hero) }, 'info');
      return;
    case 'open_page': {
      // every figure beside the caster, friend or foe, under one roll
      const near = Object.values(s.units).filter((u) => u !== hero && !u.dead && !u.downed && u.side !== 'npc' && within(ctx, u, hero, 1) && isUnitVisible(s, map, u));
      attackTargets(ctx, hero, near, a, { ignoreRange: true });
      if (!near.length) pushLog(ctx, 'missesAll', { ability: A(a.id) }, 'info');
      return;
    }
    case 'vanish':
      hero.hidden = { x: hero.x, y: hero.y, ...(hero.z ? { z: hero.z } : {}) };
      Object.assign(hero, OFF_BOARD);
      delete hero.z;
      hero.ap = 0; hero.move = 0;
      pushLog(ctx, 'vanishes', { hero: U(hero) }, 'info');
      return;
    case 'reappear':
      reappear(ctx, hero, cell!);
      return;
    case 'arm':
      hero.armed = a.id;
      return;
    case 'flock':
      for (const e of enemies(s)) if (!e.dead && e.awake && e.defId === tUnit!.defId) addStatus(ctx, e, 'stunned', 1);
      return;
    case 'full_revive':
      tUnit!.downed = false;
      tUnit!.hp = maxHpOf(tUnit!);
      tUnit!.fatigue = 0;
      ctx.events.push({ type: 'revived', unitId: tUnit!.id, byId: hero.id, hpAfter: tUnit!.hp });
      surgeon(ctx, hero, tUnit!);
      return;
    case 'river_run':
      hero.move += 2 * movementOf(hero, s);
      hero.freeAttack = true;
      return;
    case 'march':
      hero.move += movementOf(hero, s);
      tUnit!.march = { by: hero.id, points: movementOf(tUnit!, s) };
      pushLog(ctx, 'holdLine', { hero: U(hero), target: U(tUnit!) }, 'info');
      return;
    case 'two_targets': {
      // without a second choice, the nearest other monster in range and sight
      const legal = (id: string) => { try { validateTarget(s, map, hero, a, { unitId: id }); return true; } catch (e) { if (e instanceof RuleError) return false; throw e; } };
      const other = target.second ? s.units[target.second] : enemies(s).filter((e) => e !== tUnit && legal(e.id)).sort((p, q) => far(s, p, tUnit!) - far(s, q, tUnit!))[0];
      attackTargets(ctx, hero, [tUnit!, ...(other ? [other] : [])], a);
      return;
    }
    case 'detect': {
      let found = 0;
      for (const o of Object.values(s.objects)) {
        if (!within(ctx, hero, o, a.radius ?? 5)) continue;
        if (o.kind === 'trap' && o.state === 'armed') { o.state = 'disarmed'; o.detected = true; found++; ctx.events.push({ type: 'object', objectId: o.id, state: 'disarmed', byId: hero.id }); }
        if (o.kind === 'trapped_chest' && !o.detected && o.state === 'closed') { o.detected = true; found++; ctx.events.push({ type: 'object', objectId: o.id, state: 'disarmed', byId: hero.id }); }
      }
      pushLog(ctx, found === 1 ? 'disarmsOne' : found ? 'disarmsMany' : 'noTrapsNear', { hero: U(hero), n: found }, 'info');
      return;
    }
    case 'heal': {
      const dice = rollDice(s, attackDiceOf(hero, a, s));
      const amount = 1 + countSymbols(dice).damage + healBonusOf(hero);
      const healed = heal(ctx, hero, tUnit!, amount, dice);
      pushLog(ctx, 'channelsLight', { hero: U(hero), target: U(tUnit!), n: healed }, 'info');
      return;
    }
    case 'purify': {
      for (const h of heroes(s)) {
        if (!living(h) || !within(ctx, h, hero, a.radius ?? 2)) continue;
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
    const center = a.targeting === 'self' ? at(hero.x, hero.y, hero.z) : cell!;
    const cells = areaCells(map, center, a.radius ?? 0);
    const victims = enemies(s).filter((e) => !e.dead && cells.some((c) => c.x === e.x && c.y === e.y) && far(s, center, e) <= (a.radius ?? 0) && !rockBetween(s, map, center, e) && isUnitVisible(s, map, e)
      && !(a.targeting==='self' && a.los && !hasLineOfSight(s,map,hero,e)));
    attackTargets(ctx, hero, victims, a, { center, bonus: a.special === 'to_the_last' ? victims.length : 0 });
    for (const o of Object.values(s.objects)) {
      if (o.kind === 'barrel' && o.state === 'intact' && cells.some((c) => c.x === o.x && c.y === o.y) && !rockBetween(s, map, center, o) && a.targeting === 'area') breakBarrel(ctx, o, hero, true);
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

/** A monster smashes its way through a barrel, a bramble or a cave-in. */
export function breakObject(ctx: Ctx, o: MapObject, by: Unit): void {
  if (o.kind === 'barrel') return breakBarrel(ctx, o, by, true);
  delete ctx.s.objects[o.id];
  ctx.events.push({ type: 'object', objectId: o.id, state: 'removed', byId: by.id });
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

function doInteract(ctx: Ctx, hero: Unit, objectId: string, attribute?: FissureAttribute): void {
  const { s } = ctx;
  const o = s.objects[objectId] ?? fail('unknownObject');
  // within reach: next to it and not across a cliff edge taller than a blade reaches
  if (chebyshev(hero, o) > 1 || levelGap(ctx.map, hero, o) > ctx.map.rules.meleeLevels) fail('mustBeByObject');
  // a door is seen from both sides, whichever room its square belongs to
  const area = ctx.map.areaAt(o.x, o.y), sides = o.kind === 'door' || o.kind === 'gate' ? ctx.map.areasAround(o.x, o.y) : [];
  if (area && ![area, ...sides].some((a) => s.revealedAreas.includes(a))) fail('cannotSeeObject');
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
      if (o.state !== 'open' && encounterOf(ctx.map)?.sealed) fail('says', { text: ref.text(ctx.map.def.id, encounterOf(ctx.map)!.sealed!) });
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
      if (!hero.downed) emptyChest(ctx, hero, o);
      o.loot = [];
      if (ctx.map.def.mission?.plan?.chests.some((c) => c.x === o.x && c.y === o.y)) {
        o.known = true;
        // shortcut: a carrier knocked down keeps the Map (no dropping), the others stand him up; add a drop if it matters
        if (o.plan) hero.inventory.push(PLAN);
        pushLog(ctx, o.plan ? 'planTaken' : 'planNotHere', { hero: U(hero) }, o.plan ? 'loot' : 'info');
      }
      const tomes = ctx.map.def.mission?.tomes;
      if (tomes?.chests.some((c) => c.x === o.x && c.y === o.y)) {
        if (kindAt(s, ctx.map, hero.x, hero.y) === 'water' && !s.flags['drained']) {
          hero.fatigue = Math.min(staminaOf(hero), hero.fatigue + 1);
          pushLog(ctx, 'tomeSoaked', { hero: U(hero) }, 'info');
        }
        const n = (Number(s.flags['tomes']) || 0) + 1;
        s.flags['tomes'] = n;
        setObjective(ctx, 'tomes', n);
        pushLog(ctx, 'tomeFound', { hero: U(hero), n, total: tomes.chests.length }, 'loot');
        if (n >= tomes.chests.length) heroesWin(ctx);
      }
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
      for (const h of heroes(s)) if (h !== hero && living(h) && within(ctx, h, o, 2)) heal(ctx, hero, h, 2);
      return;
    }
    case 'cache': {
      if (o.state === 'carried') fail('cacheTaken');
      if (o.state === 'resting') fail('propRests', { n: o.until! - s.round });
      if (o.state !== 'closed') fail('cacheDone');
      if (workCargo(ctx, hero, o)) return;
      const needs = encounterOf(ctx.map)?.props?.find((p) => p.id === o.id)?.needs;
      if (needs && !hero.inventory.includes(needs)) fail('needsItem', { item: I(needs) });
      spendAp(hero);
      openCache(ctx, hero, o);
      return;
    }
    case 'load': liftLoad(ctx, hero, o); return;
    case 'token': takeToken(ctx, hero, o); return;
    case 'support':
      if (o.state === 'fallen') fail('supportGone');
      if (o.hp! >= o.maxHp!) fail('supportSound');
      spendAp(hero);
      shore(ctx, hero, o);
      return;
    case 'fissure':
      closeFissure(ctx, hero, o, attribute);
      return;
    case 'ember':
      spendAp(hero);
      takeEmber(ctx, hero);
      return;
    case 'charge': {
      if (o.state === 'loose') {
        spendAp(hero);
        delete s.objects[o.id];
        hero.inventory.push(CHARGE);
        ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
        pushLog(ctx, 'chargeTaken', { hero: U(hero) }, 'loot');
        return;
      }
      if (o.state === 'set') fail('chargeAlreadySet');
      if (!hero.inventory.includes(CHARGE)) fail('noCharge');
      if (hero.x !== o.x || hero.y !== o.y) fail('standOnRune');
      spendAp(hero);
      hero.inventory.splice(hero.inventory.indexOf(CHARGE), 1);
      o.state = 'set';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'set', byId: hero.id });
      const ch = ctx.map.def.mission!.charges!;
      const set = Object.values(s.objects).filter((x) => x.kind === 'charge' && x.state === 'set').length;
      setObjective(ctx, 'charges', set);
      pushLog(ctx, 'chargeSet', { hero: U(hero), n: set, total: ch.sockets.length }, 'system');
      if (set === ch.sockets.length) {
        s.flags['blast'] = s.round + ch.rounds; // the round the blast goes off, at its end
        delete s.clock; // the twelve rounds no longer matter: the countdown does
        pushLog(ctx, 'blastLit', { n: ch.rounds }, 'danger');
      }
      return;
    }
    case 'oil': {
      spendAp(hero);
      delete s.objects[o.id];
      hero.inventory.push('lamp_oil');
      ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
      pushLog(ctx, 'oilTaken', { hero: U(hero) }, 'loot');
      return;
    }
    case 'lantern': {
      if (!hero.inventory.includes('lamp_oil')) fail('noOil');
      spendAp(hero);
      hero.inventory.splice(hero.inventory.indexOf('lamp_oil'), 1);
      ctx.events.push({ type: 'object', objectId: o.id, state: 'lit', byId: hero.id });
      pushLog(ctx, 'oilPoured', { hero: U(hero) }, 'info');
      s.flags['oil'] = (Number(s.flags['oil']) || 0) + 1;
      advanceClock(ctx);
      return;
    }
    case 'shackle': {
      if (o.state !== 'locked') fail('shackleBroken');
      spendAp(hero);
      const prisoner = npcs(s).find((u) => u.x === o.x && u.y === o.y && !u.dead);
      if (!attributeTest(ctx, hero, 'strength')) { pushLog(ctx, 'shackleHolds', { hero: U(hero) }, 'info'); return; }
      o.state = 'broken';
      ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: hero.id });
      if (prisoner) { prisoner.follows = hero.id; pushLog(ctx, 'prisonerFreed', { hero: U(hero), unit: U(prisoner) }, 'info'); }
      return;
    }
    case 'wounded':
      if (!ctx.map.def.mission?.siege?.rescue) fail('cannotInteract');
      rescueWounded(ctx, hero, o);
      return;
    case 'bell':
      if (o.state !== 'idle') fail('bellSpent');
      spendAp(hero);
      o.state = 'rung';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'rung', byId: hero.id });
      pushLog(ctx, 'ringsBell', { hero: U(hero) }, 'system');
      boardEvents(ctx);
      return;
    case 'lever': {
      if (pullSiegeLever(ctx, hero, o)) return;
      if (o.state === 'idle' && o.id.startsWith('counterweight_')) { spendAp(hero); pullCounterweight(ctx, hero, o); return; }
      const flow = ctx.map.def.mission?.flow;
      if (flow?.gates[o.id]) {
        // a floodgate (MISIONES II-1b) needs a Strength test to shut
        if (o.state === 'pulled') fail('leverDown');
        spendAp(hero);
        if (!attributeTest(ctx, hero, 'strength')) { pushLog(ctx, 'floodgateStuck', { hero: U(hero) }, 'info'); return; }
        o.state = 'pulled';
        ctx.events.push({ type: 'object', objectId: o.id, state: 'pulled', byId: hero.id });
        const shut = Object.keys(flow.gates).filter((id) => s.objects[id]?.state === 'pulled').length;
        pushLog(ctx, 'floodgateShut', { hero: U(hero), n: shut, total: Object.keys(flow.gates).length }, 'system');
        setObjective(ctx, 'floodgates', shut);
        if (shut === Object.keys(flow.gates).length) heroesWin(ctx);
        return;
      }
      if (ctx.map.def.mission?.sluice) {
        spendAp(hero);
        const drained = !s.flags['drained'];
        setSluice(ctx, drained, hero.id);
        pushLog(ctx, drained ? 'sluiceDrains' : 'sluiceFloods', { hero: U(hero) }, 'info');
        return;
      }
      const gates = ctx.map.def.mission?.levers?.[o.id];
      if (gates) {
        spendAp(hero);
        o.state = o.state === 'pulled' ? 'idle' : 'pulled';
        ctx.events.push({ type: 'object', objectId: o.id, state: o.state, byId: hero.id });
        const open = o.state === 'pulled';
        for (const id of gates) {
          const g = s.objects[id];
          // a gate does not close on a figure standing in it
          if (!g || (!open && unitAt(s, g.x, g.y))) continue;
          g.state = open ? 'open' : 'closed';
          ctx.events.push({ type: 'object', objectId: g.id, state: g.state, byId: hero.id });
        }
        pushLog(ctx, open ? 'leverOpens' : 'leverCloses', { hero: U(hero) }, 'info');
        return;
      }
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
      if (ctx.map.def.mission?.descent && !attributeTest(ctx, hero, 'will')) { pushLog(ctx, 'sealResists', { hero: U(hero) }, 'info'); return; } // MISIONES FIN-A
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
        // what comes after the beacons: the boss, or the way up a tower (MissionDef.ascent)
        const objs = ctx.map.def.objectives, after = objs[objs.findIndex((x) => x.id === 'seals') + 1];
        if (after) setObjective(ctx, after.id, 0);
      }
      return;
    }
    case 'sarcophagus': {
      if (o.state === 'searched') fail('sarcophagusSearched');
      spendAp(hero);
      o.state = 'searched';
      ctx.events.push({ type: 'object', objectId: o.id, state: 'searched', byId: hero.id });
      if (o.loot?.length) emptyChest(ctx, hero, o);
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
    if (!within(ctx, hero, o, 2)) continue;
    if ((o.kind === 'trap' && o.state === 'armed' && !o.detected) || (o.kind === 'trapped_chest' && !o.detected && o.state === 'closed')) {
      o.detected = true;
      found++;
      ctx.events.push({ type: 'object', objectId: o.id, state: o.kind === 'trap' ? 'revealed' : 'disarmed', byId: hero.id });
      if (o.kind === 'trapped_chest') o.detected = true;
    }
  }
  // the nearest prop not yet understood can be read before anyone lays a hand on it
  const sign = Object.values(ctx.s.objects).filter((o) => o.kind === 'cache' && o.state === 'closed' && o.holds && !o.known && chebyshev(hero, o) <= 2 && levelGap(ctx.map, hero, o) <= ctx.map.rules.meleeLevels)
    .sort((a, b) => chebyshev(hero, a) - chebyshev(hero, b))[0];
  const enc = encounterOf(ctx.map), what = sign && enc?.contents?.[sign.holds!], prop = sign && enc?.props?.find((p) => p.id === sign.id);
  if (sign && what && prop && attributeTest(ctx, hero, 'knowledge')) {
    sign.known = true;
    found++;
    ctx.events.push({ type: 'object', objectId: sign.id, state: sign.state, byId: hero.id });
    pushLog(ctx, 'cacheRead', { hero: U(hero), name: ref.text(ctx.map.def.id, prop.name), text: ref.text(ctx.map.def.id, what.text) }, 'info');
    return;
  }
  // and the water at hand: whatever lies on the bottom next to the hero is fished out
  let fished = 0;
  for (const o of Object.values(ctx.s.objects)) {
    if (o.kind !== 'sunken' || o.state !== 'hidden' || !within(ctx, hero, o, 1)) continue;
    o.state = 'taken';
    fished++;
    ctx.events.push({ type: 'object', objectId: o.id, state: 'taken', byId: hero.id });
    pushLog(ctx, 'searchSunken', { hero: U(hero) }, 'loot');
    emptyChest(ctx, hero, o);
    o.loot = [];
  }
  if (found || !fished) pushLog(ctx, found === 1 ? 'searchFoundOne' : found ? 'searchFoundMany' : 'searchNothing', { hero: U(hero), n: found }, 'info');
}

export function canApplyItem(hero: Unit, itemId: string, target: Unit): boolean {
  const use = ITEMS[itemId]?.use;
  if (!use || !hero.inventory.includes(itemId) || (target.side !== 'hero' && !target.levy) || target.dead || chebyshev(hero,target) > 1) return false;
  if (target.levy && !use.heal) return false;
  if (use.pass) return target !== hero && !target.downed;
  return !!((use.heal && (target.downed || target.hp < maxHpOf(target))) ||
    (use.cleanse && target.statuses.some(st => ['burning','weakened','poisoned'].includes(st.id))));
}

function doUseItem(ctx: Ctx, hero: Unit, itemId: string, aim: UseTarget): void {
  if (ITEMS[itemId]?.fx && !(ITEMS[itemId]!.use && hero.inventory.includes(itemId))) return handUse(hero, itemId) ? useGear(ctx, hero, itemId, aim) : fail('noSuchItem');
  const targetId = aim.unitId;
  const idx = hero.inventory.indexOf(itemId);
  if (idx < 0) fail('noSuchItem');
  const item = ITEMS[itemId];
  if (item.kind !== 'consumable') fail('notConsumable');
  const target = targetId ? ctx.s.units[targetId] : hero;
  if (!target || (target.side !== 'hero' && !target.levy) || target.dead) fail('invalidTarget');
  if (!within(ctx, hero, target!, 1)) fail('allyMustBeAdjacent');
  if (!canApplyItem(hero,itemId,target!)) fail('invalidTarget');
  // choosing who escorts: in round 1, handing the token over before doing anything else is free
  if (!(item.use?.pass && ctx.s.round === 1 && hero.ap === HEROES[hero.defId].ap && !hero.move)) spendAp(hero);
  hero.inventory.splice(idx, 1);
  ctx.events.push({ type: 'itemUsed', heroId: hero.id, itemId, targetId: target!.id });
  if (item.use?.pass) { target!.inventory.push(itemId); pushLog(ctx, 'tokenPassed', { hero: U(hero), target: U(target!) }, 'info'); return; }
  if (item.use?.cleanse) for (const st of ['poisoned', 'burning', 'weakened'] as StatusId[]) removeStatus(ctx, target!, st);
  if (target!.downed && item.use?.heal) {
    target!.downed = false;
    target!.hp = Math.min(maxHpOf(target!), item.use.heal);
    ctx.events.push({ type: 'revived', unitId: target!.id, byId: hero.id, hpAfter: target!.hp });
    surgeon(ctx, hero, target!);
    pushLog(ctx, 'revivesWith', { hero: U(hero), target: U(target!), item: I(item.id) }, 'info');
    consumed(ctx, hero, true);
    return;
  }
  if (item.use?.heal) heal(ctx, hero, target!, item.use.heal);
  pushLog(ctx, target !== hero ? 'usesItemOn' : 'usesItem', { hero: U(hero), item: I(item.id), target: U(target!) }, 'info');
  consumed(ctx, hero, true);
}

function equip(ctx: Ctx, hero: Unit, itemId: string, slot?: EquipSlot): void {
  const idx = hero.inventory.indexOf(itemId);
  if (idx < 0) fail('noSuchItem');
  const item = ITEMS[itemId];
  if (item.kind !== 'equipment' || !item.slot) fail('notEquippable');
  const no = wearBlock(hero.defId, hero.equipment, itemId);
  if (no === 'twice') fail('wornTwice', { item: I(itemId) });
  else if (no) fail('needsAttribute', { item: I(itemId), attribute: { msg: { key: `attr_${no.attribute}` as MsgKey } }, n: no.need });
  wear(hero, itemId, slot);
  // more room for health is not health: otherwise taking a thing off and on again would heal
  hero.maxHp = maxHpOf(hero);
  hero.hp = Math.min(hero.hp, hero.maxHp);
  ctx.events.push({ type: 'equipment', heroId: hero.id });
  pushLog(ctx, 'equips', { hero: U(hero), item: I(item.id) }, 'loot');
}

function unequip(ctx: Ctx, hero: Unit, slot: keyof Unit['equipment']): void {
  const itemId = (Object.hasOwn(hero.equipment, slot) && hero.equipment[slot]) || fail('slotEmpty');
  delete hero.equipment[slot];
  hero.inventory.push(itemId);
  hero.maxHp = maxHpOf(hero);
  hero.hp = Math.min(hero.hp, hero.maxHp);
  ctx.events.push({ type: 'equipment', heroId: hero.id });
  pushLog(ctx, 'unequips', { hero: U(hero), item: I(itemId) }, 'info');
}

/** Levantarse / Reanimar (§11): 2 crimson; the hero gets back as much health as ♥ (at least 1) and sheds as much fatigue as ✦. */
function rise(ctx: Ctx, t: Unit, by: Unit): void {
  const dice = rollDice(ctx.s, ['crimson', 'crimson']);
  const c = countSymbols(dice);
  t.downed = false;
  t.hp = Math.min(maxHpOf(t), Math.max(1, c.damage));
  t.fatigue = Math.max(0, staminaOf(t) - c.ember);
  ctx.events.push({ type: 'revived', unitId: t.id, byId: by.id, hpAfter: t.hp, dice });
  surgeon(ctx, by, t);
  pushLog(ctx, t === by ? 'standsUp' : 'revives', { hero: U(by), target: U(t), n: t.hp }, 'info');
}

function doRevive(ctx: Ctx, hero: Unit, targetId: string): void {
  const t = ctx.s.units[targetId];
  if (!t || t.side !== 'hero' || !t.downed) fail('reviveOnlyDowned');
  if (!within(ctx, hero, t!, 1)) fail('mustBeByAlly');
  spendAp(hero);
  rise(ctx, t!, hero);
}

/** Levantarse: the knocked-down hero's whole turn. */
function doStand(ctx: Ctx, hero: Unit): void {
  if (!hero.downed) fail('notDowned', { hero: U(hero) });
  rise(ctx, hero, hero);
  finishActivation(ctx, hero);
  ctx.s.activeHeroId = null;
}

/** Descansar: all fatigue is recovered when the turn ends. */
function doRest(ctx: Ctx, hero: Unit): void {
  if (hero.usedThisActivation.includes('rest')) fail('alreadyRested');
  spendAp(hero);
  hero.usedThisActivation.push('rest');
  pushLog(ctx, 'rests', { hero: U(hero) }, 'info');
  // Shake off (§2): resting also ends one state, the worst first; Stunned last, it wears off with the turn anyway
  const st = has(hero, 'shake_off') && (['immobilized', 'poisoned', 'burning', 'weakened', 'stunned'] as StatusId[]).find((x) => hasStatus(hero, x));
  if (st) { removeStatus(ctx, hero, st); capacity(ctx, hero, 'capShake', { status: ref.status(st) }); }
}

// THE CRYPT LISTENS (Chapter I): only where the book sets these flags (`Odds`)
/** A herald awake and beside this hero, who may be told the watch is relieved. */
export const heraldBeside = (s: GameState, hero: Unit): Unit | undefined =>
  enemies(s).find((e) => isBoss(e) && !e.dead && e.awake && cellsOf(e).some((c) => chebyshev(c, hero) <= 1));
/** Everyone still standing is on the stairs. */
export function canWithdraw(s: GameState): boolean {
  const map = getMap(s.mapId), standing = heroes(s).filter((h) => !h.downed);
  return !!s.flags['stair'] && standing.length > 0 && standing.every((h) => !h.hidden && map.terrainAt(h.x, h.y).kind === 'stairs');
}

/** «Dejad el nombre»: once a mission, an action and a Will test; the herald who hears it loses its next activation. */
function leaveName(ctx: Ctx, hero: Unit): void {
  const { s } = ctx;
  if (!s.flags['relief']) fail('nameNotNow');
  const herald = heraldBeside(s, hero) ?? fail('mustBeByHerald');
  spendAp(hero);
  delete s.flags['relief'];
  face(hero, herald);
  pushLog(ctx, 'nameLeft', { hero: U(hero) }, 'info');
  if (!attributeTest(ctx, hero, 'will')) { pushLog(ctx, 'nameUnheard', { unit: U(herald) }, 'danger'); return; }
  addStatus(ctx, herald, 'stunned', 1);
  pushLog(ctx, 'nameHeard', { unit: U(herald) }, 'system');
}

function withdraw(ctx: Ctx): void {
  if (!ctx.s.flags['stair']) fail('withdrawNotHere');
  if (!canWithdraw(ctx.s)) fail('withdrawAll');
  ctx.s.flags['withdrawn'] = 1;
  hollowWins(ctx, 'withdrawn');
}

/** The bell above rings in these rounds: guards outside the herald's room look at the stairs unless a hero is within 3 cells. */
const bellRings = (s: GameState) => !!s.flags['bell'] && [4, 8, 12].includes(s.round);
const distracted = (s: GameState, map: GameMap, e: Unit) => bellRings(s) && e.defId === 'hollow_guard' && map.areaAt(e.x, e.y) !== map.def.bossArea
  && !heroes(s).some((h) => living(h) && chebyshev(h, e) <= 3);

// ====================================================================== exploration and objectives

export function revealArea(ctx: Ctx, areaId: string, quiet = false): void {
  const { s, map } = ctx;
  if (s.scouted?.includes(areaId)) s.scouted = s.scouted.filter((a) => a !== areaId);
  else if (s.revealedAreas.includes(areaId)) return;
  else s.revealedAreas.push(areaId);
  const pieces = map.piecesOf(areaId).filter((a) => a === areaId || !s.revealedAreas.includes(a)), found: string[] = [];
  s.revealedAreas.push(...pieces.filter((a) => a !== areaId));
  for (const piece of pieces) {
    const here = enemies(s).filter((u) => !u.dead && map.areaAt(u.x, u.y, u.z) === piece);
    for (const u of here) u.awake = true;
    found.push(...here.map((u) => u.id));
    ctx.events.push({ type: 'areaRevealed', areaId: piece, enemyIds: here.map((u) => u.id) });
  }
  const area = map.def.areas.find((a) => a.id === areaId)!;
  if (!quiet && (s.round > 1 || s.revealedAreas.length > 1)) pushLog(ctx, found.length ? 'discoverAreaEnemies' : 'discoverArea', { area: ref.area(map.def.id, area.id), n: found.length }, found.length ? 'danger' : 'info');
  if (found.some((id) => s.units[id]!.still)) pushLog(ctx, 'guardStill', {}, 'system');
  const next = map.def.objectives[map.def.objectives.findIndex((o) => o.id === 'explore') + 1];
  if (pieces.includes(map.def.keyArea) && s.objective.id === 'explore' && next) setObjective(ctx, next.id, 0);
  for (const piece of pieces) areaSeen(ctx, piece);
  const boss = enemies(s).find((u) => isBoss(u) && !u.dead && found.includes(u.id));
  if (boss) {
    ctx.events.push({ type: 'bossIntro', unitId: boss.id });
    bossLine(ctx, boss, 'intro', 'bossIntroGeneric', 'danger');
    if (!map.def.mission && s.objective.id !== 'boss') setObjective(ctx, 'boss', 0);
  }
}

export function setObjective(ctx: Ctx, id: string, progress: number): void {
  const def = ctx.map.def.objectives.find((o) => o.id === id)!;
  ctx.s.objective = { id, progress, total: def.total };
  ctx.events.push({ type: 'objective', id, progress, total: def.total });
}

// ====================================================================== phases

// How an escort-and-rescue mission ends (MissionDef.relief). The first of these to happen ends it, and nothing after it counts:
//   1. the last hound dies, on anyone's turn and from anything (a burn too): the heroes win there and then, raid and fallen aside;
//   2. the raid reaches its limit in the opening check, before any monster still to play does;
//   3. or in the closing check, after they have all played;
//   4. every hero is down once the closing check is made. Reinforcements only come after all this, if the mission goes on.
/** The Hollow wins when every hero is down at the end of a round (MISIONES §6), not the moment the last one falls. */
function checkAllDown(ctx: Ctx): void {
  const { s } = ctx;
  if (s.phase === 'victory' || s.phase === 'defeat') return;
  if (heroes(s).every((h) => h.downed)) hollowWins(ctx, 'allFallen');
}

export function hollowWins(ctx: Ctx, why: MsgKey, args: Msg['args'] = {}, outcome = 'hollow'): void {
  if (ctx.s.phase === 'victory' || ctx.s.phase === 'defeat') return;
  if (ctx.map.def.mission?.next) { pushLog(ctx, why, args, 'danger'); nextSection(ctx, 'hollow', outcome); return; }
  recordOutcome(ctx.s, ctx.map, outcome);
  ctx.s.phase = 'defeat';
  pushLog(ctx, why, args, 'danger');
  ctx.events.push({ type: 'gameOver', result: 'defeat' });
}

export function advanceClock(ctx: Ctx, n = 1): void {
  const c = ctx.s.clock;
  if (!c || ctx.s.phase === 'victory' || ctx.s.phase === 'defeat') return;
  c.progress = Math.min(c.limit, c.progress + n);
  ctx.events.push({ type: 'clock', progress: c.progress, limit: c.limit });
  const raid = !!ctx.map.def.mission?.relief;
  pushLog(ctx, raid ? 'raidTick' : riteOf(ctx.map) ? 'riteTick' : 'clockTick', { n: c.progress, limit: c.limit }, 'danger');
  if (c.progress < c.limit) return;
  if (fire(ctx, { type: 'clock' })) return;
  if (ctx.map.def.mission?.survive) { pushLog(ctx, ctx.map.def.mission.siege ? 'siegeHeld' : 'dawnBreaks', {}, 'system'); heroesWin(ctx); } else hollowWins(ctx, raid ? 'raidLost' : 'clockLost');
}

/** Raiders standing in the raided area (MissionDef.relief): with one or more, a check moves the raid on. */
export function raidersInside(s: GameState): Unit[] {
  const map = getMap(s.mapId), r = map.def.mission?.relief;
  return r ? enemies(s).filter((e) => !e.dead && e.defId === r.raider && map.areaAt(e.x, e.y) === r.raid) : [];
}

/** One Hollow-turn tick of the mission clock, by the map's rule. */
function tickClock(ctx: Ctx, when: 'start' | 'end'): void {
  const rule = ctx.map.def.clock?.rule;
  const { s, map } = ctx;
  if (rule === 'ritual' && when === 'start') {
    if (enemies(s).some((e) => !e.dead && e.defId === 'ashen_cultist' && map.terrainAt(e.x, e.y).kind === 'rune')) advanceClock(ctx);
  } else if (rule === 'bossFree' && when === 'end') {
    const boss = enemies(s).find((e) => isBoss(e) && !e.dead && e.awake);
    if (boss && !heroes(s).some((h) => !h.downed && chebyshev(h, boss) <= 1)) advanceClock(ctx);
  } else if (rule === 'round' && when === 'end') advanceClock(ctx);
  else if (rule === 'raid') {
    if (raidersInside(s).length) advanceClock(ctx); // one a check, however many they are
  }
}

function afterHeroAction(ctx: Ctx): void {
  const { s } = ctx;
  if (s.phase !== 'heroes' || levyWaits(s)) return;
  advanceTurns(ctx);
}

// INITIATIVE (§5): one order for heroes and monsters, rolled once and kept; allies next to each other in it share the turn
const hash = (seed: number, key: string) => { let h = seed | 0; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 0x9e3779b1); return (h ^ (h >>> 15)) >>> 0; };
/** d4 + Instinct for heroes and heralds; a monster group rolls once for all, d4 + its movement over 2. It does not touch the dice stream. */
function initiativeOf(s: GameState, u: Unit): number {
  const key = u.side === 'enemy' ? u.defId : u.id, d = unitDef(u);
  return ((s.init ??= {})[key] ??= 1 + (hash(s.seed, key) % 4) + (d.attributes?.instinct ?? Math.max(0, d.movement - 2)));
}
/** This round's order, built when missing: by initiative, heroes ahead on ties; the first round of a board, or of its next section, is the heroes'. */
export function turnOrder(s: GameState): string[] {
  if (s.order) return s.order;
  const all = Object.values(s.units).filter((u) => !u.dead && (u.side === 'hero' || (u.side === 'enemy' && u.awake)));
  const rank = (u: Unit) => ((s.round === 1 || s.round === s.since) && u.side === 'hero' ? 99 : initiativeOf(s, u)) * 2 + Number(u.side === 'hero');
  all.sort((a, b) => rank(b) - rank(a) || a.defId.localeCompare(b.defId) || a.id.localeCompare(b.id));
  s.turn = 0;
  return (s.order = all.map((u) => u.id));
}
/** Heroes whose turn it is: the run of heroes at the head of what is left of the order. */
export function turnBlock(s: GameState): string[] {
  const order = turnOrder(s), out: string[] = [];
  let i = s.turn ?? 0;
  while (i < order.length && (!s.units[order[i]!] || s.units[order[i]!]!.dead)) i++;
  for (; i < order.length && s.units[order[i]!]?.side === 'hero'; i++) out.push(order[i]!);
  return out;
}

/**
 * Plays every turn that needs no player: monsters in order, then what closes the round. The Hollow's own step (clock, omens,
 * reinforcements) comes once the last hero has played, as it always did, so the party has had its say before the clock looks.
 */
function advanceTurns(ctx: Ctx): void {
  const { s } = ctx;
  const toHollow = () => { if (s.phase === 'heroes') { s.activeHeroId = null; s.phase = 'enemies'; ctx.events.push({ type: 'phase', phase: 'enemies', round: s.round }); } };
  for (let rounds = 0; rounds < 2 && (s.phase === 'heroes' || s.phase === 'enemies'); rounds++) {
    const order = turnOrder(s);
    // monsters that woke or arrived since the order was set act last this round, each group together
    const join = () => { for (const e of activationOrder(s)) if (!order.includes(e.id)) order.push(e.id); };
    let stepped = false;
    const step = () => {
      if (stepped || !heroes(s).every((h) => h.activated)) return true;
      toHollow();
      stepped = true;
      const on = hollowStep(ctx);
      join();
      return on;
    };
    join();
    for (; s.turn! < order.length; s.turn!++) {
      const u = s.units[order[s.turn!]!];
      if (!u || u.dead || (u.side === 'hero' && u.activated)) continue;
      if (u.side === 'hero') {
        if (s.phase === 'enemies') { s.phase = 'heroes'; ctx.events.push({ type: 'phase', phase: 'heroes', round: s.round }); }
        const block = turnBlock(s);
        landFallen(ctx, (h) => !h.activated && block.includes(h.id)); // nobody loses a turn to a floor that fell before it
        return;
      }
      if (!step()) return;
      toHollow();
      ctx.events.push({ type: 'activated', unitId: u.id });
      if (!activateEnemy(ctx, u) || s.phase !== 'enemies') return;
    }
    if (!step()) return;
    closeRound(ctx);
  }
}

/** The Hollow activates one whole group before the next (§15): groups nearest the heroes first, a boss on its own. */
function activationOrder(s: GameState): Unit[] {
  const groups = new Map<string, Unit[]>();
  for (const e of enemies(s)) if (!e.dead && e.awake) groups.set(e.defId, [...(groups.get(e.defId) ?? []), e]);
  const near = (g: Unit[]) => Math.min(...g.flatMap((e) => heroes(s).filter((h) => !h.downed).map((h) => chebyshev(e, h))), 99);
  return [...groups.values()].sort((a, b) => near(a) - near(b)).flat();
}

// THE FINALES (MISIONES FIN-A, FIN-B): the Maw of the Hollow, the Ember's altar and burning Brasal
/** The Maw is Shielded 3 while its guard lives, renewed at the start of every round. */
function mawGuard(s: GameState, map: GameMap): void {
  const maw = map.def.mission?.maw;
  if (!maw?.guard || !enemies(s).some((u) => u.defId === maw.guard && !u.dead)) return;
  for (const u of enemies(s)) if (u.defId === maw.defId && !u.dead) {
    u.statuses = u.statuses.filter((st) => st.id !== 'shielded');
    u.statuses.push({ id: 'shielded', rounds: 1, value: 3 });
  }
}

/** Start of the Maw's activation: *Vaciar* tires every hero within 3, and the standing throne heals it 2. */
function mawStep(ctx: Ctx, e: Unit): void {
  const { s, map } = ctx;
  const maw = map.def.mission?.maw;
  if (!maw || e.defId !== maw.defId) return;
  for (const h of heroes(s)) if (!h.downed && within(ctx, e, h, 3)) h.fatigue = Math.min(staminaOf(h), h.fatigue + 1);
  pushLog(ctx, 'mawEmpties', {}, 'danger');
  if (!maw.throne || !enemies(s).some((u) => u.defId === maw.throne && !u.dead) || e.hp >= e.maxHp) return;
  const healed = Math.min(2, e.maxHp - e.hp);
  e.hp += healed;
  ctx.events.push({ type: 'heal', sourceId: e.id, targetId: e.id, amount: healed, hpAfter: e.hp });
  pushLog(ctx, 'throneHeals', { unit: U(e), n: healed }, 'danger');
}

/** End of the Hollow turn: with the Ember laid, a hero on the altar at the end of `rounds` rounds in a row seals it. */
function altarStep(ctx: Ctx): void {
  const { s, map } = ctx;
  const altar = map.def.mission?.altar;
  if (!altar || !s.flags['laid'] || s.phase !== 'enemies') return;
  const held = heroes(s).some((h) => !h.downed && map.terrainAt(h.x, h.y).kind === 'rune');
  const n = held ? (Number(s.flags['held']) || 0) + 1 : 0;
  s.flags['held'] = n;
  if (!held) { pushLog(ctx, 'altarEmpty', {}, 'danger'); return; }
  pushLog(ctx, 'altarHeld', { n, total: altar.rounds }, 'system');
  if (n < altar.rounds) return;
  setObjective(ctx, 'boss', 1);
  heroesWin(ctx);
}

/** End of the Hollow turn: the houses burn, one free floor cell beside the lava catches fire. */
function fireStep(ctx: Ctx): void {
  const { s, map } = ctx;
  if (!map.def.mission?.fire || s.phase !== 'enemies') return;
  const lava = (x: number, y: number) => kindAt(s, map, x, y) === 'lava';
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    if (map.char(x, y) !== '.' || lava(x, y) || unitAt(s, x, y) || objectAt(s, x, y)) continue;
    if (ORTHOGONAL.some((d) => lava(x + d.x, y + d.y))) cells.push({ x, y });
  }
  if (!cells.length) return;
  const c = cells[randomInt(s, cells.length)]!;
  (s.lava ??= {})[`${c.x},${c.y}`] = 0;
  pushLog(ctx, 'fireSpreads', {}, 'danger');
  ctx.events.push({ type: 'lava' });
}

/** The Hollow's turn (§3): clock, announced hazards, then every awake monster; the round ends after it. */
/** A whole turn of the Hollow at once, every monster in a row: for boards that take the heroes' turn away. */
export function runHollowTurn(ctx: Ctx): void {
  const { s } = ctx;
  s.activeHeroId = null;
  s.phase = 'enemies';
  ctx.events.push({ type: 'phase', phase: 'enemies', round: s.round });
  s.turn = turnOrder(s).length;
  if (!hollowStep(ctx)) return;
  for (const e of activationOrder(s)) if (!activateEnemy(ctx, e) || s.phase !== 'enemies') return;
  closeRound(ctx);
}

/** The Hollow's own step: clock, omens, reinforcements and what it had announced. False when the mission ended in it. */
function hollowStep(ctx: Ctx): boolean {
  const { s, map } = ctx;
  s.aiTrace = [];
  guideStep(ctx);
  prisonerStep(ctx);
  if (s.phase !== 'enemies') return false;
  tickClock(ctx, 'start');
  if (s.phase !== 'enemies') return false;
  blazeStep(ctx);
  if (s.phase !== 'enemies' || ctx.map !== map) return false;
  comeRound(ctx);
  fire(ctx, { type: 'hollow' });
  if (s.phase !== 'enemies') return false; // an encounter may end, or go down to its next section, on the Hollow's turn
  raiseBlood(ctx);
  drawOmen(ctx);
  omensAtHollowStart(ctx);
  fieldMoment(ctx, 'round');
  if (s.phase !== 'enemies') return false;
  if (map.def.mission?.reinforce) spawnAt(ctx, map.def.mission.reinforce, 1);
  const relays = map.def.mission?.relays;
  if (relays?.rounds.includes(s.round)) spawnAt(ctx, relays.defId, Infinity);
  const waves = map.def.mission?.waves;
  const lanes = map.def.reinforcementSpawns.filter((p) => s.flags['shut'] !== (p.x < map.width / 2 ? 1 : 2));
  // balance: one point rests each turn, round the room (MISIONES II-3a)
  const resting = s.round === 1 && s.flags['calm'] ? 2 : 1;
  if (waves) lanes.forEach((p, i) => (i - (s.round % lanes.length) + lanes.length) % lanes.length >= resting && spawnAt(ctx, waves[(s.round + i) % waves.length]!, 1, [p]));
  for (const f of Object.values(s.objects)) {
    if (f.kind !== 'fissure' || f.state !== 'active' || !f.spawns) continue;
    spawnAt(ctx, f.spawns, 1, [f]); // a figure standing on the fissure keeps it shut
  }
  if (s.phase !== 'enemies') return false; // an omen may have run the clock out
  runSpawners(ctx, 'start');
  boardEvents(ctx);
  if (s.phase !== 'enemies') return false;
  const lord = enemies(s).find((e) => isBoss(e) && !e.dead && e.awake);
  if (lord && s.round % 3 === 0 && !map.def.mission?.roots && !map.def.mission?.siege && !BEASTS[lord.defId]) summon(ctx, lord, 1); // on the bridge Morvane only sings
  heartStep(ctx);

  // telegraphed attacks resolve first so heroes had a full hero phase to dodge
  for (const t of [...s.telegraphs]) {
    if (t.resolveRound > s.round) continue;
    const src = s.units[t.sourceId];
    s.telegraphs = s.telegraphs.filter((x) => x.id !== t.id);
    ctx.events.push({ type: 'telegraphResolved', telegraphId: t.id });
    if (!src || src.dead) continue;
    const a = abilityDef(t.abilityId ?? 'ash_eruption');
    const victims = heroes(s).filter((h) => !h.downed && t.cells.some((c) => c.x === h.x && c.y === h.y && (!map.hasRoof(h.x, h.y) || (c.z ?? 0) === (h.z ?? 0))));
    if (!victims.length) pushLog(ctx, 'eruptsEmpty', { ability: A(a.id) }, 'info');
    // one roll for everyone caught; the ability's own `applies` (burning, immobilized…) lands through resolveAttack
    attackTargets(ctx, src, victims, a, { ignoreRange: true });
    if (a.quake) for (const o of Object.values(s.objects)) if (o.kind === 'support' && s.phase === 'enemies' && t.cells.some((c) => within(ctx, c, o, 1))) crack(ctx, o, 1);
    if (s.phase !== 'enemies') return false;
  }
  return s.phase === 'enemies';
}

/** One monster's turn. False when it ended the mission. */
export function activateEnemy(ctx: Ctx, e: Unit): boolean {
  const { s, map } = ctx;
  {
    if (e.dead || e.falling || e.downed || e.defId === map.def.mission?.roots?.grower) return true;
    // monsters fail every test: poison always bites, and their states last until the end of this activation (§8);
    // heralds test like heroes (§17)
    const herald = !!unitDef(e).attributes;
    for (const st of ['poisoned', 'burning'] as StatusId[]) {
      if (e.dead || !hasStatus(e, st)) continue;
      if (st === 'poisoned' && herald && attributeTest(ctx, e, 'strength')) { removeStatus(ctx, e, st); continue; }
      pushLog(ctx, 'statusDamage', { unit: U(e), status: ref.status(st) }, 'combat');
      dealDamage(ctx, e, 1, st, true);
      if (isBoss(e) && e.dead) { bossDefeated(ctx, e); return s.phase === 'enemies'; } // where a felled herald ends nothing, the rest still play
    }
    if (e.dead || e.downed) return true;
    const busy = beastStart(ctx, e);
    if (s.phase !== 'enemies') return false;
    keeperTurn(ctx, e);
    if (s.phase !== 'enemies') return false;
    if (e.dead) return true;
    const dazed = hasStatus(e, 'stunned'), tireless = dazed && undyingOf(map)?.by === e.defId; // it keeps one of its two actions, or two heroes could hold it down for ever
    // what it had announced was this turn's action
    if (!busy && dazed && !tireless) pushLog(ctx, 'enemyStunned', { unit: U(e) }, 'info');
    else if (!busy && !e.still && !distracted(s, map, e)) {
      omenAtActivation(ctx, e);
      mawStep(ctx, e);
      if (s.trails && unitDef(e).trail) s.trails = s.trails.filter((t) => t.by !== e.id);
      if (map.def.mission?.crucible?.pourer === e.defId) pour(ctx, e);
      // Crow eyes (§2): a common monster that starts beside the shepherdess keeps 1 of its 2 actions, so it strikes or steps, not both
      const crows = !e.captain && !isBoss(e) && heroes(s).find((h) => living(h) && has(h, 'crow_eyes') && within(ctx, h, e, 1));
      if (crows) capacity(ctx, crows, 'capCrows', { target: U(e) }, e);
      enemyTurn(ctx, e);
      moment(ctx, e, 'turnStart');
      considerRelic(ctx, e);
      const actions = isBoss(e) && s.flags['bossEnraged'] ? 2 : 1;
      for (let i = 0; i < actions && s.phase === 'enemies' && !e.dead && !e.falling && !e.downed && e.temper?.is !== 'channel'; i++) if (!burntPlan(ctx, e)) runEnemyTurn(ctx, e, !!crows || tireless);
      if (s.phase !== 'enemies') return false;
    }
    beastEnd(ctx, e);
    delete e.surge;
    delete e.slow;
    if (herald) {
      const tests: [StatusId, Attribute][] = [['burning', 'instinct'], ['immobilized', 'strength'], ['weakened', 'will']];
      for (const [st, attr] of tests) if (hasStatus(e, st) && attributeTest(ctx, e, attr)) removeStatus(ctx, e, st);
      if (dazed || !map.def.mission?.siege) removeStatus(ctx, e, 'stunned'); // one it gives itself this turn (SiegeDef.wings) lasts for the next
    } else for (const st of NEGATIVE_STATUSES) removeStatus(ctx, e, st);
    if (!e.dead) blinks(ctx, e);
    endTurnOnLava(ctx, e);
    if (isBoss(e) && e.dead && !e.escaped) { bossDefeated(ctx, e); return s.phase === 'enemies'; }
  }
  return true;
}

/** What the board does once everyone has played, and the start of the next round. */
function closeRound(ctx: Ctx): void {
  const { s, map } = ctx;
  landFallen(ctx);
  if (s.phase !== 'enemies') return;
  overgrow(ctx);
  flowStep(ctx);
  caveIn(ctx);
  refluxStep(ctx);
  palanquinStep(ctx);
  rootStep(ctx);
  fireStep(ctx);
  altarStep(ctx);
  if (s.phase !== 'enemies') return;
  tickClock(ctx, 'end');
  if (s.phase !== 'enemies' || ctx.map !== map) return;
  reserveStep(ctx);
  tickGauges(ctx);
  if (s.phase !== 'enemies' || ctx.map !== map) return;
  runSpawners(ctx, 'end'); boardEvents(ctx);
  beastRound(ctx);
  checkAllDown(ctx);
  if (s.phase !== 'enemies') return;
  if (map.def.mission?.relief) spawnAt(ctx, ...map.def.mission.relief.reinforce);

  // end of round
  if (s.hollow) s.hollow.usedOn = [];
  for (const u of Object.values(s.units)) {
    for (const st of [...u.statuses]) {
      if (!TIMED_STATUSES.includes(st.id)) continue;
      st.rounds--;
      if (st.rounds <= 0) { removeStatus(ctx, u, st.id); if (st.id === 'shielded') shieldEnded(ctx, u); }
    }
    for (const k of Object.keys(u.cooldowns)) u.cooldowns[k] = Math.max(0, u.cooldowns[k] - 1);
    if (u.side === 'hero') {
      u.activated = false;
      if (!unitDef(u).abilities.some((x) => ABILITIES[x]?.perSection)) u.heroicUsed = false; // a feat comes back with the next section
      u.ap = HEROES[u.defId].ap;
      u.move = startingMove(s, u);
      u.usedThisActivation = [];
    }
  }
  rally(s);
  specRoundEnd(ctx);
  if (escortStep(ctx)) return;
  blastStep(ctx);
  if (s.phase !== 'enemies') return;
  s.round++;
  delete s.order;
  fadeMarks(ctx);
  mawGuard(s, map);
  // poured lava that has run its course cools (MISIONES II-1b)
  if (s.lava) for (const [k, until] of Object.entries(s.lava)) if (until && until < s.round) delete s.lava[k];
  s.phase = 'heroes';
  ctx.events.push({ type: 'phase', phase: 'heroes', round: s.round });
  pushLog(ctx, 'roundHeader', { n: s.round }, 'system');
  if (bellRings(s)) pushLog(ctx, 'bellRings', {}, 'system');
  windStep(ctx);
  wakeProps(ctx);
  runPending(ctx);
  fire(ctx, { type: 'round' });
}

/** Start of the round on the outer stair (MISIONES II-3a): a hero beside a pit tests Instinct or the wind throws them in. */
function windStep(ctx: Ctx): void {
  const { s, map } = ctx;
  if (!map.def.mission?.wind) return;
  for (const h of heroes(s)) {
    if (h.downed || map.terrainAt(h.x, h.y).kind === 'pit') continue;
    const pit = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy]) => ({ x: h.x + dx!, y: h.y + dy! }))
      .find((c) => map.inBounds(c.x, c.y) && map.terrainAt(c.x, c.y).kind === 'pit' && !unitAt(s, c.x, c.y));
    if (!pit || attributeTest(ctx, h, 'instinct')) continue;
    pushLog(ctx, 'windGust', { hero: U(h) }, 'danger');
    walkPath(ctx, h, [{ x: h.x, y: h.y }, pit], 'leap');
  }
  checkAllDown(ctx);
}

// ====================================================================== debug

function debugCommand(ctx: Ctx, playerId: string, cmd: Extract<GameCommand, { type: 'debug' }>): void {
  const { s } = ctx, op = cmd.op;
  switch (op) {
    case 'place': {
      if (!('unitId' in cmd)) break;
      const u = s.units[cmd.unitId], c = cmd.cell, z = c?.z ?? 0;
      if (!u || u.dead || !c || !Number.isInteger(c.x) || !Number.isInteger(c.y) || !ctx.map.inBounds(c.x, c.y)) fail('invalidAction');
      const other = unitAt(s, c.x, c.y, z);
      if (!isWalkable(s, ctx.map, c.x, c.y, z) || (other && other !== u)) fail('cellMustBeFree');
      if (u.tail) { const tail = tailFor(s, ctx.map, u, c); if (!tail) fail('cellMustBeFree'); u.tail = tail!; }
      land(u, c);
      ctx.events.push({ type: 'moved', unitId: u.id, path: [at(c.x, c.y, z)], mode: 'teleport' });
      for (const a of ctx.map.areasAround(c.x, c.y)) revealArea(ctx, a);
      break;
    }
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
      if (ctx.map.def.objectives.some((o) => o.id === 'boss')) setObjective(ctx, 'boss', 0); // an encounter may name its goals otherwise
      break;
    }
    case 'downParty':
      for (const h of heroes(s)) { h.hp = 0; onZeroHp(ctx, h); }
      checkAllDown(ctx);
      break;
    case 'clockNear':
      if (s.clock) s.clock.progress = Math.max(s.clock.progress, s.clock.limit - 1);
      break;
    case 'autoplay':
      // implemented in bot.ts to avoid a circular import; the room calls it directly
      fail('autoplayServer');
  }
  void playerId;
  pushLog(ctx, 'debugOp', { op }, 'system');
}
