/**
 * Chests that draw from a pool (docs/OBJETOS.md §6). A chest names its pool in the map (`pool:<id>` among its loot); what comes
 * out is settled when it is opened, with the game's own dice, and what is left of each bag is part of the saved game.
 */
import type { GameState } from './types';
import { ITEMS, marketDeck } from './content/items';
import { POOLS, type LootEntry, type LootEvent, type LootPool } from './content/catalog';
import { randomInt } from './rng';

export const POOL = 'pool:';
/** Pool a piece of loot names, if it is not an item. */
export const poolOf = (loot: string): LootPool | undefined => (loot.startsWith(POOL) ? POOLS[loot.slice(POOL.length)] : undefined);
export interface Drawn { entry: LootEntry; items: string[]; /** Theirs to keep: not turned into gold when the mission ends. */ kept: boolean; gold: number; event?: LootEvent }

const share = (pool: LootPool, e: LootEntry) => (pool.mode === 'bag' ? e.qty : e.weight) ?? 0;
/** Chance of each result now, `left` being what remains of a bag. */
export function oddsOf(pool: LootPool, left?: number[]): { entry: LootEntry; chance: number }[] {
  const n = pool.entries.map((e, i) => (pool.mode === 'bag' && left?.some((x) => x > 0) ? left[i] ?? 0 : share(pool, e))), total = n.reduce((a, b) => a + b, 0);
  return pool.entries.map((entry, i) => ({ entry, chance: total ? n[i]! / total : 0 }));
}

/** What a "shop card" in a chest may be: an ordinary card of the act's market. The rare ones have to be bought. */
export const shopFinds = (act: 1 | 2): string[] => [...new Set(marketDeck(act))].filter((id) => ITEMS[id]!.rarity !== 'rare' && ITEMS[id]!.kind === 'equipment');

/** Takes one result out of a pool. A bag that runs out before its time is filled again. */
export function drawPool(s: GameState, pool: LootPool): Drawn {
  const bag = pool.mode === 'bag', kept = s.bags?.[pool.id];
  const left = bag && kept?.some((n) => n > 0) ? kept : pool.entries.map((e) => share(pool, e));
  let at = randomInt(s, left.reduce((a, b) => a + b, 0)), i = 0;
  while (at >= left[i]!) at -= left[i++]!;
  if (bag) (s.bags ??= {})[pool.id] = left.map((n, k) => (k === i ? n - 1 : n));
  const entry = pool.entries[i]!, finds = entry.kind === 'shop' ? shopFinds(pool.act) : [];
  return {
    entry, gold: entry.gold ?? 0, kept: entry.kind === 'shop', event: entry.event,
    items: finds.length ? [finds[randomInt(s, finds.length)]!] : entry.item ? Array<string>(entry.kind === 'resource' ? entry.n ?? 1 : 1).fill(entry.item) : [],
  };
}

/** Bags that outlive the mission; `act`: the one about to be played, so an act's bags are full again when it changes. */
export const lastingBags = (bags: GameState['bags'], act?: 1 | 2): NonNullable<GameState['bags']> =>
  Object.fromEntries(Object.entries(bags ?? {}).filter(([id]) => { const p = POOLS[id]; return p && (p.reset === 'campaign' || (p.reset === 'act' && (!act || p.act === act))); }));
/** Is this what a bag can look like? For saves and reports. */
export const soundBags = (bags: unknown): boolean => bags === undefined || (!!bags && typeof bags === 'object' && Object.entries(bags).every(([id, left]) =>
  POOLS[id]?.mode === 'bag' && Array.isArray(left) && left.length === POOLS[id]!.entries.length && left.every((n, i) => Number.isInteger(n) && n >= 0 && n <= (POOLS[id]!.entries[i]!.qty ?? 0))));
