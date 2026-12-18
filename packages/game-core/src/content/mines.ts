import type { MapDef } from '../map';

// LAS MINAS DEL LINGOTE — Act II mission II-1a, two sections. Same legend as crypt.ts plus `Z` (exit) and `=` (walkway).
// Section 1: one of the three `*` chests hides the Vein Map; Tavia walks with the party and reads the veins; the galleries
// cave in behind the heroes. The search tokens are chests that are always there.

export const MINES_GALLERIES_MAP: MapDef = {
  id: 'ingot_galleries',
  name: 'Las Galerías',
  rows: [
    '######################',
    '#....#.....=====...C.#',
    '#....#.###.#####.###.#',
    '#....=.#C#.....#.#C#.#',
    '###.##.#.#####.#.#.#.#',
    '#.......#....#.....#.#',
    '#.##.##.#.#..###.###.#',
    '#.#C..#...#..C...#...#',
    '#.#####.#######.##.#.#',
    '#.......#.....#....#.#',
    '#.###.###.###.###.##.#',
    '#..C.......C....#...Z#',
    '######################',
  ],
  areas: [{ id: 'galleries', name: 'Las Galerías', rect: { x0: 1, y0: 1, x1: 20, y1: 11 } }],
  startArea: 'galleries', keyArea: 'galleries', bossArea: 'galleries',
  intro: 'Las galerías crujen sobre vuestras cabezas. Tavia jura que el Plano de vetas sigue aquí abajo, en uno de los arcones de los capataces.',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
  enemies: [
    { defId: 'living_slag', x: 12, y: 5 },
    { defId: 'living_slag', x: 16, y: 5 },
    { defId: 'chain_jailer', x: 3, y: 9 },
    { defId: 'chain_jailer', x: 4, y: 9 },
    { defId: 'chain_jailer', x: 5, y: 9 },
  ],
  reinforcementSpawns: [],
  loot: {
    '19,1': ['healing_potion'],
    '8,3': ['antidote'],
    '18,3': ['greater_potion'],
    '3,7': ['healing_potion'],
    '13,7': ['healing_potion'],
    '3,11': [],
    '11,11': ['antidote'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'plan', text: 'Encuentra el Plano de vetas y sácalo por la salida', total: 1 }],
  clock: { rule: 'round', limit: 10 },
  mission: {
    plan: { chests: [{ x: 8, y: 3 }, { x: 13, y: 7 }, { x: 3, y: 11 }] },
    guide: { defId: 'tavia', x: 2, y: 3 },
    next: { mapId: 'mother_vein' },
  },
};

/** Section 2: three powder charges for three runes; once all are set, three rounds to be out of the cavern, north of the door. */
export const MINES_VEIN_MAP: MapDef = {
  id: 'mother_vein',
  name: 'La Veta Madre',
  rows: [
    '####################',
    '#Z.........#.......#',
    '#..........D...P...#',
    '#......,,..#..R....#',
    '###D########.......#',
    '#......P.....,,....#',
    '#..R...........C...#',
    '#......,,...P......#',
    '#.C..........R.....#',
    '#..........,,......#',
    '#....P.........C...#',
    '#.........C........#',
    '####################',
  ],
  areas: [
    { id: 'landing', name: 'El Rellano', rect: { x0: 1, y0: 1, x1: 10, y1: 3 } },
    { id: 'vein', name: 'La Veta Madre', rect: { x0: 1, y0: 5, x1: 18, y1: 11 } },
    { id: 'gallery', name: 'La Galería Alta', rect: { x0: 12, y0: 1, x1: 18, y1: 4 } },
  ],
  startArea: 'landing', keyArea: 'vein', bossArea: 'vein',
  intro: 'La veta madre brilla bajo el agua estancada. Tres cargas de pólvora la harán saltar, con lo que todavía camina allí abajo.',
  heroSpawns: [{ x: 1, y: 2 }, { x: 2, y: 2 }, { x: 1, y: 3 }, { x: 2, y: 3 }],
  enemies: [
    { defId: 'drowned', x: 6, y: 8 },
    { defId: 'drowned', x: 7, y: 8 },
    { defId: 'living_slag', x: 16, y: 8 },
    { defId: 'living_slag', x: 16, y: 10 },
  ],
  reinforcementSpawns: [{ x: 16, y: 5 }, { x: 2, y: 11 }, { x: 16, y: 11 }],
  loot: {
    '15,6': ['healing_potion'],
    '2,8': ['antidote'],
    '15,10': ['greater_potion'],
    '10,11': ['healing_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'charges', text: 'Coloca las tres cargas y sal de la caverna antes de la explosión', total: 3 }],
  clock: { rule: 'round', limit: 12 },
  mission: {
    charges: {
      loose: [{ x: 4, y: 1 }, { x: 6, y: 1 }, { x: 8, y: 1 }],
      far: [{ x: 17, y: 10 }, { x: 18, y: 10 }, { x: 18, y: 11 }],
      sockets: [{ x: 14, y: 3 }, { x: 3, y: 6 }, { x: 13, y: 8 }],
      rounds: 3,
      safe: { x0: 1, y0: 1, x1: 10, y1: 3 },
    },
    // the rest of the Drowned rise from the water at the `r` points, one per Hollow turn, up to the group's size
    reinforce: 'drowned',
  },
};
