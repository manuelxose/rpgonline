import type { MapDef } from '../map';

// LA TORRE DEL VIGÍA — Act II mission II-3a (if the heroes won I-3), two sections. Same legend as crypt.ts; `_` is a pit.
// Section 1: the outer stair, open to the wind: at the start of each round a hero beside a pit may be blown into it.
// Everyone standing must reach the top (the exits) within 9 rounds, or each hero loses the first turn of the next section.

export const WATCHTOWER_STAIR_MAP: MapDef = {
  id: 'outer_stair',
  name: 'La Escalera Exterior',
  rows: [
    '################',
    '#____ZZZZ______#',
    '#_.....,,.....,#',
    '#_..P......P.._#',
    '#_.C.........._#',
    '#__....__....._#',
    '#_..,.....,..._#',
    '#_......C....__#',
    '#__..P.....P.._#',
    '#_............C#',
    '#_.....__....._#',
    '#_..C......,.._#',
    '#__..........__#',
    '#_............_#',
    '################',
  ],
  // two flights: the crows of the upper one wake when a hero climbs to it
  areas: [
    { id: 'stair', name: 'La Escalera Exterior', rect: { x0: 1, y0: 7, x1: 14, y1: 13 } },
    { id: 'landing', name: 'El Rellano Alto', rect: { x0: 1, y0: 1, x1: 14, y1: 6 } },
  ],
  startArea: 'stair', keyArea: 'landing', bossArea: 'landing',
  intro: 'La escalera rodea la torre por fuera, sin baranda. El viento de la cresta empuja hacia el vacío, y arriba alguien mantiene encendida la linterna.',
  heroSpawns: [{ x: 6, y: 12 }, { x: 7, y: 12 }, { x: 8, y: 12 }, { x: 9, y: 12 }],
  enemies: [
    { defId: 'ember_crow', x: 11, y: 4 },
    { defId: 'ember_crow', x: 12, y: 4 },
    { defId: 'ember_crow', x: 10, y: 4 },
    { defId: 'ember_crow', x: 12, y: 3 },
    { defId: 'ember_crow', x: 10, y: 3 },
    { defId: 'ash_hound', x: 6, y: 9 },
    { defId: 'ash_hound', x: 5, y: 9 },
    { defId: 'ash_hound', x: 7, y: 9 },
    { defId: 'ash_hound', x: 5, y: 10 },
    { defId: 'ash_hound', x: 6, y: 10 },
  ],
  reinforcementSpawns: [],
  loot: {
    '3,4': ['pool:chest_act2'],
    '8,7': ['antidote'],
    '14,9': ['healing_potion'],
    '4,11': ['greater_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'summit', text: 'Subid todos a lo alto de la escalera', total: 1 }],
  clock: { rule: 'round', limit: 9 },
  mission: { wind: true, summit: true, next: { mapId: 'great_lantern', carry: { hollow: { lostTurn: true } } } },
};

/** Section 2: hold the lantern room until dawn. Ennis tends the great lantern; each skin of oil brought to her hastens the dawn. */
export const WATCHTOWER_LANTERN_MAP: MapDef = {
  id: 'great_lantern',
  name: 'La Linterna',
  rows: [
    '##################',
    '#................#',
    '#..P..........P..#',
    '#.......RR.......#',
    '#......RRRR......#',
    '#.......RR.......#',
    '#..C..........C..#',
    '#....P......P....#',
    '#.C............C.#',
    '#................#',
    '#................#',
    '##################',
  ],
  areas: [{ id: 'lantern', name: 'La Linterna', rect: { x0: 1, y0: 1, x1: 16, y1: 10 } }],
  startArea: 'lantern', keyArea: 'lantern', bossArea: 'lantern',
  intro: 'Ennis no ha dejado que la linterna se apague en toda la noche. Ahora la noche entera sube por la escalera a por ella.',
  heroSpawns: [{ x: 8, y: 8 }, { x: 9, y: 8 }, { x: 8, y: 9 }, { x: 9, y: 9 }],
  enemies: [],
  reinforcementSpawns: [{ x: 1, y: 1 }, { x: 16, y: 1 }, { x: 1, y: 10 }, { x: 16, y: 10 }],
  loot: {
    '3,6': ['healing_potion'],
    '14,6': ['antidote'],
    '2,8': ['pool:chest_hollow'],
    '15,8': ['greater_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'dawn', text: 'Resistid junto a Ennis hasta el alba', total: 1 }],
  clock: { rule: 'round', limit: 8 },
  // the fixed group (Ember Crows) and two free ones (Bosque, Ceniza): Ash Hounds and Hollow Guards
  mission: {
    ward: { defId: 'ennis', x: 8, y: 4 }, survive: true,
    oil: { cells: [{ x: 8, y: 1 }, { x: 2, y: 4 }, { x: 15, y: 4 }], lantern: { x: 9, y: 4 } },
    waves: ['ember_crow', 'ash_hound', 'hollow_guard'],
  },
};
