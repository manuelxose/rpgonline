import type { Cell, GameCommand, GameEvent, GameState, Unit } from './types';
import { ABILITIES, weaponCard } from './content/abilities';
import { ITEMS } from './content/items';
import { chebyshev, getMap, objectAt } from './map';
import { computeReach, findPathAStar, hasLineOfSight, pathFromReach, pathToExit, reachableCells } from './pathfinding';
import { applyCommand, carriesEmber, enemies, heroes, isUnitVisible, moveBudgetOf, neededRange, validateAbility, RuleError } from './engine';
import { expectedDamage } from './dice';
import { abilitiesOf, abilityRange, attackDiceOf, defenseDiceOf, maxHpOf, staminaOf, unitDef } from './stats';

/**
 * Heuristic party bot that plays heroes under the normal rules (used by the simulation tool,
 * by the development "autoplay" command and by end-to-end tests).
 */
export function botCommand(s: GameState): GameCommand | null {
  if (s.phase === 'camp') {
    // level-up: perfect the basic attack (healers: their heal), the most reliable gain
    const heroId = s.campaign?.pending[0];
    if (!heroId) return null;
    const def = unitDef(s.units[heroId]);
    return { type: 'upgrade', heroId, abilityId: def.abilities.includes('healing_light') ? 'healing_light' : def.basic };
  }
  if (s.phase !== 'heroes') return null;
  const map = getMap(s.mapId);
  const hero = s.activeHeroId
    ? s.units[s.activeHeroId]
    : heroes(s).find((h) => !h.activated);
  if (!hero) return { type: 'endRound' };
  const hid = hero.id;
  if (hero.downed) return { type: 'stand', heroId: hid };
  const quest = emberPlan(s, hero);
  if (quest) return quest;
  const can = (abilityId: string, target: { unitId?: string; cell?: Cell }) => {
    try { validateAbility(s, map, hero, ABILITIES[abilityId], target); return true; } catch (e) { if (e instanceof RuleError) return false; throw e; }
  };

  // Prefer found gear with a bonus to the unmodified class item in its slot.
  for (const itemId of hero.inventory) {
    const it = ITEMS[itemId];
    if (!it.slot) continue;
    const worn = hero.equipment[it.slot];
    if (!worn || (ITEMS[worn].classSkill && !it.classSkill)) return { type: 'equip', heroId: hid, itemId };
  }

  const foes = enemies(s).filter((e) => !e.dead && e.awake && isUnitVisible(s, map, e));
  // what feeds the Hollow's clock is worth more than raw damage
  const rule = map.def.clock?.rule;
  const urgent = (f: Unit) => (rule === 'ritual' && f.defId === 'ashen_cultist' && map.terrainAt(f.x, f.y).kind === 'rune')
    || (rule === 'bossFree' && !!unitDef(f).boss && !heroes(s).some((h) => !h.downed && h.id !== hid && chebyshev(h, f) <= 1));
  if (hero.ap > 0) {
    const downed = heroes(s).find((h) => h.downed && chebyshev(h, hero) <= 1);
    if (downed) return { type: 'revive', heroId: hid, targetId: downed.id };
    if (hero.hp <= maxHpOf(hero) * 0.4 && hero.inventory.includes('healing_potion')) return { type: 'useItem', heroId: hid, itemId: 'healing_potion' };
    if (heroes(s).filter((h) => h.downed).length >= 2 && can('second_dawn', {})) return ability(hid, 'second_dawn', {});
    const hurt = heroes(s).filter((h) => !h.downed && h.hp <= maxHpOf(h) * 0.5).sort((a, b) => a.hp - b.hp)[0];
    if (hurt && can('healing_light', { unitId: hurt.id })) return ability(hid, 'healing_light', { unitId: hurt.id });
    if (hero.defId === 'kael' && hero.hp <= maxHpOf(hero) * 0.5 && foes.some((f) => chebyshev(f, hero) <= 1) && can('unbreakable', {})) return ability(hid, 'unbreakable', {});

    // best attack
    let best: { score: number; cmd: GameCommand } | null = null;
    const weapon = weaponCard(hero.equipment.weapon);
    const cards = [...abilitiesOf(hero)];
    if (weapon) cards.push(weapon.id);
    for (const abId of cards) {
      const a = ABILITIES[abId];
      if (!a.dice || a.style === 'support') continue;
      if (a.targeting === 'enemy') {
        for (const f of foes) {
          if (!can(abId, { unitId: f.id })) continue;
          const exp = Math.max(0.2, expectedDamage(attackDiceOf(hero, a, s), defenseDiceOf(f), neededRange(hero, f, a, getMap(s.mapId)), a.pierce ?? 0) * (a.special === 'double' ? 2 : 1));
          const score = exp + (exp >= f.hp ? 3 : 0) + (unitDef(f).boss ? 1 : 0) - (a.heroic ? 2 : 0) + (urgent(f) ? 3 : 0);
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, { unitId: f.id }) };
        }
      } else if (a.targeting === 'area') {
        for (const f of foes) {
          const center = { x: f.x, y: f.y };
          if (!can(abId, { cell: center })) continue;
          const n = foes.filter((g) => chebyshev(g, center) <= (a.radius ?? 0)).length;
          if (n < 2 && !(a.heroic && unitDef(f).boss)) continue;
          const score = n * expectedDamage(attackDiceOf(hero, a, s), ['ash'], neededRange(hero, center, a)) * 0.8;
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, { cell: center }) };
        }
      } else if (a.targeting === 'self' && a.radius) {
        const n = foes.filter((g) => chebyshev(g, hero) <= (a.radius ?? 0)).length;
        if (n >= 1 && can(abId, {})) {
          const score = n * expectedDamage(attackDiceOf(hero, a, s), ['ash']);
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, {}) };
        }
      }
    }
    if (best) return best.cmd;
  }

  // tired and nothing better to do: rest
  if (hero.ap > 0 && (hero.fatigue ?? 0) >= staminaOf(hero) - 1 && staminaOf(hero) > 0 && !hero.usedThisActivation.includes('rest') && !foes.some((f) => chebyshev(f, hero) <= 2)) {
    return { type: 'rest', heroId: hid };
  }

  // movement toward enemies or objectives (the bot never buys movement with fatigue)
  const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement : 0));
  if (budget > 0) {
    const reach = computeReach(s, map, hero, budget);
    const cells = reachableCells(s, map, hero, reach);
    const basic = ABILITIES[unitDef(hero).basic];
    const range = abilityRange(hero, basic);
    const awake = foes.length ? foes : enemies(s).filter((e) => !e.dead && e.awake);
    if (awake.length) {
      const target = awake.sort((a, b) => Number(urgent(b)) - Number(urgent(a)) || chebyshev(a, hero) - chebyshev(b, hero))[0];
      if (hero.ap > 0) {
        // can we reach a cell to attack from (spending at most the move pool or 1 AP and keeping 1 AP)?
        const attackCells = cells.filter((c) => chebyshev(c, target) <= range && hasLineOfSight(s, map, c, target) && (c.cost <= hero.move || hero.ap >= 2));
        if (attackCells.length && !(chebyshev(hero, target) <= range && hasLineOfSight(s, map, hero, target))) {
          attackCells.sort((a, b) => (range > 1 ? chebyshev(b, target) - chebyshev(a, target) : 0) || a.cost - b.cost);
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
  } else if (hero.ap > 0 && !foes.length) {
    const goal = objectiveTarget(s, hero);
    if (goal && chebyshev(hero, goal) <= 1) return { type: 'interact', heroId: hid, objectId: goal.id };
  }
  return { type: 'endActivation', heroId: hid };
}

const pick = (c: Cell): Cell => (c.z ? { x: c.x, y: c.y, z: c.z } : { x: c.x, y: c.y });
const same = (a: Cell, b: Cell) => a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0);
const ability = (heroId: string, abilityId: string, target: { unitId?: string; cell?: Cell }): GameCommand => ({ type: 'ability', heroId, abilityId, target });

function stepToward(s: GameState, hero: Unit, goal: Cell, cells: (Cell & { cost: number })[]): Cell | null {
  const map = getMap(s.mapId);
  const path = findPathAStar(s, map, hero, goal, true);
  if (!path || path.length < 2) return null;
  // furthest cell along the A* path that is reachable this activation
  for (let i = path.length - 1; i >= 1; i--) {
    const c = cells.find((x) => same(x, path[i]!));
    if (c && (c.cost <= hero.move || hero.ap >= 1)) return pick(c);
  }
  return null;
}

/** The Ember (MISIONES INT-A): its carrier runs for an open exit, the nearest hero picks it up, another works a lever. */
function emberPlan(s: GameState, hero: Unit): GameCommand | null {
  const map = getMap(s.mapId);
  if (!map.def.mission?.ember && !map.def.mission?.fissures && !map.def.mission?.flow) return null;
  const hid = hero.id;
  const budget = Math.min(moveBudgetOf(hero, s), hero.move + (hero.ap > 0 ? unitDef(hero).movement : 0));
  const cells = budget > 0 ? reachableCells(s, map, hero, computeReach(s, map, hero, budget)) : [];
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
    return map.char(hero.x, hero.y) === 'Z' ? { type: 'endActivation', heroId: hid } : along(exitPath(hero));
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

function objectiveTarget(s: GameState, hero: Unit) {
  const map = getMap(s.mapId);
  const objs = Object.values(s.objects);
  const reachable = (o: { x: number; y: number }) => !!findPathAStar(s, map, hero, o, true);
  const byDist = <T extends Cell>(list: T[]) => list.filter(reachable).sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero));
  const seals = objs.filter((o) => o.kind === 'seal' && o.state !== 'active' && s.revealedAreas.includes(map.areaAt(o.x, o.y) ?? ''));
  if (seals.length) return byDist(seals)[0];
  const doors = byDist(objs.filter((o) => o.kind === 'door' && o.state !== 'open' && map.areasAround(o.x, o.y).some((a) => !s.revealedAreas.includes(a))));
  // prefer doors toward the key chamber (the seals)
  const d = doors.find((x) => map.areasAround(x.x, x.y).includes(map.def.keyArea)) ?? doors[0];
  if (d) return d;
  const chests = objs.filter((o) => (o.kind === 'chest' || (o.kind === 'trapped_chest' && o.detected)) && o.state === 'closed' && s.revealedAreas.includes(map.areaAt(o.x, o.y) ?? ''));
  return byDist(chests)[0];
}

/** A walkable cell of the nearest unseen area the hero can walk to (the key chamber first), for maps without doors. */
function exploreTarget(s: GameState, hero: Unit): Cell | undefined {
  const map = getMap(s.mapId);
  const centre = (r: { x0: number; y0: number; x1: number; y1: number }) => ({ x: (r.x0 + r.x1) >> 1, y: (r.y0 + r.y1) >> 1 });
  const areas = map.def.areas.filter((a) => !s.revealedAreas.includes(a.id))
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

/** Runs bot commands until the game ends or `maxCommands` is reached. */
export function autoplay(state: GameState, opts: { maxCommands?: number; debug?: boolean } = {}): { state: GameState; events: GameEvent[]; commands: number } {
  let s = state;
  const events: GameEvent[] = [];
  let n = 0;
  const max = opts.maxCommands ?? 3000;
  while (n < max && (s.phase === 'heroes' || s.phase === 'camp')) {
    const cmd = botCommand(s);
    if (!cmd) break;
    const heroId = 'heroId' in cmd ? cmd.heroId : heroes(s).find((h) => !h.activated && !h.downed)?.id;
    const player = heroId ? s.owners[heroId] : Object.values(s.owners)[0];
    let res = applyCommand(s, player, cmd, { debug: opts.debug });
    if (!res.ok && 'heroId' in cmd) res = applyCommand(s, player, { type: 'endActivation', heroId: cmd.heroId }, { debug: opts.debug });
    if (!res.ok) res = applyCommand(s, player, { type: 'endRound' }, { debug: opts.debug });
    if (!res.ok) break;
    s = res.state;
    events.push(...res.events);
    n++;
  }
  return { state: s, events, commands: n };
}

export { pathFromReach };
