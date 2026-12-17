/**
 * The campaign book: a map of places joined by routes, and the pages the party walks through.
 * Pure data + pure steps; the web book only renders a BookProgress and calls these functions.
 * Structure follows REGLAMENTO §20 and MISIONES §4 (intro, Act I, interlude, Act II, finale, with branches).
 */

/** Who won a mission. */
export type Victor = 'heroes' | 'hollow';
export type TravelIcon = 'road' | 'mountain' | 'water' | 'forest';
export type PlaceKind = 'town' | 'mission' | 'landmark';

/**
 * A condition for a place to open: at least `min` (default: all) of the missions in `of` resolved,
 * won by `by` when given. Covers "after all of", "after any of", branches and act tallies. All of a place's must hold.
 */
export interface Requirement { of: string[]; min?: number; by?: Victor }

export interface Scene {
  title: string;
  /** Narration, one paragraph per entry. */
  text: string[];
}

export interface Place {
  id: string;
  kind: PlaceKind;
  name: string;
  /** Position on the map page, in a 1000×1220 (portrait) frame. */
  x: number;
  y: number;
  act?: 0 | 1 | 2 | 3;
  /** Playable dungeon, when it already exists. */
  mapId?: string;
  requires?: Requirement[];
  /** Read on arrival. */
  scene: Scene;
  /** Ends the campaign once resolved. */
  finale?: boolean;
}

/** One page met on the road, in order: a travel incident (drawn by its icon) or a fixed scene (a milestone). */
export type Stop = { icon: TravelIcon } | { scene: Scene };

/** All routes leave the hub town. */
export interface Route {
  to: string;
  stops: Stop[];
}

/** A travel event card: one effect per icon, and some icons have none (REGLAMENTO §20.4.7). */
export interface Incident {
  id: string;
  title: string;
  effects: Partial<Record<TravelIcon, string>>;
}

export interface CampaignBook {
  id: string;
  title: string;
  hub: string;
  prologue: Scene;
  places: Place[];
  routes: Route[];
  incidents: Incident[];
}

export type BookPhase = 'prologue' | 'map' | 'travel' | 'mission' | 'camp' | 'shop' | 'end';

export interface BookProgress {
  bookId: string;
  phase: BookPhase;
  /** Mission being travelled to or played. */
  target?: string;
  /** Index of the stop being read on the route to `target`. */
  stop: number;
  results: Record<string, Victor>;
  /** Incident drawn at each stop of the current route (ids, aligned with the route's stops; '' for scenes). */
  drawn: string[];
  rngState: number;
}

// ------------------------------------------------------------------ rules

export const startBook = (book: CampaignBook, seed: number): BookProgress =>
  ({ bookId: book.id, phase: 'prologue', stop: 0, results: {}, drawn: [], rngState: seed | 0 });

export function placeOf(book: CampaignBook, id: string): Place {
  const p = book.places.find((x) => x.id === id);
  if (!p) throw new Error(`Lugar desconocido: ${id}`);
  return p;
}
export const routeTo = (book: CampaignBook, id: string): Route => book.routes.find((r) => r.to === id) ?? { to: id, stops: [] };

const holds = (r: Requirement, results: Record<string, Victor>): boolean =>
  r.of.filter((m) => m in results && (!r.by || results[m] === r.by)).length >= (r.min ?? r.of.length);

/** Missions the party may set out for now. */
export const destinations = (book: CampaignBook, p: BookProgress): Place[] =>
  book.places.filter((x) => x.kind === 'mission' && !(x.id in p.results) && (x.requires ?? []).every((r) => holds(r, p.results)));

/** Deterministic draw (same LCG idea as the game rng, kept local so progress stays plain JSON). */
function draw(p: BookProgress, n: number): number {
  p.rngState = (Math.imul(p.rngState, 1664525) + 1013904223) | 0;
  return (p.rngState >>> 0) % n;
}

export type BookAction =
  | { type: 'next' } // turn the page: prologue → map, travel stop → next stop/mission, camp → shop → map
  | { type: 'go'; to: string } // choose a destination on the map
  | { type: 'resolve'; by: Victor }; // a mission ended

export function bookStep(book: CampaignBook, prev: BookProgress, a: BookAction): BookProgress {
  const p: BookProgress = structuredClone(prev);
  const fail = (why: string): never => { throw new Error(why); };
  switch (a.type) {
    case 'go': {
      if (p.phase !== 'map') fail('Solo se elige destino sobre el mapa.');
      if (!destinations(book, p).some((x) => x.id === a.to)) fail('Ese camino aún no está abierto.');
      const stops = routeTo(book, a.to).stops;
      p.target = a.to;
      p.stop = 0;
      p.drawn = stops.map((s) => ('icon' in s && book.incidents.length ? book.incidents[draw(p, book.incidents.length)].id : ''));
      p.phase = stops.length ? 'travel' : 'mission';
      return p;
    }
    case 'resolve': {
      if (p.phase !== 'mission' || !p.target) fail('No hay misión en curso.');
      p.results[p.target!] = a.by;
      p.phase = placeOf(book, p.target!).finale ? 'end' : 'camp';
      return p;
    }
    case 'next': {
      if (p.phase === 'prologue') p.phase = 'map';
      else if (p.phase === 'travel') {
        if (++p.stop >= routeTo(book, p.target!).stops.length) p.phase = 'mission';
      } else if (p.phase === 'camp') p.phase = 'shop';
      else if (p.phase === 'shop') { p.phase = 'map'; p.target = undefined; p.stop = 0; p.drawn = []; }
      else fail('Esta página no se pasa sola.');
      return p;
    }
  }
}
