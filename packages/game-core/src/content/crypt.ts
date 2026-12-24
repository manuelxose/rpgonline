import type { MapDef } from '../map';

/**
 * LA CRIPTA DE LAS CENIZAS — 24 x 18 cells.
 * Legend:
 *  # wall   . floor   ~ shallow water (cost 2)   = broken platform   R rune floor   s stairs
 *  P pillar (blocks LOS, cover)   S sarcophagus (cover, searchable)   T statue (blocks LOS)
 *  , rubble (cover)   F brazier (cover)   K throne (blocks LOS)
 *  D wooden door   G iron gate   C chest   X trapped chest   B barrel   H healing shrine
 *  O ritual seal   L lever (in wall)   ^ hidden trap
 */
export const CRYPT_MAP: MapDef = {
  id: 'crypt_of_ashes',
  name: 'La Cripta de las Cenizas',
  rows: [
    '########################',
    '#X.......#P....P#......#',
    '#.P....P.#.O..O.#......#',
    '#..S..S..#......#F....F#',
    '#..S..S..D..RR..#......#',
    '#........#.R..R.G......#',
    '#.P....P.#.R..R.#......#',
    '#..S..S.B#..RR..#......#',
    '#..S..S..#......#.,..,.#',
    '#...^....#P....P#F....F#',
    '#B.......#C.....#..RR..#',
    '###D########D####.R..R.#',
    '#T....T#..~~.~~.#.R..R.#',
    '#......#.~~==~~.#..RR..#',
    '#......D.~~==~,.LF....F#',
    '#......#.~,~~~~.#..KK..#',
    '#ssssss#H.~~C~..#......#',
    '########################',
  ],
  areas: [
    { id: 'entrance', name: 'La Entrada Olvidada', rect: { x0: 1, y0: 12, x1: 6, y1: 16 } },
    { id: 'hall', name: 'La Sala de Sepelios', rect: { x0: 1, y0: 1, x1: 8, y1: 10 } },
    { id: 'gallery', name: 'La Galería Inundada', rect: { x0: 8, y0: 12, x1: 15, y1: 16 } },
    { id: 'ritual', name: 'La Cámara Ritual', rect: { x0: 10, y0: 1, x1: 15, y1: 10 } },
    { id: 'throne', name: 'El Trono Ceniciento', rect: { x0: 17, y0: 1, x1: 22, y1: 16 } },
  ],
  startArea: 'entrance',
  heroSpawns: [
    { x: 2, y: 15 }, { x: 3, y: 15 }, { x: 4, y: 15 }, { x: 5, y: 15 },
  ],
  enemies: [
    { defId: 'hollow_guard', x: 5, y: 4 },
    { defId: 'hollow_guard', x: 7, y: 8 },
    { defId: 'grave_archer', x: 8, y: 1 },
    { defId: 'grave_archer', x: 11, y: 13 },
    { defId: 'grave_archer', x: 12, y: 14 },
    { defId: 'hollow_guard', x: 15, y: 12 },
    { defId: 'ashen_cultist', x: 12, y: 3 },
    { defId: 'crypt_brute', x: 13, y: 5 },
    { defId: 'ashen_cultist', x: 15, y: 7 },
    { defId: 'varkhul', x: 19, y: 12 },
    { defId: 'hollow_guard', x: 18, y: 6 },
    { defId: 'hollow_guard', x: 21, y: 6 },
  ],
  reinforcementSpawns: [
    { x: 18, y: 1 }, { x: 21, y: 1 }, { x: 17, y: 7 }, { x: 22, y: 7 },
  ],
  loot: {
    '1,1': ['arcane_ring', 'healing_potion'],
    '12,16': ['enchanted_bow', 'pool:chest_act1'],
    '10,10': ['sacred_amulet', 'pool:chest_crypt'],
    '3,3': ['iron_sword'],
    '6,7': ['reinforced_shield'],
  },
  decor: [
    { kind: 'wall_torch', x: 0, y: 13, face: 'E' },
    { kind: 'wall_torch', x: 7, y: 13, face: 'W' },
    { kind: 'wall_torch', x: 0, y: 5, face: 'E' },
    { kind: 'wall_torch', x: 5, y: 0, face: 'S' },
    { kind: 'wall_torch', x: 12, y: 0, face: 'S' },
    { kind: 'wall_torch', x: 11, y: 17, face: 'N' },
    { kind: 'wall_torch', x: 23, y: 4, face: 'W' },
    { kind: 'wall_torch', x: 23, y: 11, face: 'W' },
    { kind: 'bones', x: 2, y: 9, face: 'S' },
    { kind: 'bones', x: 7, y: 5, face: 'S' },
    { kind: 'bones', x: 18, y: 16, face: 'S' },
    { kind: 'candles', x: 10, y: 8, face: 'S' },
    { kind: 'candles', x: 15, y: 8, face: 'S' },
    { kind: 'candles', x: 17, y: 16, face: 'S' },
    { kind: 'candles', x: 22, y: 16, face: 'S' },
  ],
  keyArea: 'ritual',
  bossArea: 'throne',
  intro: 'Desciendes a la Cripta de las Cenizas. Las antorchas aún arden.',
  features: {
    water: 'gallery', mist: 'gallery', motes: 'ritual',
    runeCircles: [{ x: 13, y: 6, area: 'ritual' }, { x: 20, y: 12, area: 'throne' }],
  },
  clock: { rule: 'round', limit: 16 },
  objectives: [
    { id: 'explore', text: 'Encuentra la Cámara Ritual', total: 1 },
    { id: 'seals', text: 'Activa los dos sellos rituales', total: 2 },
    { id: 'boss', text: 'Derrota a Varkhul, Señor de las Cenizas', total: 1 },
  ],
};
