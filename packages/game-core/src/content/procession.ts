import type { MapDef } from '../map';

// LA PROCESIÓN DE LOS HUECOS — Act II mission II-2b (if the Hollow won I-2), two sections. Same legend as crypt.ts.
// Section 1: the Palanquin rolls east along the causeway, two cells at the end of each Hollow turn while a monster walks
// beside it; destroying it wins, and if it leaves through the exit Seradyn starts the next section Shielded 4.

export const PROCESSION_CAUSEWAY_MAP: MapDef = {
  id: 'procession_causeway',
  name: 'La Calzada',
  rows: [
    '########################',
    '#..,..P...,,....P..,...#',
    '#.C..................C.#',
    '#......................#',
    '#=====================Z#',
    '#......................#',
    '#...P....,,...P....,,..#',
    '#.C........C...........#',
    '#......................#',
    '########################',
  ],
  areas: [{ id: 'causeway', name: 'La Calzada', rect: { x0: 1, y0: 1, x1: 22, y1: 8 } }],
  startArea: 'causeway', keyArea: 'causeway', bossArea: 'causeway',
  intro: 'Los Huecos cargan el Palanquín de Seradyn por la calzada, entre cánticos. Si llega a la puerta de la fosa, ella llegará entera.',
  heroSpawns: [{ x: 5, y: 7 }, { x: 17, y: 7 }, { x: 6, y: 8 }, { x: 18, y: 8 }],
  arrival: { order: [0, 2, 1, 3] }, // one ramp and then the other: the camera crosses the causeway once
  enemies: [
    { defId: 'palanquin', x: 1, y: 4 },
    // the fixed groups flank the Palanquin; the free one (Cripta) waits along the north edge. Three of each: the whole
    // causeway wakes at once
    { defId: 'ashen_cultist', x: 1, y: 3 },
    { defId: 'ashen_cultist', x: 2, y: 3 },
    { defId: 'ashen_cultist', x: 3, y: 3 },
    { defId: 'hollow_guard', x: 1, y: 5 },
    { defId: 'hollow_guard', x: 2, y: 5 },
    { defId: 'hollow_guard', x: 3, y: 5 },
    { defId: 'grave_archer', x: 8, y: 2 },
    { defId: 'grave_archer', x: 16, y: 2 },
    { defId: 'grave_archer', x: 9, y: 2 },
  ],
  reinforcementSpawns: [{ x: 21, y: 7 }],
  loot: {
    '2,2': ['pool:chest_act2'],
    '21,2': ['antidote'],
    '2,7': ['healing_potion'],
    '11,7': ['greater_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'destroy', text: 'Destruye el Palanquín antes de que salga de la calzada', total: 1 }],
  mission: { destroy: 'palanquin', palanquin: { defId: 'palanquin', steps: 2, bearer: 'hollow_guard' }, next: { mapId: 'vow_pits' } },
};

/** Section 2: four prisoners chained by the pits; freed with a Strength test, each follows the hero who freed them. */
export const PROCESSION_PITS_MAP: MapDef = {
  id: 'vow_pits',
  name: 'La Fosa de los Votos',
  rows: [
    '####################',
    '#........,......._.#',
    '#....__.....__..._.#',
    '#....._..P..._.....#',
    '#...........__.....#',
    '#..C............C..#',
    '#.__.......P....__.#',
    '#.._............._.#',
    '#..................#',
    '#.C.....__.......C.#',
    '#Z......__.........#',
    '####################',
  ],
  areas: [{ id: 'pits', name: 'La Fosa de los Votos', rect: { x0: 1, y0: 1, x1: 18, y1: 10 } }],
  startArea: 'pits', keyArea: 'pits', bossArea: 'pits',
  intro: 'Cuatro prisioneros esperan encadenados al borde de los fosos. Seradyn los ofrecerá al Hueco cuando acabe el cántico.',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
  enemies: [
    { defId: 'seradyn_herald', x: 7, y: 5 },
    // one open hall where everything wakes at once: half groups (two of each), like the Mines' second section
    { defId: 'chain_jailer', x: 6, y: 7 },
    { defId: 'chain_jailer', x: 7, y: 8 },
    // the free group (Vacío)
    { defId: 'ashen_cultist', x: 12, y: 8 },
    { defId: 'ashen_cultist', x: 13, y: 7 },
  ],
  reinforcementSpawns: [],
  loot: {
    '3,5': ['healing_potion'],
    '16,5': ['antidote'],
    '2,9': ['pool:chest_hollow'],
    '17,9': ['greater_potion'],
  },
  decor: [],
  features: {},
  objectives: [{ id: 'rescue', text: 'Saca a dos prisioneros por la salida', total: 2 }],
  clock: { rule: 'round', limit: 10 },
  mission: { prisoners: { defId: 'votary', cells: [{ x: 5, y: 3 }, { x: 12, y: 3 }, { x: 2, y: 7 }, { x: 16, y: 7 }], needed: 2 } },
};
