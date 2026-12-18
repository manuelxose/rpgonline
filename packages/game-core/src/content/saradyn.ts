import type { MapDef } from '../map';

// Raven Pass's hanging water and old camp, compressed to tactical scale.
// The north/south necks of the camp lead to separate beacons. The ford loops back down to the crypt.
const camp = [
  '#################',
  '#..O..#####.....#',
  '#.,...#####..R..#',
  '#.....#####.....#',
  '#..~..#####..,..#',
  '###.#########G###',
  '##...######....O#',
  '##.~~######..,..#',
  '##..~######~...~#',
  '###.#########.###',
  '###D#########D###',
  '#.....#####.....#',
  '#..F..#####..~..#',
  '#...............#',
  '#.,...=====...B.#',
  '#################',
];

const ford = [
  '#################',
  '######~~~~~###.O#',
  '#.O...~..~....~~#',
  '#.~............~#',
  '##.######..######',
  '##.#####~..~#####',
  '##.#####~..~#####',
  '#...#####ss######',
  '#~~~#####.#######',
  '##.######G#######',
  '##D####.....#####',
  '#...###..R..#####',
  '#...###.....#####',
  '#...###..,..#####',
  '#...#############',
  '#################',
];

export const RELLEGAR: MapDef = {
  id: 'rellegar_rest', name: 'El reposo de Rellegar', rows: camp,
  intro: 'El fuego del campamento aún humea. Dos senderos bordean las charcas.',
  startArea: 'camp', keyArea: 'bank', bossArea: 'lair',
  areas: [
    { id: 'camp', name: 'Camino de la caravana', rect: { x0: 1, y0: 11, x1: 15, y1: 14 } },
    { id: 'bank', name: 'La pradera', rect: { x0: 1, y0: 1, x1: 6, y1: 9 } },
    { id: 'pools', name: 'Las charcas', rect: { x0: 10, y0: 6, x1: 15, y1: 9 } },
    { id: 'lair', name: 'El recinto en ruinas', rect: { x0: 11, y0: 1, x1: 15, y1: 4 } },
  ],
  heroSpawns: [{ x: 6, y: 13 }, { x: 7, y: 13 }, { x: 8, y: 13 }, { x: 9, y: 13 }],
  enemies: [
    { defId: 'ash_hound', x: 3, y: 7 }, { defId: 'grave_archer', x: 4, y: 2 },
    { defId: 'ashen_cultist', x: 14, y: 6 }, { defId: 'ash_hound', x: 13, y: 8 },
    { defId: 'morvane', x: 13, y: 2 }, { defId: 'ember_crow', x: 11, y: 3 },
  ],
  reinforcementSpawns: [{ x: 11, y: 1 }, { x: 15, y: 1 }],
  loot: {}, decor: [], clock: { rule: 'round', limit: 18 },
  objectives: [
    { id: 'explore', text: 'Explora la pradera occidental', total: 1 },
    { id: 'seals', text: 'Enciende las dos señales', total: 2 },
    { id: 'boss', text: 'Derrota a Morvane', total: 1 },
  ],
};

export const SARADYN: MapDef = {
  ...RELLEGAR, id: 'saradyn_isle', name: 'El acólito de Saradyn', rows: ford,
  intro: 'El agua se pierde en la niebla. Al otro lado del vado hay escalones tallados en la roca.',
  areas: [
    { id: 'camp', name: 'El embarcadero', rect: { x0: 1, y0: 11, x1: 3, y1: 14 } },
    { id: 'bank', name: 'El remanso', rect: { x0: 1, y0: 1, x1: 15, y1: 8 } },
    { id: 'lair', name: 'La cripta del agua', rect: { x0: 7, y0: 10, x1: 11, y1: 13 } },
  ],
  heroSpawns: [{ x: 1, y: 11 }, { x: 2, y: 11 }, { x: 3, y: 11 }, { x: 2, y: 12 }],
  enemies: [
    { defId: 'hollow_guard', x: 2, y: 7 }, { defId: 'grave_archer', x: 4, y: 3 },
    { defId: 'ashen_cultist', x: 12, y: 2 }, { defId: 'ilvar', x: 9, y: 11 },
    { defId: 'hollow_guard', x: 7, y: 12 },
  ],
  reinforcementSpawns: [{ x: 7, y: 13 }, { x: 11, y: 13 }],
  objectives: [
    { id: 'explore', text: 'Cruza el vado', total: 1 },
    { id: 'seals', text: 'Recupera los dos sellos de la plegaria', total: 2 },
    { id: 'boss', text: 'Detén a Ilvar', total: 1 },
  ],
};
