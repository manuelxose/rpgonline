import type { MapDef } from '../map';

/**
 * LA TORRE DEL CUERVO — the tower over the Raven Fort, climbed floor by floor from El Paso del Cuervo (its way up `<` at the
 * back of the fort). Same legend as crypt.ts plus `<`, a way up (here the spiral stair to the next floor).
 * Floor 1, the guardroom: the party comes in on the west side; a ring hall runs round the stair core, with a beacon north and
 * one south; lit, they raise the core's iron gate on the east side. Morvane waits in the core, at the foot of the stair, for as
 * long as this is the top floor built: when the next floor exists she moves up to it and this floor gets `mission.ascent`.
 */
export const RAVEN_TOWER_1_MAP: MapDef = {
  id: 'raven_tower_1',
  name: 'La Torre del Cuervo — El Cuerpo de Guardia',
  rows: [
    '########################',
    '######..B..P..,..#######',
    '#####......O......######',
    '####...P.......P...#####',
    '###....#########....####',
    '###...##.T.<.T.##...####',
    '##....#.........#....###',
    '##....#.........#..B.###',
    '##....#P...K...PG....###',
    '##....#.........#..C.###',
    '##.B.,#....T....#..,.###',
    '###...##..F.F..##...####',
    '###....#########....####',
    '####...P.......P...#####',
    '#####......O......######',
    '######..C..P..B..#######',
    '########################',
    '########################',
  ],
  areas: [
    { id: 'north', name: 'La Galería Norte', rect: { x0: 1, y0: 1, x1: 22, y1: 4 } },
    { id: 'south', name: 'La Galería Sur', rect: { x0: 1, y0: 12, x1: 22, y1: 15 } },
    { id: 'gatehouse', name: 'La Entrada de la Torre', rect: { x0: 1, y0: 5, x1: 5, y1: 11 } },
    { id: 'core', name: 'El Pie de la Escalera', rect: { x0: 6, y0: 5, x1: 16, y1: 11 } },
    { id: 'east', name: 'La Galería Este', rect: { x0: 17, y0: 5, x1: 22, y1: 11 } },
  ],
  startArea: 'gatehouse',
  keyArea: 'north',
  bossArea: 'core',
  intro: 'La puerta de la torre se cierra tras vosotros. Arriba, en lo oscuro, la escalera sube dando vueltas; abajo, alguien la guarda.',
  heroSpawns: [{ x: 3, y: 7 }, { x: 4, y: 7 }, { x: 3, y: 9 }, { x: 4, y: 9 }],
  enemies: [
    { defId: 'hollow_guard', x: 6, y: 2 },
    { defId: 'grave_archer', x: 13, y: 1 },
    { defId: 'ash_hound', x: 17, y: 3 },
    { defId: 'ashen_cultist', x: 7, y: 14 },
    { defId: 'ash_hound', x: 13, y: 15 },
    { defId: 'hollow_guard', x: 17, y: 13 },
    { defId: 'crypt_brute', x: 19, y: 6 },
    { defId: 'grave_archer', x: 18, y: 10 },
    { defId: 'morvane', x: 11, y: 7 },
    { defId: 'hollow_guard', x: 9, y: 9 },
    { defId: 'hollow_guard', x: 13, y: 9 },
  ],
  reinforcementSpawns: [{ x: 8, y: 6 }, { x: 14, y: 6 }, { x: 8, y: 10 }, { x: 14, y: 10 }],
  loot: {
    '19,9': ['healing_potion', 'antidote'],
    '8,15': ['healing_potion'],
  },
  decor: [
    { kind: 'wall_torch', x: 1, y: 7, face: 'E' },
    { kind: 'wall_torch', x: 1, y: 9, face: 'E' },
    { kind: 'wall_torch', x: 21, y: 7, face: 'W' },
    { kind: 'wall_torch', x: 21, y: 9, face: 'W' },
    { kind: 'bones', x: 4, y: 3, face: 'S' },
    { kind: 'bones', x: 18, y: 14, face: 'S' },
  ],
  objectives: [
    { id: 'explore', text: 'Recorre la galería norte de la torre', total: 1 },
    { id: 'seals', text: 'Enciende las dos almenaras de la torre', total: 2 },
    { id: 'boss', text: 'Derrota a Morvane al pie de la escalera', total: 1 },
  ],
};
