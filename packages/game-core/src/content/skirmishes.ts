import type { MapDef } from '../map';
import { RAVEN_PASS_MAP } from './raven-pass';

// The four skirmishes of Chapter I (docs/narrative/volumes/volume-01/chapter-01/encounters/encounters.md), fought from a page of
// the book (Place.kind 'skirmish'). Same legend as crypt.ts plus `Z` (exit) and `=` (the cart's road). They hold no loot: the
// sheets' search tokens are left out.

/** `defId` at every one of these cells. */
const all = (defId: string, cells: [number, number][]) => cells.map(([x, y]) => ({ defId, x, y }));
const at = (cells: [number, number][]) => cells.map(([x, y]) => ({ x, y }));

/** The pine slope down to the gate at nightfall. Everyone standing at the gate within 6 rounds; the hounds need not die. */
const SLOPE = [
  '&&Y&&&Y&&&&Y&&&Y&&&Y&&&&',
  '&......Y...oY....Y.....&',
  'Y....o....Y......o.....&',
  '&..Y.........Y....Y..Y.&',
  '&....Y.............o...Y',
  '&.o...........Y........&',
  '&&&&..Y........o..Y..&&&',
  '&....o.................&',
  'Y.Y.....Y...o....Y.....&',
  '&..........Y.......==ZZ&',
  '&......o........Y..==ZZ&',
  '&&&Y&&&&Y&&&&Y&&&&&&&&&&',
];
export const GATE_SLOPE_MAP: MapDef = {
  id: 'c1_e1', name: 'La Cuesta de la Puerta', rows: SLOPE,
  // down towards the gate, one easy step at a time
  elevation: SLOPE.map((r) => [...r].map((_, x) => (x < 7 ? 3 : x < 13 ? 2 : x < 19 ? 1 : 0)).join('')),
  ground: SLOPE.map((r) => 'a'.repeat(r.length)), // AUTO_GROUND
  environment: {
    ...RAVEN_PASS_MAP.environment!, timeOfDay: 20, backdrop: undefined, // the painting is lit for the afternoon
    sun: { azimuth: 250, elevation: 12, intensity: 1.9, color: '#e8b08a' }, ambient: { sky: '#6f7fa8', ground: '#3a3432', intensity: 0.95 },
    sky: { zenith: '#2d3c66', horizon: '#c99a86' }, fog: { color: '#8f8a94', density: 0.012 }, heightFog: { color: '#9a98a4', height: 0, density: 0.3, falloff: 1.8 }, particles: ['mist'],
  },
  areas: [{ id: 'slope', name: 'La Cuesta de la Puerta', rect: { x0: 1, y0: 1, x1: 22, y1: 10 } }],
  startArea: 'slope', keyArea: 'slope', bossArea: 'slope',
  intro: 'La puerta se cierra al anochecer. Entre ella y vosotros, los perros también vuelven a casa.',
  heroSpawns: at([[1, 1], [2, 1], [1, 2], [2, 2]]),
  enemies: all('ash_hound', [[11, 4], [9, 5], [10, 7], [14, 7], [21, 8]]),
  reinforcementSpawns: at([[21, 1], [1, 10]]),
  loot: {}, decor: [],
  objectives: [{ id: 'gate', text: 'Llegad todos a la puerta antes de que baje', total: 1 }],
  clock: { rule: 'round', limit: 6 },
  mission: { summit: true, relays: { defId: 'ash_hound', rounds: [3] } },
};

/** The square until dawn. The hounds come in by the side streets; the party's choice shuts those of one side. */
export const HOUNDS_MAP: MapDef = {
  id: 'c1_e2', name: 'Los perros vuelven',
  rows: [
    '####################',
    '#..................#',
    '#..................#',
    '#..###..,....###...#',
    '#..###.......###...#',
    '#.......~~~........#', // the fountain
    '#.......~T~........#',
    '#..................#',
    '#..................#',
    '#..................#',
    '#..###.......###...#',
    '#..###..,....###...#',
    '#........,.........#',
    '####################',
  ],
  areas: [{ id: 'square', name: 'La Plaza del Fuero', rect: { x0: 1, y0: 1, x1: 18, y1: 12 } }],
  startArea: 'square', keyArea: 'square', bossArea: 'square',
  intro: 'Quedan unas horas hasta el alba y los perros quieren entrar. Tiso no se mueve de la plaza.',
  heroSpawns: at([[7, 8], [11, 8], [12, 7], [7, 9]]),
  // already scratching at the doors when it starts
  enemies: all('ash_hound', [[1, 7], [1, 8], [18, 7]]),
  reinforcementSpawns: at([[1, 1], [18, 1], [1, 12], [18, 12], [1, 2], [18, 2], [1, 11], [18, 11]]), // two abreast from each street
  loot: {},
  decor: [
    { kind: 'wall_torch', x: 5, y: 5, face: 'S' }, { kind: 'wall_torch', x: 14, y: 5, face: 'S' }, { kind: 'wall_torch', x: 4, y: 9, face: 'N' }, { kind: 'wall_torch', x: 14, y: 9, face: 'N' },
  ],
  objectives: [{ id: 'dawn', text: 'Que Tiso siga en pie al amanecer', total: 1 }],
  clock: { rule: 'round', limit: 7 },
  mission: { ward: { defId: 'tiso', x: 9, y: 8, hunted: true }, survive: true, waves: ['ash_hound'] },
};

/** The flooding gallery: three of the four miners out within 10 rounds. */
export const GALLERY_MAP: MapDef = {
  id: 'c1_e3', name: 'La galería del Siete',
  rows: [
    '######################',
    '#ZZ....#....~~..#....#',
    '#ZZ....D....~~..D....#',
    '#......#....==..#..,.#',
    '#......####.~~.##....#',
    '####D####.....,###...#',
    '#......#.........D...#',
    '#.,....D.....~~~.#####',
    '#......#..,..~~~.....#',
    '###.####.....===.....#',
    '#....,.#.....~~~.....#',
    '#......D.....~~~.....#',
    '#......#..,..........#',
    '######################',
  ],
  areas: [{ id: 'gallery', name: 'La Galería del Siete', rect: { x0: 1, y0: 1, x1: 20, y1: 12 } }],
  startArea: 'gallery', keyArea: 'gallery', bossArea: 'gallery',
  intro: 'El agua sube a golpes. Más adentro, cuatro personas cuentan en voz alta.',
  heroSpawns: at([[4, 1], [4, 2], [4, 3], [4, 4]]),
  enemies: all('drowned', [[18, 5], [10, 6], [10, 10]]),
  reinforcementSpawns: at([[20, 11], [5, 12]]),
  loot: {},
  decor: [
    { kind: 'wall_torch', x: 3, y: 1, face: 'S' }, { kind: 'wall_torch', x: 10, y: 1, face: 'S' }, { kind: 'wall_torch', x: 19, y: 8, face: 'S' }, { kind: 'wall_torch', x: 5, y: 6, face: 'S' },
  ],
  features: { water: 'gallery', mist: 'gallery' },
  objectives: [{ id: 'rescue', text: 'Saca a tres mineros antes que el agua', total: 3 }],
  clock: { rule: 'round', limit: 10 },
  mission: { prisoners: { defId: 'miner', cells: at([[20, 1], [18, 9], [2, 11], [17, 12]]), needed: 3 }, relays: { defId: 'drowned', rounds: [5, 8] } },
};

/** Garrán's cart, nine cells short of the High Street, with the old guard going from door to door. */
export const STREETS_MAP: MapDef = {
  id: 'c1_e4', name: 'Las tres calles',
  rows: [
    '########################',
    '#...#...#..#...#...#...#',
    '#...#...#..#...#...#...#',
    '#...##.##..##.##...##.##',
    '#..,............,.....,#',
    '#====================ZZ#',
    '#.....,.............,..#',
    '##.##..##.##...##.##...#',
    '#...#..#...#...#...#...#',
    '#...#..#...#...#...#...#',
    '########################',
  ],
  areas: [{ id: 'streets', name: 'Las tres calles', rect: { x0: 1, y0: 1, x1: 22, y1: 9 } }],
  startArea: 'streets', keyArea: 'streets', bossArea: 'streets',
  intro: 'El carro va a paso de mula. La guardia vieja llama a las puertas, una por una.',
  heroSpawns: at([[10, 4], [11, 4], [10, 6], [11, 6]]),
  enemies: all('hollow_guard', [[21, 1], [2, 9], [21, 8], [16, 6], [17, 4]]),
  reinforcementSpawns: at([[21, 2], [2, 8], [21, 9]]),
  loot: {},
  decor: [
    { kind: 'wall_torch', x: 9, y: 4, face: 'S' }, { kind: 'wall_torch', x: 15, y: 4, face: 'S' }, { kind: 'wall_torch', x: 7, y: 6, face: 'N' }, { kind: 'wall_torch', x: 15, y: 6, face: 'N' },
  ],
  features: { mist: 'streets' },
  objectives: [{ id: 'escort', text: 'Lleva el carro hasta la calle Mayor', total: 9 }],
  clock: { rule: 'round', limit: 13 },
  mission: { escort: { defId: 'brasal_cart', x: 12, y: 5 }, relays: { defId: 'hollow_guard', rounds: [3, 5, 7, 9, 11] } },
};
