import { getMap } from './map';
import { isHeroId } from './content/units';
import type { GameState } from './types';

/** Seconds of the party's entrance. `impact` counts from the hero's own start to the feet on the slab. */
export const ARRIVAL = { lead: 0.7, gap: 1.5, impact: 1.2, settle: 2 } as const;

/** Who comes and when. Presentation only: the units already stand on their cells in the game state. */
export interface ArrivalPlan { id: string; entries: { hero: string; at: number }[]; duration: number }
/** `elapsed` seconds since it began, `since` when on the server's clock (ms); null while some player is still loading. */
export interface ArrivalState extends ArrivalPlan { elapsed: number | null; since: number | null }

/** The party's order is the one it was formed in, unless the map tells another (MapDef.arrival). */
export function planArrival(s: GameState, id: string): ArrivalPlan | null {
  const { order, gap = ARRIVAL.gap } = getMap(s.mapId).def.arrival ?? {};
  const party = Object.values(s.units).filter((u) => isHeroId(u.id) && !u.dead && !u.downed).map((u) => u.id);
  if (!party.length) return null;
  const slot = (i: number) => { const k = order?.indexOf(i) ?? -1; return k < 0 ? party.length + i : k; };
  const entries = party.map((hero, i) => ({ hero, slot: slot(i) })).sort((a, b) => a.slot - b.slot)
    .map(({ hero }, i) => ({ hero, at: ARRIVAL.lead + i * gap }));
  return { id, entries, duration: entries.at(-1)!.at + ARRIVAL.impact + ARRIVAL.settle };
}
