import type { EnvironmentDef, MapDef } from '../map';
import { RAVEN_PASS_MAP } from './raven-pass';

// Keep the same valley below the parapets as the approach, turning the view as the party climbs.
function floor(rows: string[], level: (x: number, y: number) => number, rotation: number, sunlight: number,
  gallery: (x: number, y: number) => number | null) {
  const pass = RAVEN_PASS_MAP.environment!;
  const environment: EnvironmentDef = {
    ...pass, sun: { ...pass.sun, intensity: sunlight },
    ambient: { sky: '#b5c2dc', ground: '#725241', intensity: 1.15 },
    particles: ['dust'], backdrop: { ...pass.backdrop!, rotation },
    heightFog: { color: '#9997ae', height: -17, density: .86, falloff: .13 },
  };
  return {
    rows, environment,
    deck: rows.map((row, y) => Array.from(row, (_, x) => gallery(x, y) ?? '.').join('')),
    ground: rows.map(row => 's'.repeat(row.length)),
    elevation: rows.map((row, y) => Array.from(row, (_, x) => level(x, y)).join('')),
  };
}

export const RAVEN_TOWER_1_MAP: MapDef = {
  id: 'raven_tower_1', name: 'La Torre del Cuervo — El Cuerpo de Guardia',
  intro: 'El portón se cierra a vuestra espalda. Subid al entresuelo y tomad las escaleras que flanquean el muro central. Encended las almenaras junto a los tornos de ambas galerías para levantar la reja del este.',
  ...floor([
    '                     ',
    '         ...         ',
    '      .#......#      ',
    '     #.#..O.....     ',
    '    .#.s.........    ',
    '   F.s.#..P.T.TTT.   ',
    '  ...#.s......TTT..  ',
    '  ...#.s.........C.  ',
    '  ..T#.#....#.#####  ',
    ' ....s.#.PF...#s.<<# ',
    ' ....s.s...R..Gs.<<# ',
    ' ....s.#.PF...#s.<<# ',
    '  ..T#.#....#.#####  ',
    '  ...#.s.........C.  ',
    '  ...#.s......TTT..  ',
    '   F.s.#..P.T.TTT.   ',
    '    .#.s.........    ',
    '     #.#..O.....     ',
    '      .#......#      ',
    '         ...         ',
    '                     ',
  ], (x, y) => x <= 5 ? 1 : x === 7 && (y === 4 || y === 16) ? 5 : x <= 7 ? 3 : x >= 16 && y >= 9 && y <= 11 ? 7 : 5, 0, 1.25, (x, y) => {
    // Horseshoe gallery above the vestibule. Both wings return to the armoury.
    const d = Math.abs(y - 10);
    if (d >= 5 && d <= 6 && x >= d - 2 && x <= 6) return 7;
    if (d === 4 && x >= 2 && x <= 6) return 7;
    if (d === 3 && x >= 2 && x <= 4) return 7;
    return d <= 2 && (x === 1 || x === 2) ? 7 : null;
  }),
  areas: [
    { id: 'entry', name: 'El Vestíbulo', rect: { x0: 0, y0: 0, x1: 7, y1: 20 } },
    { id: 'north', name: 'La Galería Norte', rect: { x0: 8, y0: 0, x1: 20, y1: 7 } },
    { id: 'south', name: 'La Galería Sur', rect: { x0: 8, y0: 13, x1: 20, y1: 20 } },
    { id: 'hall', name: 'La Sala de Armas', rect: { x0: 8, y0: 8, x1: 14, y1: 12 } },
    { id: 'stair', name: 'La Escalera del Este', rect: { x0: 15, y0: 8, x1: 20, y1: 12 } },
  ],
  startArea: 'entry', keyArea: 'north', bossArea: 'stair',
  heroSpawns: [{ x: 3, y: 9 }, { x: 4, y: 9 }, { x: 3, y: 11 }, { x: 4, y: 11 }],
  enemies: [
    { defId: 'hollow_guard', x: 4, y: 6 },
    { defId: 'grave_archer', x: 4, y: 5, z: 1 },
    { defId: 'ash_hound', x: 9, y: 15 },
    { defId: 'hollow_guard', x: 12, y: 10 },
  ],
  reinforcementSpawns: [{ x: 16, y: 9 }, { x: 16, y: 11 }],
  loot: { '17,7': ['healing_potion'], '17,13': ['healing_potion', 'antidote'] },
  decor: [{ kind: 'wall_torch', x: 5, y: 8, face: 'W' }, { kind: 'wall_torch', x: 5, y: 12, face: 'W' }],
  mission: { ascent: true, next: { mapId: 'raven_tower_2' } },
  objectives: [
    { id: 'explore', text: 'Subid a las galerías del cuerpo de guardia', total: 1 },
    { id: 'seals', text: 'Encended las almenaras norte y sur', total: 2 },
    { id: 'climb', text: 'Reuníos en la escalera tras la reja del este', total: 1 },
  ],
};

export const RAVEN_TOWER_2_MAP: MapDef = {
  id: 'raven_tower_2', name: 'La Torre del Cuervo — El Adarve',
  intro: 'El viento barre los peldaños. Rodead la torre por el oeste, cruzad el campanario y volved a entrar por el arco oriental. La escalera de la corona está al otro lado.',
  ...floor([
    '                   ',
    '       .....       ',
    '     ...TTT...     ',
    '    .B..TTT..C.    ',
    '   ..##.....##...  ',
    '  ..#T.###F###sss  ',
    ' ...#..###..##...  ',
    ' sss#..#<<..s..... ',
    ' ...#.C#<<..s..... ',
    ' ......#<<..s..... ',
    ' ...#..###..##.... ',
    ' sss#T....F.##ss#  ',
    ' ...##.###.###...  ',
    '  ..........#TF..  ',
    '   ...P.....#.C.   ',
    '    ........#..    ',
    '     ..F....#.     ',
    '       .....       ',
    '                   ',
  ], (x, y) => {
    if (y >= 13 && x < 12) return 1;
    if (y >= 12 && x >= 13) return 9;
    if (x <= 4) return y >= 11 ? 1 : y >= 7 ? 3 : 5;
    if (y <= 4 || (x >= 14 && y === 5)) return 5;
    return x >= 5 && x <= 11 && y <= 12 ? 9 : 7;
  }, 110, 3.1, (x, y) => {
    // Balcony over the starting terrace and a return along the open wind stair.
    if (y === 13 && x >= 4 && x <= 11) return 9;
    if (y === 14 && x >= 5 && x <= 11) return 9;
    if (x >= 2 && x <= 4 && y >= 8 && y <= 12) return 9;
    return null;
  }),
  areas: [
    { id: 'ledge', name: 'El Balcón Sur', rect: { x0: 0, y0: 13, x1: 12, y1: 18 } },
    { id: 'wind', name: 'La Escalera del Viento', rect: { x0: 0, y0: 5, x1: 4, y1: 12 } },
    { id: 'walk', name: 'El Adarve Norte', rect: { x0: 0, y0: 0, x1: 18, y1: 4 } },
    { id: 'arch', name: 'El Arco Oriental', rect: { x0: 13, y0: 5, x1: 18, y1: 18 } },
    { id: 'spire', name: 'La Aguja', rect: { x0: 5, y0: 5, x1: 12, y1: 12 } },
  ],
  startArea: 'ledge', keyArea: 'wind', bossArea: 'spire',
  heroSpawns: [{ x: 9, y: 15 }, { x: 10, y: 15 }, { x: 9, y: 16 }, { x: 10, y: 16 }],
  enemies: [
    { defId: 'hollow_guard', x: 2, y: 9 },
    { defId: 'grave_archer', x: 3, y: 9, z: 1 },
    { defId: 'ashen_cultist', x: 15, y: 7 },
  ],
  reinforcementSpawns: [{ x: 11, y: 6 }, { x: 11, y: 10 }],
  loot: { '13,3': ['healing_potion'], '14,14': ['healing_potion', 'antidote'], '6,8': ['healing_potion'] },
  decor: [{ kind: 'wall_torch', x: 13, y: 6, face: 'E' }, { kind: 'wall_torch', x: 13, y: 10, face: 'E' }],
  mission: { ascent: true, next: { mapId: 'raven_tower_3' } },
  objectives: [{ id: 'climb', text: 'Rodead el adarve y subid juntos por la escalera interior', total: 1 }],
};

export const RAVEN_TOWER_3_MAP: MapDef = {
  id: 'raven_tower_3', name: 'La Torre del Cuervo — La Corona',
  intro: 'Sobre las nubes queda una última reja. Dos sellos la sujetan. Las escaleras laterales llevan a los flancos del trono. Más arriba, junto al trono de piedra, Morvane os espera.',
  ...floor([
    '                 ',
    '      .KKK.      ',
    '    ..FKKKF..    ',
    '   .T.......T.   ',
    '  #sP#sssss#Ps#  ',
    '  ..C.P.R.P.C..  ',
    ' ....T.....T.... ',
    ' ######sss###### ',
    ' #######G####### ',
    ' ..F.........F.. ',
    ' .sO.TP...PT.Os. ',
    '  .............  ',
    '  #sF##sss##Fs#  ',
    '   .....R.....   ',
    '    ..P...P..    ',
    '      .....      ',
    '                 ',
  ], (x, y) => y === 10 && (x === 2 || x === 14) ? 4 : y >= 12 ? 0 : y >= 7 ? 2 : y >= 4 ? 4 : 6, 210, 2.45, (x, y) => {
    // Choir loft over the approach, reached from either seal.
    const d = Math.abs(x - 8);
    if (y === 11 && d <= 6) return 6;
    if (y === 12 && d >= 2 && d <= 6) return 6;
    return y === 13 && d >= 2 && d <= 5 ? 6 : null;
  }),
  areas: [
    { id: 'landing', name: 'El Último Rellano', rect: { x0: 0, y0: 12, x1: 16, y1: 16 } },
    // Opening the gate reveals its neighbours. Keep its top stair in the atrium so Morvane
    // wakes only when the party actually steps onto the roof.
    { id: 'seals', name: 'El Atrio de los Sellos', rect: { x0: 0, y0: 7, x1: 16, y1: 11 } },
    { id: 'crown', name: 'El Trono del Cuervo', rect: { x0: 0, y0: 0, x1: 16, y1: 6 } },
  ],
  startArea: 'landing', keyArea: 'seals', bossArea: 'crown', holdBossArea: true,
  heroSpawns: [{ x: 7, y: 14 }, { x: 9, y: 14 }, { x: 7, y: 15 }, { x: 9, y: 15 }],
  enemies: [
    { defId: 'hollow_guard', x: 4, y: 11 },
    { defId: 'grave_archer', x: 12, y: 11, z: 1 },
    { defId: 'morvane', x: 8, y: 3 },
    { defId: 'hollow_guard', x: 6, y: 3 },
    { defId: 'hollow_guard', x: 10, y: 3 },
  ],
  reinforcementSpawns: [{ x: 5, y: 3 }, { x: 11, y: 3 }],
  loot: { '4,5': ['healing_potion'], '12,5': ['healing_potion'] }, decor: [],
  objectives: [
    { id: 'explore', text: 'Subid al atrio de los sellos', total: 1 },
    { id: 'seals', text: 'Romped los dos sellos de la corona', total: 2 },
    { id: 'boss', text: 'Derrotad a Morvane en la cima de la torre', total: 1 },
  ],
};
