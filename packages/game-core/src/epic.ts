// Epic play (REGLAMENTO §21): a single mission with characters already advanced.
import type { EquipSlot, GameState, HeroProgress } from './types';
import { HERO_IDS, type HeroId } from './content/units';
import { CLASSES, classesOf } from './content/classes';
import { ITEMS, handsClash, marketDeck, startingLoadout } from './content/items';
import { createGame, type NewGameOptions } from './engine';
import { hollowShops, type BookProgress } from './campaign-book';

export type EpicLevel = 'basic' | 'advanced' | 'expert';

const LEVELS: Record<EpicLevel, { xp: number; gold: number; acts: (1 | 2)[]; hollow: number; act: 1 | 2 }> = {
  basic: { xp: 0, gold: 0, acts: [1], hollow: 0, act: 1 },
  advanced: { xp: 3, gold: 150, acts: [1], hollow: 4, act: 1 },
  expert: { xp: 6, gold: 250, acts: [1, 2], hollow: 8, act: 2 },
};

/**
 * Builds the party and the Hollow for a level, the way a player would: a class per hero (picked by the seed), the
 * cheapest deck cards its XP pays for, and the pooled gold spent on the dearest gear that fills an empty slot, then
 * consumables. The Hollow buys omens with its XP as in the campaign.
 */
export function epicSetup(level: EpicLevel, seed: number, heroes: readonly HeroId[] = HERO_IDS): Pick<NewGameOptions, 'party' | 'omens' | 'act'> {
  const L = LEVELS[level];
  if (!L.xp) return {};
  const party: Record<string, HeroProgress> = {};
  heroes.forEach((hero, i) => {
    const options = classesOf(hero), pick = options[(seed + i) % options.length]!.id;
    const cls = Object.values(party).some((h) => h.cls === pick) ? options.find((k) => !Object.values(party).some((h) => h.cls === k.id))!.id : pick; // no class is played twice
    const start = startingLoadout(hero, cls);
    let xp = L.xp;
    const skills: string[] = [];
    for (const card of [...CLASSES[cls]!.deck].sort((a, b) => a.xp - b.xp)) if (card.xp <= xp) { skills.push(card.ability); xp -= card.xp; }
    party[hero] = { level: 1, upgrades: [], cls, skills, equipment: start.equipment, inventory: start.inventory };
  });
  let gold = L.gold * heroes.length;
  const wares = L.acts.flatMap((a) => marketDeck(a)).sort((a, b) => ITEMS[b]!.price! - ITEMS[a]!.price!);
  for (const id of wares) {
    const item = ITEMS[id]!;
    if (item.price! > gold) continue;
    const slot = item.slot as EquipSlot | undefined;
    const who = slot ? Object.values(party).find((h) => !h.equipment[slot] && !handsClash({ ...h.equipment, [slot]: id })) : Object.values(party).sort((a, b) => a.inventory.length - b.inventory.length)[0];
    if (!who) continue;
    if (slot) who.equipment[slot] = id; else who.inventory.push(id);
    gold -= item.price!;
  }
  const hollow = { xp: { hollow: L.hollow }, hollow: { omens: [] as string[] } } as unknown as BookProgress;
  hollowShops(hollow);
  return { party, omens: hollow.hollow!.omens, act: L.act };
}

/** A quick game at an epic level: the party is set at creation. */
export function createEpicGame(level: EpicLevel, opts: NewGameOptions): GameState {
  const s = createGame({ ...opts, ...epicSetup(level, opts.seed, opts.heroes) });
  if (level !== 'basic') s.epic = level;
  return s;
}
