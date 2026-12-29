import type { StatusId, Unit } from './types';
import { isWalkable, type GameMap } from './map';
import { type Ctx, OFF_BOARD, addStatus, enemies, heal, heroes, land, nearestFree, pushLog, unitAt } from './engine';
import { encounterOf } from './encounter';
import { UNIT_DEFS } from './content/units';
import { ref } from './i18n';

/**
 * A figure that cannot be put down (EncounterDef.undying): out of health it lies unconscious, and at the start of the Hollow's turn it comes
 * round, dazed. Meanwhile it is off the board, so nobody trips on it, sees past it or strikes it, and `Unit.hidden` keeps where it lies.
 */
export interface UndyingDef {
  by: string;
  /** Health it comes round with, for each hero of the party. */
  perHero: number;
  /** What never takes hold of it. */
  immune?: StatusId[];
}

export const undyingOf = (map: GameMap): UndyingDef | undefined => encounterOf(map)?.undying;
export const shrugsOff = (map: GameMap, u: Unit, id: StatusId): boolean => undyingOf(map)?.by === u.defId && !!undyingOf(map)!.immune?.includes(id);

/** Out of health. False when it dies like any other. */
export function swoon(ctx: Ctx, u: Unit): boolean {
  if (undyingOf(ctx.map)?.by !== u.defId) return false;
  u.downed = true;
  u.statuses = [];
  u.hidden = { x: u.x, y: u.y, ...(u.z ? { z: u.z } : {}) };
  Object.assign(u, OFF_BOARD);
  delete u.z;
  pushLog(ctx, 'fallsUnconscious', { unit: ref.unit(u) }, 'system');
  return true;
}

/** Start of the Hollow's turn: whoever was unconscious gets up where it lay, or beside it if somebody stands there. */
export function comeRound(ctx: Ctx): void {
  const { s, map } = ctx;
  for (const u of enemies(s)) {
    if (!u.downed || !u.hidden) continue;
    const at = u.hidden, c = isWalkable(s, map, at.x, at.y, at.z) && !unitAt(s, at.x, at.y, at.z ?? 0) ? at : nearestFree(ctx, at) ?? at;
    delete u.hidden;
    land(u, c);
    pushLog(ctx, 'comesRound', { unit: ref.unit(u) }, 'danger');
    if (c !== at) ctx.events.push({ type: 'moved', unitId: u.id, path: [at, { ...c }], mode: 'knockback' });
    heal(ctx, u, u, undyingOf(map)!.perHero * heroes(s).length);
    addStatus(ctx, u, 'stunned', 1);
  }
}

export function undyingProblems(map: GameMap, need: (ok: boolean, what: string) => void): void {
  const def = undyingOf(map);
  if (!def) return;
  need(UNIT_DEFS[def.by]?.side === 'enemy', `quien no puede morir, «${def.by}», no existe`);
  need(Number.isInteger(def.perHero) && def.perHero > 0, 'la vida con la que se levanta debe ser un entero mayor que 0');
}
