import type { MapDef } from '../map';
import { playableIslet } from './raven-islets';
import { RAVEN_PASS_MAP } from './raven-pass';

export const RELLEGAR: MapDef = {
  id: 'rellegar_rest', name: 'El reposo de Rellegar', environment: RAVEN_PASS_MAP.environment,
  ...playableIslet('crossing', [
    [3, 3, 'O'], [13, 11, 'O'],
    [8, 3, '#'], [8, 4, 'G'], [8, 5, '#'], [12, 8, '&'], [13, 8, '&'],
    [11, 21, 'b'], [14, 20, 'b'], [12, 24, 'b'], // tents around the fire
  ]),
  intro: 'El fuego del campamento aún humea. Dos senderos bordean las charcas.',
  startArea: 'camp', keyArea: 'pools', bossArea: 'lair',
  areas: [
    { id: 'camp', name: 'Camino de la caravana', rect: { x0: 1, y0: 21, x1: 16, y1: 26 } },
    { id: 'pools', name: 'Las charcas', rect: { x0: 1, y0: 10, x1: 16, y1: 20 } },
    { id: 'bank', name: 'La pradera', rect: { x0: 1, y0: 1, x1: 8, y1: 9 } },
    { id: 'lair', name: 'El recinto en ruinas', rect: { x0: 10, y0: 1, x1: 16, y1: 9 } },
  ],
  heroSpawns: [{ x: 8, y: 24 }, { x: 9, y: 24 }, { x: 10, y: 24 }, { x: 11, y: 24 }],
  enemies: [
    { defId: 'ash_hound', x: 5, y: 16 }, { defId: 'grave_archer', x: 5, y: 4 },
    { defId: 'ashen_cultist', x: 13, y: 14 }, { defId: 'ash_hound', x: 14, y: 16 },
    { defId: 'splig', x: 13, y: 4 }, { defId: 'ember_crow', x: 13, y: 6 },
  ],
  reinforcementSpawns: [{ x: 12, y: 3 }, { x: 14, y: 7 }],
  loot: {}, decor: [], clock: { rule: 'round', limit: 26 },
  objectives: [
    { id: 'explore', text: 'Llega a las charcas', total: 1 },
    { id: 'seals', text: 'Enciende las dos señales', total: 2 },
    { id: 'boss', text: 'Derrota a Splig', total: 1 },
  ],
};

/** The same islet: a test of escort and rescue (MissionDef.relief), with no story. */
export const ESCORT: MapDef = {
  id: 'saradyn_escort', name: 'El acólito de Saradyn', environment: RAVEN_PASS_MAP.environment,
  ...playableIslet('crossing', []),
  intro: 'Prueba de dinámica: escolta y rescate.',
  startArea: 'caravan', keyArea: 'camp', bossArea: 'lair',
  areas: [
    { id: 'caravan', name: 'La caravana', rect: { x0: 1, y0: 21, x1: 9, y1: 26 } },
    { id: 'camp', name: 'El campamento', rect: { x0: 10, y0: 21, x1: 16, y1: 26 } },
    { id: 'pools', name: 'Las charcas', rect: { x0: 1, y0: 10, x1: 16, y1: 20 } },
    { id: 'bank', name: 'El campo de batalla', rect: { x0: 1, y0: 1, x1: 8, y1: 9 } },
    { id: 'lair', name: 'La guarida', rect: { x0: 9, y0: 1, x1: 16, y1: 9 } },
  ],
  heroSpawns: [{ x: 2, y: 24 }, { x: 1, y: 24 }, { x: 2, y: 23 }, { x: 3, y: 24 }],
  // more than any party needs: the groups keep what their size allows (§15)
  enemies: [
    { defId: 'goblin_archer', x: 3, y: 3 }, { defId: 'goblin_archer', x: 6, y: 3 }, { defId: 'goblin_archer', x: 4, y: 4 }, { defId: 'goblin_archer', x: 5, y: 6 }, { defId: 'goblin_archer', x: 4, y: 7 },
    { defId: 'barghest', x: 12, y: 3 }, { defId: 'barghest', x: 13, y: 7 }, { defId: 'barghest', x: 11, y: 4 }, { defId: 'barghest', x: 14, y: 8 },
  ],
  reinforcementSpawns: [{ x: 11, y: 2 }, { x: 13, y: 2 }],
  loot: {}, decor: [], clock: { rule: 'raid', limit: 7 },
  objectives: [{ id: 'beasts', text: 'Acaba con los barghests', total: 3 }],
  mission: {
    destroy: 'barghest',
    relief: {
      wounded: [{ x: 13, y: 22 }, { x: 15, y: 22 }, { x: 12, y: 23 }, { x: 14, y: 24 }],
      search: [{ x: 4, y: 12, loot: ['healing_potion'] }, { x: 15, y: 12, loot: ['clean_elixir'] }, { x: 6, y: 7, loot: ['healing_potion'] }, { x: 15, y: 5, loot: ['greater_potion'] }],
      tough: 'barghest', reinforce: ['goblin_archer', 2], raider: 'goblin_archer', raid: 'caravan',
    },
  },
};

/** The ford islet and the crypt under it. No chapter of the book plays it now: it opens from the map menu. */
export const SARADYN: MapDef = {
  id: 'saradyn_isle', name: 'La cripta del agua', environment: RAVEN_PASS_MAP.environment,
  startArea: 'camp', bossArea: 'lair', clock: { rule: 'round', limit: 26 },
  ...playableIslet('farm', [
    [1, 13, ':'], [2, 13, ':'], [2, 14, ':'],
    [7, 1, 'O'], [17, 0, 'O'],
    [9, 15, '#'], [10, 15, 'G'], [11, 15, '#'],
    [10, 10, 'C'], // the chest at the back of the crypt under the islet
  ]),
  intro: 'El agua se pierde en la niebla. Al otro lado del vado hay escalones tallados en la roca.',
  keyArea: 'bank',
  // the level under the islet (MapDef.roof): down the stairwell beside the falls, along the passage behind them, a hall and a crypt
  loot: { '11,11': ['healing_potion', 'arcane_ring'] },
  decor: [
    { kind: 'wall_torch', x: 3, y: 6, face: 'E' }, { kind: 'wall_torch', x: 7, y: 8, face: 'W' }, { kind: 'wall_torch', x: 7, y: 10, face: 'W' },
    { kind: 'wall_torch', x: 12, y: 9, face: 'W' }, { kind: 'wall_torch', x: 12, y: 11, face: 'W' }, { kind: 'bones', x: 10, y: 10, face: 'S' },
  ],
  areas: [
    { id: 'camp', name: 'El embarcadero', rect: { x0: 1, y0: 14, x1: 5, y1: 22 } },
    { id: 'bank', name: 'El remanso', rect: { x0: 1, y0: 1, x1: 20, y1: 13 } },
    { id: 'path', name: 'El sendero del agua', rect: { x0: 6, y0: 14, x1: 20, y1: 15 } },
    { id: 'lair', name: 'La cripta del agua', rect: { x0: 6, y0: 17, x1: 20, y1: 22 } },
  ],
  heroSpawns: [{ x: 2, y: 21 }, { x: 3, y: 21 }, { x: 3, y: 20 }, { x: 2, y: 22 }],
  enemies: [
    { defId: 'hollow_guard', x: 2, y: 9 }, { defId: 'grave_archer', x: 9, y: 4 },
    { defId: 'ashen_cultist', x: 15, y: 3 }, { defId: 'ilvar', x: 11, y: 19 },
    { defId: 'hollow_guard', x: 12, y: 18 }, { defId: 'grave_archer', x: 10, y: 9 },
  ],
  reinforcementSpawns: [{ x: 11, y: 18 }, { x: 12, y: 19 }],
  objectives: [
    { id: 'explore', text: 'Cruza el vado', total: 1 },
    { id: 'seals', text: 'Recupera los dos sellos de la plegaria', total: 2 },
    { id: 'boss', text: 'Detén a Ilvar', total: 1 },
  ],
};
