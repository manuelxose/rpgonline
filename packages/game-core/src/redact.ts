import type { GameEvent, GameState } from './types';
import { getMap } from './map';
import { isUnitVisible } from './engine';

/**
 * Produces the snapshot sent to players: hides undiscovered traps, trapped chests, container
 * contents, enemies outside the party's vision and the RNG state (so dice cannot be predicted).
 */
export function redactState(state: GameState, opts: { debug?: boolean } = {}): GameState {
  const map = getMap(state.mapId);
  const s = structuredClone(state);
  s.rngState = 0;
  s.seed = 0;
  for (const [id, u] of Object.entries(state.units)) {
    if (u.side === 'enemy' && !isUnitVisible(state, map, u)) delete s.units[id];
  }
  for (const o of Object.values(s.objects)) {
    if (o.kind === 'trap' && !o.detected) delete s.objects[o.id];
    else if (o.kind === 'trapped_chest' && !o.detected) { o.kind = 'chest'; delete o.detected; }
    if ((o.kind === 'chest' || o.kind === 'trapped_chest' || o.kind === 'sarcophagus') && o.loot) o.loot = [];
    if (o.kind === 'fissure') delete o.attribute; // the attribute that closes it is secret (MISIONES INT-B)
    if (!o.known) delete o.holds; // what an encounter's prop hides (encounter.ts)
    if (!o.known) delete o.plan; // so is the chest that hides the Vein Map (MISIONES II-1a)
  }
  if (s.siege && !opts.debug) for (const id of Object.keys(s.siege.levers)) if (!s.siege.known.includes(id)) delete s.siege.levers[id]; // which gate a lever works is learnt by pulling it
  if (!opts.debug) for (const u of Object.values(s.units)) delete u.trueMirror; // which mirror holds Seradyn is secret (MISIONES II-2a)
  if (s.order) { const at = s.order[s.turn ?? 0]; s.order = s.order.filter((id) => s.units[id]); s.turn = Math.max(0, s.order.indexOf(at!)); } // hidden monsters stay out of the turn bar
  if (!opts.debug) { s.aiTrace = []; delete s.pending; delete s.bags; if (s.arsenal) s.arsenal.why = []; } // nor what is left in a chest's bag, nor why the Hollow chose its relics
  // the Hollow's hand and the order of its deck stay secret (§16); only the hand size is public
  if (s.hollow && !opts.debug) s.hollow = { deck: [], hand: [], discard: s.hollow.discard, usedOn: s.hollow.usedOn, handCount: s.hollow.hand.length };
  return s;
}

/** Removes events that would leak hidden information (undiscovered trap ids are kept generic). */
export function redactEvents(events: GameEvent[], visibleAfter: GameState, visibleBefore: GameState): GameEvent[] {
  const known = (id: string) => !!visibleAfter.units[id] || !!visibleBefore.units[id];
  return events.filter((e) => {
    switch (e.type) {
      case 'moved': case 'spawned': case 'activated': case 'gear': case 'test': case 'strikes': case 'plunged': case 'burst': return known(e.unitId);
      case 'abilityCast': case 'rite': case 'link': return known(e.unitId);
      case 'attack': return known(e.attackerId) || known(e.targetId);
      case 'status': case 'damage': return known(e.targetId);
      case 'heal': return known(e.targetId);
      case 'omen': return !e.targetId || known(e.targetId);
      default: return true;
    }
  });
}
