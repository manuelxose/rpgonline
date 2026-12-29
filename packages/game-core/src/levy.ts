/**
 * People who fight on the heroes' side under the players' orders (EncounterDef.levy). Once a round, when a hero ends a turn, that hero's
 * player may have them all move and shoot; or leave it for after another hero's turn, as long as there is one to come.
 */
import type { Cell, GameState, Unit } from './types';
import { getMap, isWalkable, type GameMap } from './map';
import { type Ctx, fail, heroes, makeUnit, pushLog, resolveAttack, spendAp, turnBlock, unitAt, validateAbility, walkPath } from './engine';
import { encounterOf } from './encounter';
import { savedIn } from './blaze';
import { ABILITIES } from './content/abilities';
import { UNIT_DEFS } from './content/units';
import { computeReach, pathFromReach, reachKey } from './pathfinding';
import { movementOf, unitDef } from './stats';

export interface LevyDef {
  defId: string;
  /** Where they stand, an id of `points`. */
  at: string;
  /** As many as people were brought out alive from this earlier map of the mission; `otherwise`, when it was not played. */
  from?: string;
  otherwise: number;
}
/** `by`: the hero whose player may order them now; `begun`: some order has been given; `spent`: they have had their turn this round. */
export interface LevyState { by?: string; begun?: true; spent?: true }

export const levyOf = (map: GameMap): LevyDef | undefined => encounterOf(map)?.levy;
export const leviesOf = (s: GameState): Unit[] => Object.values(s.units).filter((u) => u.levy && !u.dead);
/** Orders can be given now. */
export const levyOpen = (s: GameState): boolean => s.phase === 'heroes' && !!s.levy?.by && !s.levy.spent && leviesOf(s).length > 0;
/** No hero is left to act before the next monster, or somebody has already been given an order: the turn waits for them. */
export const levyWaits = (s: GameState): boolean => levyOpen(s) && (!!s.levy!.begun || turnBlock(s).every((id) => s.units[id]!.activated));
/** Nobody else of the heroes will play this round: it is now or not at all. */
export const levyLast = (s: GameState): boolean => heroes(s).every((h) => h.activated);

export function setupLevy(s: GameState, map: GameMap): void {
  delete s.levy;
  const def = levyOf(map);
  if (!def) return;
  s.levy = {};
  const played = def.from && s.outcomes?.some((o) => o.startsWith(`${def.from}:`));
  const n = played ? savedIn(s, def.from!) : def.otherwise;
  (encounterOf(map)!.points?.[def.at] ?? []).filter((c) => isWalkable(s, map, c.x, c.y) && !unitAt(s, c.x, c.y)).slice(0, n).forEach((c, i) => {
    const u = makeUnit(`npc_${def.defId}_${i}`, def.defId, c.x, c.y);
    s.units[u.id] = Object.assign(u, { levy: true as const, awake: true, facing: Math.PI / 2 });
  });
  rally(s);
}

/** A new round: they may move and shoot again. */
export function rally(s: GameState): void {
  if (!s.levy) return;
  s.levy = {};
  for (const u of leviesOf(s)) Object.assign(u, { ap: unitDef(u).ap, move: movementOf(u, s), usedThisActivation: [] });
}

/** A hero has ended a turn. */
export function levyOffer(s: GameState, hero: Unit): void { if (s.levy && !s.levy.spent && !s.levy.begun) s.levy.by = hero.id; }

/** Another hero begins: whoever had started giving orders finishes first; whoever had not, leaves it for later. */
export function levyYields(s: GameState): void {
  if (!levyOpen(s)) return;
  if (s.levy!.begun) fail('guardsFirst');
  delete s.levy!.by;
}

const commander = (s: GameState, heroId: string) => { if (!levyOpen(s) || s.levy!.by !== heroId) fail('guardsNotNow'); };

/** One of them walks, or shoots at an enemy, in either order. */
export function orderLevy(ctx: Ctx, cmd: { heroId: string; unitId: string; to?: Cell; targetId?: string }): void {
  const { s, map } = ctx;
  commander(s, cmd.heroId);
  const u = s.units[cmd.unitId];
  if (!u?.levy || u.dead) fail('guardsNotNow');
  if (cmd.to) {
    const reach = computeReach(s, map, u!, u!.move), path = pathFromReach(map, reach, cmd.to);
    if (!path || path.length < 2 || !isWalkable(s, map, cmd.to.x, cmd.to.y, cmd.to.z)) fail('unreachable');
    if (unitAt(s, cmd.to.x, cmd.to.y, cmd.to.z ?? 0)) fail('occupied');
    u!.move -= reach.get(reachKey(map, cmd.to))!.cost;
    s.levy!.begun = true;
    walkPath(ctx, u!, path!, 'walk');
  } else {
    const a = ABILITIES[unitDef(u!).basic]!;
    validateAbility(s, map, u!, a, { unitId: cmd.targetId });
    spendAp(u!);
    s.levy!.begun = true;
    ctx.events.push({ type: 'abilityCast', unitId: u!.id, abilityId: a.id, style: a.style, targetId: cmd.targetId });
    resolveAttack(ctx, u!, s.units[cmd.targetId!]!, a);
  }
  if (s.levy && leviesOf(s).every((x) => x.ap <= 0 && x.move <= 0)) s.levy.spent = true;
}

/** That is all from them this round; or, with no order given and a hero still to play, not yet. */
export function dismissLevy(ctx: Ctx, heroId: string): void {
  const { s } = ctx;
  commander(s, heroId);
  if (s.levy!.begun || levyLast(s)) s.levy!.spent = true; else delete s.levy!.by;
  if (s.levy!.begun) pushLog(ctx, 'guardsDone', {}, 'info');
}

export function levyProblems(map: GameMap, def: LevyDef): string[] {
  const out: string[] = [], d = UNIT_DEFS[def.defId], a = d && ABILITIES[d.basic], points = encounterOf(map)!.points?.[def.at];
  if (d?.side !== 'npc' || !a?.dice || !d.ap) out.push(`«${def.defId}» no es alguien que pueda luchar junto a los héroes`);
  if (!points) out.push(`el punto «${def.at}» no existe`);
  if (!Number.isInteger(def.otherwise) || def.otherwise < 0 || (points && points.length < def.otherwise)) out.push('los guardias necesitan un número entero y una casilla para cada uno');
  if (def.from) try { getMap(def.from); } catch { out.push(`el mapa anterior «${def.from}» no existe`); }
  return out;
}
