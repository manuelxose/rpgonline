import type { Cell, GameCommand, GameEvent, GameState, Unit } from './types';
import { ABILITIES, weaponCard, type AbilityDef } from './content/abilities';
import { ITEMS } from './content/items';
import { chebyshev, getMap, isWalkable, levelGap, objectAt } from './map';
import { encounterOf, holds } from './encounter';
import { computeReach, findPathAStar, hasLineOfSight, pathFromReach, pathToExit, reachableCells } from './pathfinding';
import { applyCommand, bridgeEnd, carriesEmber, CHARGE, PLAN, enemies, heroes, isUnitVisible, moveBudgetOf, neededRange, unitAt, echoShielded, validateAbility, RuleError, turnBlock } from './engine';
import { expectedDamage } from './dice';
import { abilitiesOf, abilityRange, attackDiceOf, defenseDiceOf, maxHpOf, staminaOf, unitDef } from './stats';

/**
 * Heuristic party bot that plays heroes under the normal rules (used by the simulation tool,
 * by the development "autoplay" command and by end-to-end tests).
 */
export function botCommand(s: GameState): GameCommand | null {
  if (s.phase !== 'heroes') return null;
  const map = getMap(s.mapId);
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

  // Seradyn's Echo cannot be hurt while her mirror stands (MISIONES II-2a): the mirrors come first
  const foes = enemies(s).filter((e) => !e.dead && e.awake && isUnitVisible(s, map, e) && !echoShielded(s, map, e));
  const mirrored = foes.some((f) => f.defId === map.def.mission?.mirrors?.defId) && enemies(s).some((e) => !e.dead && echoShielded(s, map, e));
  // what feeds the Hollow's clock is worth more than raw damage
  const rule = map.def.clock?.rule;
  const urgent = (f: Unit) => (rule === 'ritual' && f.defId === 'ashen_cultist' && map.terrainAt(f.x, f.y).kind === 'rune')
    || (rule === 'bossFree' && !!unitDef(f).boss && !heroes(s).some((h) => !h.downed && h.id !== hid && chebyshev(h, f) <= 1))
    || (mirrored && f.defId === map.def.mission?.mirrors?.defId)
    || f.defId === map.def.mission?.palanquin?.defId
    || (rule === 'raid' && f.defId === map.def.mission?.relief?.raider && map.areaAt(f.x, f.y) === map.def.mission.relief.raid) // it is running the clock
    || f.defId === map.def.mission?.hearts?.defId // Morvane takes no harm while a heart beats (MISIONES II-3b)
    || f.defId === map.def.mission?.maw?.throne || f.defId === map.def.mission?.maw?.guard; // they feed and shield the Maw (FIN-B)
  const rush = encounterPlan(s, hero, foes, true);
  if (rush) return rush;
  const feat = featPlan(s, hero, foes, can);
  if (feat) return feat;
  if (hero.ap > 0) {
    const downed = heroes(s).find((h) => h.downed && chebyshev(h, hero) <= 1);
    if (downed) return { type: 'revive', heroId: hid, targetId: downed.id };
    if (hero.hp <= maxHpOf(hero) * 0.4 && hero.inventory.includes('healing_potion')) return { type: 'useItem', heroId: hid, itemId: 'healing_potion' };
    if (heroes(s).filter((h) => h.downed).length >= 2 && can('second_dawn', {})) return ability(hid, 'second_dawn', {});
    const hurt = heroes(s).filter((h) => !h.downed && h.hp <= maxHpOf(h) * 0.5).sort((a, b) => a.hp - b.hp)[0];
    if (hurt && can('healing_light', { unitId: hurt.id })) return ability(hid, 'healing_light', { unitId: hurt.id });
    if (hero.hp <= maxHpOf(hero) * 0.5 && foes.some((f) => chebyshev(f, hero) <= 1) && can('unbreakable', {})) return ability(hid, 'unbreakable', {});

  }
  {
    // best attack: `can` knows which cards still have an action, or need none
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
        const n = foes.filter((g) => chebyshev(g, hero) <= (a.radius ?? 0)).length
          - (a.special === 'open_page' ? heroes(s).filter((h) => h !== hero && !h.downed && chebyshev(h, hero) <= 1).length : 0); // that page reads allies too
        if (n >= 1 && can(abId, {})) {
          const score = n * expectedDamage(attackDiceOf(hero, a, s), ['ash']);
          if (!best || score > best.score) best = { score, cmd: ability(hid, abId, {}) };
        }
      }
    }
    if (best) return best.cmd;
  }
  const aim = encounterPlan(s, hero, foes);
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
    // escort and rescue (MissionDef.relief): whoever carries the token walks to the nearest wounded and ends the turn beside them
    const hurt = hero.inventory.includes('ward_token') ? Object.values(s.objects).filter((o) => o.kind === 'wounded').sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero))[0] : undefined;
    if (hurt) {
      if (chebyshev(hurt, hero) <= 1) return { type: 'endActivation', heroId: hid };
      const step = stepToward(s, hero, hurt, cells);
      if (step) return { type: 'move', heroId: hid, to: step };
    }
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
    return pairs[0]?.h === hero ? use(pairs[0].o) : null;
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
    const close = enemies(s).some((e) => !e.dead && e.awake && chebyshev(e, hero) <= (ascending ? 2 : 1));
    if (close) return null;
    // on the one-cell bridge (MISIONES II-3b) the party clears the monsters first and crosses together, unless time is short
    const hunting = enemies(s).some((e) => !e.dead && e.awake && unitDef(e).movement > 0 && e.defId !== m.roots?.grower);
    if (m.roots && hunting && (s.clock?.limit ?? 9) - (s.clock?.progress ?? 0) > 3) return null;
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

function objectiveTarget(s: GameState, hero: Unit) {
  const map = getMap(s.mapId);
  const objs = Object.values(s.objects);
  const reachable = (o: { x: number; y: number }) => !!findPathAStar(s, map, hero, o, true);
  const byDist = <T extends Cell>(list: T[]) => list.filter(reachable).sort((a, b) => chebyshev(a, hero) - chebyshev(b, hero));
  const seals = objs.filter((o) => o.kind === 'seal' && o.state !== 'active' && s.revealedAreas.includes(map.areaAt(o.x, o.y) ?? ''));
  if (seals.length) return byDist(seals)[0];
  const doors = byDist(objs.filter((o) => o.kind === 'door' && o.state !== 'open' && map.areasAround(o.x, o.y).some((a) => !s.revealedAreas.includes(a))));
  // prefer doors toward the key chamber (the seals)
  // on the last descent (MISIONES FIN-A) the seals are known: the doors toward an unlit one come first
  const unlit = new Set(map.def.mission?.descent ? objs.filter((o) => o.kind === 'seal' && o.state !== 'active').map((o) => map.areaAt(o.x, o.y)) : []);
  const d = doors.find((x) => map.areasAround(x.x, x.y).some((a) => unlit.has(a))) ?? doors.find((x) => map.areasAround(x.x, x.y).includes(map.def.keyArea)) ?? doors[0];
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
  const props = Object.values(s.objects).filter((o) => (o.kind === 'cache' || o.kind === 'door') && o.state === 'closed' && !enc.props?.find((p) => p.id === o.id && p.needs && !hero.inventory.includes(p.needs)))
    .map((o) => {
      // beside it on its own floor, never on the roof over it, and inside its room, or it stays out of sight
      const area = o.kind === 'door' ? null : map.areaAt(o.x, o.y), seen = !area || s.revealedAreas.includes(area);
      if (seen && chebyshev(o, hero) <= 1 && levelGap(map, hero, o) <= 2) return { o, n: 0, at: o as Cell };
      const best = far.filter((c) => chebyshev(c, o) <= 1 && levelGap(map, c, o) <= 2 && (seen || map.areaAt(c.x, c.y, c.z) === area)).sort((a, b) => a.cost - b.cost)[0];
      return { o, n: best?.cost ?? Infinity, at: best ?? (o as Cell) };
    }).filter((p) => p.n < Infinity)
    .sort((a, b) => Number(b.o.look === 'satchel') - Number(a.o.look === 'satchel') || Number(!!b.o.pool) - Number(!!a.o.pool) || Number(b.o.kind === 'door') - Number(a.o.kind === 'door') || a.n - b.n);
  for (const { o, n, at } of props) {
    if (!n) return hero.ap > 0 ? { type: 'interact', heroId: hid, objectId: o.id } : { type: 'endActivation', heroId: hid }; // out of actions: it waits here for its next turn
    const step = go(at);
    if (step) return step;
  }
  return null;
}

/** Runs bot commands until the game ends or `maxCommands` is reached. */
export function autoplay(state: GameState, opts: { maxCommands?: number; debug?: boolean } = {}): { state: GameState; events: GameEvent[]; commands: number } {
  let s = state;
  const events: GameEvent[] = [];
  let n = 0;
  const max = opts.maxCommands ?? 3000;
  while (n < max && s.phase === 'heroes') {
    const cmd = botCommand(s);
    if (!cmd) break;
    const heroId = 'heroId' in cmd ? cmd.heroId : heroes(s).find((h) => !h.activated)?.id;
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

/** When the bot plays a feat that is not a plain attack (docs/HEROES.md). */
function featPlan(s: GameState, hero: Unit, foes: Unit[], can: (id: string, t: { unitId?: string; cell?: Cell }) => boolean): GameCommand | null {
  const a: AbilityDef | undefined = abilitiesOf(hero).map((id) => ABILITIES[id]!).find((x) => x.perSection);
  if (!a || hero.heroicUsed) return null;
  const mates = heroes(s).filter((h) => h !== hero), close = foes.filter((f) => chebyshev(f, hero) <= 1);
  const on = (t: Unit | undefined) => (t && can(a.id, { unitId: t.id }) ? ability(hero.id, a.id, { unitId: t.id }) : null);
  const self = (when: boolean) => (when && can(a.id, {}) ? ability(hero.id, a.id, {}) : null);
  switch (a.special) {
    case 'bell': return self([hero, ...mates].filter((h) => h.hp <= maxHpOf(h) * 0.6 && chebyshev(h, hero) <= a.radius!).length >= 2);
    case 'vanish': return self(close.length > 0 && hero.hp <= maxHpOf(hero) * 0.4 && mates.some((h) => !h.downed));
    case 'arm': return self(foes.length > 0);
    case 'river_run': return self(foes.length > 0 && !close.length);
    case 'full_revive': return on(mates.find((h) => h.downed && can(a.id, { unitId: h.id })));
    case 'flock': return on(foes.find((f) => foes.filter((g) => g.defId === f.defId).length >= 2 && can(a.id, { unitId: f.id })));
    default: return null; // shortcut: the bot never plays between_steps or hold_the_line; teach it if autoplay balance starts to matter
  }
}
