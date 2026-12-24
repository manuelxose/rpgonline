import { dig, dungeonBlank, grow, outdoorBlank, paintLayer, paintPath, paintRiver, sculpt } from './world-edit';
import type { MapDef } from './map';

/**
 * Whole encounters to start from in the world creator, made with the creator's own brushes and the declarative rules of
 * encounter.ts: a chapter starts by loading one, repainting it and rewriting its texts.
 */
const line = (n: number, f: (i: number) => void) => { for (let i = 0; i < n; i++) f(i); };

/** Open country: a stream with one ford, a hill on the far bank, marks to look for and raiders who grow bolder. */
export function outdoorTemplate(): MapDef {
  const d = outdoorBlank(28, 24);
  Object.assign(d, { id: 'plantilla_exterior', name: 'Plantilla: encuentro exterior' });
  d.environment!.backdrop = undefined;
  d.environment!.water = { shallow: '#4f9a92', deep: '#12474c' };
  line(9, (i) => { sculpt(d, 6 + i * 2, 5, 'raise', { radius: 2, strength: 1 }, 1); });
  for (let y = 1; y < 8; y++) for (let x = 1; x < 27; x++) d.elevation![y] = d.elevation![y]!.slice(0, x) + '1' + d.elevation![y]!.slice(x + 1);
  line(28, (x) => paintRiver(d, x, 12, 1));
  line(11, (i) => paintPath(d, 13, 22 - i, 0));
  line(11, (i) => paintPath(d, 13, 11 - i > 0 ? 11 - i : 1, 0));
  for (const x of [13, 14]) line(3, (i) => { paintLayer(d, 'rows', x, 11 + i, 0, '.'); paintLayer(d, 'ground', x, 11 + i, 0, 'v'); });
  Object.assign(d, {
    areas: [
      { id: 'camino', name: 'El camino', rect: { x0: 1, y0: 14, x1: 26, y1: 22 } },
      { id: 'vado', name: 'El vado', rect: { x0: 1, y0: 11, x1: 26, y1: 13 } },
      { id: 'loma', name: 'La loma', rect: { x0: 1, y0: 5, x1: 26, y1: 10 } },
      { id: 'salida', name: 'El paso alto', rect: { x0: 11, y0: 1, x1: 16, y1: 4 } },
    ],
    startArea: 'camino', keyArea: 'loma', bossArea: 'loma',
    heroSpawns: [{ x: 12, y: 21 }, { x: 13, y: 21 }, { x: 14, y: 21 }, { x: 13, y: 20 }],
    enemies: [
      { defId: 'goblin_cutter', x: 9, y: 9 }, { defId: 'goblin_archer', x: 17, y: 8 },
      { defId: 'goblin_archer', x: 7, y: 7, party: 3 }, { defId: 'goblin_cutter', x: 19, y: 9, party: 4 },
    ],
    reinforcementSpawns: [{ x: 3, y: 9 }, { x: 24, y: 9 }],
    clock: { rule: 'round', limit: 12 },
    objectives: [{ id: 'explore', text: 'Cruza el vado', total: 1 }, { id: 'find', text: 'Encuentra la señal', total: 1 }, { id: 'leave', text: 'Llega con todo el grupo al paso alto', total: 1 }],
    intro: 'El camino baja hasta el agua y vuelve a subir al otro lado. Alguien ha llegado antes.',
  } satisfies Partial<MapDef>);
  d.mission = { encounter: {
    props: [
      { id: 'fardo_1', look: 'bundle', x: 5, y: 16, name: 'fardo', pool: 'fardos' }, { id: 'fardo_2', look: 'bundle', x: 21, y: 17, name: 'fardo', pool: 'fardos' },
      { id: 'fardo_3', look: 'bundle', x: 20, y: 7, name: 'fardo', pool: 'fardos' }, { id: 'huellas', look: 'tracks', x: 16, y: 15, name: 'huellas', test: 'instinct', holds: 'pista' },
    ],
    pools: { fardos: ['senal', 'cepo', 'frasco'] },
    contents: {
      senal: { text: 'hay_senal', do: [{ type: 'flag', id: 'senal' }, { type: 'objective', id: 'find', n: 1 }] },
      cepo: { text: 'hay_cepo', do: [{ type: 'hurt', n: 1 }, { type: 'clock', n: 1 }] },
      frasco: { text: 'hay_frasco', do: [{ type: 'give', item: 'healing_potion' }] },
      pista: { text: 'hay_pista', do: [{ type: 'ruleOut', pool: 'fardos', n: 1 }] },
    },
    points: { oeste: [{ x: 3, y: 8 }, { x: 4, y: 9 }], este: [{ x: 24, y: 8 }, { x: 23, y: 9 }] },
    triggers: [
      { id: 'refuerzos', on: { type: 'hollow' }, when: [{ type: 'round', from: 3 }], do: [{ type: 'say', text: 'llegan', tone: 'danger' }, { type: 'spawn', defId: 'goblin_archer', at: 'este', n: 1, perHero: 1 }] },
      { id: 'tarde', on: { type: 'clock' }, do: [{ type: 'say', text: 'tarde', tone: 'danger' }, { type: 'end', by: 'hollow', outcome: 'tarde' }] },
      { id: 'pasan', on: { type: 'enters', area: 'salida', all: true }, when: [{ type: 'flag', id: 'senal' }], do: [{ type: 'objective', id: 'leave', n: 1 }, { type: 'end', by: 'heroes', outcome: 'pasan' }] },
    ],
    texts: {
      fardo: { es: 'Fardo abandonado', en: 'Abandoned bundle' }, huellas: { es: 'Huellas', en: 'Tracks' },
      hay_senal: { es: 'La señal que buscabais, envuelta en tela seca.', en: 'The sign you were looking for, wrapped in dry cloth.' },
      hay_cepo: { es: 'Un cepo salta entre la tela.', en: 'A snare springs out of the cloth.' },
      hay_frasco: { es: 'Un frasco lacrado.', en: 'A sealed flask.' },
      hay_pista: { es: 'Las huellas descartan uno de los fardos.', en: 'The tracks rule out one of the bundles.' },
      llegan: { es: 'Se oyen pasos en la loma.', en: 'Footsteps on the hill.' },
      tarde: { es: 'El paso queda cerrado.', en: 'The pass is closed.' },
    },
  } };
  grow(d, 14, 12, 40, 'forest', 0.36, 7);
  return d;
}

/** Under the ground: a masonry hall on four pillars, a canal, a stair down and another way out that a collapse opens. */
export function undergroundTemplate(): MapDef {
  const d = outdoorBlank(26, 22);
  Object.assign(d, { id: 'plantilla_subsuelo', name: 'Plantilla: encuentro subterráneo', roofKit: 'masonry' });
  d.environment!.backdrop = undefined;
  d.environment!.water = { shallow: '#4f9a92', deep: '#12474c' };
  d.elevation = d.elevation!.map((r) => '2'.repeat(r.length));
  for (let y = 4; y <= 12; y++) for (let x = 4; x <= 21; x++) { dig(d, x, y, 0, 4); paintLayer(d, 'ground', x, y, 0, 's'); }
  for (let y = 5; y <= 11; y++) paintLayer(d, 'rows', 5, y, 0, '~');
  for (const [x, y] of [[4, 4], [21, 4], [21, 12], [10, 4], [15, 4]] as const) paintLayer(d, 'rows', x, y, 0, 'F');
  // two stairs in the open: the way in, and the one behind the fallen stones
  for (const x of [12, 13, 7]) { paintLayer(d, 'rows', x, 13, 0, 's'); paintLayer(d, 'ground', x, 13, 0, 's'); d.elevation![13] = d.elevation![13]!.slice(0, x) + '0' + d.elevation![13]!.slice(x + 1); }
  line(7, (i) => { paintPath(d, 12, 14 + i, 0); paintPath(d, 13, 14 + i, 0); });
  Object.assign(d, {
    areas: [
      { id: 'escalera', name: 'La escalera', rect: { x0: 11, y0: 13, x1: 14, y1: 20 } },
      { id: 'desvio', name: 'La otra salida', rect: { x0: 6, y0: 13, x1: 8, y1: 20 } },
      { id: 'sala', name: 'La sala de los pilares', rect: { x0: 4, y0: 4, x1: 21, y1: 12 }, floor: -1 },
    ],
    startArea: 'escalera', keyArea: 'sala', bossArea: 'sala',
    heroSpawns: [{ x: 12, y: 15 }, { x: 13, y: 15 }, { x: 12, y: 16 }, { x: 13, y: 16 }],
    enemies: [{ defId: 'hollow_guard', x: 12, y: 6 }, { defId: 'grave_archer', x: 18, y: 7 }, { defId: 'hollow_guard', x: 16, y: 6, party: 3 }, { defId: 'grave_archer', x: 9, y: 5, party: 4 }],
    reinforcementSpawns: [{ x: 20, y: 5 }, { x: 20, y: 11 }],
    decor: [{ kind: 'archive_shelf', x: 19, y: 4, face: 'S' }, { kind: 'archive_shelf', x: 18, y: 4, face: 'S' }, { kind: 'weapon_rack', x: 7, y: 4, face: 'S' }],
    objectives: [{ id: 'explore', text: 'Baja a la sala', total: 1 }, { id: 'find', text: 'Encuentra la reliquia', total: 1 }, { id: 'leave', text: 'Sal con todo el grupo', total: 1 }],
    intro: 'Bajo la hierba hay una sala entera, y cuatro pilares que la sostienen a duras penas.',
  } satisfies Partial<MapDef>);
  d.mission = { encounter: {
    props: [
      { id: 'arca_1', look: 'coffer', x: 20, y: 8, name: 'arca', pool: 'arcas', test: 'strength', solid: true },
      { id: 'arca_2', look: 'coffer', x: 8, y: 6, name: 'arca', pool: 'arcas', test: 'instinct', solid: true },
      { id: 'indice', look: 'lectern', x: 14, y: 6, name: 'indice', test: 'knowledge', holds: 'pista' },
    ],
    pools: { arcas: ['reliquia', 'polvo'] },
    contents: {
      reliquia: { text: 'hay_reliquia', do: [{ type: 'flag', id: 'reliquia' }, { type: 'objective', id: 'find', n: 1 }] },
      polvo: { text: 'hay_polvo' }, pista: { text: 'hay_pista', do: [{ type: 'ruleOut', pool: 'arcas', n: 1 }] },
    },
    supports: [
      { id: 'pilar_no', x: 9, y: 7, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'block', cells: [{ x: 8, y: 7 }, { x: 9, y: 6 }] }] },
      { id: 'pilar_ne', x: 16, y: 7, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'block', cells: [{ x: 17, y: 7 }] }] },
      { id: 'pilar_so', x: 9, y: 10, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'clear', cells: [{ x: 7, y: 12 }] }, { type: 'flood', cells: [{ x: 6, y: 9 }, { x: 6, y: 10 }, { x: 7, y: 10 }] }] },
      { id: 'pilar_se', x: 16, y: 10, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'block', cells: [{ x: 12, y: 12 }, { x: 13, y: 12 }] }, { type: 'clear', cells: [{ x: 7, y: 12 }] }] },
    ],
    rubble: [{ x: 7, y: 12 }],
    points: { fondo: [{ x: 19, y: 6 }, { x: 19, y: 10 }, { x: 11, y: 5 }] },
    triggers: [
      { id: 'cruje', on: { type: 'hollow' }, when: [{ type: 'flag', id: 'reliquia' }], repeat: true, do: [{ type: 'crack', support: 'weakest', n: 1 }] },
      { id: 'despiertan', on: { type: 'flag', id: 'reliquia' }, do: [{ type: 'say', text: 'despiertan', tone: 'danger' }, { type: 'spawn', defId: 'hollow_guard', at: 'fondo', n: 1, perHero: 1 }] },
      { id: 'sepultados', on: { type: 'collapsed' }, when: [{ type: 'supports', max: 0 }], do: [{ type: 'end', by: 'hollow', outcome: 'sepultados' }] },
      { id: 'fuera', on: { type: 'enters', area: ['escalera', 'desvio'], all: true }, when: [{ type: 'flag', id: 'reliquia' }], do: [{ type: 'objective', id: 'leave', n: 1 }, { type: 'end', by: 'heroes', outcome: 'fuera' }] },
    ],
    texts: {
      arca: { es: 'Arca sellada', en: 'Sealed coffer' }, indice: { es: 'Atril con un índice', en: 'Lectern with an index' },
      hay_reliquia: { es: 'La reliquia. En cuanto la levantáis, el techo se queja.', en: 'The relic. As soon as you lift it, the roof complains.' },
      hay_polvo: { es: 'Solo polvo.', en: 'Only dust.' }, hay_pista: { es: 'El índice descarta una de las arcas.', en: 'The index rules out one of the coffers.' },
      cae: { es: 'Un pilar se viene abajo y la sala cambia de forma.', en: 'A pillar comes down and the hall changes shape.' },
      despiertan: { es: 'Los que guardaban la sala se levantan.', en: 'Those who kept the hall rise.' },
    },
  } };
  grow(d, 13, 11, 40, 'grove', 0.34, 3);
  return d;
}

/** Dressed stone on several heights, in the vault look: a library over a canal, the stair between them and an armoury on a
 *  terrace of its own. Walls, arches, parapets, arcades and quays come from the cells and their levels. Its encounter shows one of each:
 *  a find that is held up, arrivals out of the ground, from outside and out of a flame, the four endings and a prize. */
export function dungeonTemplate(): MapDef {
  const d = dungeonBlank();
  Object.assign(d, {
    id: 'plantilla_mazmorra', name: 'Plantilla: mazmorra de cantería',
    rows: [
      '#########################',
      '#b.....................b#',
      '#.......................#',
      '#........b.....b........#',
      '#.......................#',
      '#.......................#',
      '#b.....................b#',
      '#########ssss############',
      '#.~~~~~~~ssss...b########',
      '#.~~~~~~~ssss....#b....b#',
      '#.~~~~~~~........#......#',
      '#.~~~~~~~........#......#',
      '#.~~~~~~~........s......#',
      '#.~~~~~~~........s......#',
      '#.~~~~~~~........#......#',
      '#.~~~~~~~........#......#',
      '#.~~~~~~~........#......#',
      '#................#b....b#',
      '#b..............b########',
      '#########################',
    ],
    elevation: [
      '6666666666666666666666666',
      '6666666666666666666666666',
      '6666666666666666666666666',
      '6666666666666666666666666',
      '6666666666666666666666666',
      '6666666666666666666666666',
      '6666666666666666666666666',
      '6666666664444666666666666',
      '00aaaaaaa2222000022222222',
      '00aaaaaaa0000000022222222',
      '00aaaaaaa0000000022222222',
      '00aaaaaaa0000000022222222',
      '00aaaaaaa0000000002222222',
      '00aaaaaaa0000000002222222',
      '00aaaaaaa0000000022222222',
      '00aaaaaaa0000000022222222',
      '00aaaaaaa0000000022222222',
      '0000000000000000022222222',
      '0000000000000000022222222',
      '0000000000000000000000000',
    ],
    ground: [
      'lllllllllllllllllllllllll',
      'leeeeeeeeeeeeeeeeeeeeeeel',
      'leeeeeeeeeeeeeeeeeeeeeeel',
      'leeeeeeeeeeeeeeeeeeeeeeel',
      'leeeeeeeeeeeeeeeeeeeeeeel',
      'leeeeeeeeeeeeeeeeeeeeeeel',
      'leeeeeeeeeeeeeeeeeeeeeeel',
      'lllllllllllllllllllllllll',
      'lqqqqqqqqllllqqqqtttttttt',
      'lqqqqqqqqllllqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqlttttttt',
      'lqqqqqqqqqqqqqqqqlttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lqqqqqqqqqqqqqqqqtttttttt',
      'lllllllllllllllllllllllll',
    ],
    areas: [
      { id: 'muelle', name: 'El muelle', rect: { x0: 1, y0: 17, x1: 16, y1: 18 } },
      { id: 'canal', name: 'El canal', rect: { x0: 1, y0: 8, x1: 16, y1: 16 } },
      { id: 'biblioteca', name: 'La biblioteca', rect: { x0: 1, y0: 1, x1: 23, y1: 7 } },
      { id: 'armeria', name: 'La armería', rect: { x0: 17, y0: 9, x1: 23, y1: 17 } },
    ],
    startArea: 'muelle', keyArea: 'biblioteca', bossArea: 'biblioteca',
    heroSpawns: [{ x: 10, y: 17 }, { x: 11, y: 17 }, { x: 10, y: 18 }, { x: 11, y: 18 }],
    enemies: [{ defId: 'hollow_guard', x: 11, y: 4 }, { defId: 'ashen_cultist', x: 13, y: 3 }, { defId: 'grave_archer', x: 17, y: 5 }, { defId: 'hollow_guard', x: 20, y: 12, party: 3 }, { defId: 'grave_archer', x: 4, y: 5, party: 4 }],
    reinforcementSpawns: [{ x: 2, y: 5 }, { x: 22, y: 5 }],
    decor: [
      { kind: 'bay_shelf', x: 2, y: 1, face: 'S' }, { kind: 'bay_shelf', x: 4, y: 1, face: 'S' }, { kind: 'bay_window', x: 8, y: 1, face: 'S' }, { kind: 'bay_saint', x: 12, y: 1, face: 'S' }, { kind: 'bay_window', x: 16, y: 1, face: 'S' },
      { kind: 'bay_shelf', x: 19, y: 1, face: 'S' }, { kind: 'bay_shelf', x: 21, y: 1, face: 'S' }, { kind: 'bay_cloth', x: 1, y: 4, face: 'E' },
      { kind: 'candelabrum', x: 1, y: 1, face: 'S' }, { kind: 'candelabrum', x: 23, y: 1, face: 'S' }, { kind: 'candelabrum', x: 1, y: 6, face: 'S' }, { kind: 'fire_basket', x: 23, y: 6, face: 'S' },
      { kind: 'study_table', x: 9, y: 3, face: 'S' }, { kind: 'study_table', x: 15, y: 3, face: 'S' }, { kind: 'carpet', x: 12, y: 4, face: 'S' },
      { kind: 'bay_window', x: 1, y: 12, face: 'E' }, { kind: 'sunk_column', x: 4, y: 10, face: 'S' }, { kind: 'sunk_stump', x: 7, y: 14, face: 'S' }, { kind: 'water_light', x: 5, y: 13, face: 'S' }, { kind: 'water_light', x: 3, y: 15, face: 'S' },
      { kind: 'crates', x: 1, y: 18, face: 'S' }, { kind: 'barrel_group', x: 16, y: 8, face: 'S' }, { kind: 'fire_basket', x: 16, y: 18, face: 'S' },
      { kind: 'bay_arms', x: 19, y: 9, face: 'S' }, { kind: 'bay_hearth', x: 21, y: 9, face: 'S' }, { kind: 'workbench', x: 23, y: 9, face: 'S' }, { kind: 'store_shelf', x: 18, y: 9, face: 'S' }, { kind: 'fire_basket', x: 18, y: 17, face: 'S' }, { kind: 'crates', x: 23, y: 17, face: 'S' },
    ],
    objectives: [{ id: 'explore', text: 'Sube a la biblioteca', total: 1 }, { id: 'find', text: 'Encuentra el farol', total: 1 }, { id: 'leave', text: 'Vuelve con todo el grupo al muelle', total: 1 }],
    intro: 'La barca os deja en un muelle bajo tierra. Arriba de la escalera hay luz.',
  } satisfies Partial<MapDef>);
  d.mission = { encounter: {
    props: [
      { id: 'arca_1', look: 'coffer', x: 21, y: 4, name: 'arca', pool: 'arcas', test: 'strength', solid: true },
      { id: 'arca_2', look: 'coffer', x: 3, y: 3, name: 'arca', pool: 'arcas', test: 'instinct', solid: true },
      { id: 'arca_3', look: 'coffer', x: 22, y: 14, name: 'arca', pool: 'arcas', test: 'strength', solid: true },
      { id: 'indice', look: 'lectern', x: 12, y: 2, name: 'indice', test: 'knowledge', holds: 'pista' },
    ],
    pools: { arcas: ['farol', 'frasco', 'polvo'] },
    contents: {
      farol: { text: 'hay_farol', do: [{ type: 'give', item: 'sunk_lantern' }, { type: 'flag', id: 'farol' }, { type: 'objective', id: 'find', n: 1 }] },
      frasco: { text: 'hay_frasco', do: [{ type: 'give', item: 'healing_potion' }] },
      polvo: { text: 'hay_polvo' }, pista: { text: 'hay_pista', do: [{ type: 'ruleOut', pool: 'arcas', n: 1 }] },
    },
    supports: [
      { id: 'pilar_o', x: 6, y: 3, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'block', cells: [{ x: 5, y: 3 }, { x: 6, y: 4 }] }] },
      { id: 'pilar_e', x: 18, y: 3, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'block', cells: [{ x: 19, y: 3 }, { x: 18, y: 4 }] }] },
      { id: 'pilar_m', x: 14, y: 15, integrity: 3, fall: [{ type: 'say', text: 'cae', tone: 'danger' }, { type: 'flood', cells: [{ x: 13, y: 15 }, { x: 14, y: 16 }, { x: 13, y: 16 }] }] },
    ],
    points: { fondo: [{ x: 2, y: 4 }, { x: 22, y: 5 }, { x: 20, y: 11 }], escalera: [{ x: 9, y: 6 }, { x: 12, y: 6 }, { x: 16, y: 12 }] },
    outcomes: {
      fuera: { title: 'fin_fuera', text: 'fin_fuera_dice', scene: 'light', item: 'sunk_lantern' }, ruina: { title: 'fin_ruina', text: 'fin_ruina_dice', scene: 'flight', item: 'sunk_lantern' },
      sepultados: { title: 'fin_sepultados', text: 'fin_sepultados_dice', scene: 'buried' }, hollow: { title: 'fin_caidos', text: 'fin_caidos_dice', scene: 'dark' },
    },
    prizes: [{ relic: 'rellegar_lantern', item: 'sunk_lantern' }],
    triggers: [
      { id: 'tarde', on: { type: 'hollow' }, when: [{ type: 'round', from: 12 }, { type: 'flag', id: 'cede', not: true }], do: [{ type: 'say', text: 'tarde', tone: 'danger' }, { type: 'flag', id: 'cede' }] }, // so that no match goes on for ever
      { id: 'cruje', on: { type: 'hollow' }, when: [{ type: 'flag', id: 'cede' }], repeat: true, do: [{ type: 'crack', support: 'weakest', n: 1 }] },
      { id: 'despiertan', on: { type: 'flag', id: 'farol' }, do: [{ type: 'flag', id: 'cede' }, { type: 'say', text: 'despiertan', tone: 'danger' }, { type: 'spawn', defId: 'hollow_guard', at: 'fondo', n: 1, perHero: 1, enter: 'grave' }] },
      { id: 'llegan', on: { type: 'hollow' }, when: [{ type: 'flag', id: 'farol' }, { type: 'round', every: 3 }], repeat: true, do: [{ type: 'say', text: 'llegan', tone: 'danger' }, { type: 'spawn', defId: 'grave_archer', at: 'escalera', n: 1, enter: 'road' }] },
      { id: 'se_revuelve', on: { type: 'hurt', defId: 'ashen_cultist', below: 0.6 }, do: [{ type: 'turn', defId: 'ashen_cultist' }, { type: 'say', text: 'se_revuelve', tone: 'danger' }] },
      { id: 'vuelve', on: { type: 'killed', defId: 'ashen_cultist' }, do: [{ type: 'say', text: 'arde' }, { type: 'later', rounds: 3, do: [{ type: 'say', text: 'vuelve', tone: 'danger' }, { type: 'spawn', defId: 'ashen_cultist', at: 'supports', n: 1, enter: 'flame' }] }] },
      { id: 'sepultados', on: { type: 'collapsed' }, when: [{ type: 'supports', max: 0 }], do: [{ type: 'end', by: 'hollow', outcome: 'sepultados' }] },
      { id: 'fuera', on: { type: 'enters', area: 'muelle', all: true }, when: [{ type: 'holding', item: 'sunk_lantern' }, { type: 'supports', min: 2 }], do: [{ type: 'objective', id: 'leave', n: 1 }, { type: 'end', by: 'heroes', outcome: 'fuera' }] },
      { id: 'ruina', on: { type: 'enters', area: 'muelle', all: true }, when: [{ type: 'holding', item: 'sunk_lantern' }, { type: 'supports', max: 1 }], do: [{ type: 'objective', id: 'leave', n: 1 }, { type: 'end', by: 'heroes', outcome: 'ruina' }] },
    ],
    texts: {
      arca: { es: 'Arca sellada', en: 'Sealed coffer' }, indice: { es: 'Atril con un índice', en: 'Lectern with an index' },
      hay_farol: { es: 'Un farol que sigue encendido. En cuanto lo levantáis, la bóveda se queja.', en: 'A lantern, still lit. As soon as you lift it, the vault complains.' },
      tarde: { es: 'Habéis tardado demasiado: la bóveda empieza a ceder.', en: 'You have taken too long: the vault begins to give way.' },
      llegan: { es: 'Alguien salta desde lo alto de la escalera.', en: 'Someone leaps down from the head of the stair.' },
      se_revuelve: { es: 'El cultista deja de murmurar y os mira.', en: 'The cultist stops muttering and looks at you.' },
      arde: { es: 'El cultista arde sin un grito. No queda cuerpo.', en: 'The cultist burns without a cry. No body is left.' },
      vuelve: { es: 'Una llama se abre junto al pilar más débil, y el cultista sale de ella.', en: 'A flame opens beside the weakest pillar, and the cultist walks out of it.' },
      fin_fuera: { es: 'El farol, a salvo', en: 'The lantern, safe' }, fin_fuera_dice: { es: 'La barca se aleja con el farol en la proa. Detrás, la biblioteca sigue en pie.', en: 'The boat pulls away with the lantern at its bow. Behind it the library still stands.' },
      fin_ruina: { es: 'Lo que cabía en la barca', en: 'What the boat could hold' }, fin_ruina_dice: { es: 'Salís con el farol y con polvo en la boca. La biblioteca ya no existe.', en: 'You come out with the lantern and dust in your mouths. The library is gone.' },
      fin_sepultados: { es: 'Sin techo', en: 'No roof left' }, fin_sepultados_dice: { es: 'Cae el último pilar y, con él, todo lo que sostenía.', en: 'The last pillar falls, and with it all it held up.' },
      fin_caidos: { es: 'Nadie vuelve al muelle', en: 'No one returns to the quay' }, fin_caidos_dice: { es: 'La barca espera hasta que se le apaga la luz.', en: 'The boat waits until its light goes out.' },
      hay_frasco: { es: 'Un frasco lacrado.', en: 'A sealed flask.' }, hay_polvo: { es: 'Solo polvo.', en: 'Only dust.' }, hay_pista: { es: 'El índice descarta una de las arcas.', en: 'The index rules out one of the coffers.' },
      cae: { es: 'Un pilar se viene abajo y la sala cambia de forma.', en: 'A pillar comes down and the hall changes shape.' },
      despiertan: { es: 'Los que guardaban la sala se levantan.', en: 'Those who kept the hall rise.' },
    },
  } };
  return d;
}
