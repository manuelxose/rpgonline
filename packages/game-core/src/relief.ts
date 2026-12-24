import type { GameState } from './types';
import { getMap } from './map';
import { ESCORT_SLOW } from './stats';
import { enemies, freeSpawns, heroes, raidersInside } from './engine';
import { rescueGold } from './campaign-book';

/** What an escort-and-rescue board tells its players (MissionDef.relief). */
export interface ReliefStatus {
  /** Hero carrying the escorted, and the movement it costs them. */
  escortId?: string;
  movePenalty: number;
  /** Wounded by object id: already lifted, in order, and still lying there. */
  rescued: string[];
  pending: string[];
  /** Hounds still alive: with none left the mission is won. */
  beasts: { left: number; total: number };
  /** `held`: a raider stands in the area right now, so the next check moves the raid on. */
  raid: { progress: number; limit: number; held: boolean };
  /** Raiders that would come in when this turn closes, as the board stands. */
  reinforcements: number;
  /** Gold for the wounded: what the lifted pay if the heroes win or lose, and the most there is to win. */
  gold: { won: number; lost: number; most: number };
}

/** Undefined on any other kind of board. Reads only what a redacted snapshot carries. */
export function reliefStatus(s: GameState): ReliefStatus | undefined {
  const relief = getMap(s.mapId).def.mission?.relief;
  if (!relief) return undefined;
  const escort = heroes(s).find((h) => h.inventory.includes('ward_token')), n = Number(s.flags['rescued']) || 0;
  const pending = Object.values(s.objects).filter((o) => o.kind === 'wounded').map((o) => o.id);
  return {
    escortId: escort?.id, movePenalty: escort ? ESCORT_SLOW : 0,
    rescued: [...(s.rescuedIds ?? [])], pending,
    beasts: { left: enemies(s).filter((e) => !e.dead && e.defId === relief.tough).length, total: s.objective.total },
    raid: { progress: s.clock?.progress ?? 0, limit: s.clock?.limit ?? 0, held: raidersInside(s).length > 0 },
    reinforcements: freeSpawns(s, ...relief.reinforce).length,
    gold: { won: rescueGold('heroes', n), lost: rescueGold('hollow', n), most: rescueGold('heroes', n + pending.length) },
  };
}
