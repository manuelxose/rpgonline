/**
 * Walks a campaign book from its first page to its last with nobody at the table and without a save: for the world editor's
 * preview, the balance report and the tests. Pages take the first open choice; each mission ends as `resolve` says.
 */
import { bookGame, bookLessons, bookStep, choicesOf, destinations, entrance, suits, type BookProgress, type CampaignBook, type MissionReport, type Place, type Transaction, type Victor } from './campaign-book';
import { ITEMS } from './content/items';
import { classesOf } from './content/classes';
import type { GameState } from './types';

export interface SimVisit {
  place: string; name: string; by: Victor;
  /** What it paid, as the campaign's own ledger wrote it. */
  account: Transaction;
  arsenal?: MissionReport['arsenal'];
  /** The market that followed. */
  shown: string[]; bought: { item: string; hero: string }[];
  /** Relics in the Hollow's hands afterwards. */
  hollow: string[];
  next: string[];
}
export type Resolver = (book: CampaignBook, p: BookProgress, place: Place, n: number) => MissionReport;

/** Outcomes given beforehand, the last one repeated: nobody plays them, so nothing is found and nobody is hurt. */
export const decided = (winners: Victor[]): Resolver => (_, p, place, n) => ({
  seed: p.run!.seed, mapId: place.mapId!, by: place.kind === 'skirmish' ? 'heroes' : winners[Math.min(n, winners.length - 1)] ?? 'heroes', rounds: 0, kills: 0, party: p.party, hp: {},
});
/** Plays every board with `play`, which has to finish it. */
export const played = (play: (s: GameState) => GameState, report: (s: GameState) => MissionReport | null, seen?: (s: GameState, place: Place) => void): Resolver => (book, p, place) => {
  const end = play(bookGame(book, p, Object.fromEntries(Object.keys(p.party).map((h) => [h, 'bot']))));
  seen?.(end, place);
  const r = report(end);
  if (!r) throw new Error(`${place.id}: la partida no terminó`);
  return r;
};

/** The dearest card a hero can use at once and pay: what a sensible party buys first. */
function shop(book: CampaignBook, p: BookProgress, bought: SimVisit['bought']): BookProgress {
  for (;;) {
    const deals = Object.keys(p.party).flatMap((hero) => (p.market?.shown ?? []).filter((id) => {
      const i = ITEMS[id]!, worn = i.slot && p.party[hero]!.equipment[i.slot], spare = i.slot === 'trinket' && !p.party[hero]!.equipment.trinket2;
      return i.price! <= p.purse.gold && suits(p, hero, id) && (i.slot ? !worn || spare || !!ITEMS[worn]!.classSkill : !p.party[hero]!.inventory.includes(id)) && !(i.hands === 2 && p.party[hero]!.equipment.offhand && !ITEMS[p.party[hero]!.equipment.offhand!]!.classSkill);
    }).map((item) => ({ item, hero })));
    const best = deals.sort((a, b) => ITEMS[b.item]!.price! - ITEMS[a.item]!.price! || a.item.localeCompare(b.item))[0];
    if (!best) return p;
    p = bookStep(book, p, { type: 'buy', ...best });
    if (ITEMS[best.item]!.slot) p = bookStep(book, p, { type: 'equip', hero: best.hero, item: best.item });
    bought.push(best);
  }
}

export function simulateCampaign(book: CampaignBook, start: BookProgress, resolve: Resolver, pick: (open: Place[]) => Place = (open) => open[0]!): { visits: SimVisit[]; end: BookProgress } {
  // a dungeon still to be built counts as any other here
  const b: CampaignBook = { ...book, places: book.places.map((x) => (x.kind === 'mission' ? { ...x, mapId: x.mapId ?? 'crypt_of_ashes' } : x)) };
  const visits: SimVisit[] = [];
  let p = start, missions = 0;
  for (let i = 0; i < 3000 && p.phase !== 'end'; i++) {
    const place = entrance(b, p), last = visits.at(-1);
    if (place?.mapId) {
      if (place.kind === 'mission') for (const [hero, h] of Object.entries(p.party)) if (!h.cls) p = bookStep(b, p, { type: 'class', hero, cls: classesOf(hero)[0]!.id });
      p = bookStep(b, p, { type: 'start', seed: (p.rngState ^ (p.rev * 7919)) | 0 });
      const r = resolve(b, p, place, missions);
      p = bookStep(b, p, { type: 'resolve', report: r });
      if (place.kind === 'mission') {
        missions++;
        visits.push({ place: place.id, name: place.name, by: r.by, account: p.ledger!.at(-1)!, ...(r.arsenal ? { arsenal: r.arsenal } : {}), shown: [], bought: [], hollow: [...(p.hollow?.relics ?? [])], next: [] });
      }
    } else if (p.phase === 'map') {
      const open = destinations(b, p);
      if (!open.length) break;
      if (last) last.next = open.map((x) => x.name);
      p = bookStep(b, p, { type: 'go', to: pick(open).id });
    } else {
      if (p.phase === 'camp') for (const hero of Object.keys(p.party)) for (const c of bookLessons(p, hero)) if (!c.owned && c.xp <= (p.xp?.[hero] ?? 0)) p = bookStep(b, p, { type: 'learn', hero, ability: c.ability });
      if (p.phase === 'shop' && last && !last.shown.length) { last.shown = [...p.market!.shown]; p = shop(b, p, last.bought); }
      const open = p.scene && !p.chosen ? choicesOf(b, p, p.scene).filter((c) => c.open) : [];
      p = bookStep(b, p, open.length ? { type: 'choose', choice: open[0]!.id } : { type: 'next' });
    }
  }
  return { visits, end: p };
}
