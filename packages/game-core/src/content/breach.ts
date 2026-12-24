import type { MapDef } from '../map';

// LA BRECHA DE BRASAL — Interlude B (MISIONES INT-B), one section. Same legend as crypt.ts plus `Z` (the city gate).
// The three fissures sit on the sheet's `r` cells (drawn as runes here) and bring their monsters in there; each group starts by its fissure.
// Each group starts with one figure; the rest come out of its fissure, one per Hollow turn, up to the group's size.
// The east room is drawn one column off in the sheet; it mirrors the west room here.
// The sheet's two `l` by the gate are not used (it gives one group per fissure); its search tokens are chests.

export const BREACH_MAP: MapDef = {
  id: 'brasal_breach',
  name: 'La Brecha de Brasal',
  rows: [
    '######################',
    '#..RR.....RRR.....RR.#',
    '#..RR......R......RR.#',
    '#.,...P........P...,.#',
    '#....................#',
    '###D####......####D###',
    '#..C#............#.C.#',
    '#...D....P....P..D...#',
    '#####............#####',
    '#.C.................C#',
    '#..,,..P.......P..,,.#',
    '#........ZZZZ........#',
    '######################',
  ],
  areas: [{ id: 'breach', name: 'La Brecha de Brasal', rect: { x0: 1, y0: 1, x1: 20, y1: 11 } }],
  startArea: 'breach', keyArea: 'breach', bossArea: 'breach',
  intro: 'La tierra se abre al norte de Brasal. Tres fisuras escupen ceniza y garras, y todo lo que sale busca la puerta de la ciudad.',
  heroSpawns: [{ x: 9, y: 5 }, { x: 10, y: 5 }, { x: 11, y: 5 }, { x: 12, y: 5 }],
  enemies: [
    { defId: 'ilvar', x: 11, y: 3 },
    { defId: 'hollow_guard', x: 2, y: 1 },
    { defId: 'grave_archer', x: 9, y: 1 },
    { defId: 'ash_hound', x: 17, y: 1 },
  ],
  reinforcementSpawns: [],
  loot: {
    '3,6': ['healing_potion'],
    '19,6': ['antidote'],
    '2,9': ['pool:chest_act1'],
    '20,9': ['greater_potion'],
  },
  decor: [
    { kind: 'bones', x: 7, y: 1, face: 'S' },
    { kind: 'bones', x: 15, y: 2, face: 'S' },
  ],
  features: { mist: 'breach' },
  objectives: [{ id: 'fissures', text: 'Cierra las tres fisuras', total: 3 }],
  clock: { rule: 'round', limit: 10 },
  mission: {
    fissures: [
      { x: 4, y: 1, defId: 'hollow_guard' },
      { x: 12, y: 1, defId: 'grave_archer' },
      { x: 19, y: 1, defId: 'ash_hound' },
    ],
    breakout: 5,
  },
};
