/**
 * What a chapter of a campaign changes on a board it shares with another story (docs/narrative/bestiary/propuesta-nombres-por-mision.md):
 * who its monsters are and the lines that name them. Keys are `book/place`. The dungeon played on its own keeps the map's own texts.
 */
import type { GameState } from '../types';
import type { MapDef } from '../map';

export interface ChapterDef {
  /** By kind of figure, reinforcements too, over the map's own (MapDef.names); the same in every language. */
  names: Record<string, string>;
  /** Who plays a monster's part here, by kind: another sheet, with its own figure, portrait and attacks. `names` goes by the newcomer. */
  cast?: Record<string, string>;
  /** Told instead of the map's: 'objective:<map>/<id>' or 'intro:<map>'. */
  texts?: Record<string, { es: string; en: string }>;
}

/** Inside these two books a rank-and-file figure always goes by the same name. */
const TROOPS = {
  hollow_guard: 'Reanimate', grave_archer: 'Skeleton Archer', ashen_cultist: 'Flesh Moulder', crypt_brute: 'Ettin', ash_hound: 'Hellhound',
  ember_crow: 'Raven Flock', living_slag: 'Elemental', drowned: 'Zombie', veil_spider: 'Cave Spider',
};
const defeat = (objective: string, who: string) => ({ [`objective:${objective}`]: { es: `Derrota a ${who}`, en: `Defeat ${who}` } });

export const CHAPTERS: Record<string, ChapterDef> = {
  'vigilia/paso': { names: TROOPS },
  'vigilia/memoria': { names: { ...TROOPS, brannoc: "Ardus Ix'Erebus" }, texts: defeat('drowned_forges/boss', "Ardus Ix'Erebus") },
  // not yet a Farrow: she marries Merick after this memory
  'vigilia/cathori': { names: { ...TROOPS, eliza: 'Lady Eliza' }, cast: { ilvar: 'eliza' }, texts: {
    'objective:relic_vault/ember': { es: 'Saca el testamento por una salida', en: 'Carry the will out through an exit' },
    'intro:relic_vault': { es: 'El testamento espera en el centro de la bóveda. Una puerta se abre sin que nadie la fuerce. Lady Eliza tiene su propia llave.',
      en: 'The will waits in the middle of the vault. A door opens and nobody has forced it. Lady Eliza has a key of her own.' },
  } },
  'vigilia/tamilir': { names: { ...TROOPS, ilvar: 'Uzrakhal' } },
  'vigilia/caliz': { names: { ...TROOPS, varkhul: 'Kyndrithul' }, texts: defeat('crypt_of_ashes/boss', 'Kyndrithul') },
  'sangre/rellegar': { names: TROOPS },
  'sangre/restos': { names: TROOPS }, // the board itself names the Farrows: Eliza is not on it at the start
  'sangre/kethiri': { names: TROOPS },
  'sangre/liturgia': { names: TROOPS },
  'sangre/torre': { names: { ...TROOPS, seradyn: 'Zarihell' }, texts: defeat('hollow_sanctum/boss', 'Zarihell') },
  'sangre/faro': { names: TROOPS },
  'sangre/abadia': { names: TROOPS },
};

/** The name this game gives a kind of monster, if any: its chapter's, or else its map's. */
export const nameFor = (s: Pick<GameState, 'chapter'>, map: Pick<MapDef, 'names'>, defId: string): string | undefined =>
  CHAPTERS[s.chapter ?? '']?.names[defId] ?? map.names?.[defId];

/** The kind that plays this part of the board in this game. */
export const castFor = (s: Pick<GameState, 'chapter'>, defId: string): string => CHAPTERS[s.chapter ?? '']?.cast?.[defId] ?? defId;

/** Parts that had a borrowed sheet before their own, by map: only for games saved back then. */
export const FORMER_CAST: Record<string, Record<string, string>> = { wreckage: { morvane: 'lady_eliza' } };
