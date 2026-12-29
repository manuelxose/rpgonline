import type { EquipSlot, GameState, HeroProgress } from './types';
import { applyOdds, createGame, npcs, partyOf, type Odds } from './engine';
import { MAPS } from './map';
import { prizesOf } from './encounter';
import { HEROES, HERO_IDS, UNIT_DEFS, isHeroId, validParty, type HeroId } from './content/units';
import { ITEMS, MISSION_ONLY, gearOf, handsClash, wear, wearBlock, marketDeck, resaleOf, startingLoadout } from './content/items';
import { ROWS, stateOf } from './content/catalog';
import { lastingBags, soundBags } from './loot';
import { CLASSES, classesOf } from './content/classes';
import { respecialize } from './specialization';
import { CAMPAIGN_OMENS, OMENS } from './content/omens';
import { maxHpOf } from './stats';

/**
 * The campaign book: regions, places, routes and scenes joined in a graph, and the pages the party walks through.
 * Pure data (`CampaignBook`) + pure steps (`bookStep`) over plain JSON (`BookProgress`). Presentation lives in the client.
 * Structure follows REGLAMENTO §20 and MISIONES §4 (intro, Act I, interlude, Act II, finale, with branches).
 *
 * `BookProgress` is the state shared by the whole party. What each reader is looking at (page open, map zoom,
 * narration position) is local to the client and never goes through `bookStep`.
 */

/** Who won a mission. */
export type Victor = 'heroes' | 'hollow';
export type TravelIcon = 'road' | 'mountain' | 'water' | 'forest';
/** A skirmish is fought where its scene is told, and the story goes on from there: it is no destination, and it gives no XP, gold, omens or camp. */
export type PlaceKind = 'town' | 'mission' | 'skirmish' | 'landmark';
/** Page composition the client uses for a scene. */
export type SceneLayout = 'plate' | 'panorama' | 'chapter' | 'encounter' | 'dialogue';
export type Ambience = 'hearth' | 'wind' | 'forest' | 'water' | 'cavern' | 'market';
export type Music = 'watch' | 'hunt' | 'courtesy' | 'home' | 'count' | 'vigil' | 'decision' | 'varkhul' | 'ash';
export type Light = 'warm' | 'fire' | 'cold' | 'night' | 'dim' | 'black' | 'dawn' | 'grey' | 'white';
/** A place on the plate, in percentages from its top left corner. */
export interface PlateSpot { x: number; y: number }
/** What the page looks at, and what is heard, while some of its lines are told. */
export interface Shot extends PlateSpot {
  zoom: number;
  light?: Light;
  cues?: string[];
  /** Ambience and music stop while it lasts. */
  hush?: true;
  caption?: string;
}
/** Something in the plate that answers when touched. It never gives anything. */
export interface Find extends PlateSpot { draw: 'paws' | 'sun' | 'plate' | 'noughts' | 'seat'; name: string; text: string; /** Told only to screen readers. */ unsaid?: true }

// ------------------------------------------------------------------ definition (content)

/** At least `min` (default: all) of the missions in `of` resolved, won by `by` when given. */
export interface Requirement { of: string[]; min?: number; by?: Victor }
export type Condition = Requirement | { flag: string } | { not: Condition }
  /** This hero, and not a stand-in, is in the party. */
  | { party: string }
  /** How a mission went, beyond who won it (`gradeOf`). */
  | { grade: [mission: string, grade: Grade] };
export type Grade = 'complete' | 'costly' | 'partial' | 'retreat' | 'defeat';

export type Consequence =
  | { type: 'flag'; id: string }
  | { type: 'meet'; who: string }
  /** A landmark appears on the map. */
  | { type: 'discover'; place: string }
  /** The world changed: written in the chronicle. */
  | { type: 'world'; text: string }
  /** More road ahead, right after the current stop. */
  | { type: 'detour'; stops: Stop[] }
  /** Skips the next `n` stops of the road. */
  | { type: 'shortcut'; n: number }
  /** The hero starts the next mission with fewer hit points (REGLAMENTO §20.4.7). */
  | { type: 'wound'; hero: HeroRef; n: number }
  | { type: 'item'; item: string; hero: HeroRef }
  /** Gold goes to the common purse; XP to every hero (REGLAMENTO §20.4.4). */
  | { type: 'gold'; n: number } | { type: 'xp'; n: number; /** For the Hollow instead. */ to?: 'hollow' };
export type HeroRef = 'all' | 'random' | string;

export interface Beat {
  text: string;
  /** Character speaking; narration when absent. */
  who?: string;
  /** Told only when all of these held as the page opened (`pageOf`). */
  when?: Condition[];
  /** Name of the line's own recording. Without it, the whole scene is one recording. */
  id?: string;
  /** Edge of the page the portrait comes from: left, right, or the middle. */
  pos?: 'I' | 'D' | 'C';
  /** Position in `Scene.shots`; without it, the shot stays as it was. */
  shot?: number;
  /** The Hollow repeating someone: whose words these were. */
  echo?: string;
}

export interface Choice {
  id: string;
  label: string;
  when?: Condition[];
  effects?: Consequence[];
  /** What happened, read on the same page. */
  outcome?: Beat[];
  /** Scene that follows. */
  next?: string;
}

export interface Scene {
  title: string;
  kicker?: string;
  layout: SceneLayout;
  /** Illustration id in the client's campaign art library. */
  art: string;
  beats: Beat[];
  ambience?: Ambience;
  music?: Music;
  shots?: Shot[];
  /** Part of the plate each choice lights up. */
  zones?: Record<string, PlateSpot & { r: number }>;
  find?: Find;
  /** The town drawn in ink instead of a plate. */
  plan?: true;
  /** Applied once, on entering. */
  effects?: Consequence[];
  choices?: Choice[];
  /** Scene that follows; the first whose conditions hold. `effects` are what a skirmish fought here leaves behind. */
  next?: { to: string; when?: Condition[]; effects?: Consequence[] }[];
  /** Merchant met here (`CampaignBook.shops`): open once whatever is decided on the page has been decided. */
  shop?: string;
}

export interface Character { name: string; role: string; art: string }

/** A part of the world: its rectangle on the world map (0–1) is also the view the inspection zooms to. */
export interface Region { id: string; name: string; art: string; text: string; x: number; y: number; w: number; h: number }

export interface Place {
  id: string;
  kind: PlaceKind;
  name: string;
  region: string;
  /** Position on the world map, 0–1 on both axes, whatever the picture's resolution. */
  x: number;
  y: number;
  act?: 0 | 1 | 2 | 3;
  /** Playable dungeon, when it already exists. */
  mapId?: string;
  art: string;
  requires?: Condition[];
  /** Read on arrival; for a mission, its briefing. */
  scene: string;
  /** What was done before changes the board. */
  odds?: ({ when: Condition[] } & Odds)[];
  /** Epilogues; the book's common ones when absent. */
  won?: string;
  lost?: string;
  /** Told instead of `lost` when the party withdrew in time. */
  withdrew?: string;
  /** Ends the campaign once resolved. */
  finale?: boolean;
  /** Resolving it starts Act II: monsters' second values and the Act II market (REGLAMENTO §20.6). */
  interlude?: boolean;
  /** The winner's prize on top of everyone's 1 XP (MISIONES §6): gold per hero, extra XP or a relic. */
  reward?: Partial<Record<'heroes' | 'hollow', Reward>>;
  /** What the party takes home whoever won, by feat (MissionReport.feats). */
  spoils?: Record<string, Reward>;
  /** Pay per hero for a lost defence: that of the last round reached. */
  held?: { round: number; gold: number }[];
}

export interface Reward {
  /** Per hero, into the common purse. */
  gold?: number;
  /** To each hero, or to the Hollow. */
  xp?: number;
  /** One of the relics nobody owns yet, whichever side wins it: it shows that side its face. From a list, one by chance. */
  relic?: string | string[];
  /** Heroes: a relic the Hollow brought here, and whose bearer fell, changes hands. */
  recover?: boolean;
}

/** How the market of an act lays out its cards; the deck is that act's (REGLAMENTO §20.4.5). */
export interface MarketRule {
  /** Cards laid out beyond one per hero. */
  extra?: number;
  /** Copies in the deck, by item, instead of the catalogue's; 0 leaves it out. */
  stock?: Record<string, number>;
  /** Laid out on the first visit, whatever the deck says. */
  reserve?: string[];
  /** Most cards of a rarity on display at once. */
  most?: Partial<Record<'common' | 'uncommon' | 'rare', number>>;
  /** What was not sold stays on display instead of going back under the deck. */
  keep?: boolean;
}

/** One page met on the road, in order: a travel incident (drawn by its icon) or a fixed scene (a milestone). */
export type Stop = { icon: TravelIcon } | { scene: string };

/** All routes leave the hub town. A place may have several; the first one is the usual road. */
export interface Route {
  id: string;
  to: string;
  name: string;
  /** What people say about it. Never spoils the stops. */
  rumour: string;
  stops: Stop[];
  /** Waypoints between the hub and the place (0–1), following the painted terrain. */
  path: [number, number][];
  when?: Condition[];
}

/** A travel event card: one effect per icon, and some icons have none (REGLAMENTO §20.4.7). */
export interface Incident {
  id: string;
  title: string;
  art: string;
  effects: Partial<Record<TravelIcon, Pick<Scene, 'beats' | 'choices' | 'effects'>>>;
}

/** A scene that interrupts the campaign once, as soon as its conditions hold: chapter openings, interludes, camp nights. */
export interface CampaignEvent { id: string; at: 'map' | 'camp'; when: Condition[]; scene: string }

export interface CampaignBook {
  id: string;
  title: string;
  hub: string;
  prologue: string;
  epilogue: Record<Victor, string>;
  ending: Record<Victor, string>;
  regions: Region[];
  places: Place[];
  routes: Route[];
  scenes: Record<string, Scene>;
  characters: Record<string, Character>;
  incidents: Incident[];
  events: CampaignEvent[];
  shops?: Record<string, Shop>;
  /** The Act I market lays out fewer cards when this holds. */
  shortage?: { when: Condition[]; cards: number; note: string };
  market?: Partial<Record<1 | 2, MarketRule>>;
}

/** What the world editor sets of a book without touching its story (content/catalog/campaign.json). */
export interface CampaignSettings {
  schemaVersion: 1;
  market?: CampaignBook['market'];
  /** Whole prizes, by mission. */
  rewards?: Record<string, NonNullable<Place['reward']>>;
  /** Stock of the story's merchants, by shop. */
  shops?: Record<string, Shop['stock']>;
}
export const withSettings = (book: CampaignBook, s: CampaignSettings): CampaignBook => ({
  ...book, market: s.market ?? book.market,
  places: book.places.map((x) => (s.rewards?.[x.id] ? { ...x, reward: s.rewards[x.id] } : x)),
  ...(book.shops ? { shops: Object.fromEntries(Object.entries(book.shops).map(([id, x]) => [id, s.shops?.[id] ? { ...x, stock: s.shops[id]! } : x])) } : {}),
});

/** Everything wrong with the settings of a book: what they name has to exist, and nothing still a draft may be given or sold. */
export function checkSettings(book: CampaignBook, s: CampaignSettings): { at: string; text: string }[] {
  const out: { at: string; text: string }[] = [], bad = (at: string, text: string) => void out.push({ at, text });
  const whole = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
  const ready = (at: string, id: string, act?: 1 | 2) => {
    if (!ITEMS[id]) bad(at, `«${id}» no existe en el catálogo`);
    else if (stateOf(id) === 'DRAFT') bad(at, `«${ITEMS[id]!.name}» sigue en borrador`);
    else if (act && ITEMS[id]!.market !== act) bad(at, `«${ITEMS[id]!.name}» no es del mercado de este acto`);
  };
  for (const [k, rule] of Object.entries(s.market ?? {}) as ['1' | '2', MarketRule][]) {
    const act = Number(k) as 1 | 2, at = `market.${k}`;
    if (act !== 1 && act !== 2) { bad(at, 'el acto es 1 o 2'); continue; }
    if (rule.extra !== undefined && !whole(rule.extra, 0, 6)) bad(`${at}.extra`, 'de 0 a 6 cartas de más');
    for (const [id, n] of Object.entries(rule.stock ?? {})) { ready(`${at}.stock.${id}`, id, act); if (!whole(n, 0, 9)) bad(`${at}.stock.${id}`, 'existencias de 0 a 9'); }
    for (const id of rule.reserve ?? []) { ready(`${at}.reserve`, id, act); if (rule.stock?.[id] === 0) bad(`${at}.reserve`, `«${id}» está reservado y sin existencias`); }
    for (const [r, n] of Object.entries(rule.most ?? {})) if (!['common', 'uncommon', 'rare'].includes(r) || !whole(n, 0, 12)) bad(`${at}.most.${r}`, 'rareza desconocida o límite imposible');
    if (marketDeck(act, rule.stock).length < 12) bad(`${at}.stock`, 'quedan menos de 12 cartas en el mazo');
  }
  for (const [id, prizes] of Object.entries(s.rewards ?? {})) {
    const place = book.places.find((x) => x.id === id);
    if (place?.kind !== 'mission') { bad(`rewards.${id}`, 'esa misión no existe en el libro'); continue; }
    for (const [by, w] of Object.entries(prizes) as [Victor, Reward][]) {
      const at = `rewards.${id}.${by}`;
      if (by !== 'heroes' && by !== 'hollow') { bad(at, 'gana el grupo o gana el Hueco'); continue; }
      if (w.gold !== undefined && (by === 'hollow' || !whole(w.gold, 0, 200))) bad(`${at}.gold`, by === 'hollow' ? 'el Hueco no gana oro' : 'oro por héroe de 0 a 200');
      if (w.xp !== undefined && !whole(w.xp, 0, 5)) bad(`${at}.xp`, 'experiencia de 0 a 5');
      if (w.recover && by === 'hollow') bad(`${at}.recover`, 'solo el grupo recupera reliquias');
      const relics = [w.relic ?? []].flat();
      if (new Set(relics).size !== relics.length) bad(`${at}.relic`, 'reliquia repetida');
      for (const r of relics) if (!ITEMS[r]?.relic) bad(`${at}.relic`, `«${r}» no es una reliquia`); else ready(`${at}.relic`, r);
    }
  }
  for (const [id, stock] of Object.entries(s.shops ?? {})) {
    if (!book.shops?.[id]) { bad(`shops.${id}`, 'ese mercader no existe en el libro'); continue; }
    for (const x of stock) { ready(`shops.${id}`, x.item); if (ITEMS[x.item]?.relic) bad(`shops.${id}`, 'las reliquias no se venden'); else if (!ITEMS[x.item]?.price) bad(`shops.${id}`, `«${x.item}» no tiene precio`); if (!whole(x.qty, 1, 9)) bad(`shops.${id}`, 'existencias de 1 a 9'); }
  }
  return out;
}

/** A merchant with a name and a stock of their own, at the prices of items.ts. What is sold is gone for good. */
export interface Shop {
  name: string;
  /** Character who keeps it, and what they say. */
  keeper: string;
  line: string;
  /** Open only while these hold. */
  when?: Condition[];
  stock: { item: string; qty: number; when?: Condition[] }[];
}

// ------------------------------------------------------------------ progress (shared state)

export type BookPhase = 'prologue' | 'map' | 'event' | 'travel' | 'mission' | 'epilogue' | 'camp' | 'night' | 'shop' | 'end';

/** Gold for each wounded lifted in an escort-and-rescue mission. */
export const RESCUE_GOLD = 25;
/** What the rescued pay: each of them if the heroes won, one at most if the Hollow did. */
export const rescueGold = (by: Victor, rescued: number): number => RESCUE_GOLD * (by === 'heroes' ? rescued : Math.min(1, rescued));

/** How a dungeon ended, taken from its final GameState. */
export interface MissionReport {
  seed: number;
  mapId: string;
  by: Victor;
  rounds: number;
  kills: number;
  party: Record<string, HeroProgress>;
  hp: Record<string, { hp: number; max: number }>;
  /** Loot cards found: they turn into gold and go back to the deck (REGLAMENTO §20.4.1). */
  loot?: string[];
  /** Money found in chests, apart from what the loot is worth. */
  gold?: number;
  /** What is left in the chest pools that outlive a mission. */
  bags?: GameState['bags'];
  /** Relics the Hollow brought: who bore each one, how often it answered, and whether its bearer fell. */
  arsenal?: Record<string, { by: string; used: number; lost?: true }>;
  /** Wounded lifted or prisoners led out (MissionDef.relief, .prisoners): gold for each, one at most if the Hollow won. */
  rescued?: number;
  /** Leaders felled or got away in a siege (`felled_alric`, `out_alric`): each becomes a flag of the book, `<place>_<feat>`. */
  feats?: string[];
  /** Which wounded they were, in the order they were lifted (MissionDef.relief). */
  rescuedIds?: string[];
  /** The Hollow won because the party left by the stairs. */
  withdrew?: true;
  /** Everyone escorted, guarded or led out, by unit; the dead have 0. */
  npcs?: Record<string, { hp: number; max: number }>;
  /** How its encounters ended and the side objectives done (GameState.outcomes): each becomes a flag of the book. */
  outcomes?: string[];
}

/** One movement of the party's goods: what the purse held before and after, and what changed hands. `id` never repeats, so nothing is paid twice. */
export interface Transaction {
  id: string;
  kind: 'mission' | 'buy' | 'sell';
  gold: [before: number, after: number];
  /** The mission, or the merchant of the story who sold it. */
  place?: string;
  by?: Victor;
  hero?: string;
  /** Bought or sold; from a mission, what the party brought out and keeps. */
  items?: string[];
  /** Relics that found an owner, or another one. */
  relics?: { id: string; to: Victor; from?: Victor }[];
}

/** Written once and never edited. Scenes are kept by id, so the page can be read again as it was. */
export type JournalEntry =
  | { kind: 'scene'; scene: string; target?: string }
  | { kind: 'decision'; scene: string; choice: string }
  | { kind: 'mission'; place: string; by: Victor }
  | { kind: 'meet'; who: string }
  | { kind: 'discover'; place: string }
  | { kind: 'world'; text: string }
  | { kind: 'travel'; route: string };

export interface BookProgress {
  v: 2;
  /** Grows by one with every accepted step: a step sent against an older revision is refused (see `bookStep`). */
  rev: number;
  bookId: string;
  phase: BookPhase;
  /** Scene being told, in the phases that tell one. */
  scene?: string;
  /** Choice already made in the current scene whose outcome is being read. */
  chosen?: string;
  /** Mission being travelled to or played, and the route taken. */
  target?: string;
  route?: string;
  /** Pages of the current road (detours and shortcuts change it), the one being read, and the incident drawn for each ('' for scenes). */
  stops: Stop[];
  stop: number;
  drawn: string[];
  results: Record<string, Victor>;
  reports: Record<string, Omit<MissionReport, 'party'>>;
  /** Dungeon in progress. Only a report with this seed can resolve the mission. */
  run?: { mission: string; seed: number };
  flags: string[];
  met: string[];
  known: string[];
  /** Routes travelled to the end. */
  walked: string[];
  events: string[];
  /** Incidents already drawn; the deck is reshuffled when it runs out. */
  spent: string[];
  party: Record<string, HeroProgress>;
  /** Heroes that still have to choose an upgrade at camp. */
  pending: string[];
  wounds: Record<string, number>;
  /** `xp` is only read from books saved before Hito 05: experience now belongs to each hero and to the Hollow (`xp`). */
  purse: { gold: number; xp: number };
  xp: Record<string, number>;
  /** Market of the current act: cards still in its deck and the ones laid out this visit (REGLAMENTO §20.4.5). */
  market?: { act: 1 | 2; deck: string[]; shown: string[]; closing?: boolean };
  /** What was bought from each merchant of the story. */
  bought?: Record<string, string[]>;
  /** Every payment, in order. Absent in books from before the catalogue (docs/OBJETOS.md §9). */
  ledger?: Transaction[];
  /** Chest pools of the act, as the last mission left them. */
  bags?: GameState['bags'];
  /** What the Hollow owns between missions: the omens it bought with its XP (REGLAMENTO §16). */
  hollow?: { omens: string[]; relics?: string[] };
  journal: JournalEntry[];
  rngState: number;
}

// The books were written for the default four. Any other party of four plays them with each voice, wound and gift handed to the
// member that stands in for the absent one: the same archetype first, then whoever is left.
export function standIns(party: readonly string[]): Record<string, string> {
  const free = party.filter((h) => !(HERO_IDS as readonly string[]).includes(h)), out: Record<string, string> = {};
  const absent = HERO_IDS.filter((h) => !party.includes(h));
  for (const same of [true, false]) for (const role of absent) {
    const i = out[role] ? -1 : free.findIndex((h) => !same || HEROES[h]?.archetype === HEROES[role]!.archetype);
    if (i >= 0) out[role] = free.splice(i, 1)[0]!;
  }
  return out;
}
const casts = new WeakMap<CampaignBook, Map<string, CampaignBook>>();
/** The book as this party reads it. */
export function castBook(book: CampaignBook, party: readonly string[]): CampaignBook {
  const roles = Object.entries(standIns(party));
  if (!roles.length) return book;
  const known = casts.get(book) ?? casts.set(book, new Map()).get(book)!, key = roles.join();
  const ready = known.get(key);
  if (ready) return ready;
  // one pass for every role, so a stand-in is never recast. A condition on a hero is about that hero, not the part. Scene ids such as "llegada_kael" are one word and stay
  const by = Object.fromEntries(roles.flatMap(([from, to]) => [[from, to], [HEROES[from]!.name, HEROES[to]!.name]]));
  const cast = JSON.parse(JSON.stringify(book).replace(new RegExp(`(?<!"party":")\\b(${Object.keys(by).join('|')})\\b`, 'g'), (w) => by[w]!)) as CampaignBook;
  for (const [from, to] of roles) {
    cast.characters[to] = { name: HEROES[to]!.name, role: HEROES[to]!.title, art: 'who-' + to };
    const arrival = cast.scenes['llegada_' + from];
    if (arrival) { arrival.art = 'who-' + to; arrival.beats = [{ who: to, text: HEROES[to]!.lore }]; }
  }
  known.set(key, cast);
  return cast;
}

export function startBook(written: CampaignBook, seed: number, heroes: readonly HeroId[] = HERO_IDS): BookProgress {
  const book = castBook(written, heroes);
  const p: BookProgress = {
    v: 2, rev: 0, bookId: book.id, phase: 'prologue', stops: [], stop: 0, drawn: [], results: {}, reports: {},
    flags: [], met: [], known: [], walked: [], events: [], spent: [],
    party: Object.fromEntries(heroes.map((h) => [h, { level: 1, upgrades: [], ...startingLoadout(h) }])),
    pending: [], wounds: {}, purse: { gold: 0, xp: 0 }, xp: { ...Object.fromEntries(heroes.map((h) => [h, 0])), hollow: 0 }, journal: [], rngState: seed | 0, ledger: [],
  };
  tell(book, p, book.prologue);
  return p;
}

// ------------------------------------------------------------------ reading the graph

export function placeOf(book: CampaignBook, id: string): Place {
  const p = book.places.find((x) => x.id === id);
  if (!p) throw new Error(`Lugar desconocido: ${id}`);
  return p;
}

/** Rounds within which a win is complete, by map. */
const PAR: Record<string, number> = { crypt_of_ashes: 13 };
/**
 * A complete win leaves nobody down and whoever was guarded with half their health, and is not late where the map says so.
 * In the gallery and the three streets (docs/narrative, encounters.md) what counts is who got out, not who fell.
 */
export const gradeOf = (r: Pick<MissionReport, 'mapId' | 'by' | 'rounds' | 'hp' | 'npcs' | 'rescued' | 'withdrew'>): Grade => {
  const won = r.by === 'heroes', guarded = Object.values(r.npcs ?? {}), whole = guarded.every((n) => n.hp * 2 >= n.max);
  if (r.mapId === 'c1_e3') return won ? (guarded.every((n) => n.hp > 0) ? 'complete' : 'costly') : (r.rescued ?? 0) >= 2 ? 'partial' : 'defeat';
  if (!won) return r.withdrew ? 'retreat' : 'defeat';
  if (r.mapId === 'c1_e4') return whole ? 'complete' : 'partial';
  return whole && r.rounds <= (PAR[r.mapId] ?? Infinity) && Object.values(r.hp).every((h) => h.hp > 0) ? 'complete' : 'costly';
};

type Known = Pick<BookProgress, 'results' | 'reports' | 'flags' | 'party'>;
export const holds = (p: Known, c: Condition): boolean =>
  'not' in c ? !holds(p, c.not)
    : 'flag' in c ? p.flags.includes(c.flag)
    : 'party' in c ? c.party in p.party
    : 'grade' in c ? c.grade[0] in p.results && !!p.reports[c.grade[0]] && gradeOf(p.reports[c.grade[0]]!) === c.grade[1]
      : c.of.filter((m) => m in p.results && (!c.by || p.results[m] === c.by)).length >= (c.min ?? c.of.length);
const all = (p: Known, cs: Condition[] = []) => cs.every((c) => holds(p, c));

/** The merchant open on the page the party is reading, with the items left, one by one. */
export function shopAt(book: CampaignBook, p: BookProgress): (Shop & { id: string; wares: string[] }) | undefined {
  const s = p.scene ? sceneOf(book, p.scene) : undefined, id = s?.shop, shop = id ? book.shops?.[id] : undefined;
  if (!s || !id || !shop || (s.choices?.length && !p.chosen) || !all(p, shop.when)) return undefined;
  const gone = [...(p.bought?.[id] ?? [])];
  const wares = shop.stock.filter((x) => all(p, x.when)).flatMap((x) => Array<string>(x.qty).fill(x.item))
    .filter((item) => { const i = gone.indexOf(item); if (i >= 0) gone.splice(i, 1); return i < 0; });
  return { ...shop, id, wares };
}
/** A hero without a class yet is given their class gear when they choose it: selling it before would be gold for nothing. */
export const canSell = (p: BookProgress, hero: string, item: string): boolean => !ITEMS[item]?.relic && !(ITEMS[item]?.classSkill && !p.party[hero]?.cls);

/** Missions the party may set out for now. */
export const destinations = (book: CampaignBook, p: BookProgress): Place[] =>
  book.places.filter((x) => x.kind === 'mission' && !(x.id in p.results) && all(p, x.requires));

/** The board the party is about to enter: the mission it has travelled to, or the skirmish its scene leads to. */
export const entrance = (book: CampaignBook, p: BookProgress): Place | undefined =>
  p.phase === 'mission' && p.target ? placeOf(book, p.target) : book.places.find((x) => x.kind === 'skirmish' && x.scene === p.scene && !(x.id in p.results));

/** Where a skirmish leads, by how it went. */
const wayOut = (book: CampaignBook, p: Known, place: Place) => (place.kind === 'skirmish' ? sceneOf(book, place.scene).next?.find((n) => all(p, n.when)) : undefined);

/** Roads to a place that the party knows of. */
export const routesTo = (book: CampaignBook, p: BookProgress, to: string): Route[] =>
  book.routes.filter((r) => r.to === to && all(p, r.when));

const QUIET = 'El camino sigue sin sobresaltos.';
/** A scene by id. Incidents are scenes too: `incident:<card>:<icon>`. */
export function sceneOf(book: CampaignBook, id: string): Scene {
  if (id.startsWith('incident:')) {
    const [, card, icon] = id.split(':');
    const i = book.incidents.find((x) => x.id === card);
    const page = i?.effects[icon as TravelIcon];
    return page
      ? { title: i!.title, art: i!.art, layout: 'encounter', ...page }
      : { title: 'Un trecho tranquilo', art: `road-${icon}`, layout: 'encounter', beats: [{ text: QUIET }] };
  }
  const s = book.scenes[id];
  if (!s) throw new Error(`Escena desconocida: ${id}`);
  return s;
}

/** Choices of a scene, with the ones whose conditions do not hold marked as closed. */
export const choicesOf = (book: CampaignBook, p: BookProgress, id: string) =>
  (sceneOf(book, id).choices ?? []).map((c) => ({ ...c, open: all(p, c.when) }));

/** What a finished mission leaves for the book to ask about: who fell or got out, who was rescued and how each of its boards ended. */
const marksOf = (place: string, r?: Partial<MissionReport>): string[] =>
  [...[...(r?.feats ?? []), ...(r?.rescued ? ['rescued'] : [])].map((f) => `${place}_${f}`), ...(r?.outcomes ?? []).filter((o) => typeof o === 'string')];

/**
 * What this party reads on a page: the scene's paragraphs, what came of its decision, and what the skirmish that led here left behind. `at` is the page's place in the
 * journal; by default, the last one told. Conditions are judged by what was known back then, replayed from the journal:
 * a page read again says the same, and deciding does not rewrite what was already read.
 */
export function pageOf(book: CampaignBook, p: BookProgress, at = p.journal.map((j) => j.kind).lastIndexOf('scene')): { beats: Beat[]; outcome: Beat[]; left: Consequence[] } {
  const then: Known = { results: {}, reports: p.reports, flags: [], party: p.party }, page: ReturnType<typeof pageOf> = { beats: [], outcome: [], left: [] };
  let left: Consequence[] = [];
  for (const [i, j] of p.journal.entries()) {
    if (i > at && j.kind === 'scene') break;
    if (j.kind === 'mission') {
      then.results[j.place] = j.by;
      then.flags.push(...marksOf(j.place, p.reports[j.place]));
      left = wayOut(book, then, placeOf(book, j.place))?.effects ?? [];
      for (const e of left) if (e.type === 'flag') then.flags.push(e.id);
    }
    if (j.kind !== 'scene' && j.kind !== 'decision') continue;
    const s = sceneOf(book, j.scene), c = j.kind === 'decision' ? s.choices?.find((x) => x.id === j.choice) : undefined;
    for (const e of (j.kind === 'scene' ? s : c)?.effects ?? []) if (e.type === 'flag') then.flags.push(e.id);
    if (i === at) Object.assign(page, { beats: s.beats.filter((b) => all(then, b.when)), left });
    else if (i > at) page.outcome = (c?.outcome ?? []).filter((b) => all(then, b.when));
    left = [];
  }
  return page;
}

// ------------------------------------------------------------------ steps

export type BookAction =
  | { type: 'next' } // turn the page: scene → next scene, stop → next stop, camp → market → map
  | { type: 'choose'; choice: string }
  | { type: 'go'; to: string; route?: string }
  | { type: 'retreat' } // leave the entrance of a dungeon and go back to the map
  | { type: 'start'; seed: number } // the party enters the dungeon
  | { type: 'resolve'; report: MissionReport }
  /** The class of a hero (REGLAMENTO §19): chosen before the first mission, never changed. */
  | { type: 'swap'; out: string; in: string } // another hero of the roster takes the place, before the first mission
  | { type: 'class'; hero: string; cls: string }
  /** Buys a card of the hero's class deck with that hero's XP, at camp (REGLAMENTO §20.4.4). */
  | { type: 'learn'; hero: string; ability: string }
  /** Market (REGLAMENTO §20.4.5): gold is common; what is bought goes to one hero's pack. */
  | { type: 'buy'; item: string; hero: string }
  | { type: 'sell'; hero: string; item: string }
  /** Puts on an item from the pack, or takes off one worn (camp and market). */
  | { type: 'equip'; hero: string; item: string; slot?: EquipSlot }
  | { type: 'give'; from: string; to: string; item: string }; // between heroes, at camp or before a merchant (REGLAMENTO §20.4.5)

/**
 * Applies one step on a copy. Throws when it is not allowed.
 * Pass `rev` (the revision the reader was looking at) whenever the step can arrive late or twice — a repeated click, a
 * second player, a network retry: it is refused instead of applied to a page nobody chose.
 */
export function bookStep(book: CampaignBook, prev: BookProgress, a: BookAction, rev = prev.rev): BookProgress {
  if (rev !== prev.rev) throw new Error('La campaña ya ha pasado esa página.');
  const p: BookProgress = structuredClone(prev);
  p.rev++;
  const shop = shopAt(book, p), trading = !!shop || p.phase === 'shop';
  switch (a.type) {
    case 'next': next(book, p); break;
    case 'choose': {
      const c = p.scene && !p.chosen ? choicesOf(book, p, p.scene).find((x) => x.id === a.choice) : undefined;
      if (!c) throw new Error('Esa decisión no está en esta página.');
      if (!c.open) throw new Error('Esa decisión está cerrada.');
      p.journal.push({ kind: 'decision', scene: p.scene!, choice: c.id });
      p.chosen = c.id;
      for (const e of c.effects ?? []) apply(book, p, e);
      if (!c.outcome?.length) turn(book, p, c.next);
      break;
    }
    case 'go': {
      if (p.phase !== 'map') throw new Error('Solo se elige destino sobre el mapa.');
      if (!destinations(book, p).some((x) => x.id === a.to)) throw new Error('Ese camino aún no está abierto.');
      const roads = routesTo(book, p, a.to), road = a.route ? roads.find((r) => r.id === a.route) : roads[0];
      if (a.route && !road) throw new Error('El grupo no conoce esa ruta.');
      p.target = a.to;
      p.route = road?.id;
      p.stop = 0;
      // a road already travelled is not told again: the party walks straight to the entrance
      p.stops = !road || p.walked.includes(road.id) ? [] : structuredClone(road.stops);
      p.drawn = p.stops.map((s) => drawFor(book, p, s));
      if (p.stops.length) { p.phase = 'travel'; tellStop(book, p); } else arrive(book, p);
      break;
    }
    case 'retreat': {
      if (p.phase !== 'mission') throw new Error('No hay nada de lo que volver.');
      p.run = undefined;
      toMap(book, p);
      break;
    }
    case 'start': {
      const place = entrance(book, p);
      if (!place) throw new Error('No hay misión en curso.');
      if (!place.mapId) throw new Error('Esa mazmorra aún no existe.');
      if (place.kind === 'mission' && Object.values(p.party).some((h) => !h.cls)) throw new Error('Antes cada héroe elige su especialización.');
      p.run = { mission: place.id, seed: a.seed };
      break;
    }
    case 'resolve': resolve(book, p, a.report); break;
    case 'swap': {
      const out = p.party[a.out];
      if (!out || p.party[a.in] || !validParty(Object.keys(p.party).map((h) => (h === a.out ? a.in : h)))) throw new Error('Ese cambio de héroe no es posible.');
      if (p.run || Object.keys(p.results).length) throw new Error('El grupo ya no se puede cambiar.');
      const kit = new Set(gearOf(a.out as HeroId, out.cls)), fresh = startingLoadout(a.in as HeroId);
      const kept = [...out.inventory, ...Object.values(out.equipment)].filter((i): i is string => !!i && !kit.has(i));
      const rename = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k === a.out ? a.in : k, v]));
      p.party = rename(p.party);
      p.party[a.in] = { level: 1, upgrades: [], equipment: fresh.equipment, inventory: kept };
      p.wounds = rename(p.wounds);
      p.xp = rename(p.xp);
      break;
    }
    case 'class': {
      const h = p.party[a.hero], k = CLASSES[a.cls];
      if (!h || !k || !classesOf(a.hero).includes(k)) throw new Error('Esa especialización no es de ese héroe.');
      if (Object.entries(p.party).some(([id, x]) => id !== a.hero && x.cls === a.cls)) throw new Error('Otro héroe del grupo ya tiene esa especialización.');
      if (p.run || (h.cls && Object.keys(p.results).length)) throw new Error('La especialización ya no se puede cambiar.');
      // books from before Hito 05 keep consumables and bought gear; levels, upgrades and the old class kit go
      const kit = new Set([...gearOf(a.hero as HeroId), ...(h.cls ? gearOf(a.hero as HeroId, h.cls) : [])]);
      const kept = h.inventory.filter((i) => !kit.has(i));
      const start = startingLoadout(a.hero as HeroId, a.cls), gear: typeof h.equipment = { ...start.equipment }, spare: string[] = [];
      // what was bought on the way here stays on; the class gear of that slot goes to the pack
      for (const [slot, i] of Object.entries(h.equipment) as [keyof typeof gear, string | undefined][]) if (i && !kit.has(i)) { if (gear[slot]) spare.push(gear[slot]!); gear[slot] = i; }
      // two hands at most: the piece that was bought stays
      if (handsClash(gear)) { const lose = kit.has(gear.weapon!) && !kit.has(gear.offhand!) ? 'weapon' : 'offhand'; spare.push(gear[lose]!); delete gear[lose]; }
      p.party[a.hero] = { level: 1, upgrades: [], cls: a.cls, skills: [], equipment: gear, inventory: [...kept, ...spare, ...start.inventory.filter((i) => ITEMS[i]?.kind !== 'consumable')] }; // a potion already spent or sold is not given again
      break;
    }
    case 'learn': {
      const h = p.party[a.hero], card = bookLessons(p, a.hero).find((x) => x.ability === a.ability);
      if (p.phase !== 'camp' || !h || !card) throw new Error('Esa carta no se puede aprender ahora.');
      if (card.owned) throw new Error('Ese héroe ya tiene esa carta.');
      if (!card.affordable) throw new Error('No hay experiencia suficiente.');
      p.xp[a.hero] -= card.xp;
      h.skills = [...(h.skills ?? []), a.ability];
      break;
    }
    case 'give': {
      const from = p.party[a.from]?.inventory, to = p.party[a.to]?.inventory, i = from?.indexOf(a.item) ?? -1;
      if (p.phase !== 'camp' && !trading) throw new Error('Los objetos se reparten en el campamento o en el mercado.');
      if (!to || a.from === a.to || i < 0) throw new Error('Ese héroe no lleva ese objeto.');
      if (ITEMS[a.item]?.classSkill) throw new Error('El equipo de la especialización no se intercambia.');
      from.splice(i, 1);
      to.push(a.item);
      break;
    }
    case 'buy': {
      const h = p.party[a.hero], price = ITEMS[a.item]?.price ?? 0;
      const stall = shop ? shop.wares : p.phase === 'shop' ? p.market?.shown : undefined;
      if (!stall?.includes(a.item)) throw new Error('Ese objeto no está en el puesto.');
      if (!h) throw new Error('Ese héroe no está en el grupo.');
      if (p.purse.gold < price) throw new Error('No hay oro suficiente.');
      p.purse.gold -= price;
      record(p, { id: `buy#${p.rev}`, kind: 'buy', gold: [p.purse.gold + price, p.purse.gold], hero: a.hero, items: [a.item], ...(shop ? { place: shop.id } : {}) });
      if (shop) ((p.bought ??= {})[shop.id] ??= []).push(a.item);
      else stall.splice(stall.indexOf(a.item), 1);
      h.inventory.push(a.item);
      break;
    }
    case 'sell': {
      const h = p.party[a.hero];
      if (!trading || !h) throw new Error('Solo se vende en el mercado.');
      const i = h.inventory.indexOf(a.item), slot = (Object.keys(h.equipment) as (keyof typeof h.equipment)[]).find((k) => h.equipment[k] === a.item);
      if (i < 0 && !slot) throw new Error('Ese héroe no lleva ese objeto.');
      if (ITEMS[a.item]?.relic) throw new Error('Las reliquias no se venden.');
      if (!canSell(p, a.hero, a.item)) throw new Error('El equipo de la especialización no se vende antes de elegirla.');
      if (i >= 0) h.inventory.splice(i, 1); else delete h.equipment[slot!];
      p.purse.gold += resaleOf(a.item);
      record(p, { id: `sell#${p.rev}`, kind: 'sell', gold: [p.purse.gold - resaleOf(a.item), p.purse.gold], hero: a.hero, items: [a.item] });
      // what the market sells goes back to the bottom of its deck
      if (p.market && ITEMS[a.item]?.market === p.market.act) p.market.deck.push(a.item);
      break;
    }
    case 'equip': {
      const h = p.party[a.hero], it = ITEMS[a.item];
      if ((p.phase !== 'camp' && !trading) || !h || !it?.slot) throw new Error('Ese objeto no se puede equipar ahora.');
      const worn = (Object.keys(h.equipment) as EquipSlot[]).find((k) => h.equipment[k] === a.item);
      if (worn) { delete h.equipment[worn]; h.inventory.push(a.item); break; }
      if (!h.inventory.includes(a.item)) throw new Error('Ese héroe no lleva ese objeto.');
      if (wearBlock(a.hero, h.equipment, a.item)) throw new Error('Ese héroe no cumple lo que pide ese objeto.');
      wear(h, a.item, a.slot);
      break;
    }
  }
  return p;
}

function next(book: CampaignBook, p: BookProgress) {
  if (p.scene) {
    const s = sceneOf(book, p.scene), chosen = s.choices?.find((c) => c.id === p.chosen);
    if (s.choices?.length && !chosen) throw new Error('Antes hay que decidir.');
    if (entrance(book, p) || p.phase === 'end') throw new Error('Esta página no se pasa sola.');
    return turn(book, p, chosen?.next);
  }
  if (p.phase === 'camp') {
    if (p.pending.length) throw new Error('Quedan mejoras por elegir.');
    const night = due(book, p, 'camp');
    p.phase = night ? 'night' : 'shop';
    if (night) tell(book, p, night); else openStall(book, p);
  } else if (p.phase === 'shop') toMap(book, p);
  else throw new Error('Esta página no se pasa sola.');
}

/** Leaves the current scene: to `to`, to the scene's own continuation, or on to whatever the phase does next. */
function turn(book: CampaignBook, p: BookProgress, to?: string) {
  const follow = to ?? sceneOf(book, p.scene!).next?.find((n) => all(p, n.when))?.to;
  if (follow) return tell(book, p, follow);
  p.scene = p.chosen = undefined;
  switch (p.phase) {
    case 'prologue': case 'event': return toMap(book, p);
    case 'night': p.phase = 'shop'; openStall(book, p); return;
    case 'travel':
      if (++p.stop < p.stops.length) return tellStop(book, p);
      return arrive(book, p);
    case 'epilogue': {
      const last = placeOf(book, p.target!);
      p.phase = last.finale ? 'end' : 'camp';
      if (last.finale) tell(book, p, book.ending[p.results[last.id]]);
    }
  }
}

function tell(book: CampaignBook, p: BookProgress, id: string) {
  p.scene = id;
  p.chosen = undefined;
  p.journal.push({ kind: 'scene', scene: id, target: p.target });
  for (const e of sceneOf(book, id).effects ?? []) apply(book, p, e);
}

function tellStop(book: CampaignBook, p: BookProgress) {
  const s = p.stops[p.stop];
  tell(book, p, 'scene' in s ? s.scene : `incident:${p.drawn[p.stop]}:${s.icon}`);
}

function arrive(book: CampaignBook, p: BookProgress) {
  if (p.route && !p.walked.includes(p.route)) {
    p.walked.push(p.route);
    p.journal.push({ kind: 'travel', route: p.route });
  }
  p.phase = 'mission';
  p.stops = [];
  p.drawn = [];
  p.stop = 0;
  tell(book, p, placeOf(book, p.target!).scene);
}

function toMap(book: CampaignBook, p: BookProgress) {
  p.scene = p.chosen = p.target = p.route = undefined;
  const scene = due(book, p, 'map');
  p.phase = scene ? 'event' : 'map';
  if (scene) tell(book, p, scene);
}

/** Next campaign event of that moment whose conditions hold; it is spent here. */
function due(book: CampaignBook, p: BookProgress, at: CampaignEvent['at']): string | undefined {
  const e = book.events.find((x) => x.at === at && !p.events.includes(x.id) && all(p, x.when));
  if (e) p.events.push(e.id);
  return e?.scene;
}

function resolve(book: CampaignBook, p: BookProgress, r: MissionReport) {
  // the run is consumed here, so the same result can never be collected twice
  const place = entrance(book, p);
  if (!place || !p.run || p.run.mission !== place.id || p.run.seed !== r.seed) throw new Error('Ese resultado no es de la misión en curso.');
  if (r.mapId !== place.mapId) throw new Error('Ese resultado es de otra mazmorra.');
  const heroes = Object.keys(p.party);
  if ((r.by !== 'heroes' && r.by !== 'hollow') || Object.keys(r.party).length !== heroes.length || !heroes.every((h) => r.party[h])) throw new Error('Ese resultado no es válido.');
  if (r.withdrew && r.by !== 'hollow') throw new Error('Ese resultado no es válido.');
  if (r.loot && (!Array.isArray(r.loot) || !r.loot.every((i) => i in ITEMS))) throw new Error('Ese resultado no es válido.');
  if (r.feats && (!Array.isArray(r.feats) || !r.feats.every((f) => typeof f === 'string' && /^(felled|out)_/.test(f) && f.replace(/^[a-z]+_/, '') in UNIT_DEFS))) throw new Error('Ese resultado no es válido.');
  if (r.gold !== undefined && !(Number.isInteger(r.gold) && r.gold >= 0 && r.gold <= 2000)) throw new Error('Ese resultado no es válido.');
  if (!soundBags(r.bags)) throw new Error('Ese resultado no es válido.');
  const id = `${place.id}#${r.seed}`;
  if (p.ledger?.some((t) => t.id === id)) throw new Error('Ese resultado ya se cobró.');
  const { party, loot, bags, ...rest } = r, before = p.purse.gold, had = goods(p);
  p.run = undefined;
  p.results[place.id] = r.by;
  p.reports[place.id] = rest;
  p.journal.push({ kind: 'mission', place: place.id, by: r.by });
  for (const f of marksOf(place.id, r)) if (!p.flags.includes(f)) p.flags.push(f);
  p.wounds = {}; // camp rest heals everything (REGLAMENTO §20.4.2)
  p.party = structuredClone(party);
  p.bags = lastingBags(bags ?? p.bags);
  p.purse.gold += r.gold ?? 0;
  if (place.kind === 'skirmish') {
    if (r.gold) record(p, { id, kind: 'mission', gold: [before, p.purse.gold], place: place.id, by: r.by });
    const way = wayOut(book, p, place)!;
    for (const e of way.effects ?? []) apply(book, p, e);
    return tell(book, p, way.to);
  }
  // loot cards found become gold, used or not, and leave the packs (REGLAMENTO §20.4.1)
  for (const id of loot ?? []) {
    p.purse.gold += ITEMS[id]?.gold ?? 0;
    for (const h of Object.values(p.party)) {
      const i = h.inventory.indexOf(id), slot = (Object.keys(h.equipment) as (keyof typeof h.equipment)[]).find((k) => h.equipment[k] === id);
      if (i >= 0) { h.inventory.splice(i, 1); break; }
      if (slot) { delete h.equipment[slot]; break; }
    }
  }
  // a market card found in a chest is a copy the market no longer has
  const kept = goods(p);
  for (const i of had) { const k = kept.indexOf(i); if (k >= 0) kept.splice(k, 1); }
  for (const i of kept) if (p.market && ITEMS[i]?.market === p.market.act) { const l = [p.market.deck, p.market.shown].find((x) => x.includes(i)); l?.splice(l.indexOf(i), 1); }
  p.purse.gold += rescueGold(r.by, r.rescued ?? 0);
  // every hero and the Hollow earn 1 XP, whoever won (REGLAMENTO §20.4.3)
  for (const h of [...heroes, 'hollow']) p.xp[h] = (p.xp[h] ?? 0) + 1;
  const relics = reward(p, place.reward, r);
  for (const f of r.feats ?? []) relics.push(...reward(p, { heroes: place.spoils?.[f] }, { ...r, by: 'heroes' }));
  if (r.by === 'hollow') relics.push(...reward(p, { heroes: place.held?.filter((h) => r.rounds >= h.round).at(-1) }, { ...r, by: 'heroes' }));
  for (const [m, d] of Object.entries(MAPS)) if (d.mission?.encounter?.prizes && r.outcomes?.some((o) => o.startsWith(m + ':')))
    for (const w of prizesOf(d.mission.encounter, m, r.outcomes)) relics.push(...reward(p, { [w.to]: { relic: w.relic } }, { ...r, by: w.to }));
  record(p, { id, kind: 'mission', gold: [before, p.purse.gold], place: place.id, by: r.by, ...(kept.length ? { items: kept } : {}), ...(relics.length ? { relics } : {}) });
  hollowShops(p);
  p.phase = 'epilogue';
  tell(book, p, (r.by === 'heroes' ? place.won : (r.withdrew && place.withdrew) || place.lost) ?? book.epilogue[r.by]);
}

const goods = (p: BookProgress): string[] => Object.values(p.party).flatMap((h) => [...h.inventory, ...Object.values(h.equipment)]);
const record = (p: BookProgress, t: Transaction) => void (p.ledger ??= []).push(t);
/** Who owns a relic now. */
export const relicOwner = (p: BookProgress, id: string): Victor | undefined => (p.hollow?.relics?.includes(id) ? 'hollow' : goods(p).includes(id) ? 'heroes' : undefined);

/** Pays the winner's prize. Returns the relics that changed hands. */
function reward(p: BookProgress, prizes: Place['reward'], r: MissionReport): NonNullable<Transaction['relics']> {
  const w = prizes?.[r.by];
  if (!w) return [];
  const heroes = Object.keys(p.party), won: NonNullable<Transaction['relics']> = [], theirs = ((p.hollow ??= { omens: [] }).relics ??= []);
  const give = (id: string, from?: Victor) => {
    won.push({ id, to: r.by, ...(from ? { from } : {}) });
    if (r.by === 'hollow') theirs.push(id);
    else Object.values(p.party).sort((a, b) => a.inventory.length - b.inventory.length)[0]!.inventory.push(id);
  };
  if (r.by === 'heroes') {
    p.purse.gold += (w.gold ?? 0) * heroes.length;
    for (const h of heroes) p.xp[h] = (p.xp[h] ?? 0) + (w.xp ?? 0);
    const back = w.recover ? theirs.find((id) => r.arsenal?.[id]?.lost) : undefined;
    if (back) { theirs.splice(theirs.indexOf(back), 1); give(back, 'hollow'); }
  } else p.xp.hollow = (p.xp.hollow ?? 0) + (w.xp ?? 0);
  // one relic, one owner: when somebody already has it, the place gives up the one it kept for the other side
  const free = [w.relic, w.relic && prizes![r.by === 'heroes' ? 'hollow' : 'heroes']?.relic].map((x) => [x ?? []].flat().filter((id) => !relicOwner(p, id))).find((l) => l.length);
  if (free) give(free[free.length > 1 ? roll(p, free.length) : 0]!);
  return won;
}

function apply(book: CampaignBook, p: BookProgress, e: Consequence) {
  const add = (list: string[], id: string) => { if (list.includes(id)) return false; list.push(id); return true; };
  switch (e.type) {
    case 'flag': add(p.flags, e.id); break;
    case 'meet': if (add(p.met, e.who)) p.journal.push({ kind: 'meet', who: e.who }); break;
    case 'discover': if (add(p.known, e.place)) p.journal.push({ kind: 'discover', place: e.place }); break;
    case 'world': p.journal.push({ kind: 'world', text: e.text }); break;
    case 'detour': {
      if (p.phase !== 'travel') break;
      p.stops.splice(p.stop + 1, 0, ...structuredClone(e.stops));
      p.drawn.splice(p.stop + 1, 0, ...e.stops.map((s) => drawFor(book, p, s)));
      break;
    }
    case 'shortcut':
      if (p.phase !== 'travel') break;
      // skips chance meetings only: a scene written for this road is never told again, so it cannot be lost
      for (let i = p.stop + 1, n = e.n; n > 0 && i < p.stops.length;) {
        if ('scene' in p.stops[i]) { i++; continue; }
        p.stops.splice(i, 1);
        p.drawn.splice(i, 1);
        n--;
      }
      break;
    case 'wound': for (const h of heroesOf(p, e.hero)) p.wounds[h] = (p.wounds[h] ?? 0) + e.n; break;
    case 'item': for (const h of heroesOf(p, e.hero)) p.party[h].inventory.push(e.item); break;
    case 'gold': p.purse.gold += e.n; break;
    case 'xp': for (const h of e.to ? [e.to] : Object.keys(p.party)) p.xp[h] = (p.xp[h] ?? 0) + e.n; break;
  }
}

const heroesOf = (p: BookProgress, ref: HeroRef): string[] => {
  const ids = Object.keys(p.party);
  return ref === 'all' ? ids : ref === 'random' ? [ids[roll(p, ids.length)]] : [ids.includes(ref) ? ref : ids.find((h) => !(HERO_IDS as readonly string[]).includes(h))!]; // whoever took their place
};

/** Deterministic roll (same LCG idea as the game rng, kept local so progress stays plain JSON). */
/**
 * The Hollow spends its XP (REGLAMENTO §16): a card costs its level; level 2 needs two level-1 cards of its type,
 * level 3 three cards of its type; universal cards need nothing. It aims at the highest level it may buy and saves
 * for it rather than spend on something lesser.
 */
export function hollowShops(p: BookProgress) {
  const owned = (p.hollow ??= { omens: [] }).omens;
  for (;;) {
    const of = (kind: string, level?: number) => owned.filter((id) => OMENS[id]!.kind === kind && (!level || OMENS[id]!.level === level)).length;
    const open = CAMPAIGN_OMENS.filter((id) => {
      const d = OMENS[id]!;
      if (owned.includes(id)) return false;
      if (d.kind === 'universal' || d.level === 1) return true;
      return d.level === 2 ? of(d.kind, 1) >= 2 : of(d.kind) >= 3;
    });
    if (!open.length) return;
    const top = Math.max(...open.map((id) => OMENS[id]!.level!));
    // among the best, the type it owns least of, so the deck stays varied
    const pick = open.filter((id) => OMENS[id]!.level === top).sort((a, b) => of(OMENS[a]!.kind) - of(OMENS[b]!.kind))[0]!;
    if ((p.xp.hollow ?? 0) < top) return;
    p.xp.hollow -= top;
    owned.push(pick);
  }
}

/** Act II starts once an Interlude is resolved (REGLAMENTO §20.6). */
export const actOf = (book: CampaignBook, p: BookProgress): 1 | 2 => (book.places.some((x) => x.interlude && p.results[x.id]) ? 2 : 1);

const shuffled = (p: BookProgress, deck: string[]) => { const out: string[] = []; while (deck.length) out.push(...deck.splice(roll(p, deck.length), 1)); return out; };
/** A card this hero could put to use: made for their trade, and nothing it asks for is out of reach. */
export const suits = (p: BookProgress, hero: string, id: string): boolean =>
  (ITEMS[id]?.roles?.includes(HEROES[hero]!.archetype!) ?? true) && typeof wearBlock(hero, p.party[hero]!.equipment, id) !== 'object';

/** Lays out one card per hero plus one from the act's market deck; last visit's unsold cards go back under it. */
function openStall(book: CampaignBook, p: BookProgress) {
  const act = actOf(book, p), heroes = Object.keys(p.party), rule = book.market?.[act] ?? {};
  if (p.market?.act === 1 && act === 2 && !p.market.closing) {
    // the first visit of Act II is the last chance for Act I: three cards per hero, once (REGLAMENTO §20.6)
    lay(p, p.market = { act: 1, deck: [...p.market.shown, ...p.market.deck], shown: [], closing: true }, heroes.length * 3);
    p.market.deck = [];
    return;
  }
  const first = !p.market || p.market.act !== act;
  if (first) {
    // the copies chests gave before this market opened are already the party's
    const deck = marketDeck(act, rule.stock), own = goods(p);
    for (const id of (p.ledger ?? []).flatMap((t) => (t.kind === 'mission' ? t.items ?? [] : []))) { const i = own.includes(id) ? deck.indexOf(id) : -1; if (i >= 0) deck.splice(i, 1); }
    p.market = { act, deck: shuffled(p, deck), shown: [] };
  }
  const m = p.market!;
  if (!rule.keep) m.deck.push(...m.shown.splice(0));
  for (const id of first ? rule.reserve ?? [] : []) { const i = m.deck.indexOf(id); if (i >= 0) m.shown.push(...m.deck.splice(i, 1)); }
  lay(p, m, act === 1 && book.shortage && all(p, book.shortage.when) ? book.shortage.cards : heroes.length + (rule.extra ?? 1), rule.most);
}
/** Fills the display up to `n` from the top of the deck: first something for each hero, then whatever comes; and never a stall the purse cannot touch, if there is one it can. */
function lay(p: BookProgress, m: NonNullable<BookProgress['market']>, n: number, most: MarketRule['most'] = {}) {
  const room = (id: string) => { const r = ITEMS[id]!.rarity as 'common' | 'uncommon' | 'rare'; return m.shown.filter((x) => ITEMS[x]!.rarity === r).length < (most[r] ?? Infinity); };
  const take = (ok: (id: string) => boolean) => { const i = m.shown.length < n ? m.deck.findIndex((id) => room(id) && !m.shown.includes(id) && ok(id)) : -1; if (i >= 0) m.shown.push(...m.deck.splice(i, 1)); return i >= 0; };
  const heroes = Object.keys(p.party), from = roll(p, heroes.length);
  for (let k = 0; k < heroes.length; k++) take((id) => suits(p, heroes[(from + k) % heroes.length]!, id));
  while (take(() => true));
  const cheap = (id: string) => ITEMS[id]!.price! <= p.purse.gold && heroes.some((h) => suits(p, h, id));
  const i = m.shown.some(cheap) ? -1 : m.deck.findIndex(cheap);
  if (i >= 0 && m.shown.length) { const [id] = m.deck.splice(i, 1); m.deck.push(m.shown.pop()!); m.shown.push(id!); }
}

function roll(p: BookProgress, n: number): number {
  p.rngState = (Math.imul(p.rngState, 1664525) + 1013904223) | 0;
  return Math.floor(((p.rngState >>> 0) / 2 ** 32) * n);
}

function drawFor(book: CampaignBook, p: BookProgress, s: Stop): string {
  if ('scene' in s || !book.incidents.length) return '';
  let deck = book.incidents.filter((i) => !p.spent.includes(i.id));
  if (!deck.length) { p.spent = []; deck = book.incidents; }
  const card = deck[roll(p, deck.length)].id;
  p.spent.push(card);
  return card;
}

// ------------------------------------------------------------------ the dungeon and back

/** Missions the party has just lost, one after another. */
export function badRun(book: CampaignBook, p: BookProgress): number {
  const by = p.journal.flatMap((j) => (j.kind === 'mission' && placeOf(book, j.place).kind === 'mission' ? [j.by] : []));
  return by.length - 1 - by.lastIndexOf('heroes');
}

/** Opens the dungeon of the run in progress, with the party, its gear and its wounds. */
export function bookGame(book: CampaignBook, p: BookProgress, owners: Record<string, string>): GameState {
  if (!p.run) throw new Error('No hay misión en curso.');
  const sold: Record<string, string[]> = {};
  for (const t of p.ledger ?? []) if (t.kind === 'sell') (sold[t.hero!] ??= []).push(...t.items ?? []);
  const s = createGame({ seed: p.run.seed, owners, mapId: placeOf(book, p.run.mission).mapId, chapter: `${book.id}/${p.run.mission}`, party: p.party, sold, heroes: Object.keys(p.party) as HeroId[], omens: p.hollow?.omens, relics: p.hollow?.relics, act: actOf(book, p), mercy: badRun(book, p), bags: lastingBags(p.bags, actOf(book, p)) });
  for (const [h, n] of Object.entries(p.wounds)) if (s.units[h]) s.units[h].hp = Math.max(1, s.units[h].hp - n);
  for (const o of placeOf(book, p.run.mission).odds ?? []) if (all(p, o.when)) applyOdds(s, o);
  return s;
}

/** The outcome of a finished dungeon, or null while it is still being played. */
export function missionReport(s: GameState): MissionReport | null {
  if (s.phase !== 'victory' && s.phase !== 'defeat') return null;
  const party = partyOf(s), guarded = npcs(s);
  for (const h of Object.values(party)) h.inventory = h.inventory.filter((i) => !MISSION_ONLY.includes(i));
  const feats = Object.keys(s.flags).filter((f) => /^(felled|out)_/.test(f) && s.flags[f]);
  return {
    ...(feats.length ? { feats } : {}),
    ...(s.flags['rescued'] ? { rescued: Number(s.flags['rescued']) } : {}),
    ...(s.rescuedIds?.length ? { rescuedIds: [...s.rescuedIds] } : {}),
    ...(guarded.length ? { npcs: Object.fromEntries(guarded.map((u) => [u.id, { hp: u.dead && !u.escaped ? 0 : u.hp, max: u.maxHp }])) } : {}),
    ...(s.flags['withdrawn'] ? { withdrew: true as const } : {}),
    ...(s.outcomes?.length ? { outcomes: [...s.outcomes] } : {}),
    seed: s.seed, mapId: s.firstMapId ?? s.mapId, by: s.phase === 'victory' ? 'heroes' : 'hollow', rounds: s.round, kills: s.enemiesKilled, party, loot: [...(s.found ?? [])],
    ...(s.goldFound ? { gold: s.goldFound } : {}), ...(s.bags ? { bags: s.bags } : {}),
    ...(Object.keys(s.arsenal?.brought ?? {}).length ? { arsenal: Object.fromEntries(Object.entries(s.arsenal!.brought!).map(([id, x]) => [id, { ...x, ...(s.arsenal!.lost?.includes(id) ? { lost: true as const } : {}) }])) } : {}),
    hp: Object.fromEntries(Object.keys(party).map((h) => [h, { hp: s.units[h].hp, max: s.units[h].maxHp }])),
  };
}

const unitOf = (p: BookProgress, hero: string) => ({ defId: hero, ...p.party[hero] }) as unknown as GameState['units'][string];
/** The hero's class deck with what each card costs, whether it is already known and whether the hero can pay it. */
export const bookLessons = (p: BookProgress, hero: string) => {
  const h = p.party[hero], k = h?.cls ? CLASSES[h.cls] : undefined;
  return (k?.deck ?? []).map((d) => ({ ...d, owned: !!h.skills?.includes(d.ability), affordable: (p.xp[hero] ?? 0) >= d.xp }));
};
/** Hit points the hero will start the next mission with. */
export const bookHealth = (p: BookProgress, hero: string) => {
  const max = maxHpOf(unitOf(p, hero));
  return { max, hp: Math.max(1, max - (p.wounds[hero] ?? 0)) };
};

// ------------------------------------------------------------------ saved games

/** Every field is there and everything it names still exists in this book. Content changes while the story is being written. */
function readable(book: CampaignBook, p: BookProgress): boolean {
  const lists = [p.stops, p.drawn, p.flags, p.met, p.known, p.walked, p.events, p.spent, p.pending, p.journal];
  const maps = [p.results, p.reports, p.party, p.wounds, p.purse];
  if (!lists.every(Array.isArray) || !maps.every((x) => x && typeof x === 'object') || !Number.isInteger(p.rev) || !Number.isInteger(p.rngState) || !Number.isInteger(p.stop)) return false;
  if (p.bought && !Object.entries(p.bought).every(([id, items]) => book.shops?.[id] && Array.isArray(items))) return false;
  if ((p.market && ![...p.market.deck, ...p.market.shown].every((i) => i in ITEMS)) || !(p.hollow?.relics ?? []).every((i) => i in ITEMS) || (p.ledger && !Array.isArray(p.ledger)) || !soundBags(p.bags)) return false;
  const place = (id?: string) => !id || book.places.some((x) => x.id === id), route = (id?: string) => !id || book.routes.some((x) => x.id === id);
  const scene = (id?: string) => { try { if (id) sceneOf(book, id); return true; } catch { return false; } };
  const heroes = Object.entries(p.party);
  if (!heroes.length || !heroes.every(([h, x]) => isHeroId(h) && x.level > 0 && Array.isArray(x.upgrades) && x.equipment && Array.isArray(x.inventory)
    && [...x.inventory, ...Object.values(x.equipment)].every((i) => !i || i in ITEMS))) return false;
  if (!PHASES.includes(p.phase) || (['mission', 'travel', 'epilogue'].includes(p.phase) && !p.target)) return false;
  if (!p.scene && !['map', 'camp', 'shop'].includes(p.phase)) return false;
  return scene(p.scene) && place(p.target) && route(p.route) && [...Object.keys(p.results), ...p.known].every(place) && p.walked.every(route)
    && p.met.every((c) => c in book.characters) && p.stops.every((s) => !('scene' in s) || scene(s.scene))
    && p.journal.every((j) => ('scene' in j ? scene(j.scene) : 'place' in j ? place(j.place) : j.kind === 'travel' ? route(j.route) : j.kind === 'meet' ? j.who in book.characters : true));
}
const PHASES: BookPhase[] = ['prologue', 'map', 'event', 'travel', 'mission', 'epilogue', 'camp', 'night', 'shop', 'end'];

/** Scenes that were told twice, with and without a flag, before lines had conditions of their own. */
const JOINED: Record<string, string> = { c1_gate_father_lot_known: 'c1_gate_father', c1_gate_formal_lot_known: 'c1_gate_formal', c1_won_seal_went_tower: 'c1_won_seal', c1_anselmo_rope_cut: 'c1_anselmo' };

/** Reads a saved book of any version. Null when it is not a save of this book, or it cannot be read any more. */
export function restoreBook(written: CampaignBook, raw: unknown): BookProgress | null {
  const saved = raw as Partial<BookProgress> | null;
  if (!saved || typeof saved !== 'object' || saved.bookId !== written.id || !saved.results) return null;
  const joined = <T extends { scene?: string }>(x: T): T => (x?.scene && JOINED[x.scene] ? { ...x, scene: JOINED[x.scene] } : x);
  const old = joined({ ...saved, results: saved.results });
  if (Array.isArray(old.journal)) old.journal = old.journal.map((j) => joined(j as { scene?: string }) as JournalEntry);
  const book = old.v === 2 && old.party ? castBook(written, Object.keys(old.party)) : written;
  if (old.v === 2) {
    if (!readable(book, old as BookProgress)) return null;
    const p = old as BookProgress;
    // before Hito 05 experience was one common pool: every hero gets it, and the Hollow starts at what it would have earned
    p.xp ??= { ...Object.fromEntries(Object.keys(p.party).map((h) => [h, p.purse.xp])), hollow: Object.keys(p.results).length };
    p.purse.xp = 0;
    // before the specializations: each hero passes to its new one, and cards it no longer has come back as XP
    for (const [id, h] of Object.entries(p.party)) p.xp[id] = (p.xp[id] ?? 0) + respecialize(id, h);
    // books saved while missions still let their own pieces out
    for (const h of Object.values(p.party)) h.inventory = h.inventory.filter((i) => !MISSION_ONLY.includes(i));
    p.pending = [];
    if (!p.ledger) {
      // before the catalogue: its cards join the deck of the act in play, and what the party already owns stays as it is
      p.ledger = [];
      const news = new Set(ROWS.map((r) => r.id));
      if (p.market && !p.market.closing) p.market.deck = shuffled(p, [...p.market.deck, ...marketDeck(p.market.act).filter((i) => news.has(i))]);
    }
    if (p.phase === 'shop' && !p.market) openStall(book, p);
    return p;
  }
  // v1 (before the illustrated book): keeps who won each mission and where the party was
  let p = startBook(book, old.rngState ?? 1);
  if ((old.phase as string) === 'prologue') return p;
  p.results = Object.fromEntries(Object.entries(old.results).filter(([id]) => book.places.some((x) => x.id === id)));
  for (const [place, by] of Object.entries(p.results)) p.journal.push({ kind: 'mission', place, by });
  // chapters already behind the party are not announced again, except the one it is in
  while (due(book, p, 'map'));
  p.scene = undefined;
  p.phase = 'map';
  if ((old.phase === 'travel' || old.phase === 'mission') && old.target && destinations(book, p).some((x) => x.id === old.target)) {
    p = bookStep(book, p, { type: 'go', to: old.target });
    while (old.phase === 'mission' && p.phase === 'travel') turn(book, p);
  } else if (old.phase === 'camp' || old.phase === 'shop') p.phase = old.phase;
  else if (old.phase === 'end') {
    p.phase = 'end';
    const last = book.places.find((x) => x.finale && x.id in p.results);
    tell(book, p, book.ending[last ? p.results[last.id] : 'hollow']);
  }
  return p;
}
