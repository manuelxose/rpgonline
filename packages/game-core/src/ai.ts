import type { Cell, GameState, MapObject, Unit } from './types';
import { ABILITIES, type AbilityDef } from './content/abilities';
import { ELEVATION_RULES, chebyshev, getMap, isWalkable, kindAt, levelGap } from './map';
import { computeReach, exitCost, findPathAStar, hasLineOfSight, pathFromReach, pathToExit, reachableCells, rockBetween } from './pathfinding';
import { expectedDamage } from './dice';
import { attackDiceOf, defenseDiceOf, hasStatus, isBoss, maxHpOf, movementOf, unitDef } from './stats';
import {
  type Ctx, addStatus, areaCells, attackTargets, carriesEmber, enemies, foes, heal, name, neededRange, pushLog, resolveAttack, summon, tailFor, takeEmber, unitAt, walkPath,
  howl,
} from './engine';
import { ref } from './i18n';
import { cellCost } from './map';
import { besideSupport, crack, dropLoad, fire } from './encounter';

interface Option {
  score: number;
  cell: Cell & { cost: number };
  ability: AbilityDef;
  target?: Unit;
  center?: Cell;
  why: string;
}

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
  const def = unitDef(e);
  const targets = foes(s);
  if (!targets.length) return;
  const frozen = !!hasStatus(e, 'immobilized');
  const budget = frozen ? 0 : movementOf(e, s);
  const reach = computeReach(s, map, e, budget);
  // a large monster may only end where its body fits (§15)
  let cells: (Cell & { cost: number })[] = [{ x: e.x, y: e.y, cost: 0 }, ...(oneAction ? [] : reachableCells(s, map, e, reach).filter((c) => !e.tail || tailFor(s, map, e, c)))];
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
  // the Ember (MISIONES INT-A): the thief goes for it or runs with it; everyone hunts its carrier
  if (e.role && !frozen && roleTurn(ctx, e, targets, budget, oneAction)) return;
  // a guard fights from inside its area and leaves it to no one
  const post = e.role?.kind === 'guard' ? e.role.area : undefined;
  if (post && map.areaAt(e.x, e.y, e.z) === post) cells = cells.filter((c) => map.areaAt(c.x, c.y, c.z) === post);
  const quest = map.def.mission?.ember;
  const carrier = quest ? targets.find(carriesEmber) : undefined;
  if (quest && e.defId === quest.thief && !frozen && thiefTurn(ctx, e, budget, oneAction)) return;
  const options: Option[] = [];
  // the ritual clock (Ábside): cultists want to stand on runes
  const ritual = map.def.clock?.rule === 'ritual' && e.defId === 'ashen_cultist';
  const onRune = (c: Cell) => ritual && map.terrainAt(c.x, c.y).kind === 'rune';

  for (const abId of def.abilities) {
    const a = ABILITIES[abId];
    if ((e.cooldowns[a.id] ?? 0) > 0) continue;
    const dice = attackDiceOf(e, a, s);
    const ranged = a.range > 1;
    if (a.targeting === 'enemy') {
      for (const c of cells) {
        const adjacentHeroes = targets.filter((h) => chebyshev(h, c) <= 1).length;
        for (const t of targets) {
          if (chebyshev(c, t) > a.range) continue;
          if (a.style === 'melee' && levelGap(map, c, t) > ELEVATION_RULES.meleeLevels) continue;
          if (a.los && !hasLineOfSight(s, map, c, t)) continue;
          const exp = Math.max(0.3, expectedDamage(dice, defenseDiceOf(t), neededRange(c, t, a, map), a.pierce ?? 0));
          let score = 10 * exp + (exp >= t.hp ? 12 : 0) + 6 * (1 - t.hp / maxHpOf(t)) - 0.4 * c.cost - danger(c) + (onRune(c) ? 12 : 0);
          const why: string[] = [`daño esp. ${exp.toFixed(1)}`];
          if (exp >= t.hp) why.push('puede rematar');
          if (hasStatus(t, 'taunting')) { score += 15; why.push('provocado'); }
          // the cart is a goal, not a threat: monsters strike it when no hero is worth more (MISIONES I-3)
          if (t.side === 'npc') { score -= 6; why.push('carro'); }
          if (t === carrier) { score += e.defId === quest!.thief ? 20 : 6; why.push('lleva el Ascua'); }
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
        const n = targets.filter((h) => chebyshev(h, c) <= (a.radius ?? 1) && !rockBetween(s, map, h, c)).length;
        if (n >= 2) options.push({ score: n * expectedDamage(dice, ['steel']) * 6 - 0.4 * c.cost - danger(c), cell: c, ability: a, why: `${n} héroes adyacentes` });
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

  function danger(c: Cell): number {
    const k = kindAt(s, map, c.x, c.y);
    return k === 'pit' || k === 'lava' ? 20 : 0;
  }

  options.sort((p, q) => q.score - p.score);
  const best = options[0];
  // two actions (§15): one that strikes without moving howls first; one with no one to strike moves and howls
  const howls = def.abilities.includes('howl') && !frozen ? (c: Cell) => targets.filter((h) => h.side === 'hero' && chebyshev(h, c) <= 3 && !rockBetween(s, map, h, c)).length : undefined;
  if (howls && !oneAction && best && best.cell.x === e.x && best.cell.y === e.y && howls(e)) howl(ctx, e);
  if (howls && !best) {
    const spot = cells.filter((c) => howls(c)).sort((p, q) => howls(q) - howls(p) || p.cost - q.cost)[0];
    if (spot) {
      trace(ctx, `${name(e)} aúlla desde (${spot.x},${spot.y}).`);
      if (spot.x !== e.x || spot.y !== e.y) moveAlong(ctx, e, pathFromReach(map, reach, spot)!);
      if (!e.dead && e.x === spot.x && e.y === spot.y && !(oneAction && spot.cost)) howl(ctx, e);
      return;
    }
  }
  if (best) {
    trace(ctx, `${name(e)} → ${best.ability.name}${best.target ? ` sobre ${name(best.target)}` : ''} desde (${best.cell.x},${best.cell.y}) · utilidad ${best.score.toFixed(1)} [${best.why}] · ${options.length} opciones`);
    if (best.cell.x !== e.x || best.cell.y !== e.y) moveAlong(ctx, e, pathFromReach(map, reach, best.cell)!);
    // a pit or lava on the way may have stopped or felled it
    if (e.dead || e.x !== best.cell.x || e.y !== best.cell.y) return;
    perform(ctx, e, best);
    return;
  }
  // with no one to strike from beside it, a bearer keeps carrying the Palanquin
  if (pot && pal?.bearer === e.defId) { trace(ctx, `${name(e)} carga con ${name(pot)}.`); return; }
  if (ritual) {
    if (onRune(e)) { trace(ctx, `${name(e)} sostiene el rito sobre la runa.`); return; }
    const rune = cells.find((c) => onRune(c) && !unitAt(s, c.x, c.y, c.z ?? 0));
    if (rune) { trace(ctx, `${name(e)} ocupa una runa del rito.`); moveAlong(ctx, e, pathFromReach(map, reach, rune)!); return; }
  }
  // no attack this activation: both actions go to moving (§15)
  // the breach (MISIONES INT-B): with no one to strike, a monster heads for the city gate
  if (map.def.mission?.breakout && !isBoss(e)) {
    const path = pathToExit(s, map, e);
    // shortcut: one move a turn toward the gate (not two) keeps the breakout at the sheet's pace; tune with playtests
    if (path) { trace(ctx, `${name(e)} avanza hacia la puerta de la ciudad.`); walkBudget(ctx, e, path, budget); return; }
  }
  // the raid (MissionDef.relief): with no one to shoot, a raider makes for the raided area and holds it
  const relief = map.def.mission?.relief;
  if (relief?.raider === e.defId) {
    if (map.areaAt(e.x, e.y) === relief.raid) { trace(ctx, `${name(e)} saquea la caravana.`); return; }
    const r = map.def.areas.find((a) => a.id === relief.raid)!.rect;
    let goal: Cell | undefined;
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) {
      if (isWalkable(s, map, x, y) && !unitAt(s, x, y) && (!goal || chebyshev(e, { x, y }) < chebyshev(e, goal))) goal = { x, y };
    }
    const path = goal && findPathAStar(s, map, e, goal);
    if (path) { trace(ctx, `${name(e)} avanza hacia la caravana.`); walkBudget(ctx, e, path, budget * (oneAction ? 1 : 2)); return; }
  }
  if (post && map.areaAt(e.x, e.y, e.z) === post && !targets.some((t) => map.areaAt(t.x, t.y, t.z) === post)) { trace(ctx, `${name(e)} guarda su puesto.`); return; }
  approach(ctx, e, carrier && e.defId === quest!.thief ? [carrier] : targets, budget * (oneAction ? 1 : 2));
}

/** What a bearer or a wrecker does instead of fighting (encounter.ts). False: it fights as usual. */
function roleTurn(ctx: Ctx, e: Unit, targets: Unit[], budget: number, oneAction: boolean): boolean {
  const { s, map } = ctx, role = e.role!;
  let moves = budget * (oneAction ? 1 : 2);
  if (role.kind === 'wrecker') {
    if (targets.some((t) => chebyshev(t, e) <= 1)) return false; // whoever stands in its way comes first
    const up = Object.values(s.objects).filter((o) => o.kind === 'support' && o.state !== 'fallen');
    const strike = (o: MapObject) => { pushLog(ctx, 'supportStrikes', { unit: ref.unit(e.defId) }, 'danger'); ctx.events.push({ type: 'strikes', unitId: e.id, objectId: o.id }); crack(ctx, o, 1); };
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
    const lift = (o: MapObject) => { o.state = 'carried'; e.carries = o.id; o.x = e.x; o.y = e.y; ctx.events.push({ type: 'object', objectId: o.id, state: 'carried', byId: e.id }); pushLog(ctx, 'bearerLifts', { unit: ref.unit(e.defId) }, 'danger'); };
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
  if (!e.dead && map.areaAt(e.x, e.y) === role.area) { dropLoad(ctx, e); pushLog(ctx, 'bearerArrives', { unit: ref.unit(e.defId) }, 'danger'); fire(ctx, { type: 'delivered', pool: role.pool }); }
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
  ctx.events.push({ type: 'abilityCast', unitId: e.id, abilityId: a.id, style: a.style, targetId: o.target?.id, cells: o.center ? areaCells(ctx.map, o.center, 1) : undefined });
  if (a.targeting === 'enemy' && o.target) {
    resolveAttack(ctx, e, o.target, a);
    if (a.special === 'ember_curse' && !o.target.downed) addStatus(ctx, o.target, 'burning', 2);
    return;
  }
  if ((a.special === 'enemy_heal' || a.special === 'sap') && o.target) {
    const healed = heal(ctx, e, o.target, a.special === 'sap' ? 2 : 3);
    pushLog(ctx, 'mends', { unit: ref.unit(e.defId), target: ref.unit(o.target.defId), n: healed }, 'combat');
    return;
  }
  if (a.targeting === 'self' && a.dice) {
    attackTargets(ctx, e, foes(ctx.s).filter((h) => chebyshev(h, e) <= (a.radius ?? 1) && !rockBetween(ctx.s, ctx.map, h, e)), a);
    return;
  }
  if (a.special === 'telegraph' && o.center) {
    // over a cave the mark lies on one side of the rock, the centre's
    const cells = areaCells(ctx.map, o.center, 1).map((c): Cell => (o.center!.z && ctx.map.hasRoof(c.x, c.y) ? { ...c, z: 1 } : c)).filter((c) => isWalkable(ctx.s, ctx.map, c.x, c.y, c.z) && !rockBetween(ctx.s, ctx.map, o.center!, c));
    const t = { id: `tg${ctx.s.round}_${e.id}`, sourceId: e.id, cells, resolveRound: ctx.s.round + 1, dice: 3, abilityId: a.id };
    ctx.s.telegraphs.push(t);
    ctx.events.push({ type: 'telegraph', telegraph: t });
    pushLog(ctx, 'prepares', { unit: ref.unit(e.defId), ability: ref.ability(a.id) }, 'danger');
    return;
  }
  if (a.special === 'summon') summon(ctx, e, 2);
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
  if (!bestPath || bestPath.length < 2) { trace(ctx, `${name(e)} espera: no hay camino.`); return; }
  trace(ctx, `${name(e)} avanza hacia ${name(bestT!)} (${bestPath.length - 1} casillas de distancia)`);
  walkBudget(ctx, e, bestPath, budget);
}

/** Walks as far along `path` as the budget allows, ending on a free cell it may stand on. */
function walkBudget(ctx: Ctx, e: Unit, path: Cell[], budget: number): void {
  const { s, map } = ctx;
  let spent = 0, end = 0;
  for (let i = 1; i < path.length; i++) {
    const c = path[i];
    const from = path[i - 1]!;
    spent += cellCost(s, map, c.x, c.y, map.surfaceLevel(from.x, from.y, from.z), c.z) + exitCost(map, e, c.x, c.y);
    if (spent > budget) break;
    if (!unitAt(s, c.x, c.y, c.z ?? 0) && isWalkable(s, map, c.x, c.y, c.z) && (!e.tail || tailFor(s, map, e, c))) end = i;
  }
  if (end === 0) { trace(ctx, `${name(e)} bloqueado.`); return; }
  moveAlong(ctx, e, path.slice(0, end + 1));
}
