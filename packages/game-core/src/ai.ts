import type { Cell, GameState, MapObject, Unit } from './types';
import { ABILITIES, type AbilityDef } from './content/abilities';
import { chebyshev as flat, distance, getMap, hasCover, isWalkable, kindAt, levelGap, type GameMap, type Spot } from './map';
import { computeReach, exitCost, stepCost, findPathAStar, hasLineOfSight, pathFromReach, pathToExit, reachKey, reachableCells, rockBetween } from './pathfinding';
import { attackOdds, diceOf, expectedDamage, profileOf } from './dice';
import { attackDiceOf, defenseDiceOf, hasStatus, isBoss, maxHpOf, movementOf, unitDef } from './stats';
import {
  type Ctx, addStatus, areaCells, attackTargets, carriesEmber, enemies, foes, heal, name, neededRange, pushLog, resolveAttack, summon, tailFor, takeEmber, unitAt, walkPath,
  embersFor, howl, raidersInside,
} from './engine';
import { ref } from './i18n';
import { castFor } from './content/chapters';
import { holdsPost, siegeTurn, runnerGoal } from './siege';
import { noticed, zoneDrag } from './specialization';
import { aside, beastAct, beastOptions, holds, reachNow } from './beasts';
import { celebrate, riteBy, riteOf, riteOptions, riteStance } from './rite';
import { besideSupport, crack, dropLoad, encounterOf, fire } from './encounter';
import { channel, channelOption } from './gauge';
import { loseLoad, named } from './cargo';
import { stokeDuty } from './blaze';
import { assaultDuty, batter } from './bulwark';
import { brinks, isBelow, onBrink, plunge, sinkingOf } from './sinking';
import { revealToken, searchable } from './tokens';

interface Option {
  score: number;
  cell: Cell & { cost: number };
  ability: AbilityDef;
  target?: Unit;
  center?: Cell;
  /** Squares marked and further allies aided by an action of the expansion bestiary (beasts.ts). */
  marks?: Cell[];
  others?: Unit[];
  /** The blow is for the gate (bulwark.ts). */
  gate?: true;
  why: string;
}

/** Cells between two figures on this map, height included where it counts (rules.verticalRange). */
let board: ReturnType<typeof getMap>;
const chebyshev = (a: Spot, b: Spot) => (board ? distance(board, a, b) : flat(a, b));
/** Same cell and same floor. */
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0);

/**
 * Transparent utility AI: enumerates (destination, ability, target) triples that obey the
 * same movement/range/LOS rules as heroes, scores each, and executes the best one.
 * Falls back to approaching the most attractive hero along an A* path.
 */
/** The heart of sap (MISIONES II-3b): a fallen heart with no monster beside it calls the nearest mobile monster back to it. */
function fallenHeartFor(s: GameState, e: Unit): Unit | undefined {
  const h = getMap(s.mapId).def.mission?.hearts;
  if (!h || e.defId === h.defId || !unitDef(e).movement || e.rooted) return undefined;
  const keepers = enemies(s).filter((x) => !x.dead && x.defId !== h.defId && unitDef(x).movement && !x.rooted);
  const free = [...keepers];
  for (const heart of enemies(s).filter((x) => x.defId === h.defId && x.dead)) {
    if (keepers.some((k) => chebyshev(k, heart) === 1)) continue;
    const nearest = free.sort((a, b) => chebyshev(a, heart) - chebyshev(b, heart))[0];
    if (!nearest) break;
    if (nearest === e) return heart;
    free.splice(free.indexOf(nearest), 1);
  }
  return undefined;
}

/** `oneAction`: the monster strikes from where it stands or, with no one in reach, makes a single move. */
export function runEnemyTurn(ctx: Ctx, e: Unit, oneAction = false): void {
  const { s, map } = ctx;
  board = map;
  const def = unitDef(e);
  const all = foes(s);
  let targets = noticed(s, map, e, all);
  if (!all.length) return;
  const frozen = !!hasStatus(e, 'immobilized');
  const budget = frozen ? 0 : movementOf(e, s);
  // everyone is hidden in a penumbra: it gropes its way there and strikes no one
  if (!targets.length) return approach(ctx, e, all, budget * (oneAction ? 1 : 2));
  const reach = computeReach(s, map, e, budget);
  // a large monster may only end where its body fits (§15)
  let cells: (Cell & { cost: number })[] = [{ x: e.x, y: e.y, ...(e.z ? { z: e.z } : {}), cost: 0 }, ...(oneAction ? [] : reachableCells(s, map, e, reach).filter((c) => !e.tail || tailFor(s, map, e, c)))];
  // the Crucible's herald (MISIONES II-1b) and the Palanquin's bearers (II-2b) tend it: they fight only from beside it,
  // and go back to it otherwise
  const cru = map.def.mission?.crucible;
  const pal = map.def.mission?.palanquin;
  const pot = cru?.pourer === e.defId ? enemies(s).find((x) => x.defId === cru.defId && !x.dead)
    : pal?.bearer === e.defId ? enemies(s).find((x) => x.defId === pal.defId && !x.dead) : fallenHeartFor(s, e);
  if (pot && !frozen) {
    // beside it, never on it: a fallen heart of sap only beats again on a free cell (MISIONES II-3b)
    const near = cells.filter((c) => chebyshev(c, pot) <= 1 && !(pot.dead && c.x === pot.x && c.y === pot.y) && kindAt(s, map, c.x, c.y) !== 'lava');
    if (!near.length) {
      const path = findPathAStar(s, map, e, pot, true);
      if (path) { trace(ctx, `${name(e)} vuelve junto a ${name(pot)}.`); walkBudget(ctx, e, path, budget * (oneAction ? 1 : 2)); return; }
    } else cells = near;
  }
  const lying = searchable(s);
  if (lying.length && searchFallen(ctx, e, lying, budget, oneAction)) return;
  // a commander is there for the tokens (tokens.ts): it strikes nobody else unless they bar the way
  const laden = isBoss(e) ? [...targets, ...lying].filter((t) => t.tokens?.length) : [];
  if (laden.length && !frozen) {
    const near = laden.filter((t) => findPathAStar(s, map, e, t, true));
    if (!near.length && crossOver(ctx, e, laden, budget)) return;
    if (near.length && near.every((t) => t.downed)) return approach(ctx, e, near, budget * (oneAction ? 1 : 2));
    if (near.length) targets = near.filter((t) => !t.downed);
  }
  // the Ember (MISIONES INT-A): the thief goes for it or runs with it; everyone hunts its carrier
  if (e.role && !frozen && roleTurn(ctx, e, targets, budget, oneAction)) return;
  // a guard fights from inside its area and leaves it to no one
  const post = e.role?.kind === 'guard' ? e.role.area : undefined;
  if (post && map.areaAt(e.x, e.y, e.z) === post) cells = cells.filter((c) => map.areaAt(c.x, c.y, c.z) === post);
  // a seeker gets as far along its way as it can and strikes only from there
  const sought = e.role?.kind === 'seeker' ? encounterOf(map)?.points?.[e.role.at]?.[0] : undefined;
  if (sought && !frozen) {
    const back = computeReach(s, map, { ...e, x: sought.x, y: sought.y, tail: undefined }, Infinity);
    const left = (c: Cell) => (chebyshev(c, sought) <= 1 ? 0 : back.get(reachKey(map, c))?.cost ?? 100 + chebyshev(c, sought)), least = Math.min(...cells.map(left));
    cells = cells.filter((c) => left(c) <= least + (least ? 1 : 0));
  }
  const quest = map.def.mission?.ember, thief = !!quest && e.defId === castFor(s, quest.thief);
  const carrier = quest ? targets.find(carriesEmber) : undefined;
  if (thief && !frozen && thiefTurn(ctx, e, budget, oneAction)) return;
  if (!frozen && siegeTurn(ctx, e, budget, oneAction)) return;
  // whoever celebrates a rite minds where it stands, and its guardians keep beside it (EncounterDef.rite)
  const rite = riteBy(map, e), warded = riteOf(map)?.shield?.by === e.defId ? enemies(s).find((x) => riteBy(map, x) && !x.dead) : undefined;
  const options: Option[] = [], hunts = e.role?.kind === 'hunter';
  const exact = !!profileOf(s).exactAi; // the campaign's monsters keep the estimate they were balanced with
  // the ritual clock (Ábside): cultists want to stand on runes
  const ritual = map.def.clock?.rule === 'ritual' && e.defId === 'ashen_cultist';
  const onRune = (c: Cell) => ritual && map.terrainAt(c.x, c.y).kind === 'rune';

  // escort and rescue (MissionDef.relief): the raiders play for the raided area, the hounds for the escort and whoever is alone
  const relief = map.def.mission?.relief;
  const raider = relief?.raider === e.defId, hound = relief?.tough === e.defId;
  // whoever feeds a fire weighs its shots against the way it still has to go (EncounterDef.blaze)
  // and so does whoever has a gate to beat down, a way round it or somewhere to get to (EncounterDef.bulwark)
  const fires = frozen ? undefined : stokeDuty(s, map, e), assault = frozen || fires ? undefined : assaultDuty(s, map, e), duty = fires ?? assault;
  const nearer = (c: Cell) => (duty ? (assault?.pull ?? 2) * (duty.left(e) - duty.left(c)) + (duty.left(c) ? 0 : assault?.prize ?? 20) : 0);
  const inRaid = (c: Cell) => map.areaAt(c.x, c.y) === relief!.raid;
  // one inside is enough for a check (two once three heroes guard the wagons); the others cover that one
  const mates = raider ? raidersInside(s).filter((x) => x !== e) : [];
  const guards = raider ? targets.filter((h) => raidGap(map, relief!.raid, h) <= 3).length : 0;
  const holder = mates.length >= Math.max(1, guards - 1) ? mates[0] : undefined;
  // goblins dare beside their captain; on their own they keep to cover until the raid is well on, and all of them rush its last check
  const bold = raider && (!!e.captain || enemies(s).some((x) => !x.dead && x.captain && x.defId === e.defId && chebyshev(x, e) <= 6));
  const hold = !raider || holder || !s.clock ? 0 : s.clock.progress + 1 >= s.clock.limit ? 40 : (bold ? 4 : -4) + s.clock.progress;
  // and none likes to stand where a hero can cut it off
  const fear = (c: Cell) => (raider && targets.some((h) => chebyshev(h, c) <= 3) ? 6 : 0);
  const prey = (t: Unit) => (t.inventory.includes('ward_token') ? 6 : 0) + (targets.some((h) => h !== t && chebyshev(h, t) <= 3) ? 0 : 3);

  for (const abId of def.abilities) {
    const a = ABILITIES[abId];
    if ((e.cooldowns[a.id] ?? 0) > 0) continue;
    const dice = attackDiceOf(e, a, s);
    if (a.special === 'offering' || a.special === 'invocation') { options.push(...riteOptions(ctx, e, a, cells)); continue; }
    if (a.beast) { options.push(...beastOptions(ctx, e, a, cells, targets)); continue; }
    if (a.special === 'channel') { options.push(...channelOption(ctx, e, a, cells[0]!)); continue; }
    const ranged = a.range > 1;
    const reachable = reachNow(s, e, a);
    if (a.targeting === 'enemy') {
      for (const c of cells) {
        const adjacentHeroes = targets.filter((h) => chebyshev(h, c) <= 1).length;
        for (const t of targets) {
          if (chebyshev(c, t) > reachable) continue;
          if (a.style === 'melee' && levelGap(map, c, t) > map.rules.meleeLevels) continue;
          if (a.los && !hasLineOfSight(s, map, c, t)) continue;
          const need = neededRange(c, t, a, map);
          const odds = exact ? attackOdds(diceOf(s, dice), diceOf(s, defenseDiceOf(t, { ...e, x: c.x, y: c.y })), { need, hp: t.hp, ward: hasStatus(t, 'shielded')?.value, card: a, embers: embersFor(ctx, e, a) }) : undefined;
          const exp = Math.max(0.3, odds?.harm ?? expectedDamage(dice, defenseDiceOf(t), need, a.pierce ?? 0)) * (ranged && hasCover(s, map, c, t) ? 0.7 : 1);
          const fell = odds ? odds.kill : exp >= t.hp ? 1 : 0;
          let score = 10 * exp + 12 * fell + 6 * (1 - t.hp / maxHpOf(t)) - 0.4 * c.cost - danger(c) + (onRune(c) ? 12 : 0);
          const why: string[] = [`daño esp. ${exp.toFixed(1)}`];
          if (odds) { score += 4 * odds.status; why.push(`fallo ${Math.round((odds.miss + odds.short) * 100)} %, remate ${Math.round(odds.kill * 100)} %`); }
          else if (fell) why.push('puede rematar');
          if (hasStatus(t, 'taunting')) { score += 15; why.push('provocado'); }
          if (t.notes && (holds(s, t, 'marked') || holds(s, t, 'spotted'))) { score += 4; why.push('señalado'); }
          // the cart is a goal, not a threat: monsters strike it when no hero is worth more (MISIONES I-3)
          if (t.side === 'npc' && !t.levy) { score += map.def.mission?.ward?.hunted ? 6 : -6; why.push('protegido'); }
          score -= fear(c);
          if (duty) { score += nearer(c); if (fires && !duty.left(c)) why.push('atiza el fuego'); }
          if (rite) score += riteStance(s, rite, c);
          if (warded && chebyshev(c, warded) <= 1) { score += 8; why.push('protege a quien celebra'); }
          if (hold && inRaid(c)) { score += hold; if (hold > 0) why.push('en la caravana'); }
          if (holder && chebyshev(c, holder) <= 4) { score += 2; why.push('cubre el saqueo'); }
          if (raider && inRaid(t)) { score += 3; why.push('amenaza el saqueo'); }
          if (hound && prey(t)) { score += prey(t); why.push('presa'); }
          if (hunts && t.carries) { score += 9; why.push('lleva la carga'); }
          if (t === carrier) { score += thief ? 20 : 6; why.push('lleva el Ascua'); }
          if (ranged) {
            if (adjacentHeroes) { score -= 4; why.push('trabado'); }
            score += Math.min(chebyshev(c, t), 4) * 0.5;
          }
          if (a.id === 'ash_hex') score += hasStatus(t, 'weakened') ? -2 : 2;
          if (a.id === 'ember_curse') score += hasStatus(t, 'poisoned') ? 0 : 3;
          options.push({ score, cell: c, ability: a, target: t, why: why.join(', ') });
        }
      }
    } else if (a.special === 'enemy_heal' || a.special === 'sap') {
      for (const ally of enemies(s)) {
        if (ally.dead || !ally.awake || ally.id === e.id) continue;
        if (a.special === 'sap' && ally.defId !== 'ash_root') continue;
        const missing = maxHpOf(ally) - ally.hp;
        if (missing < 2) continue;
        for (const c of cells) {
          if (chebyshev(c, ally) > a.range || !hasLineOfSight(s, map, c, ally)) continue;
          options.push({ score: missing * 4 + (unitDef(ally).boss ? 6 : 0) - 0.4 * c.cost, cell: c, ability: a, target: ally, why: `aliado herido (${missing})` });
        }
      }
    } else if (a.targeting === 'self' && a.dice) {
      for (const c of cells) {
        const caught = targets.filter((h) => chebyshev(h, c) <= (a.radius ?? 1) && !rockBetween(s, map, h, c)), n = caught.length;
        const harm = exact ? caught.reduce((sum, t) => sum + attackOdds(diceOf(s, dice), diceOf(s, defenseDiceOf(t, e)), { ward: hasStatus(t, 'shielded')?.value, card: a, embers: embersFor(ctx, e, a) }).harm, 0) : n * expectedDamage(dice, ['steel']);
        if (n >= 2) options.push({ score: harm * 6 - 0.4 * c.cost - danger(c), cell: c, ability: a, why: `${n} héroes adyacentes` });
      }
    } else if (a.special === 'telegraph') {
      for (const center of targets) {
        if (chebyshev(e, center) > a.range || rockBetween(s, map, e, center)) continue;
        const n = targets.filter((h) => chebyshev(h, center) <= 1).length;
        const score = n >= 2 ? 11 * n : 5;
        options.push({ score, cell: cells[0], ability: a, center: { x: center.x, y: center.y, ...(center.z ? { z: center.z } : {}) }, why: `${n} héroes en el área` });
      }
    } else if (a.special === 'summon') {
      const kind = unitDef(e).summon ?? 'hollow_guard';
      const guards = enemies(s).filter((x) => !x.dead && x.defId === kind && map.areaAt(x.x, x.y) === map.def.bossArea).length;
      if (guards < 2) options.push({ score: 24 - guards * 6, cell: cells[0], ability: a, why: `${guards} escoltas en la sala` });
    }
  }

  if (assault?.blow !== undefined) for (const c of cells) if (!assault.left(c)) options.push({ score: 14 * assault.blow + 6 - 0.4 * c.cost + nearer(c), cell: c, ability: ABILITIES[def.basic]!, gate: true, why: `daño esp. ${assault.blow.toFixed(1)}, la puerta` });

  function danger(c: Cell): number {
    if (c.z) return 0;
    const k = kindAt(s, map, c.x, c.y);
    return k === 'pit' || k === 'lava' ? 20 : 0;
  }

  // a runner strikes only from where it gets to on its way out (SiegeDef.breach)
  const goal = !frozen && !oneAction ? runnerGoal(ctx, e, budget, cells) : undefined;
  if (goal?.exit) { trace(ctx, `${name(e)} alcanza la salida.`); walkBudget(ctx, e, goal.path, budget * 2); return; }
  const strays = holdsPost(ctx, e);
  if (goal || strays) for (let i = options.length - 1; i >= 0; i--) if (strays ? strays(options[i]!.cell) : !same(options[i]!.cell, goal!.cell)) options.splice(i, 1);
  options.sort((p, q) => q.score - p.score);
  // one of the expansion bestiary that strikes from where it is plays its own card first (§15), so staying is worth both
  const still = (o: Option) => same(o.cell, e);
  const card = oneAction ? undefined : options.find((o) => o.ability.beast && aside(o.ability.beast) && still(o));
  if (card) {
    for (const o of options) if (still(o) && !o.ability.beast) o.score += card.score;
    options.sort((p, q) => q.score - p.score);
  }
  const best = options[0];
  if (duty) {
    const moves = budget * (oneAction ? 1 : 2), far = [{ x: e.x, y: e.y, ...(e.z ? { z: e.z } : {}), cost: 0 }, ...reachableCells(s, map, e, computeReach(s, map, e, moves))].sort((a, b) => nearer(b) - nearer(a) || a.cost - b.cost)[0]!;
    if (!best || nearer(far) > best.score) {
      trace(ctx, `${name(e)} ${fires ? `${duty.left(far) ? 'va a atizar' : 'atiza'} el fuego (${fires.area})` : { gate: 'va a por la puerta', flank: 'busca la salida de abajo', goal: 'corre hacia dentro' }[assault!.what]}.`);
      if (far.cost) moveAlong(ctx, e, pathFromReach(map, computeReach(s, map, e, moves), far)!);
      return;
    }
  }
  // nobody holds the raid and no shot is worth more than going in; with nobody to shoot, in or near the wagons
  if (raider && !frozen && !(best && (holder || inRaid(best.cell)))) {
    const moves = budget * (oneAction ? 1 : 2);
    const inside = holder ? undefined : raidSpot(ctx, e, moves, inRaid, fear), goes = inside && (bold || hold >= fear(inside));
    const spot = goes ? inside : best ? undefined : raidSpot(ctx, e, moves, (c) => !inRaid(c) && raidGap(map, relief!.raid, c) <= 4, fear);
    if (spot && (!best || (spot.cost <= moves && hold - fear(spot) > best.score))) {
      trace(ctx, `${name(e)} ${!goes ? 'cubre' : inRaid(e) ? 'saquea' : 'avanza hacia'} la caravana.`);
      closeIn(ctx, e, spot, moves);
      return;
    }
  }
  // two actions (§15): one that strikes without moving howls first; one with no one to strike moves and howls
  const howls = def.abilities.includes('howl') && !frozen ? (c: Cell) => targets.filter((h) => h.side === 'hero' && chebyshev(h, c) <= 3 && !rockBetween(s, map, h, c)).length : undefined;
  if (howls && !oneAction && best && same(best.cell, e) && howls(e)) howl(ctx, e);
  if (card && best && still(best) && !best.ability.beast) {
    trace(ctx, `${name(e)} → ${card.ability.name} antes de golpear [${card.why}]`);
    perform(ctx, e, card);
    if (e.dead) return;
  }
  if (howls && !best) {
    const spot = cells.filter((c) => howls(c)).sort((p, q) => howls(q) - howls(p) || p.cost - q.cost)[0];
    if (spot) {
      trace(ctx, `${name(e)} aúlla desde (${spot.x},${spot.y}).`);
      if (!same(spot, e)) moveAlong(ctx, e, pathFromReach(map, reach, spot)!);
      if (!e.dead && same(e, spot) && !(oneAction && spot.cost)) howl(ctx, e);
      return;
    }
  }
  if (best) {
    trace(ctx, `${name(e)} → ${best.ability.name}${best.target ? ` sobre ${name(best.target)}` : ''} desde (${best.cell.x},${best.cell.y}) · utilidad ${best.score.toFixed(1)} [${best.why}] · ${options.length} opciones`);
    if (!same(best.cell, e)) moveAlong(ctx, e, pathFromReach(map, reach, best.cell)!);
    // a pit or lava on the way may have stopped or felled it
    if (e.dead || !same(e, best.cell)) return;
    perform(ctx, e, best);
    return;
  }
  if (post) { trace(ctx, `${name(e)} guarda su puesto.`); return; }
  // with no one to strike from beside it, a bearer keeps carrying the Palanquin
  if (pot && pal?.bearer === e.defId) { trace(ctx, `${name(e)} carga con ${name(pot)}.`); return; }
  if (ritual) {
    if (onRune(e)) { trace(ctx, `${name(e)} sostiene el rito sobre la runa.`); return; }
    const rune = cells.find((c) => onRune(c) && !unitAt(s, c.x, c.y, c.z ?? 0));
    if (rune) { trace(ctx, `${name(e)} ocupa una runa del rito.`); moveAlong(ctx, e, pathFromReach(map, reach, rune)!); return; }
  }
  // no attack this activation: both actions go to moving (§15)
  if (goal) { trace(ctx, `${name(e)} corre hacia la salida.`); walkBudget(ctx, e, goal.path, budget * 2); return; }
  // the breach (MISIONES INT-B): with no one to strike, a monster heads for the city gate
  if (map.def.mission?.breakout && !isBoss(e)) {
    const path = pathToExit(s, map, e);
    // shortcut: one move a turn toward the gate (not two) keeps the breakout at the sheet's pace; tune with playtests
    if (path) { trace(ctx, `${name(e)} avanza hacia la puerta de la ciudad.`); walkBudget(ctx, e, path, budget); return; }
  }
  // the leader of the pack keeps the den until somebody comes near, hurts it or bleeds where it can see them
  if (hound && e.captain && map.areaAt(e.x, e.y) === map.def.bossArea && e.hp >= maxHpOf(e)
    && !targets.some((h) => chebyshev(h, e) <= 10 || (h.hp < maxHpOf(h) && hasLineOfSight(s, map, e, h)))) {
    trace(ctx, `${name(e)} guarda la guarida.`);
    return;
  }
  if (hound && !frozen) {
    const t = [...targets].sort((p, q) => chebyshev(p, e) - prey(p) - chebyshev(q, e) + prey(q))[0]!;
    trace(ctx, `${name(e)} acecha a ${name(t)}.`);
    closeIn(ctx, e, t, budget * (oneAction ? 1 : 2));
    return;
  }
  if (warded && !frozen && chebyshev(e, warded) > 1) {
    const path = findPathAStar(s, map, e, warded, true);
    if (path) { trace(ctx, `${name(e)} vuelve junto a ${name(warded)}.`); walkBudget(ctx, e, path, budget * (oneAction ? 1 : 2)); return; }
  }
  if (post && map.areaAt(e.x, e.y, e.z) === post && !targets.some((t) => map.areaAt(t.x, t.y, t.z) === post)) { trace(ctx, `${name(e)} guarda su puesto.`); return; }
  if (sought && !frozen) { trace(ctx, `${name(e)} va a lo suyo.`); if (chebyshev(e, sought) > 1) closeIn(ctx, e, sought, budget * (oneAction ? 1 : 2)); return; }
  const loaded = hunts ? targets.filter((t) => t.carries) : [];
  approach(ctx, e, carrier && thief ? [carrier] : loaded.length ? loaded : [...targets, ...lying], budget * (oneAction ? 1 : 2));
}

/** An action spent on finding out who goes with a hero lying unconscious (tokens.ts), walking up to them first if one move is enough. With both actions left and somebody beside, it may be two. */
function searchFallen(ctx: Ctx, e: Unit, lying: Unit[], budget: number, oneAction: boolean): boolean {
  const { s, map } = ctx, by = (h: Unit) => chebyshev(e, h) <= 1 && levelGap(map, e, h) <= map.rules.meleeLevels;
  let prey = lying.find(by);
  const stood = !!prey;
  if (!prey && !oneAction && budget > 0) {
    const near = lying.map((h) => ({ h, path: findPathAStar(s, map, e, h, true) })).filter((g) => g.path && g.path.length - 1 <= budget).sort((a, b) => a.path!.length - b.path!.length)[0];
    if (!near) return false;
    walkBudget(ctx, e, near.path!, budget);
    if (e.dead || s.phase !== 'enemies') return true;
    if (by(near.h)) prey = near.h; else { runEnemyTurn(ctx, e, true); return true; } // the way was harder than it looked
  }
  if (!prey) return false;
  trace(ctx, `${name(e)} registra a ${name(prey)}.`);
  revealToken(ctx, prey, e);
  if (stood && !oneAction && !e.dead && !e.downed && s.phase === 'enemies') runEnemyTurn(ctx, e, true);
  return true;
}

/** Squares from a cell to the edge of the raided area. */
function raidGap(map: GameMap, area: string, c: Cell): number {
  const r = map.def.areas.find((a) => a.id === area)!.rect;
  return Math.max(r.x0 - c.x, c.x - r.x1, r.y0 - c.y, c.y - r.y1, 0);
}

/** Where a raider makes for among the cells that serve: of those it gets to this turn the one fewest heroes reach or see, else the nearest. */
function raidSpot(ctx: Ctx, e: Unit, moves: number, serves: (c: Cell) => boolean, fear: (c: Cell) => number): (Cell & { cost: number }) | undefined {
  const { s, map } = ctx;
  const inside = [{ x: e.x, y: e.y, cost: 0 }, ...reachableCells(s, map, e, computeReach(s, map, e, Infinity))].filter(serves);
  const risk = (c: Cell) => fear(c) + foes(s).filter((h) => chebyshev(h, c) <= 9 && hasLineOfSight(s, map, h, c)).length;
  const near = inside.filter((c) => c.cost <= moves).map((c) => ({ c, risk: risk(c) }));
  return near.length ? near.sort((a, b) => a.risk - b.risk || a.c.cost - b.c.cost)[0]!.c : inside.sort((a, b) => a.cost - b.cost)[0];
}

/** Walks to `to` or, when it is far or somebody stands in the way, to the free cell in reach with the least way left. */
function closeIn(ctx: Ctx, e: Unit, to: Cell, moves: number): void {
  const { s, map } = ctx;
  const back = computeReach(s, map, { ...e, x: to.x, y: to.y }, Infinity), reach = computeReach(s, map, e, moves);
  const left = (c: Cell) => back.get(reachKey(map, c))?.cost ?? 100 + chebyshev(c, to);
  const cell = [{ x: e.x, y: e.y, cost: 0 }, ...reachableCells(s, map, e, reach)].sort((a, b) => left(a) - left(b) || a.cost - b.cost)[0]!;
  if (cell.cost) moveAlong(ctx, e, pathFromReach(map, reach, cell)!);
}

/** What a bearer or a wrecker does instead of fighting (encounter.ts). False: it fights as usual. */
function roleTurn(ctx: Ctx, e: Unit, targets: Unit[], budget: number, oneAction: boolean): boolean {
  const { s, map } = ctx, role = e.role!;
  let moves = budget * (oneAction ? 1 : 2);
  if (role.kind === 'wrecker') {
    if (targets.some((t) => chebyshev(t, e) <= 1)) return false; // whoever stands in its way comes first
    const up = Object.values(s.objects).filter((o) => o.kind === 'support' && o.state !== 'fallen');
    const strike = (o: MapObject) => { pushLog(ctx, 'supportStrikes', { unit: ref.unit(e) }, 'danger'); ctx.events.push({ type: 'strikes', unitId: e.id, objectId: o.id }); crack(ctx, o, 1); };
    const near = up.find((o) => chebyshev(o, e) <= 1);
    if (near) { trace(ctx, `${name(e)} golpea un pilar.`); strike(near); return true; }
    const goals = up.flatMap((o) => besideSupport(s, map, o).map((c) => ({ o, path: findPathAStar(s, map, e, c) }))).filter((g) => g.path).sort((a, b) => a.path!.length - b.path!.length);
    if (!goals.length) return false;
    trace(ctx, `${name(e)} va a por un pilar.`);
    walkBudget(ctx, e, goals[0]!.path!, budget);
    if (!oneAction && !e.dead && chebyshev(goals[0]!.o, e) <= 1) strike(goals[0]!.o);
    return true;
  }
  if (role.kind !== 'bearer') return false;
  if (!e.carries) {
    const loads = Object.values(s.objects).filter((o) => o.pool === role.pool && o.state === 'closed' && map.areaAt(o.x, o.y) !== role.area
      && !enemies(s).some((x) => x.carries === o.id));
    const lift = (o: MapObject) => { o.state = 'carried'; e.carries = o.id; o.x = e.x; o.y = e.y; ctx.events.push({ type: 'object', objectId: o.id, state: 'carried', byId: e.id }); if (o.kind === 'load') pushLog(ctx, 'loadTaken', { unit: ref.unit(e), name: named(ctx) }, 'danger'); else pushLog(ctx, 'bearerLifts', { unit: ref.unit(e) }, 'danger'); };
    const to = loads.map((o) => ({ o, path: chebyshev(o, e) <= 1 ? [] : findPathAStar(s, map, e, o, true) })).filter((g) => g.path).sort((a, b) => a.path!.length - b.path!.length)[0];
    if (!to) return false; // nothing left to carry: it fights
    trace(ctx, `${name(e)} va a por un fardo.`);
    if (to.path!.length) { walkBudget(ctx, e, to.path!, budget); moves = oneAction ? 0 : budget; }
    if (e.dead || chebyshev(to.o, e) > 1) return true;
    if (to.path!.length) { if (!oneAction) lift(to.o); return true; }
    lift(to.o);
    moves = oneAction ? 0 : budget;
  }
  const r = map.def.areas.find((a) => a.id === role.area)!.rect;
  let goal: Cell | undefined;
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (isWalkable(s, map, x, y) && !unitAt(s, x, y) && (!goal || chebyshev(e, { x, y }) < chebyshev(e, goal))) goal = { x, y };
  const path = goal && findPathAStar(s, map, e, goal);
  if (path && moves) { trace(ctx, `${name(e)} se lleva un fardo.`); walkBudget(ctx, e, path, moves); }
  if (!e.dead && map.areaAt(e.x, e.y) === role.area) { if (!loseLoad(ctx, e)) { dropLoad(ctx, e); pushLog(ctx, 'bearerArrives', { unit: ref.unit(e) }, 'danger'); } fire(ctx, { type: 'delivered', pool: role.pool, lost: true }); }
  return true;
}

/** Ilvar's turn while the Ember is not in a hero's hands. Returns false to fight as usual. */
function thiefTurn(ctx: Ctx, e: Unit, budget: number, oneAction: boolean): boolean {
  const { s, map } = ctx;
  const orb = s.objects['ember'];
  let moves = budget * (oneAction ? 1 : 2);
  if (!carriesEmber(e) && orb && chebyshev(e, orb) <= 1) { takeEmber(ctx, e); moves = oneAction ? 0 : budget; }
  if (carriesEmber(e)) {
    const best = pathToExit(s, map, e);
    if (!best) { trace(ctx, `${name(e)} lleva el Ascua y no encuentra salida.`); return true; }
    trace(ctx, `${name(e)} huye con el Ascua hacia la salida.`);
    walkBudget(ctx, e, best, moves);
    return true;
  }
  const path = orb && findPathAStar(s, map, e, orb, true);
  if (!path) return false;
  trace(ctx, `${name(e)} va a por el Ascua.`);
  walkBudget(ctx, e, path, moves);
  return true;
}

function trace(ctx: Ctx, text: string): void {
  ctx.s.aiTrace.push(text);
  if (ctx.s.aiTrace.length > 30) ctx.s.aiTrace.shift();
}

function moveAlong(ctx: Ctx, e: Unit, path: Cell[]): void {
  if (path.length >= 2) walkPath(ctx, e, path, 'walk');
}

function perform(ctx: Ctx, e: Unit, o: Option): void {
  const a = o.ability;
  if (a.cooldown) e.cooldowns[a.id] = a.cooldown;
  ctx.events.push({ type: 'abilityCast', unitId: e.id, abilityId: a.id, style: a.style, targetId: o.target?.id, cells: o.marks ?? (o.center && !a.beast ? areaCells(ctx.map, o.center, 1) : undefined) });
  if (a.special === 'offering' || a.special === 'invocation') { celebrate(ctx, e, a); return; }
  if (a.beast) { beastAct(ctx, e, o); return; }
  if (o.gate) { batter(ctx, e, a); return; }
  if (a.targeting === 'enemy' && o.target) {
    resolveAttack(ctx, e, o.target, a);
    if (a.special === 'ember_curse' && !o.target.downed) addStatus(ctx, o.target, 'burning', 2);
    return;
  }
  if ((a.special === 'enemy_heal' || a.special === 'sap') && o.target) {
    const healed = heal(ctx, e, o.target, a.special === 'sap' ? 2 : 3);
    pushLog(ctx, 'mends', { unit: ref.unit(e), target: ref.unit(o.target), n: healed }, 'combat');
    return;
  }
  if (a.targeting === 'self' && a.dice) {
    attackTargets(ctx, e, foes(ctx.s).filter((h) => chebyshev(h, e) <= (a.radius ?? 1) && !rockBetween(ctx.s, ctx.map, h, e)), a);
    return;
  }
  if (a.special === 'telegraph' && o.center) { announce(ctx, e, a, o.center); return; }
  if (a.special === 'channel') { channel(ctx, e); return; }
  if (a.special === 'summon') summon(ctx, e, 2);
}

/** Marks the 3x3 around `center` for the next Hollow's turn. */
export function announce(ctx: Ctx, e: Unit, a: AbilityDef, center: Cell): void {
  // over a cave the mark lies on one side of the rock, the centre's
  const cells = areaCells(ctx.map, center, 1).map((c): Cell => (center.z && ctx.map.hasRoof(c.x, c.y) ? { ...c, z: 1 } : c)).filter((c) => isWalkable(ctx.s, ctx.map, c.x, c.y, c.z) && !rockBetween(ctx.s, ctx.map, center, c));
  let n = 0;
  while (ctx.s.telegraphs.some((x) => x.id === `tg${ctx.s.round}_${e.id}${n ? `_${n}` : ''}`)) n++;
  const t = { id: `tg${ctx.s.round}_${e.id}${n ? `_${n}` : ''}`, sourceId: e.id, cells, resolveRound: ctx.s.round + 1, dice: 3, abilityId: a.id };
  ctx.s.telegraphs.push(t);
  ctx.events.push({ type: 'telegraph', telegraph: t });
  pushLog(ctx, 'prepares', { unit: ref.unit(e), ability: ref.ability(a.id) }, 'danger');
  if (a.ward) addStatus(ctx, e, 'shielded', 2, a.ward);
}

function approach(ctx: Ctx, e: Unit, targets: Unit[], budget: number): void {
  const { s, map } = ctx;
  if (budget <= 0) { trace(ctx, `${name(e)} no puede moverse.`); return; }
  let bestPath: Cell[] | null = null, bestScore = Infinity, bestT: Unit | null = null;
  for (const t of targets) {
    const path = findPathAStar(s, map, e, t, true);
    if (!path) continue;
    const score = path.length + t.hp * 0.3 - (hasStatus(t, 'taunting') ? 6 : 0);
    if (score < bestScore) { bestScore = score; bestPath = path; bestT = t; }
  }
  if (!bestPath && crossOver(ctx, e, targets, budget)) return;
  if (!bestPath || bestPath.length < 2) { trace(ctx, `${name(e)} espera: no hay camino.`); return; }
  trace(ctx, `${name(e)} avanza hacia ${name(bestT!)} (${bestPath.length - 1} casillas de distancia)`);
  walkBudget(ctx, e, bestPath, budget);
}

/** With the floor gone between it and everyone (sinking.ts): it goes down after those below, and the one who brought it down climbs out to those above. */
function crossOver(ctx: Ctx, e: Unit, targets: Unit[], budget: number): boolean {
  const { s, map } = ctx, below = isBelow(map, e);
  if (!sinkingOf(map) || !targets.some((t) => isBelow(map, t) !== below)) return false;
  if (below) {
    const far = (c: Cell) => Math.min(...targets.filter((t) => !isBelow(map, t)).map((t) => chebyshev(t, c)));
    const out = sinkingOf(map)!.by === e.defId ? brinks(s, map).sort((a, b) => far(a) - far(b))[0] : undefined;
    if (!out) return false;
    trace(ctx, `${name(e)} trepa hasta el borde roto.`);
    walkPath(ctx, e, [{ x: e.x, y: e.y }, out], 'leap');
    return true;
  }
  if (!onBrink(s, map, e)) {
    const path = findPathAStar(s, map, e, { x: -1, y: -1 }, false, new Set(brinks(s, map).map((c) => reachKey(map, c))));
    if (!path) return false;
    trace(ctx, `${name(e)} busca el borde roto.`);
    walkBudget(ctx, e, path, budget - 1);
  }
  if (!e.dead && onBrink(s, map, e)) { trace(ctx, `${name(e)} salta detrás de los héroes.`); plunge(ctx, e); }
  return true;
}

/** Walks as far along `path` as the budget allows, ending on a free cell it may stand on. */
function walkBudget(ctx: Ctx, e: Unit, path: Cell[], budget: number): void {
  const { s, map } = ctx;
  const drag = zoneDrag(s, map, e);
  let spent = 0, end = 0;
  for (let i = 1; i < path.length; i++) {
    const c = path[i];
    const from = path[i - 1]!;
    spent += stepCost(s, map, from, c, unitDef(e).swims) + exitCost(map, e, c.x, c.y) + (drag?.(c) ?? 0);
    if (spent > budget) break;
    if (!unitAt(s, c.x, c.y, c.z ?? 0) && isWalkable(s, map, c.x, c.y, c.z) && (!e.tail || tailFor(s, map, e, c))) end = i;
  }
  if (end === 0) { trace(ctx, `${name(e)} bloqueado.`); return; }
  moveAlong(ctx, e, path.slice(0, end + 1));
}
