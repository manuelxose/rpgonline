import type { MapDef } from '../map';

// LA BÓVEDA DEL RELICARIO — Interlude A (MISIONES INT-A), one section. Same legend as crypt.ts plus `Z` (exit).
// The sheet's `o` (the Ember) is a rune cell with the ember placed by the mission; its search tokens are chests and
// the single token `*` (Seal of Passage) is the chest in the east room. The four lower doors are lever gates `G`.

export const VAULT_MAP: MapDef = {
  id: 'relic_vault',
  name: 'La Bóveda del Relicario',
  rows: [
    '######################',
    '#...#.....RR.....#...#',
    '#.C.D....RRRR....D.C.#',
    '#...#.....RR.....#...#',
    '##L##............##L##',
    '#...#..P......P..#...#',
    '#...D............D...#',
    '#...#..P......P..#...#',
    '#.C.#............#.C.#',
    '###G###........###G###',
    '#.....G..........G...#',
    '#.,,..#..........#..Z#',
    '#Z....#....C.....#..Z#',
    '######################',
  ],
  areas: [{ id: 'vault', name: 'La Bóveda del Relicario', rect: { x0: 1, y0: 1, x1: 20, y1: 12 } }],
  startArea: 'vault', keyArea: 'vault', bossArea: 'vault',
  intro: 'El Ascua respira en el centro de la bóveda. Tras una puerta que ya no lo detiene, se levanta el Custodio Caído.',
  heroSpawns: [{ x: 10, y: 7 }, { x: 11, y: 7 }, { x: 10, y: 8 }, { x: 11, y: 8 }],
  enemies: [
    { defId: 'ilvar', x: 2, y: 6 },
    { defId: 'hollow_guard', x: 8, y: 10 },
    { defId: 'hollow_guard', x: 9, y: 10 },
    { defId: 'hollow_guard', x: 8, y: 11 },
    { defId: 'hollow_guard', x: 9, y: 11 },
    { defId: 'hollow_guard', x: 10, y: 11 },
    { defId: 'grave_archer', x: 13, y: 10 },
    { defId: 'grave_archer', x: 14, y: 10 },
    { defId: 'grave_archer', x: 13, y: 11 },
    { defId: 'grave_archer', x: 14, y: 11 },
    { defId: 'grave_archer', x: 15, y: 11 },
  ],
  reinforcementSpawns: [],
  loot: {
    '2,2': ['healing_potion'],
    '19,2': ['pool:chest_act1'],
    '2,8': ['greater_potion'],
    '11,12': ['healing_potion'],
    '19,8': ['passage_seal'],
  },
  decor: [
    { kind: 'candles', x: 8, y: 2, face: 'S' },
    { kind: 'candles', x: 13, y: 2, face: 'S' },
    { kind: 'bones', x: 3, y: 11, face: 'S' },
  ],
  features: { motes: 'vault' },
  objectives: [{ id: 'ember', text: 'Saca el Ascua por una salida', total: 1 }],
  mission: {
    ember: { x: 10, y: 2, thief: 'ilvar' },
    levers: { lever_2_4: ['gate_3_9', 'gate_6_10'], lever_19_4: ['gate_18_9', 'gate_17_10'] },
  },
};
