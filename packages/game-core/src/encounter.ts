/**
 * Fights put together on the spot from the expansion bestiary (content/beasts.ts): a mix of roles that belong to the place, paid
 * with 8, 11 or 14 threat points for 2, 3 or 4 heroes, and set down only where each body fits.
 */
import { BEASTS, type Biome, type Job } from './content/beasts';
import type { Cell } from './types';
import { randomInt } from './rng';

/** Threat points a fight may cost at most, by heroes in the party. */
export const BUDGET: Record<2 | 3 | 4, number> = { 2: 8, 3: 11, 4: 14 };
export interface Recruit { defId: string; captain?: true }

const FRONT: readonly Job[] = ['tank', 'bruiser', 'skirmisher'];
const party = (heroes: number) => Math.min(4, Math.max(2, heroes)) as 2 | 3 | 4;
/** What one figure costs in this act. */
export const costOf = (r: Recruit, act: 1 | 2 = 1): number => { const b = BEASTS[r.defId]!; return b.hall ? b.cost[act - 1]! : b.cost[(act - 1) * 2 + (r.captain ? 1 : 0)]!; };

/**
 * Picks the figures: first someone to hold the line, then someone to stand behind it, then whatever still fits, with no more of a
 * family than its group allows and one captain in all. Same seed, same fight.
 */
export function muster(rng: { rngState: number }, o: { heroes: number; act?: 1 | 2; biome?: Biome }): Recruit[] {
  const act = o.act ?? 1, n = party(o.heroes), out: Recruit[] = [];
  const pool = Object.keys(BEASTS).filter((id) => !BEASTS[id]!.hall && (!o.biome || BEASTS[id]!.biomes.includes(o.biome)));
  const left = () => BUDGET[n] - out.reduce((sum, r) => sum + costOf(r, act), 0);
  const room = (id: string) => costOf({ defId: id }, act) <= left() && out.filter((r) => r.defId === id).length < BEASTS[id]!.group![n][0] + BEASTS[id]!.group![n][1];
  const draw = (ids: string[]) => { if (ids.length) out.push({ defId: ids[randomInt(rng, ids.length)]! }); };
  const cheapest = Math.min(...pool.map((id) => costOf({ defId: id }, act)));
  // the front never eats the whole purse when something could stand behind it
  const front = pool.filter((id) => FRONT.includes(BEASTS[id]!.job) && room(id));
  const modest = front.filter((id) => costOf({ defId: id }, act) + cheapest <= BUDGET[n]);
  draw(modest.length ? modest : front);
  draw(pool.filter((id) => !FRONT.includes(BEASTS[id]!.job) && room(id)));
  // two or three families at most, so that a table can read the fight
  for (let i = 0; i < 8; i++) {
    const kinds = new Set(out.map((r) => r.defId)), fits = pool.filter((id) => room(id) && (kinds.size < 3 || kinds.has(id)));
    if (!fits.length) break;
    draw(fits.some((id) => kinds.has(id)) && randomInt(rng, 2) ? fits.filter((id) => kinds.has(id)) : fits);
  }
  // what is left over makes a captain
  const lead = out.find((r) => costOf({ ...r, captain: true }, act) - costOf(r, act) <= left());
  if (lead) lead.captain = true;
  return out;
}

/** Order to set them down in: the biggest first, while there is room for them. */
export const bySize = (a: Recruit, b: Recruit): number => area(b.defId) - area(a.defId);
const area = (id: string) => { const [w, l] = BEASTS[id]!.size ?? [1, 1]; return w * l; };
export const isBiome = (x: unknown): x is Biome => typeof x === 'string' && Object.values(BEASTS).some((b) => (b.biomes as readonly string[]).includes(x));
/** Where a fight gathers: the free squares around `at`, nearest first. */
export function gather(at: Cell, radius: number, free: (c: Cell) => boolean): Cell[] {
  const out: Cell[] = [];
  for (let y = at.y - radius; y <= at.y + radius; y++) for (let x = at.x - radius; x <= at.x + radius; x++) if (free({ x, y })) out.push({ x, y });
  const d = (c: Cell) => Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y)) * 10 + Math.abs(c.x - at.x) + Math.abs(c.y - at.y);
  return out.sort((a, b) => d(a) - d(b));
}
