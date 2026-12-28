import type { Cell, GameCommand, GameEvent, GameState, MapObject, Unit } from './types';
import { ABILITIES, weaponCard, type AbilityDef } from './content/abilities';
import { ITEMS, handsClash, slotFor, wearBlock } from './content/items';
import { aimed, handUse, helps, useTargets } from './gear';
import { chebyshev, getMap, isWalkable, levelGap, meleeReaches, objectAt, type GameMap } from './map';
import { encounterOf, holds } from './encounter';
import { canTrade, choosing, tokensOf } from './tokens';
import { isBelow, onBrink, sinkingOf } from './sinking';
import { undyingOf } from './undying';
import { computeReach, findPathAStar, hasLineOfSight, pathFromReach, pathToExit, reachKey, reachableCells } from './pathfinding';
import { applyCommand, heraldBeside, bridgeEnd, carriesEmber, CHARGE, PLAN, enemies, heroes, isUnitVisible, moveBudgetOf, neededRange, unitAt, echoShielded, validateAbility, RuleError, turnBlock, raidersInside, woundedBeside } from './engine';
import { holdsPost } from './siege';
import { attackOdds, diceOf, expectedDamage, profileOf } from './dice';
import { threatens } from './beasts';
import { riteBy, riteOf } from './rite';
import { cargoCount, cargoGoal, cargoOf, loadsOf } from './cargo';
import { gaugesOf } from './gauge';
import { blazeForecast, blazeOf, siteAt } from './blaze';
import { aimFrom, bulwarkOf } from './bulwark';
import { leviesOf, levyLast, levyOpen } from './levy';
import { specPlan } from './bot-spec';
import { bonusOf, rangeBonusOf } from './specialization';
import { abilitiesOf, abilityRange, attackDiceOf, defenseDiceOf, hasStatus, isBoss, maxHpOf, movementOf, staminaOf, unitDef, weaponSkillOf } from './stats';

/** How the party takes an escort-and-rescue board (MissionDef.relief): all to the raid first, all to the wounded first, or the
 *  escort to the wounded and the rest to the raid. The balance tool compares them; the bot splits. */
export type ReliefPlan = 'raid' | 'rescue' | 'split';

/** How a party likes to play. `haste`: rounds it sets off early on a crossing; `healAt`: share of health under which a friend is healed;
 *  `plan`: how it takes an escort-and-rescue board. */
export interface BotStyle { haste?: number; healAt?: number; plan?: ReliefPlan }

/**
 * Heuristic party bot that plays heroes under the normal rules (used by the simulation tool,
 * by the development "autoplay" command and by end-to-end tests).
 */
export function botCommand(s: GameState, style: BotStyle = {}): GameCommand | null {
  if (s.phase !== 'heroes') return null;
  const map = getMap(s.mapId);
  const order = levyPlan(s, map);
  if (order) return order;
  const hero = s.activeHeroId
    ? s.units[s.activeHeroId]
    : turnBlock(s).map((id) => s.units[id]!).find((h) => !h.activated); // only those whose turn it is (§5)
  if (!hero) return { type: 'endRound' };
  const hid = hero.id;
  if (hero.downed) return { type: 'stand', heroId: hid };
  // off the board (vanish): back beside whoever needs company, or on the token
  if (hero.hidden) {
    const token = hero.hidden, mates = heroes(s).filter((h) => h !== hero && !h.downed);
    const gap = (c: Cell) => Math.min(...mates.map((h) => chebyshev(h, c)), 99);
    const cell = [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((dx) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((dy) => ({ x: token.x + dx, y: token.y + dy })))
      .filter((c) => { try { validateAbility(s, map, hero, ABILITIES['reappear']!, { cell: c }); return map.terrainAt(c.x, c.y).kind !== 'pit'; } catch (e) { if (e instanceof RuleError) return false; throw e; } })
      .sort((a, b) => gap(a) - gap(b))[0];
    return cell ? ability(hid, 'reappear', { cell }) : { type: 'endActivation', heroId: hid };
  }
  // fallen into a pit: climbing out comes first (§14)
  if (map.terrainAt(hero.x, hero.y).kind === 'pit' && hero.ap > 0) {
    const out = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: hero.x + dx, y: hero.y + dy })))
      .find((c) => isWalkable(s, map, c.x, c.y) && map.terrainAt(c.x, c.y).kind !== 'pit' && !unitAt(s, c.x, c.y));
    if (out) return { type: 'move', heroId: hid, to: out };
  }
  const quest = siegePlan(s, hero) ?? emberPlan(s, hero, style.haste);
  if (quest) return quest;
  const can = (abilityId: string, target: { unitId?: string; cell?: Cell }) => {
    try { validateAbility(s, map, hero, ABILITIES[abilityId], target); return true; } catch (e) { if (e instanceof RuleError) return false; throw e; }
  };

  // Prefer found gear with a bonus to the unmodified class item in its slot.
  for (const itemId of hero.inventory) {
    const it = ITEMS[itemId];
    if (!it.slot) continue;
    if (wearBlock(hero.defId, hero.equipment, itemId)) continue;
    const slot = slotFor(hero.equipment, itemId), worn = hero.equipment[slot];
    if (handsClash({ ...hero.equipment, [slot]: itemId })) continue; // never drops a two-handed weapon for a shield
    const card = weaponCard(itemId), own = card && !it.classSkill ? ABILITIES[weaponSkillOf(hero)] : undefined;
    if (own && blow(hero, card!, s) <= blow(hero, own, s)) continue; // nor its own trade's weapon for a worse one
    if (!worn || (ITEMS[worn].classSkill && !it.classSkill)) return { type: 'equip', heroId: hid, itemId };
  }

  // Seradyn's Echo cannot be hurt while her mirror stands (MISIONES II-2a): the mirrors come first
  // and a garrison nobody has stirred is best left at its post
  const foes = enemies(s).filter((e) => !e.dead && !e.downed && e.awake && undyingOf(map)?.by !== e.defId && !e.still && isUnitVisible(s, map, e) && !echoShielded(s, map, e) && !(holdsPost({ s, map }, e) && chebyshev(e, hero) > 1));
  const mirrored = foes.some((f) => f.defId === map.def.mission?.mirrors?.defId) && enemies(s).some((e) => !e.dead && echoShielded(s, map, e));
  // what feeds the Hollow's clock is worth more than raw damage
  const rule = map.def.clock?.rule, raiding = raidersInside(s);
  const fleeing = new Map<string, boolean>();
  const urgent = (f: Unit): boolean => (rule === 'ritual' && f.defId === 'ashen_cultist' && map.terrainAt(f.x, f.y).kind === 'rune')
    || (rule === 'bossFree' && !!unitDef(f).boss && !heroes(s).some((h) => !h.downed && h.id !== hid && chebyshev(h, f) <= 1))
    || (mirrored && f.defId === map.def.mission?.mirrors?.defId)
    || f.defId === map.def.mission?.palanquin?.defId
    || (!!map.def.mission?.siege && (fleeing.get(f.id) ?? fleeing.set(f.id, (pathToExit(s, map, f)?.length ?? 99) <= 10).get(f.id))!) // about to get out
    || (rule === 'raid' && raiding.includes(f)) // it is running the clock
    || !!riteBy(map, f)
    || !!encounterOf(map)?.triggers?.some((t) => t.on.type === 'killed' && t.on.defId === f.defId && t.do.some((a) => a.type === 'end' && a.by === 'heroes')) // its fall wins
    || gaugesOf(map).some((g) => g.keeper?.by === f.defId) // it feeds the gauge that ends the game
    || f.defId === map.def.mission?.hearts?.defId // Morvane takes no harm while a heart beats (MISIONES II-3b)
    || f.defId === map.def.mission?.maw?.throne || f.defId === map.def.mission?.maw?.guard; // they feed and shield the Maw (FIN-B)
  if (s.flags['relief'] && hero.ap > 0 && heraldBeside(s, hero)) return { type: 'leaveName', heroId: hid };
  const hide = hidePlan(s, hero, foes);
  if (hide) return hide;
  const seal = foes.some((f) => chebyshev(f, hero) <= 4) ? null : ritePlan(s, hero, foes);
  if (seal) return seal;
  const rush = blazePlan(s, hero, foes) ?? gatePlan(s, hero, foes) ?? loadPlan(s, hero, foes) ?? controlPlan(s, hero, foes) ?? encounterPlan(s, hero, foes, true);
  if (rush) return rush;
  const feat = featPlan(s, hero, foes, can);
  if (feat) return feat;
  const heir = map.def.mission?.relief && heirOf(s, hero);
  if (heir) return { type: 'useItem', heroId: hid, itemId: 'ward_token', targetId: heir.id };
  if (hero.ap > 0) {
    const downed = heroes(s).find((h) => h.downed && chebyshev(h, hero) <= 1);
    if (downed) return { type: 'revive', heroId: hid, targetId: downed.id };
    if (hero.hp <= maxHpOf(hero) * 0.4 && hero.inventory.includes('healing_potion')) return { type: 'useItem', heroId: hid, itemId: 'healing_potion' };
    if (heroes(s).filter((h) => h.downed).length >= 2 && can('second_dawn', {})) return ability(hid, 'second_dawn', {});
    const hurt = heroes(s).filter((h) => !h.downed && h.hp <= maxHpOf(h) * (style.healAt ?? 0.5)).sort((a, b) => a.hp - b.hp)[0];
    if (hurt && can('healing_light', { unitId: hurt.id })) return ability(hid, 'healing_light', { unitId: hurt.id });
    if (hero.hp <= maxHpOf(hero) * 0.5 && foes.some((f) => chebyshev(f, hero) <= 1) && can('unbreakable', {})) return ability(hid, 'unbreakable', {});

  }
  const gear = gearPlan(s, map, hero, foes);
  if (gear) return gear;
  const token = hero.tokens && hero.tokens.length < tokensOf(map)!.most && Object.values(s.objects).find((o) => o.kind === 'token' && chebyshev(o, hero) <= 1 && levelGap(map, hero, o) <= map.rules.meleeLevels);
  if (token) return { type: 'interact', heroId: hid, objectId: token.id };
  const spec = specPlan(s, hero, foes, can);
  if (spec) return ability(hid, spec.id, spec.target);
  {
    // best attack: `can` knows which cards still have an action, or need none
    let best: { score: number; cmd: GameCommand } | null = null;
    const exact = !!profileOf(s).exactAi;
    const weapon = weaponCard(hero.equipment.weapon);
    const cards = [...abilitiesOf(hero)];
    if (weapon) cards.push(weapon.id);
    for (const abId of cards) {
      const a = ABILITIES[abId];
      if (!a.dice || a.style === 'support') continue;
      if (a.targeting === 'enemy') {
        for (const f of foes) {
          if (!can(abId, { unitId: f.id })) continue;
          const add = bonusOf(s, map, hero, f, a), pierce = (a.pierce ?? 0) + add.pierce, blows = a.special === 'double' ? 2 : 1;
          const need = Math.max(0, neededRange(aimFrom(s, map, hero, f, a), f, a, map) - rangeBonusOf(s, map, hero, a));
          const odds = exact ? attackOdds(diceOf(s, attackDiceOf(hero, a, s)), diceOf(s, defenseDiceOf(f, hero)), { need, hp: f.hp, ward: hasStatus(f, 'shielded')?.value, bonus: add.damage, card: { ...a, pierce } }) : undefined;
          const exp = Math.max(0.2, odds ? odds.harm * blows : expectedDamage(attackDiceOf(hero, a, s), defenseDiceOf(f), need, pierce) * blows + add.damage);
          const score = exp + 3 * (odds ? odds.kill : exp >= f.hp ? 1 : 0) + (unitDef(f).boss ? 1 : 0) - (a.heroic ? 2 : 0) + (urgent(f) ? 3 : 0) + (f.defId === map.def.mission?.relief?.tough ? 1.5 : 0);
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, { unitId: f.id }) };
        }
      } else if (a.targeting === 'area') {
        for (const f of foes) {
          const center = { x: f.x, y: f.y };
          if (!can(abId, { cell: center })) continue;
          const n = foes.filter((g) => chebyshev(g, center) <= (a.radius ?? 0)).length;
          if (n < 2 && !(a.heroic && unitDef(f).boss)) continue;
          const score = n * expectedDamage(diceOf(s, attackDiceOf(hero, a, s)), diceOf(s, ['ash']), neededRange(hero, center, a)) * 0.8;
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, { cell: center }) };
        }
      } else if (a.targeting === 'self' && a.radius) {
        const n = foes.filter((g) => chebyshev(g, hero) <= (a.radius ?? 0)).length
          - (a.special === 'open_page' ? heroes(s).filter((h) => h !== hero && !h.downed && chebyshev(h, hero) <= 1).length : 0); // that page reads allies too
        if (n >= (a.special === 'to_the_last' ? 2 : 1) && can(abId, {})) {
          const score = n * expectedDamage(diceOf(s, attackDiceOf(hero, a, s)), diceOf(s, ['ash']));
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, {}) };
        }
      }
    }
    if (best) return best.cmd;
  }
  const aim = ritePlan(s, hero, foes) ?? encounterPlan(s, hero, foes);
  if (aim) return aim;

  // tired and nothing better to do: rest
  if (hero.ap > 0 && (hero.fatigue ?? 0) >= staminaOf(hero) - 1 && staminaOf(hero) > 0 && !hero.usedThisActivation.includes('rest') && !foes.some((f) => chebyshev(f, hero) <= 2)) {
    return { type: 'rest', heroId: hid };
  }

  // movement toward enemies or objectives (the bot never buys movement with fatigue)
  const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement : 0));
  if (budget > 0) {
    const reach = computeReach(s, map, hero, budget);
    const cells = reachableCells(s, map, hero, reach).filter((c) => map.terrainAt(c.x, c.y).kind !== 'pit'); // a pit ends the move and costs an action to leave
    const basic = ABILITIES[unitDef(hero).basic];
    const range = abilityRange(hero, basic);
    if (map.def.mission?.relief) return reliefMove(s, hero, foes, cells, style.plan ?? 'split');
    const awake = foes.length ? foes : enemies(s).filter((e) => !e.dead && !e.downed && e.awake && undyingOf(map)?.by !== e.defId && !e.still && !holdsPost({ s, map }, e));
    if (awake.length) {
      const target = awake.sort((a, b) => Number(urgent(b)) - Number(urgent(a)) || chebyshev(a, hero) - chebyshev(b, hero))[0];
      if (hero.ap > 0) {
        // can we reach a cell to attack from (spending at most the move pool or 1 AP and keeping 1 AP)?
        const attackCells = cells.filter((c) => chebyshev(c, target) <= range && hasLineOfSight(s, map, c, target) && (c.cost <= hero.move || hero.ap >= 2));
        if (attackCells.length && !(chebyshev(hero, target) <= range && hasLineOfSight(s, map, hero, target))) {
          attackCells.sort((a, b) => marked(s, a) - marked(s, b) || (range > 1 ? chebyshev(b, target) - chebyshev(a, target) : 0) || a.cost - b.cost);
          return { type: 'move', heroId: hid, to: pick(attackCells[0]) };
        }
      }
      const step = stepToward(s, hero, target, cells);
      if (step) return { type: 'move', heroId: hid, to: step };
    }
    // no foe, or none reachable (behind water or a closed gate): keep working the objective
    {
      const goal = objectiveTarget(s, hero);
      if (goal) {
        if (chebyshev(hero, goal) <= 1 && hero.ap > 0) return { type: 'interact', heroId: hid, objectId: goal.id };
        const step = stepToward(s, hero, goal, cells);
        if (step) return { type: 'move', heroId: hid, to: step };
      } else {
        // outdoors there are no doors to open: walk into the nearest area nobody has seen yet
        const far = exploreTarget(s, hero);
        const step = far && stepToward(s, hero, far, cells);
        if (step) return { type: 'move', heroId: hid, to: step };
      }
    }
    // blood on the floor is cheap to wipe with what is left of the turn (EncounterDef.rite)
    const stain = riteOf(map) && hero.fatigue < staminaOf(hero) ? cells.filter((c) => c.cost <= hero.move && s.marks?.some((m) => m.kind === 'blood' && m.cells.some((x) => same(x, c)))).sort((a, b) => a.cost - b.cost)[0] : undefined;
    if (stain) return { type: 'move', heroId: hid, to: pick(stain) };
    // nothing better to do with what is left of the turn than stepping off a square about to be struck
    const off = marked(s, hero) ? cells.filter((c) => !marked(s, c)).sort((a, b) => a.cost - b.cost)[0] : undefined;
    if (off) return { type: 'move', heroId: hid, to: pick(off) };
  } else if (hero.ap > 0 && !foes.length) {
    const goal = objectiveTarget(s, hero);
    if (goal && chebyshev(hero, goal) <= 1) return { type: 'interact', heroId: hid, objectId: goal.id };
  }
  return { type: 'endActivation', heroId: hid };
}

/** 1 on a square that a mark of the expansion bestiary is about to harm. */
const marked = (s: GameState, c: Cell): number => +!!s.marks?.some((m) => threatens(m) && m.cells.some((x) => same(x, c)));
const pick = (c: Cell): Cell => (c.z ? { x: c.x, y: c.y, z: c.z } : { x: c.x, y: c.y });
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0);
const ability = (heroId: string, abilityId: string, target: { unitId?: string; cell?: Cell }): GameCommand => ({ type: 'ability', heroId, abilityId, target });

/** `onto`: the cell itself, not one beside it. */
function stepToward(s: GameState, hero: Unit, goal: Cell, cells: (Cell & { cost: number })[], onto = false): Cell | null {
  const map = getMap(s.mapId);
  const path = findPathAStar(s, map, hero, goal, !onto);
  if (!path || path.length < 2) return null;
  // furthest cell along the A* path that is reachable this activation
  for (let i = path.length - 1; i >= 1; i--) {
    const c = cells.find((x) => same(x, path[i]!));
    if (c && (c.cost <= hero.move || hero.ap >= 1)) return pick(c);
  }
  return null;
}

/** A siege (SiegeDef): one hero works the levers so the gate most foes are coming through is the one shut; another brings the wounded in. */
function siegePlan(s: GameState, hero: Unit): GameCommand | null {
  const map = getMap(s.mapId), siege = map.def.mission?.siege, g = siege?.gates;
  if (!siege || hero.ap <= 0) return null;
  const standing = heroes(s).filter((h) => !h.downed), hid = hero.id;
  const go = (o: { id: string } & Cell): GameCommand | null => {
    if (chebyshev(hero, o) <= 1 && (hero.z ?? 0) === (o.z ?? 0)) return { type: 'interact', heroId: hid, objectId: o.id };
    const step = stepToward(s, hero, o, reachableCells(s, map, hero, computeReach(s, map, hero, Math.min(moveBudgetOf(hero, s), hero.move + unitDef(hero).movement))));
    return step ? { type: 'move', heroId: hid, to: step } : null;
  };
  const guarded = enemies(s).some((e) => !e.dead && holdsPost({ s, map }, e));
  if (g && s.siege && standing.length > (guarded ? 2 : 1) && standing[0] === hero) { // two alone do not storm a guarded lever
    // which gate each foe still outside would pass on its way
    const through = g.groups.map(() => 0);
    for (const e of enemies(s)) {
      if (e.dead || unitDef(e).flying) continue;
      const path = pathToExit(s, map, e);
      g.groups.forEach((gr, i) => { if (path?.some((c) => gr.objects.some((id) => s.objects[id]?.x === c.x && s.objects[id]?.y === c.y))) through[i]! += 1 + (unitDef(e).boss ? 2 : 0); });
    }
    const worst = through.indexOf(Math.max(...through)), levers = g.levers.map((id) => s.objects[id]!).filter((o) => o?.state !== 'pulled');
    // it plays fair: a lever nobody has pulled is a guess
    const sure = levers.find((o) => s.siege!.known.includes(o.id) && s.siege!.levers[o.id] === worst), guess = levers.find((o) => !s.siege!.known.includes(o.id));
    const lever = through[worst]! >= 3 ? sure ?? guess : undefined;
    if (lever) return go(lever);
  }
  // from three up, one climbs to the alarm bell
  const bell = Object.values(s.objects).find((o) => o.kind === 'bell' && o.state === 'idle');
  if (bell && standing.length > 2 && standing[1] === hero) return go(bell);
  const hurt = Object.values(s.objects).filter((o) => o.kind === 'wounded' && !(siege.garrison && map.areaAt(o.x, o.y) === siege.garrison.area)).sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero))[0];
  return hurt && standing.at(-1) === hero && !enemies(s).some((e) => !e.dead && chebyshev(e, hero) <= 2) ? go(hurt) : null;
}

/** Whom the escort hands the ward token to: in round 1, when it is free, the quickest beside them; later, whoever is fitter when they are spent. */
function heirOf(s: GameState, hero: Unit): Unit | undefined {
  if (!hero.inventory.includes('ward_token') || !hero.ap || hero.usedThisActivation.includes('moved')) return undefined;
  const beside = heroes(s).filter((h) => h !== hero && !h.downed && !h.hidden && chebyshev(h, hero) <= 1);
  if (s.round === 1) return beside.filter((h) => unitDef(h).movement > unitDef(hero).movement).sort((a, b) => unitDef(b).movement - unitDef(a).movement)[0];
  return hero.hp <= maxHpOf(hero) * 0.4 ? beside.filter((h) => h.hp > maxHpOf(h) * 0.6).sort((a, b) => b.hp - a.hp)[0] : undefined;
}

/** A move on an escort-and-rescue board (MissionDef.relief), once there is nobody to strike from here. */
function reliefMove(s: GameState, hero: Unit, foes: Unit[], cells: (Cell & { cost: number })[], plan: ReliefPlan): GameCommand {
  const map = getMap(s.mapId), relief = map.def.mission!.relief!, hid = hero.id;
  const go = (to: Cell | null | undefined): GameCommand | null => (to ? { type: 'move', heroId: hid, to: pick(to) } : null);
  const stay: GameCommand = { type: 'endActivation', heroId: hid };
  const inside = raidersInside(s), raid = s.clock?.progress ?? 0, hounds = foes.filter((f) => f.defId === relief.tough);
  const by = (a: Cell, b: Cell) => chebyshev(a, hero) - chebyshev(b, hero);
  const r = map.def.areas.find((a) => a.id === relief.raid)!.rect, wagons = { x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 };
  // the escort goes for the wounded, but not hurt into more hounds than friends; a party set on the raid clears it first
  const hurt = hero.inventory.includes('ward_token') ? Object.values(s.objects).filter((o) => o.kind === 'wounded').sort(by)[0] : undefined;
  const cleared = s.round > 2 && !foes.some((f) => f.defId === relief.raider && chebyshev(f, wagons) <= 10);
  let tending = false; // beside one: it may still shoot, but from where the turn ends within reach of them
  if (hurt && (plan !== 'raid' || cleared)) {
    const round = (list: Unit[]) => list.filter((u) => u !== hero && !u.downed && chebyshev(u, hurt) <= 5).length;
    if (hero.hp > maxHpOf(hero) * 0.5 || round(hounds) <= round(heroes(s))) {
      tending = woundedBeside(s, hid).length > 0;
      const step = !tending && go(stepToward(s, hero, hurt, cells));
      if (step) return step;
    }
  }
  // points left over after the last action: closer to the fight, never out of it
  if (!hero.ap && (map.areaAt(hero.x, hero.y) === relief.raid || foes.some((f) => chebyshev(f, hero) <= 1))) return stay;
  const worth = (f: Unit) => (inside.includes(f) ? 8 + raid : f.defId === relief.tough ? 8 : 4);
  // the best foe it can still strike this turn, tiring itself if need be
  if (hero.ap >= 2 || hero.move > 0) {
    const range = abilityRange(hero, ABILITIES[unitDef(hero).basic]!), walk = hero.move + (hero.ap >= 2 ? movementOf(hero, s) : 0);
    const spare = hero.ap >= 2 ? Math.max(0, staminaOf(hero) - hero.fatigue - 1) : 0;
    const far = reachableCells(s, map, hero, computeReach(s, map, hero, walk + spare)).filter((c) => map.terrainAt(c.x, c.y).kind !== 'pit' && (!tending || meleeReaches(map, c, hurt!)));
    const price = (c: { cost: number }) => 0.2 * c.cost + 2 * Math.max(0, c.cost - walk);
    let best: { at: Cell; score: number } | undefined;
    if (hero.ap) for (const f of foes) for (const c of far) {
      if (chebyshev(c, f) > range || (range === 1 && !meleeReaches(map, c, f))) continue;
      const score = worth(f) - f.hp * 0.3 - price(c) + (range > 1 ? Math.min(4, chebyshev(c, f)) * 0.5 : 0);
      if ((!best || score > best.score) && hasLineOfSight(s, map, c, f)) best = { at: c, score };
    }
    if (best && best.score > 0) return go(best.at)!;
  }
  if (tending) return stay;
  // else whoever is worth walking to, the hounds that will not come out of the den, or the ground this plan cares about
  const target = [...foes].sort((a, b) => worth(b) - chebyshev(b, hero) - worth(a) + chebyshev(a, hero))[0];
  const den = hounds.length && hounds.every((f) => map.areaAt(f.x, f.y) === map.def.bossArea) ? [...hounds].sort(by)[0] : undefined;
  const post = target && (inside.includes(target) || chebyshev(target, hero) <= 10) ? target : den ?? (plan === 'rescue' && hurt ? hurt : wagons);
  return (chebyshev(hero, post) > (post === wagons ? 2 : 1) && go(stepToward(s, hero, post, cells))) || stay;
}

/** The Ember (MISIONES INT-A): its carrier runs for an open exit, the nearest hero picks it up, another works a lever. */
function emberPlan(s: GameState, hero: Unit, haste = 0): GameCommand | null {
  const map = getMap(s.mapId);
  const m = map.def.mission;
  if (!m?.ember && !m?.fissures && !m?.flow && !m?.plan && !m?.charges && !m?.tomes && !m?.prisoners && !m?.summit && !m?.oil && !m?.roots && !m?.descent && !m?.ascent) return null;
  const hid = hero.id;
  const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement : 0));
  const cells = budget > 0 ? reachableCells(s, map, hero, computeReach(s, map, hero, budget)).filter((c) => map.terrainAt(c.x, c.y).kind !== 'pit') : [];
  const along = (path: Cell[] | null): GameCommand | null => {
    for (let i = (path?.length ?? 0) - 1; i >= 1; i--) {
      const c = cells.find((x) => same(x, path![i]!));
      if (c && (c.cost <= hero.move || hero.ap >= 1)) return { type: 'move', heroId: hid, to: pick(c) };
    }
    return null;
  };
  const use = (o: { id: string; x: number; y: number }) => chebyshev(hero, o) <= 1
    ? (hero.ap > 0 ? { type: 'interact', heroId: hid, objectId: o.id } as GameCommand : null)
    : along(findPathAStar(s, map, hero, o, true));
  const exitPath = (u: Unit) => pathToExit(s, map, u);
  const standing = heroes(s).filter((h) => !h.downed);
  // one hero for each target, the nearest one still free
  const assign = <T extends { x: number; y: number }>(targets: T[], who = standing): T | undefined => {
    const free = [...who];
    for (const t of targets) {
      const closer = free.sort((a, b) => chebyshev(a, t) - chebyshev(b, t))[0];
      if (!closer) break;
      if (closer === hero) return t;
      free.splice(free.indexOf(closer), 1);
    }
    return undefined;
  };
  const prisoners = m?.prisoners;
  if (prisoners) {
    // a hero followed by a freed prisoner leads them next to the exit (they walk out by themselves); the others free the rest
    const led = Object.values(s.units).some((u) => u.follows === hid && !u.dead && !u.escaped);
    if (led) {
      const out = exitPath(hero);
      return out && out.length > 2 ? along(out.slice(0, -1)) : null;
    }
    // one hero at a time goes for the nearest chained prisoner; the rest fight together
    const leading = new Set(Object.values(s.units).filter((u) => u.follows && !u.dead).map((u) => u.follows!));
    const free = standing.filter((h) => !leading.has(h.id));
    // a prisoner freed among monsters dies at once: free them where none prowls near, unless time runs out
    const late = !!s.clock && s.clock.limit - s.clock.progress <= 4;
    const safe = (o: { x: number; y: number }) => late || !enemies(s).some((e) => !e.dead && unitDef(e).movement > 0 && chebyshev(e, o) <= 3);
    const pairs = Object.values(s.objects).filter((o) => o.kind === 'shackle' && o.state === 'locked' && safe(o))
      .flatMap((o) => free.map((h) => ({ o, h, d: chebyshev(h, o) }))).sort((a, b) => a.d - b.d);
    // with most of them to bring out, there is no time to go one by one
    const wanted = prisoners.needed > 2 ? prisoners.needed - (Number(s.flags['rescued']) || 0) - leading.size : 1, sent: typeof pairs = [];
    for (const p of pairs) if (sent.length < wanted && !sent.some((q) => q.o === p.o || q.h === p.h)) sent.push(p);
    const mine = sent.find((p) => p.h === hero)?.o;
    if (!mine) return null;
    const door = chebyshev(hero, mine) > 1 && !findPathAStar(s, map, hero, mine, true)
      ? Object.values(s.objects).filter((o) => o.kind === 'door' && o.state !== 'open' && findPathAStar(s, map, hero, o, true)).sort((a, b) => chebyshev(a, mine) - chebyshev(b, mine))[0] : undefined;
    return use(door ?? mine);
  }
  const tomes = m?.tomes;
  if (tomes) {
    // one hero to each Tome still on its shelf, the nearest one free
    const left = Object.values(s.objects).filter((o) => o.kind === 'chest' && o.state !== 'open' && tomes.chests.some((c) => c.x === o.x && c.y === o.y));
    const mine = assign(left);
    return mine ? use(mine) : null;
  }
  const plan = m?.plan;
  if (plan) {
    // the Map's carrier runs for the exit; otherwise one hero to each chest that may still hide it
    if (hero.inventory.includes(PLAN)) return along(exitPath(hero));
    if (standing.some((h) => h.inventory.includes(PLAN))) return null;
    const chests = Object.values(s.objects).filter((o) => o.kind === 'chest' && o.state !== 'open' && !(o.known && !o.plan) && plan.chests.some((c) => c.x === o.x && c.y === o.y));
    const sure = chests.find((o) => o.known && o.plan);
    const mine = sure ? assign([sure]) : assign(chests);
    return mine ? use(mine) : null;
  }
  if (m?.charges) {
    const r = m.charges.safe;
    const safe = (c: { x: number; y: number }) => c.x >= r.x0 && c.x <= r.x1 && c.y >= r.y0 && c.y <= r.y1;
    const goSafe = (): GameCommand | null => {
      if (safe(hero)) return { type: 'endActivation', heroId: hid };
      // already within reach: step in and stay
      const inside = cells.filter(safe).sort((a, b) => a.cost - b.cost)[0];
      if (inside && (inside.cost <= hero.move || hero.ap >= 1)) return { type: 'move', heroId: hid, to: pick(inside) };
      // otherwise head for the nearest free spot (one a friend stands on has no path to its own cell)
      const spots: Cell[] = [];
      for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (map.terrainAt(x, y).walk && !unitAt(s, x, y)) spots.push({ x, y });
      const best = spots.sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero)).map((c) => findPathAStar(s, map, hero, c)).find((p) => p);
      return best ? along(best) : null; // stuck (immobilized, blocked): fight where it stands
    };
    // nobody is left lying in the cavern: the nearest hero without a charge goes to stand a fallen one up
    const fallen = heroes(s).find((h) => h.downed && !safe(h));
    const medic = fallen && standing.filter((h) => !h.inventory.includes(CHARGE)).sort((a, b) => chebyshev(a, fallen) - chebyshev(b, fallen))[0];
    if (fallen && medic === hero) {
      if (chebyshev(hero, fallen) <= 1) return hero.ap > 0 ? { type: 'revive', heroId: hid, targetId: fallen.id } : null;
      const to = findPathAStar(s, map, hero, fallen, true);
      if (to) return along(to);
    }
    if (s.flags['blast']) return goSafe();
    // the party goes together, deepest rune first: the last fuse is lit next to the way out
    const fromSafe = (c: { x: number; y: number }) => Math.max(Math.max(r.x0 - c.x, c.x - r.x1, 0), Math.max(r.y0 - c.y, c.y - r.y1, 0));
    const socket = Object.values(s.objects).filter((o) => o.kind === 'charge' && o.state === 'empty').sort((a, b) => fromSafe(b) - fromSafe(a))[0];
    if (!socket) return null;
    // a rune has to be stood on to set its charge: whoever carries none never blocks one
    const onRune = Object.values(s.objects).some((o) => o.kind === 'charge' && o.state === 'empty' && o.x === hero.x && o.y === hero.y);
    if (onRune && !hero.inventory.includes(CHARGE) && standing.some((h) => h.inventory.includes(CHARGE))) {
      const off = cells.filter((c) => !Object.values(s.objects).some((o) => o.kind === 'charge' && o.x === c.x && o.y === c.y)).sort((a, b) => a.cost - b.cost)[0];
      if (off && (off.cost <= hero.move || hero.ap >= 1)) return { type: 'move', heroId: hid, to: pick(off) };
    }
    if (hero.inventory.includes(CHARGE)) {
      if (hero.x !== socket.x || hero.y !== socket.y) return along(findPathAStar(s, map, hero, socket));
      // the last fuse is lit with everyone on their feet and close by
      const last = Object.values(s.objects).filter((o) => o.kind === 'charge' && o.state === 'empty').length === 1;
      const late = !!s.clock && s.clock.limit - s.clock.progress <= 2; // waiting any longer loses to the clock
      const ready = !last || late || heroes(s).every((h) => h === hero || (!h.downed && chebyshev(h, hero) <= 3));
      return hero.ap > 0 && ready ? { type: 'interact', heroId: hid, objectId: socket.id } : null;
    }
    // the sturdiest heroes carry the charges
    const loose = Object.values(s.objects).filter((o) => o.kind === 'charge' && o.state === 'loose');
    const porters = standing.filter((h) => !h.inventory.includes(CHARGE)).sort((a, b) => maxHpOf(b) - maxHpOf(a)).slice(0, loose.length);
    const mine = assign(loose, porters);
    if (mine) return use(mine);
    // the others keep by the nearest carrier instead of running ahead
    const lead = standing.filter((h) => h.inventory.includes(CHARGE)).sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero))[0];
    if (!lead) return loose.length ? { type: 'endActivation', heroId: hid } : null;
    if (chebyshev(hero, lead) > 2) return along(findPathAStar(s, map, hero, lead, true));
    // beside the carrier: fight what comes near, never wander off
    return enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 3) ? null : { type: 'endActivation', heroId: hid };
  }
  if (m?.oil) {
    // whoever carries oil pours it into the lantern; the hero nearest a loose skin fetches it, the rest hold the room
    const lantern = s.objects['lantern'];
    if (lantern && hero.inventory.includes('lamp_oil')) return use(lantern);
    if (standing.some((h) => h.inventory.includes('lamp_oil'))) return null;
    const skin = Object.values(s.objects).filter((o) => o.kind === 'oil').sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero))[0];
    const fetcher = skin && standing.sort((a, b) => chebyshev(a, skin) - chebyshev(b, skin))[0];
    return fetcher === hero ? use(skin!) : null;
  }
  if (m?.descent) {
    // until the grate opens the seals and doors come first (objectiveTarget); then everyone goes down, the deepest first
    if (Object.values(s.objects).some((o) => o.kind === 'gate' && o.state !== 'open')) return null;
    const close = enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 1);
    if (map.areaAt(hero.x, hero.y) === m.descent) return close ? null : { type: 'endActivation', heroId: hid };
    if (close) return null;
    const down = cells.filter((c) => map.areaAt(c.x, c.y) === m.descent && (c.cost <= hero.move || hero.ap >= 1)).sort((a, b) => a.x - b.x)[0];
    if (down) return { type: 'move', heroId: hid, to: pick(down) };
    const a = map.def.areas.find((x) => x.id === m.descent)!.rect;
    for (let x = a.x0; x <= a.x1; x++) for (let y = a.y0; y <= a.y1; y++) {
      if (!map.terrainAt(x, y).walk || unitAt(s, x, y)) continue;
      const path = findPathAStar(s, map, hero, { x, y }, true);
      if (path) return along(path);
    }
    return null;
  }
  if (m?.altar) {
    // the carrier takes the Ember to the altar; once laid, the hero nearest the altar holds it and the rest fight
    const runes: Cell[] = [];
    for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (map.terrainAt(x, y).kind === 'rune') runes.push({ x, y });
    const onAltar = (h: Unit) => map.terrainAt(h.x, h.y).kind === 'rune';
    const keeper = s.flags['laid'] ? (standing.find(onAltar) ?? standing.sort((p, q) => Math.min(...runes.map((r) => chebyshev(p, r))) - Math.min(...runes.map((r) => chebyshev(q, r))))[0]) : standing.find(carriesEmber);
    if (keeper === hero) {
      if (onAltar(hero)) return enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 1) ? null : { type: 'endActivation', heroId: hid };
      const step = cells.find((c) => map.terrainAt(c.x, c.y).kind === 'rune' && (c.cost <= hero.move || hero.ap >= 1));
      if (step) return { type: 'move', heroId: hid, to: pick(step) };
      const free = runes.filter((r) => !unitAt(s, r.x, r.y)).sort((p, q) => chebyshev(p, hero) - chebyshev(q, hero));
      for (const r of free) { const path = findPathAStar(s, map, hero, r, true); if (path) return along(path); }
      return null;
    }
    if (s.flags['laid'] || keeper) return null;
  }
  const ascending = m.ascent && s.objective.id === map.def.objectives.at(-1)!.id;
  if (m.summit || m.roots || ascending) {
    // climb while the way is clear; with a monster alongside, fight it first
    if (m.roots ? hero.x > bridgeEnd(map) : map.isExit(hero.x, hero.y)) return enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= 1) ? null : { type: 'endActivation', heroId: hid };
    const close = enemies(s).some((e) => !e.dead && e.awake && e.defId !== m.roots?.defId && chebyshev(e, hero) <= (ascending ? 2 : 1)); // a root is only in the way when no path is left
    if (close) return null;
    // on the root bridge (MISIONES II-3b) the party clears the monsters first and crosses together, unless time is short
    const hunting = enemies(s).some((e) => !e.dead && e.awake && unitDef(e).movement > 0 && e.defId !== m.roots?.grower);
    if (m.roots && hunting && (s.clock?.limit ?? 9) - (s.clock?.progress ?? 0) > 1 + haste + Math.ceil((bridgeEnd(map) + 1 - hero.x) / 5)) return null;
    // the nearest exit may be taken by a friend: step onto a free one in reach first
    const top = cells.find((c) => map.isExit(c.x, c.y) && (c.cost <= hero.move || hero.ap >= 1));
    return top ? { type: 'move', heroId: hid, to: pick(top) } : along(exitPath(hero));
  }
  const flow = map.def.mission?.flow;
  if (flow) {
    // the hero nearest an open floodgate goes to shut it; the rest make for the exit
    const gates = Object.values(s.objects).filter((o) => flow.gates[o.id] && o.state !== 'pulled');
    const free = [...standing];
    for (const g of gates) {
      const closer = free.sort((a, b) => chebyshev(a, g) - chebyshev(b, g))[0];
      if (!closer) break;
      if (closer === hero) return use(g);
      free.splice(free.indexOf(closer), 1);
    }
    return map.isExit(hero.x, hero.y) ? { type: 'endActivation', heroId: hid } : along(exitPath(hero));
  }
  if (map.def.mission?.fissures) {
    // the party goes together to the open fissure nearest to it; whoever is beside it tries to close it, the rest fight
    const rifts = Object.values(s.objects).filter((o) => o.kind === 'fissure' && o.state === 'active');
    const dist = (o: { x: number; y: number }) => standing.reduce((n, h) => n + chebyshev(h, o), 0);
    const f = rifts.sort((a, b) => dist(a) - dist(b))[0];
    if (!f) return null;
    if (chebyshev(hero, f) <= 1) return hero.ap > 0 ? use(f) : null;
    return chebyshev(hero, f) > 2 ? use(f) : null;
  }
  const carrier = standing.find(carriesEmber);
  if (carrier === hero) return along(exitPath(hero));
  const orb = s.objects['ember'];
  if (orb) {
    const nearest = standing.sort((a, b) => chebyshev(a, orb) - chebyshev(b, orb))[0];
    return nearest === hero ? use(orb) : null;
  }
  if (!carrier || exitPath(carrier)) return null;
  // the gates are shut: the hero nearest a lever goes to pull it, opening doors on the way
  const levers = Object.values(s.objects).filter((o) => o.kind === 'lever' && o.state !== 'pulled' && map.def.mission?.levers?.[o.id]);
  const helper = standing.filter((h) => h !== carrier).sort((a, b) => Math.min(...levers.map((l) => chebyshev(a, l))) - Math.min(...levers.map((l) => chebyshev(b, l))))[0];
  if (helper !== hero || !levers.length) return null;
  const lever = levers.sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero)).find((l) => chebyshev(hero, l) <= 1 || findPathAStar(s, map, hero, l, true));
  if (lever) return use(lever);
  const door = Object.values(s.objects).filter((o) => o.kind === 'door' && o.state !== 'open')
    .sort((a, b) => Math.min(...levers.map((l) => chebyshev(a, l))) - Math.min(...levers.map((l) => chebyshev(b, l))))
    .find((d) => chebyshev(hero, d) <= 1 || findPathAStar(s, map, hero, d, true));
  return door ? use(door) : null;
}

/** An area only seen from outside still has to be entered. */
const entered = (s: GameState, area: string) => s.revealedAreas.includes(area) && !s.scouted?.includes(area);

function objectiveTarget(s: GameState, hero: Unit) {
  const map = getMap(s.mapId);
  const objs = Object.values(s.objects);
  const reachable = (o: { x: number; y: number }) => !!findPathAStar(s, map, hero, o, true);
  const byDist = <T extends Cell>(list: T[]) => list.filter(reachable).sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero));
  const seals = objs.filter((o) => o.kind === 'seal' && o.state !== 'active' && entered(s, map.areaAt(o.x, o.y) ?? ''));
  if (seals.length) return byDist(seals)[0];
  const doors = byDist(objs.filter((o) => o.kind === 'door' && o.state !== 'open' && map.areasAround(o.x, o.y).some((a) => !entered(s, a))));
  // prefer doors toward the key chamber (the seals)
  // on the last descent (MISIONES FIN-A) the seals are known: the doors toward an unlit one come first
  const unlit = new Set(map.def.mission?.descent ? objs.filter((o) => o.kind === 'seal' && o.state !== 'active').map((o) => map.areaAt(o.x, o.y)) : []);
  const d = doors.find((x) => map.areasAround(x.x, x.y).some((a) => unlit.has(a))) ?? doors.find((x) => map.areasAround(x.x, x.y).includes(map.def.keyArea)) ?? doors[0];
  if (d) return d;
  const chests = objs.filter((o) => (o.kind === 'chest' || (o.kind === 'trapped_chest' && o.detected)) && o.state === 'closed' && entered(s, map.areaAt(o.x, o.y) ?? ''));
  return byDist(chests)[0];
}

/** A walkable cell of the nearest unseen area the hero can walk to (the key chamber first), for maps without doors. */
function exploreTarget(s: GameState, hero: Unit): Cell | undefined {
  const map = getMap(s.mapId);
  const centre = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 });
  const areas = map.def.areas.filter((a) => !entered(s, a.id))
    .sort((a, b) => Number(b.id === map.def.keyArea) - Number(a.id === map.def.keyArea) || chebyshev(centre(a.rect), hero) - chebyshev(centre(b.rect), hero));
  for (const a of areas) {
    const c = centre(a.rect), cells: Cell[] = [];
    for (let y = a.rect.y0; y <= a.rect.y1; y++) for (let x = a.rect.x0; x <= a.rect.x1; x++) if (map.terrainAt(x, y).walk && !objectAt(s, x, y)) cells.push({ x, y });
    cells.sort((p, q) => chebyshev(p, c) - chebyshev(q, c));
    const goal = cells.slice(0, 6).find((g) => findPathAStar(s, map, hero, g, true));
    if (goal) return goal;
  }
  return undefined;
}

/**
 * What an encounter asks for next (encounter.ts): the way out once it would count, a bundle or coffer not yet opened otherwise.
 * `rush`: only what is worth more than a blow, taking the prize out or opening a hiding place within this turn's reach.
 */
function encounterPlan(s: GameState, hero: Unit, foes: Unit[], rush = false): GameCommand | null {
  const map = getMap(s.mapId), enc = encounterOf(map);
  if (!enc) return null;
  const ends = (enc.triggers ?? []).filter((t) => t.on.type === 'enters' && t.do.some((a) => a.type === 'end'));
  // the pools that hide what the way out asks for
  const wanted = Object.entries(enc.pools ?? {}).filter(([, p]) => enc.contents?.[p[0]!]?.do?.some((a) => a.type === 'give' && ends.some((t) => t.when?.some((c) => c.type === 'holding' && c.item === a.item)))).map(([id]) => id);
  if (rush && (!s.clock || !wanted.length)) return null; // with no clock running, clearing the way first pays
  const ctx = { s, map, events: [], debug: false }, hid = hero.id;
  const far = reachableCells(s, map, hero, computeReach(s, map, hero, 99));
  const go = (to: Cell): GameCommand | null => {
    const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement : 0));
    const cells = budget > 0 ? reachableCells(s, map, hero, computeReach(s, map, hero, budget)) : [];
    const step = cells.find((c) => c.x === to.x && c.y === to.y && (c.z ?? 0) === (to.z ?? 0)) ?? stepToward(s, hero, to, cells);
    return step ? { type: 'move', heroId: hid, to: { x: step.x, y: step.y, ...(step.z ? { z: step.z } : {}) } } : null;
  };
  const open = (h: Unit) => ends.filter((t) => !h.downed && (t.when ?? []).every((c) => holds(ctx, c, h))) as (typeof ends[number] & { on: { area: string | string[]; all?: boolean } })[];
  const mine = open(hero).filter((t) => !t.on.all), exits = (rush ? mine : heroes(s).flatMap(open)).flatMap((t) => [t.on.area].flat());
  if (exits.length) {
    if (exits.includes(map.areaAt(hero.x, hero.y, hero.z) ?? '')) return { type: 'endActivation', heroId: hid };
    // not the first cell of the way out, so whoever comes behind still fits
    const cells = far.filter((c) => exits.includes(map.areaAt(c.x, c.y, c.z) ?? '')).sort((a, b) => a.cost - b.cost);
    const goal = cells[Math.min(cells.length - 1, mine.length ? 0 : 3)];
    const step = goal && go(goal);
    if (step) return step;
  }
  if (rush) {
    const missing = Object.values(s.objects).filter((o) => o.kind === 'cache' && wanted.includes(o.pool!) && o.state === 'closed' && !o.dud && (!o.known || o.holds === enc.pools![o.pool!]![0]));
    const budget = hero.move + (hero.ap > 1 ? unitDef(hero).movement : 0);
    // the prize itself, once everyone knows where it lies, is worth crossing the map for the two who stand nearest
    const seen = missing.find((o) => o.known), first = seen && heroes(s).filter((h) => !h.downed).sort((a, b) => chebyshev(a, seen) - chebyshev(b, seen)).slice(0, 2).includes(hero);
    const near = (seen ? [seen] : missing).map((o) => ({ o, at: far.filter((c) => (first || c.cost <= budget) && chebyshev(c, o) <= 1 && levelGap(map, c, o) <= 2).sort((a, b) => a.cost - b.cost)[0], here: chebyshev(o, hero) <= 1 && levelGap(map, hero, o) <= 2 }))
      .filter((p) => hero.ap > 0 && (p.here || p.at)).sort((a, b) => Number(b.here) - Number(a.here) || (a.at?.cost ?? 0) - (b.at?.cost ?? 0))[0];
    if (!near) return null;
    return near.here ? { type: 'interact', heroId: hid, objectId: near.o.id } : go(near.at!);
  }
  // the roof before anything else, once it hangs from two pillars and one of them is about to go
  const up = Object.values(s.objects).filter((o) => o.kind === 'support' && o.state !== 'fallen'), weak = up.length <= 2 ? up.find((o) => o.hp === 1) : undefined;
  if (weak && hero.ap > 0) {
    if (chebyshev(weak, hero) <= 1 && levelGap(map, hero, weak) <= 2) return { type: 'interact', heroId: hid, objectId: weak.id };
    const near = far.filter((c) => c.cost <= 8 && chebyshev(c, weak) <= 1 && levelGap(map, c, weak) <= 2).sort((a, b) => a.cost - b.cost)[0], step = near && go(near);
    if (step) return step;
  }
  if (foes.some((f) => chebyshev(f, hero) <= 4)) return null;
  // what the way out waits for, a flag that only using something raises, and whatever the objective counts
  const due = new Set(dueKeys(s).map((o) => o.id));
  const keys = (o: MapObject) => due.has(o.id) || !!enc.contents?.[enc.props?.find((p) => p.id === o.id)?.holds ?? '']?.do?.some((a) => a.type === 'objective' && a.id === s.objective.id);
  const props = Object.values(s.objects).filter((o) => (o.kind === 'cache' || o.kind === 'door') && o.state === 'closed' && !enc.props?.some((p) => p.id === o.id && (p.repeat || enc.contents?.[p.holds ?? '']?.do?.some((a) => a.type === 'gauge' && a.n < 0))) && !enc.props?.find((p) => p.id === o.id && p.needs && !hero.inventory.includes(p.needs)))
    .map((o) => {
      // beside it on its own floor, never on the roof over it, and inside its room, or it stays out of sight
      const area = o.kind === 'door' ? null : map.areaAt(o.x, o.y), seen = !area || s.revealedAreas.includes(area);
      if (seen && chebyshev(o, hero) <= 1 && levelGap(map, hero, o) <= 2) return { o, n: 0, at: o as Cell };
      const best = far.filter((c) => chebyshev(c, o) <= 1 && levelGap(map, c, o) <= 2 && (seen || map.areaAt(c.x, c.y, c.z) === area)).sort((a, b) => a.cost - b.cost)[0];
      return { o, n: best?.cost ?? Infinity, at: best ?? (o as Cell) };
    }).filter((p) => p.n <= (keys(p.o) || !gaugesOf(map).some((g) => g.warn) ? 1e6 : 4)) // with something about to brim over, nobody crosses the map for a coffer
    .sort((a, b) => Number(keys(b.o)) - Number(keys(a.o)) || Number(b.o.look === 'satchel') - Number(a.o.look === 'satchel') || Number(!!b.o.pool) - Number(!!a.o.pool) || Number(b.o.kind === 'door') - Number(a.o.kind === 'door') || a.n - b.n);
  for (const { o, n, at } of props) {
    if (!n) return hero.ap > 0 ? { type: 'interact', heroId: hid, objectId: o.id } : { type: 'endActivation', heroId: hid }; // out of actions: it waits here for its next turn
    const step = go(at);
    if (step) return step;
  }
  return null;
}

/**
 * Somebody hidden among decoys (EncounterDef.tokens, with a colour the way out asks for) and a hunter who cannot be put down behind them: the
 * toughest carries the prize, the rest hand it their decoys, nobody ends a turn within the hunter's reach if they can help it, and once there
 * is nothing left to open up there they jump.
 */
function hidePlan(s: GameState, hero: Unit, foes: Unit[]): GameCommand | null {
  const map = getMap(s.mapId), def = tokensOf(map), hid = hero.id, party = heroes(s);
  const prize = (encounterOf(map)?.triggers ?? []).flatMap((t) => (t.on.type === 'enters' ? t.when ?? [] : [])).flatMap((c) => (c.type === 'token' ? [c.colour] : []))[0];
  if (!def || !prize) return null;
  const places = (h: Unit) => h.tokens!.map((_, i) => i), room = (h: Unit) => def.most - h.tokens!.length, trade = (a: Unit, b: Unit, give: number[], take: number[]): GameCommand => ({ type: 'trade', heroId: a.id, withId: b.id, give, take });
  if (choosing(s)) {
    const safest = [...party].sort((a, b) => maxHpOf(b) - maxHpOf(a))[0]!, from = party.find((h) => h !== safest && h.tokens?.length);
    if (from) return trade(from, safest, places(from), []);
  }
  const holder = party.find((h) => h.tokens?.includes(prize)), near = (h: Unit | undefined): h is Unit => !!h && canTrade(s, map, hero, h);
  if (holder && holder !== hero && near(holder)) {
    if (holder.downed) return trade(hero, holder, [], places(holder).sort((a, b) => Number(holder.tokens![b] === prize) - Number(holder.tokens![a] === prize)).slice(0, room(hero)));
    if (hero.tokens?.length && room(holder)) return trade(hero, holder, places(hero).slice(0, room(holder)), []);
  }
  if (holder === hero) {
    const heir = party.find((h) => h !== hero && !h.downed && near(h) && hero.hp <= maxHpOf(hero) * 0.4 && h.hp > hero.hp + 2 && room(h) >= hero.tokens!.length);
    if (heir) return trade(hero, heir, places(hero), []);
    const giver = room(hero) ? party.find((h) => h !== hero && h.tokens?.length && near(h)) : undefined;
    if (giver) return trade(hero, giver, [], places(giver).slice(0, room(hero)));
  }
  const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement * hero.ap : 0));
  const steps = computeReach(s, map, hero, 99), far = reachableCells(s, map, hero, steps).filter((c) => map.terrainAt(c.x, c.y).kind !== 'pit'), cells = far.filter((c) => c.cost <= budget);
  // one order pays for one action at most: a longer way goes in stretches
  const single = hero.move + (hero.ap > 0 ? movementOf(hero, s) : 0);
  const walk = (to: Cell): GameCommand | null => {
    const at = [...(pathFromReach(map, steps, to) ?? [])].reverse().find((p) => !same(p, hero) && cells.some((c) => same(c, p) && c.cost <= single));
    return at ? { type: 'move', heroId: hid, to: pick(at) } : null;
  };
  const go = (to: Cell | undefined): GameCommand | null => {
    const step = to && (cells.find((c) => same(c, to)) ?? stepToward(s, hero, to, cells));
    return step ? walk(step) : null;
  };
  if (holder?.downed && holder !== hero) { const step = go(holder); if (step) return step; }
  const above = !!sinkingOf(map) && !isBelow(map, hero), level = (u: Unit) => isBelow(map, u) === !above, carries = holder === hero;
  // the way out is open: nothing else matters to whoever carries the prize
  const outs = carries ? (encounterOf(map)!.triggers ?? []).flatMap((t) => (t.on.type === 'enters' && t.do.some((a) => a.type === 'end') ? [t.on.area].flat() : [])) : [];
  const door = far.filter((c) => outs.includes(map.areaAt(c.x, c.y, c.z) ?? '')).sort((a, b) => a.cost - b.cost)[0];
  if (door) { const step = go(door); if (step) return step; }
  // whoever may find out what this hero carries: the hunter, and for the prize any commander
  const hunters = enemies(s).filter((e) => !e.dead && !e.downed && !e.hidden && e.awake && level(e) && (undyingOf(map)?.by === e.defId || (carries && isBoss(e))));
  const near1 = (c: Cell) => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => `${c.x + dx},${c.y + dy}`));
  const danger = new Set(hunters.flatMap((h) => [h, ...reachableCells(s, map, h, computeReach(s, map, h, movementOf(h, s) + 1))].flatMap(near1)));
  const caught = (c: Cell) => danger.has(`${c.x},${c.y}`);
  const strides = hunters.map((h) => computeReach(s, map, h, 60)), gap = (c: Cell) => Math.min(60, ...strides.map((r) => r.get(reachKey(map, c))?.cost ?? 60));
  const jump = (): GameCommand | null => {
    if (!above) return null;
    if (onBrink(s, map, hero)) return budget > 0 ? { type: 'plunge', heroId: hid } : null;
    const edge = far.filter((c) => onBrink(s, map, c)).sort((a, b) => a.cost - b.cost)[0];
    return edge ? walk(edge) : null;
  };
  const flee = (): GameCommand | null => {
    const out = [...cells, { ...pick(hero), cost: 0 }].filter((c) => !caught(c)).map((c) => ({ c, n: gap(c) - 0.3 * c.cost })).sort((a, b) => b.n - a.n)[0];
    return !out ? jump() : same(out.c, hero) ? null : walk(out.c);
  };
  if (caught(hero) && (hero.tokens?.length || hero.hp <= maxHpOf(hero) * 0.5)) { const away = flee(); if (away) return away; }
  if (!above || foes.some((f) => chebyshev(f, hero) <= 2)) return null;
  // up there: the decoys and the hiding places they reach before the hunter does, and then down
  const ahead = (o: Cell) => { const at = far.filter((c) => chebyshev(c, o) <= 1 && levelGap(map, c, o) <= map.rules.meleeLevels).sort((a, b) => a.cost - b.cost)[0]; return at && gap(at) > at.cost / 2 + 4 ? at : undefined; };
  const errands = Object.values(s.objects).filter((o) => !isBelow(map, o) && ((o.kind === 'token' && party.some((h) => !h.downed && !isBelow(map, h) && room(h) > 0)) || (o.state === 'closed' && (o.kind === 'door' || (o.kind === 'cache' && o.pool)))));
  const monk = room(hero) > 0 ? errands.filter((o) => o.kind === 'token' && !party.some((h) => h !== hero && !h.downed && room(h) > 0 && chebyshev(h, o) < chebyshev(hero, o))).map(ahead).filter((c) => c && c.cost <= 14).sort((a, b) => a!.cost - b!.cost)[0] : undefined;
  if (monk) { const step = go(monk); if (step) return step; }
  // four can hold the way out while the carrier leads the hunter a dance up there; fewer go down with it
  const few = party.length < 4;
  if (hunters.length && !errands.some((o) => ahead(o)) && (!carries || few)) { const down = jump(); if (down) return down; }
  return carries && !few && hunters.length && party.some((h) => h !== hero && !h.downed && isBelow(map, h)) ? flee() ?? { type: 'endActivation', heroId: hid } : null;
}

/** Closed props that raise a flag every way out of the encounter still waits for. */
function dueKeys(s: GameState): MapObject[] {
  const enc = encounterOf(getMap(s.mapId)), lacks = (enc?.triggers ?? []).filter((t) => t.on.type === 'enters' && t.do.some((a) => a.type === 'end')).map((t) => (t.when ?? []).flatMap((c) => c.type === 'flag' && !c.not && !s.flags[c.id] ? [c.id] : []));
  if (lacks.some((l) => !l.length)) return [];
  return Object.values(s.objects).filter((o) => o.state === 'closed' && enc!.contents?.[enc!.props?.find((p) => p.id === o.id)?.holds ?? '']?.do?.some((a) => a.type === 'flag' && lacks.flat().includes(a.id)));
}

/** Against a rite nobody waits for the others: they walk to the seals first, clear whoever comes near, and then go for the celebrant. */
function ritePlan(s: GameState, hero: Unit, foes: Unit[]): GameCommand | null {
  const map = getMap(s.mapId);
  if (!riteOf(map) || !hero.ap) return null;
  const hid = hero.id, up = heroes(s).filter((h) => !h.downed), seals = Object.values(s.objects).filter((o) => o.look === 'seal' && o.state === 'closed');
  const walk = (h: Unit, to: Cell) => findPathAStar(s, map, h, to, true)?.length ?? 99;
  let goal: Cell | undefined = heroes(s).filter((h) => h.downed).sort((a, b) => walk(hero, a) - walk(hero, b))[0];
  if (goal && walk(hero, goal) > 10) goal = undefined;
  if (goal) { /* nobody is left lying */ } else if (seals.length) {
    const beside = seals.find((o) => chebyshev(o, hero) <= 1 && levelGap(map, hero, o) <= 2);
    if (beside) return { type: 'interact', heroId: hid, objectId: beside.id };
    // nobody goes alone: two at least to a seal, the seals nearest to the whole party first
    const groups = Math.min(seals.length, Math.max(1, up.length >> 1)), most = Math.ceil(up.length / groups), taken = new Map<string, number>(), mine = new Map<string, MapObject>();
    const near = seals.map((o) => ({ o, n: up.reduce((k, h) => k + walk(h, o), 0) })).sort((a, b) => a.n - b.n).slice(0, groups).map((x) => x.o);
    for (const p of up.flatMap((h) => near.map((o) => ({ h, o, n: walk(h, o) }))).sort((a, b) => a.n - b.n)) if (!mine.has(p.h.id) && (taken.get(p.o.id) ?? 0) < most) { mine.set(p.h.id, p.o); taken.set(p.o.id, (taken.get(p.o.id) ?? 0) + 1); }
    goal = mine.get(hid);
  } else goal = enemies(s).find((e) => riteBy(map, e) && !e.dead);
  if (!goal || foes.some((f) => riteBy(map, f) && chebyshev(f, hero) <= abilityRange(hero, ABILITIES[unitDef(hero).basic]!))) return null;
  return headFor(s, hero, goal);
}

/** The step of this turn towards a cell, or null when there is none to take. */
function headFor(s: GameState, hero: Unit, goal: Cell, onto = false): GameCommand | null {
  const map = getMap(s.mapId), budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement : 0));
  if (budget <= 0) return null;
  const step = stepToward(s, hero, goal, reachableCells(s, map, hero, computeReach(s, map, hero, budget)), onto);
  return step && (step.x !== hero.x || step.y !== hero.y) ? { type: 'move', heroId: hero.id, to: step } : null;
}

/** Beside an object: uses it, or waits for its next turn once out of actions. Otherwise walks there. */
function useOrWalk(s: GameState, hero: Unit, o: MapObject): GameCommand | null {
  if (chebyshev(o, hero) <= 1 && levelGap(getMap(s.mapId), hero, o) <= 2) return hero.ap > 0 ? { type: 'interact', heroId: hero.id, objectId: o.id } : { type: 'endActivation', heroId: hero.id };
  return headFor(s, hero, o);
}

/** Houses on fire (blaze.ts): water first and then the nearest one still short of buckets; whoever is not needed for that fights. */
function blazePlan(s: GameState, hero: Unit, foes: Unit[]): GameCommand | null {
  const map = getMap(s.mapId), def = blazeOf(map), st = s.blaze;
  if (!def || !st) return null;
  const more = blazeForecast(s, map), about = def.sites.find((b) => { const at = st.sites[b.id]!; return at.left && at.ruin && at.ruin + more[b.id]! >= b.limit && at.ruin - (def.help?.less ?? 0) + more[b.id]! < b.limit; });
  if (def.help && !st.helped && about) return { type: 'help', site: about.id };
  const here = siteAt(s, map, hero);
  if (hero.bucket && here) return hero.ap > 0 ? { type: 'douse', heroId: hero.id } : { type: 'endActivation', heroId: hero.id };
  // nobody is left lying beside it, and one blow comes first: with water in hand only at whoever stands in the way
  if (hero.ap > 0 && heroes(s).some((h) => h.downed && chebyshev(h, hero) <= 1)) return null;
  if (hero.ap > 1 && foes.some((f) => chebyshev(f, hero) <= (hero.bucket ? 1 : abilityRange(hero, ABILITIES[unitDef(hero).basic]!)) && hasLineOfSight(s, map, hero, f))) return null;
  const ways = (h: Unit) => reachableCells(s, map, h, computeReach(s, map, h, Infinity));
  const near = (cells: (Cell & { cost: number })[], ok: (c: Cell) => boolean) => cells.filter(ok).sort((a, b) => a.cost - b.cost)[0];
  const up = heroes(s).filter((h) => !h.downed && !h.hidden), short = new Map(def.sites.filter((b) => st.sites[b.id]!.left).map((b) => [b.id, st.sites[b.id]!.out ? 1 : 2]));
  const trips = up.filter((h) => h.bucket).flatMap((h) => { const cells = ways(h); return def.sites.filter((b) => short.has(b.id)).map((b) => ({ h, b, to: near(cells, (c) => map.areaAt(c.x, c.y, c.z) === b.area) })); })
    .filter((t) => t.to).sort((a, b) => a.to!.cost - b.to!.cost), sent = new Set<string>();
  for (const t of trips) {
    if (sent.has(t.h.id) || !short.get(t.b.id)) continue;
    sent.add(t.h.id); short.set(t.b.id, short.get(t.b.id)! - 1);
    if (t.h === hero) return headFor(s, hero, t.to!, true);
  }
  const wanted = Math.min(st.buckets, [...short.values()].reduce((n, x) => n + x, 0));
  const water = up.filter((h) => !h.bucket).map((h) => ({ h, to: near(ways(h), (c) => map.terrainAt(c.x, c.y).kind === 'water') })).filter((t) => t.to).sort((a, b) => a.to!.cost - b.to!.cost);
  const mine = water.slice(0, wanted).find((t) => t.h === hero);
  return mine ? headFor(s, hero, mine.to!, true) : null;
}

/** A gate to hold (bulwark.ts): the party shoots from behind it and only goes out for whoever is about to get past below, or once it is down. */
function gatePlan(s: GameState, hero: Unit, foes: Unit[]): GameCommand | null {
  const map = getMap(s.mapId), def = bulwarkOf(map);
  if (!def || !s.bulwark?.hp) return null;
  const inside = def.behind.includes(map.areaAt(hero.x, hero.y, hero.z) ?? ''), hid = hero.id;
  if (!inside || (hero.ap > 0 && heroes(s).some((h) => h.downed && chebyshev(h, hero) <= 1))) return null;
  const cards = [...new Set([...abilitiesOf(hero), weaponCard(hero.equipment.weapon)?.id ?? ''])].map((id) => ABILITIES[id]).filter((a): a is AbilityDef => !!a?.dice && a.targeting === 'enemy' && a.style !== 'melee' && !a.heroic);
  const reach = cards.length ? Math.max(...cards.map((a) => abilityRange(hero, a))) : 0;
  const shot = (c: Unit) => foes.some((f) => cards.some((a) => { const from = aimFrom(s, map, c, f, a); return chebyshev(from, f) <= abilityRange(hero, a) && (from !== c || hasLineOfSight(s, map, c, f)); }));
  if (reach && shot(hero)) return null; // a shot from here: the usual choice of card takes it
  const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 1 ? movementOf(hero, s) : 0));
  const cells = budget > 0 ? reachableCells(s, map, hero, computeReach(s, map, hero, budget)) : [], within = cells.filter((c) => def.behind.includes(map.areaAt(c.x, c.y, c.z) ?? ''));
  const post = hero.ap > 0 && reach ? within.filter((c) => shot({ ...hero, x: c.x, y: c.y })).sort((a, b) => a.cost - b.cost)[0] : undefined;
  if (post) return { type: 'move', heroId: hid, to: pick(post) };
  // whoever is about to slip out below is worth going down for: the nearest of those who cannot shoot, or anyone if there are many
  const ways = def.flank ? foes.filter((f) => (pathToExit(s, map, f)?.length ?? 99) <= 2 * movementOf(f, s) + 8) : [];
  const free = heroes(s).filter((h) => !h.downed && h.hp > maxHpOf(h) * 0.5).sort((a, b) => unitDef(b).maxHp - unitDef(a).maxHp).slice(0, Math.max(1, heroes(s).length >> 1));
  if (ways.length && free.includes(hero)) return null;
  const leaf = s.objects[def.gates[0]!]!, near = within.filter((c) => c.cost <= hero.move || hero.ap > 0).sort((a, b) => chebyshev(a, leaf) - chebyshev(b, leaf) || a.cost - b.cost)[0];
  if (near && chebyshev(near, leaf) < chebyshev(hero, leaf)) return { type: 'move', heroId: hid, to: pick(near) };
  return { type: 'endActivation', heroId: hid };
}

/** Orders for those who fight beside the heroes (levy.ts): each shoots at whom it hurts most, from where it stands or from as far as it can. */
function levyPlan(s: GameState, map: GameMap): GameCommand | null {
  if (!levyOpen(s)) return null;
  const heroId = s.levy!.by!, foes = enemies(s).filter((e) => !e.dead && e.awake && isUnitVisible(s, map, e));
  for (const u of leviesOf(s)) {
    if (!u.ap) continue;
    const a = ABILITIES[unitDef(u).basic]!;
    const worth = (c: Unit, f: Unit) => {
      const from = aimFrom(s, map, c, f, a);
      if (chebyshev(from, f) > a.range || (from === c && !hasLineOfSight(s, map, c, f))) return 0;
      const exp = expectedDamage(diceOf(s, attackDiceOf(u, a, s)), diceOf(s, defenseDiceOf(f)), neededRange(from, f, a, map));
      return exp + (exp >= f.hp ? 3 : 0) + (unitDef(f).boss ? 1 : 0);
    };
    const best = (c: Unit) => foes.map((f) => ({ f, n: worth(c, f) })).filter((x) => x.n > 0.15).sort((p, q) => q.n - p.n)[0];
    const now = best(u);
    if (now) return { type: 'order', heroId, unitId: u.id, targetId: now.f.id };
    if (u.move <= 0) continue;
    const cells = reachableCells(s, map, u, computeReach(s, map, u, u.move)), spot = cells.map((c) => ({ c, n: best({ ...u, x: c.x, y: c.y })?.n ?? 0 })).filter((x) => x.n).sort((p, q) => q.n - p.n || p.c.cost - q.c.cost)[0];
    if (spot) return { type: 'order', heroId, unitId: u.id, to: pick(spot.c) };
    const leaf = s.objects[bulwarkOf(map)?.gates[0] ?? ''], gap = leaf ? chebyshev(u, leaf) : 0, near = levyLast(s) && gap > 2 ? cells.sort((p, q) => chebyshev(p, leaf!) - chebyshev(q, leaf!) || p.cost - q.cost)[0] : undefined;
    if (near && chebyshev(near, leaf!) < gap) return { type: 'order', heroId, unitId: u.id, to: pick(near) };
  }
  return { type: 'dismiss', heroId };
}

/** Loads to be settled and handed in (cargo.ts): whoever carries one goes on with it, and the nearest free hero goes for each loose one. */
function loadPlan(s: GameState, hero: Unit, foes: Unit[]): GameCommand | null {
  const map = getMap(s.mapId), cargo = cargoOf(map);
  if (!cargo) return null;
  const walk = (h: Unit, to: Cell) => findPathAStar(s, map, h, to, true)?.length ?? 99, near = <T extends Cell>(list: T[]) => list.map((o) => ({ o, n: walk(hero, o) })).sort((a, b) => a.n - b.n)[0]?.o;
  const beset = hero.ap > 1 && foes.some((f) => chebyshev(f, hero) <= 1);
  const mine = hero.carries && s.objects[hero.carries];
  if (mine) {
    if (beset) return null; // one blow first, and then on with it
    const to = near(cargoGoal(s, map, hero).map((id) => s.objects[id]!));
    return to ? useOrWalk(s, hero, to) : null;
  }
  const known = (c: Cell) => s.revealedAreas.includes(map.areaAt(c.x, c.y) ?? '');
  // enough is out for the way out to count: what it still waits for comes before one load more, and then nobody lingers
  const asks = encounterOf(map)?.triggers?.flatMap((t) => (t.on.type === 'enters' && t.do.some((a) => a.type === 'end') && t.when) || []).flatMap((c) => (c.type === 'cargo' && c.is === 'out' && c.min) || []) ?? [];
  if (asks.length) {
    const enough = cargoCount(s, 'out') >= Math.min(...asks), key = near(dueKeys(s).filter(known)), n = key ? walk(hero, key) : 99;
    if (key && !beset && enough && heroes(s).every((h) => h.downed || h.carries || walk(h, key) >= n)) return useOrWalk(s, hero, key);
    if (enough && !key && !beset) return encounterPlan(s, hero, foes);
  }
  const loose = loadsOf(s).filter((o) => o.state === 'closed' && known(o));
  const free = heroes(s).filter((h) => !h.downed && !h.carries), taken = new Set<string>();
  for (const p of free.flatMap((h) => loose.map((o) => ({ h, o, n: walk(h, o) }))).sort((a, b) => a.n - b.n)) {
    if (taken.has(p.h.id) || taken.has(p.o.id) || p.n >= 99) continue;
    taken.add(p.h.id); taken.add(p.o.id);
    if (p.h === hero) return beset ? null : useOrWalk(s, hero, p.o);
  }
  // none in sight: the party goes together to the nearest room where one may lie
  if (loose.length || foes.some((f) => chebyshev(f, hero) <= 6) || cargoCount(s, 'left') === 0) return null;
  const spot = cargo.at.flat().filter((c) => !known(c)).map((c) => ({ c, n: free.reduce((k, h) => k + walk(h, c), 0) })).sort((a, b) => a.n - b.n)[0];
  return spot ? headFor(s, hero, spot.c) : null;
}

/** What lowers a gauge that harms the party (gauge.ts): one hero goes to the nearest of its controls once the next rise would set the warning off, two when it is about to brim over. The rest go for whoever feeds it. */
function controlPlan(s: GameState, hero: Unit, foes: Unit[]): GameCommand | null {
  const map = getMap(s.mapId), enc = encounterOf(map);
  for (const g of gaugesOf(map)) {
    const now = s.gauges?.[g.id];
    if (!g.warn || !now || now.n + (g.perRound ?? 0) < (now.warned ? g.max - 2 * (g.perRound ?? 0) : g.warn.at)) continue;
    const lowers = Object.values(s.objects).filter((o) => o.state === 'closed' && enc?.props?.some((p) => p.id === o.id && enc.contents?.[p.holds ?? '']?.do?.some((a) => a.type === 'gauge' && a.id === g.id && a.n < 0)));
    const walk = (h: Unit, to: Cell) => findPathAStar(s, map, h, to, true)?.length ?? 99, taken = new Set<string>();
    for (const p of heroes(s).filter((h) => !h.downed).flatMap((h) => lowers.map((o) => ({ h, o, n: walk(h, o) }))).sort((a, b) => a.n - b.n)) {
      if (taken.has(p.h.id) || taken.has(p.o.id) || p.n >= 99) continue;
      taken.add(p.h.id); taken.add(p.o.id);
      if (p.h === hero) return hero.ap > 1 && foes.some((f) => chebyshev(f, hero) <= 1) ? null : useOrWalk(s, hero, p.o);
      if (taken.size >= (now.n + 2 * (g.perRound ?? 0) >= g.max ? 4 : 2)) break;
    }
  }
  return null;
}

/** Runs bot commands until the game ends or `maxCommands` is reached. */
/** What a weapon does in one use against a lightly armoured foe standing where that weapon wants it. */
const blow = (hero: Unit, a: AbilityDef, s: GameState) => expectedDamage(attackDiceOf(hero, a, s), ['ash'], a.style === 'melee' ? 0 : 2, a.pierce ?? 0) * (a.special === 'double' ? 2 : 1);

/** Consumables and worn things with a use of their own: only when they are worth what they cost, by the engine's own measure of what helps. */
function gearPlan(s: GameState, map: GameMap, hero: Unit, foes: Unit[]): GameCommand | null {
  let best: { net: number; cmd: GameCommand } | undefined;
  for (const id of new Set([...hero.inventory, ...Object.values(hero.equipment)])) {
    const use = id && handUse(hero, id), e = use && use.e;
    if (!use || !e || e.do.reveal || e.do.blink || (!foes.length && !e.do.heal && !e.do.rest)) continue;
    const price = (e.cost?.ap ? 2.6 : 0) + (e.cost?.fatigue ?? 0) * 0.5 + (e.cost?.hp ?? 0) + (!use.worn || e.per === 'mission' ? 1.2 : 0.4);
    for (const t of useTargets(s, map, hero, id)) {
      const u = t.unitId ? s.units[t.unitId] : undefined;
      const net = aimed(s, map, hero, e, { foe: u, ally: u, cell: t.cell }).reduce((n, x) => n + helps(s, map, hero, x, e), 0) - price;
      if (net > (best?.net ?? 0)) best = { net, cmd: { type: 'useItem', heroId: hero.id, itemId: id, ...(t.unitId ? { targetId: t.unitId } : {}), ...(t.cell ? { cell: t.cell } : {}) } };
    }
  }
  return best?.cmd ?? null;
}

export function autoplay(state: GameState, opts: { maxCommands?: number; debug?: boolean; plan?: ReliefPlan; /** Called after every command. */ seen?: (s: GameState) => void } = {}): { state: GameState; events: GameEvent[]; commands: number } {
  let s = state;
  const events: GameEvent[] = [];
  let n = 0;
  const max = opts.maxCommands ?? 3000;
  while (n < max && s.phase === 'heroes') {
    const cmd = botCommand(s, { plan: opts.plan });
    if (!cmd) break;
    const heroId = 'heroId' in cmd ? cmd.heroId : heroes(s).find((h) => !h.activated)?.id;
    const player = heroId ? s.owners[heroId] : Object.values(s.owners)[0];
    let res = applyCommand(s, player, cmd, { debug: opts.debug });
    if (!res.ok && 'heroId' in cmd) res = applyCommand(s, player, { type: 'endActivation', heroId: cmd.heroId }, { debug: opts.debug });
    if (!res.ok) res = applyCommand(s, player, { type: 'endRound' }, { debug: opts.debug });
    if (!res.ok) break;
    s = res.state;
    events.push(...res.events);
    opts.seen?.(s);
    n++;
  }
  return { state: s, events, commands: n };
}

export { pathFromReach };

/** When the bot plays a feat that is not a plain attack (docs/HEROES.md). */
function featPlan(s: GameState, hero: Unit, foes: Unit[], can: (id: string, t: { unitId?: string; cell?: Cell }) => boolean): GameCommand | null {
  const a: AbilityDef | undefined = abilitiesOf(hero).map((id) => ABILITIES[id]!).find((x) => x.perSection);
  if (!a || hero.heroicUsed) return null;
  const mates = heroes(s).filter((h) => h !== hero), close = foes.filter((f) => chebyshev(f, hero) <= 1);
  const on = (t: Unit | undefined) => (t && can(a.id, { unitId: t.id }) ? ability(hero.id, a.id, { unitId: t.id }) : null);
  const self = (when: boolean) => (when && can(a.id, {}) ? ability(hero.id, a.id, {}) : null);
  switch (a.special) {
    case 'bell': return self([hero, ...mates].filter((h) => h.hp <= maxHpOf(h) * 0.6 && chebyshev(h, hero) <= a.radius!).length >= 2);
    case 'last_round': return self([hero, ...mates].filter((h) => !h.downed && h.fatigue >= 2 && chebyshev(h, hero) <= a.radius!).length >= 2);
    case 'vanish': return self(close.length > 0 && hero.hp <= maxHpOf(hero) * 0.4 && mates.some((h) => !h.downed));
    case 'arm': return self(foes.length > 0);
    case 'river_run': return self(foes.length > 0 && !close.length);
    case 'full_revive': return on(mates.find((h) => h.downed && can(a.id, { unitId: h.id })));
    case 'flock': return on(foes.find((f) => foes.filter((g) => g.defId === f.defId).length >= 2 && can(a.id, { unitId: f.id })));
    default: return null; // shortcut: the bot never plays between_steps or hold_the_line; teach it if autoplay balance starts to matter
  }
}
