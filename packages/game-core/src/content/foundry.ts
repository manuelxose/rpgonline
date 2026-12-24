import type { MapDef } from '../map';

// LA FUNDICIÓN DESATADA — Act II mission II-1b, two sections. Same legend as crypt.ts plus `Z` (exit) and `%` (lava).
// Section 1: the lava front comes from the west along rows 3–6; the three levers are floodgates. The sheet's doors
// beside the lava have no wall on that side, so they are open passages here; its search tokens are chests.
// "Every hero on `Z`" needs a cell each: the exit takes the last four cells of the east corridor, not one.

export const FOUNDRY_CHANNEL_MAP: MapDef = {
  id: 'casting_channel',
  name: 'El Canal de Colada',
  rows: [
    '######################',
    '#.......#L####L#####.#',
    '#....C..#..........D.#',
    '#.............C....#.#',
    '#%%%%%%%%%%==%%%%%%%.#',
    '#%%%%%%%%%%==%%%%%%%Z#',
    '#..................#Z#',
    '#.C.....#..,,...C..DZ#',
    '#.......#L####.....#Z#',
    '######################',
  ],
  areas: [{ id: 'channel', name: 'El Canal de Colada', rect: { x0: 1, y0: 1, x1: 20, y1: 8 } }],
  startArea: 'channel', keyArea: 'channel', bossArea: 'channel',
  intro: 'La fundición se ha despertado sola. El canal de colada rebosa y la lava baja hacia el este, buscando la salida antes que vosotros.',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
  enemies: [
    { defId: 'chain_jailer', x: 11, y: 3 },
    { defId: 'chain_jailer', x: 12, y: 2 },
    { defId: 'chain_jailer', x: 10, y: 2 },
    { defId: 'living_slag', x: 5, y: 7 },
    { defId: 'living_slag', x: 15, y: 6 },
    { defId: 'crypt_brute', x: 16, y: 3 },
  ],
  reinforcementSpawns: [],
  loot: {
    '5,2': ['healing_potion'],
    '2,7': ['antidote'],
    '14,3': ['pool:chest_act2'],
    '16,7': ['greater_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'floodgates', text: 'Cierra las tres compuertas o sacad a todos por la salida', total: 3 }],
  clock: { rule: 'round', limit: 8 },
  mission: {
    flow: { rows: [3, 4, 5, 6], gates: { lever_9_1: [3], lever_9_8: [6], lever_14_1: [4, 5] } },
    next: { mapId: 'foundry_crucible' },
  },
};

/** Section 2: Brannoc tends the Crucible inside a ring of lava; destroy it or fell him. Ten rounds, then the Hollow wins. */
export const FOUNDRY_CRUCIBLE_MAP: MapDef = {
  id: 'foundry_crucible',
  name: 'El Crisol',
  rows: [
    '####################',
    '#..................#',
    '#..%%%%%%=%%%%%%%..#',
    '#..%............%..#',
    '#..%..P......P..%..#',
    '#..=............=..#',
    '#..%............%..#',
    '#..%..P......P..%..#',
    '#..%............%..#',
    '#..%%%%%%=%%%%%%%..#',
    '#.C.............C..#',
    '#..C............C..#',
    '####################',
  ],
  areas: [{ id: 'crucible', name: 'El Crisol', rect: { x0: 1, y0: 1, x1: 18, y1: 11 } }],
  startArea: 'crucible', keyArea: 'crucible', bossArea: 'crucible',
  intro: 'En el centro de un anillo de lava hierve el Crisol. Brannoc lo atiende con sus cadenas, y cada vez que lo vuelca el suelo se enciende.',
  heroSpawns: [{ x: 9, y: 10 }, { x: 10, y: 10 }, { x: 9, y: 11 }, { x: 10, y: 11 }],
  enemies: [
    { defId: 'crucible', x: 9, y: 5 },
    { defId: 'brannoc', x: 13, y: 6 },
    { defId: 'living_slag', x: 5, y: 3 },
    { defId: 'living_slag', x: 14, y: 8 },
  ],
  reinforcementSpawns: [{ x: 8, y: 1 }, { x: 11, y: 1 }],
  loot: {
    '2,10': ['healing_potion'],
    '3,11': ['antidote'],
    '16,10': ['pool:chest_hollow'],
    '16,11': ['greater_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'crucible', text: 'Destruye el Crisol o derrota a Brannoc', total: 1 }],
  clock: { rule: 'round', limit: 10 },
  // the sheet's two `r` (north) bring the Living Slag back, one per Hollow turn, up to its group size
  mission: { destroy: 'crucible', crucible: { defId: 'crucible', x: 9, y: 5, pourer: 'brannoc' }, reinforce: 'living_slag' },
};
