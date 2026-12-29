/**
 * What one figure can do in an encounter and nowhere else (EncounterDef.gifts): cover itself with whoever stands beside it, or be
 * somewhere else before a blow lands and after its own turn. Everything is data; no map or monster is named here.
 */
import type { Cell, DieType, GameState, Unit } from './types';
import type { AbilityDef } from './content/abilities';
import { type ConditionDef, encounterOf, holds } from './encounter';
import { type Ctx, enemies, freeSpots, heroes, pushLog, tailFor, validateTarget, walkPath } from './engine';
import { type GameMap, distance } from './map';
import { hasLineOfSight } from './pathfinding';
import { countSymbols, rollDice } from './dice';
import { ref } from './i18n';

export interface GiftDef {
  defId: string;
  /** Only while these hold. */
  when?: ConditionDef[];
  /** ▲ it adds to its defence for every other monster beside it. */
  cover?: number;
  /** Rolled as a hero attacks it, before the attack: it may appear up to as many cells away as ▲ come up, and an attack that no longer reaches it is lost. */
  dodge?: DieType[];
  /** The same as each of its turns ends. */
  blink?: DieType[];
  /** Text told the first time an attack is lost. */
  text?: string;
}

const given = (s: GameState, map: GameMap, u: Unit): GiftDef[] => {
  const list = u.side === 'enemy' ? encounterOf(map)?.gifts : undefined;
  return list?.filter((g) => g.defId === u.defId && (g.when ?? []).every((c) => holds({ s, map, events: [], debug: false }, c))) ?? [];
};

export function coverOf(s: GameState, map: GameMap, u: Unit): number {
  const each = given(s, map, u).reduce((n, g) => n + (g.cover ?? 0), 0);
  return each && each * enemies(s).filter((x) => x !== u && !x.dead && distance(map, x, u) <= 1).length;
}

/** Whether the attack is lost because it is no longer there. */
export function slips(ctx: Ctx, attacker: Unit, target: Unit, a: AbilityDef, center?: Cell): boolean {
  if (ctx.slipped === target.id) return true; // a second strike of the same action
  const { s, map } = ctx;
  for (const g of given(s, map, target)) {
    if (!g.dodge) continue;
    const reached = (): boolean => {
      if (center) return distance(map, center, target) <= (a.radius ?? 0);
      if (a.targeting !== 'enemy') return distance(map, attacker, target) <= Math.max(a.range, a.radius ?? 1) && hasLineOfSight(s, map, attacker, target);
      try { validateTarget(s, map, attacker, a, { unitId: target.id }); return true; } catch { return false; }
    };
    if (!vanish(ctx, target, countSymbols(rollDice(s, g.dodge)).shield, reached) || reached()) continue;
    ctx.slipped = target.id;
    pushLog(ctx, 'blowLost', { unit: ref.unit(target), attacker: ref.unit(attacker) }, 'danger');
    if (g.text && !s.flags[`slipped_${g.defId}`]) pushLog(ctx, 'story', { text: ref.text(map.def.id, g.text) }, 'danger');
    s.flags[`slipped_${g.defId}`] = true;
    return true;
  }
  return false;
}

export function blinks(ctx: Ctx, u: Unit): void {
  for (const g of given(ctx.s, ctx.map, u)) if (g.blink) vanish(ctx, u, countSymbols(rollDice(ctx.s, g.blink)).shield);
}

/** Up to `n` cells away, through walls too: out of the blow's reach if there is one, then out of sight, then as far as it gets. False when it stays. */
function vanish(ctx: Ctx, u: Unit, n: number, reached?: () => boolean): boolean {
  const { s, map } = ctx, foes = heroes(s).filter((h) => !h.downed && !h.hidden), post = u.role?.kind === 'guard' ? u.role.area : undefined;
  if (!n || !foes.length) return false;
  const from: Cell = { x: u.x, y: u.y, ...(u.z ? { z: u.z } : {}) }, tail = u.tail;
  const worth = (c: Cell) => {
    if (reached) { Object.assign(u, { x: c.x, y: c.y, z: c.z, tail: tail && tailFor(s, map, u, c) }); if (!c.z) delete u.z; if (!tail) delete u.tail; }
    const out = reached && !reached() ? 40 : 0;
    return out + Math.min(8, ...foes.map((h) => distance(map, h, c))) - 2 * foes.filter((h) => hasLineOfSight(s, map, h, c)).length;
  };
  const spots = freeSpots(s, map, u, n).filter((c) => s.revealedAreas.includes(map.areaAt(c.x, c.y, c.z) ?? '') && (!post || map.areaAt(c.x, c.y, c.z) === post) && !['pit', 'lava'].includes(map.terrainAt(c.x, c.y).kind) && (!tail || tailFor(s, map, u, c)));
  const rated = [from, ...spots].map((c) => ({ c, w: worth(c) }));
  Object.assign(u, from); if (tail) u.tail = tail;
  const best = rated.reduce((a, b) => (b.w > a.w ? b : a));
  if (best.c === from) return false;
  walkPath(ctx, u, [from, best.c], 'teleport');
  pushLog(ctx, 'slipsAway', { unit: ref.unit(u) }, 'info');
  return true;
}
