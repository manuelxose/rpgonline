import type { EncounterDef, TriggerDef } from '../encounter';
import type { EnvironmentDef, MapDef } from '../map';
import { MEMORY, THRESHOLD } from './caldera-plans';

/** The quarry under the lighthouse: light from the lava below, cold ash above it. */
export const CALDERA_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 0,
  sun: { azimuth: 285, elevation: 52, intensity: 1.3, color: '#7794a3' }, ambient: { sky: '#5b6d78', ground: '#7a4226', intensity: 1.2 },
  water: { shallow: '#f47724', deep: '#7a2410' }, fires: { color: '#f47724', power: 1.1 }, rails: 'iron',
  sky: { zenith: '#171a1d', horizon: '#3a2a22' }, fog: { color: '#2a2422', density: 0.005 },
  stone: '#a4aab2', heightFog: { color: '#5a3a2a', height: -2.8, density: 0.22, falloff: 1 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false }, grading: { exposure: 1.12 },
  post: { bloom: 0.6, saturation: 1.05, contrast: 1.1, vignette: 0.42, lift: [0.008, 0.004, 0.002], gain: [1.04, 1, 0.97], dof: 0.25 },
};
/** The archive: lamps over the tables, shadow under the gallery, and the same heat behind the walls. */
export const ARCHIVE_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 0,
  sun: { azimuth: 118, elevation: 56, intensity: 0.9, color: '#9fb0ba' }, ambient: { sky: '#6c7a84', ground: '#5a402c', intensity: 1.15 },
  water: { shallow: '#5c7f88', deep: '#1c3038' }, fires: { color: '#e9a14e', power: 1.05 }, rails: 'iron',
  sky: { zenith: '#101214', horizon: '#241c18' }, fog: { color: '#1f1b19', density: 0.005 },
  stone: '#b6afa5', heightFog: { color: '#4a4038', height: -2.4, density: 0.22, falloff: 1 }, particles: ['dust'], surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false }, grading: { exposure: 1.12 },
  post: { bloom: 0.5, saturation: 1.02, contrast: 1.08, vignette: 0.42, lift: [0.006, 0.005, 0.004], gain: [1.03, 1, 0.98], dof: 0.25 },
};

const say = (text: string, tone: 'info' | 'danger' | 'system' | 'loot' = 'info') => ({ type: 'say' as const, text, tone });
const LIFT_GATE = 'gate_38_21', BRIDGE = ['gate_28_8', 'gate_29_8'], KEEPER_GATES = ['gate_14_3', 'gate_14_4', 'gate_9_8'];
const LEDGE_FALL = [{ x: 39, y: 9 }, { x: 39, y: 10 }];

const DESCENT: EncounterDef = {
  props: [
    { id: 'weight_a', look: 'weight', x: 15, y: 3, name: 'weight_a', holds: 'weight_a_down', solid: true },
    { id: 'weight_b', look: 'weight', x: 31, y: 24, name: 'weight_b', holds: 'weight_b_down', solid: true },
    { id: 'valve', look: 'cooling', x: 31, y: 13, name: 'valve', holds: 'cold_seal', solid: true },
    { id: 'miner_coffer', look: 'coffer', x: 4, y: 14, name: 'miner_coffer', test: 'strength', holds: 'found_miner', fail: [{ type: 'tire', n: 1 }], solid: true },
    { id: 'duct_coffer', look: 'coffer', x: 22, y: 15, name: 'duct_coffer', holds: 'found_duct', solid: true },
  ],
  contents: {
    weight_a_down: { text: 'weight_a_down', do: [...BRIDGE.map((object) => ({ type: 'open' as const, object })), { type: 'objective', id: 'weights', add: 1 }, { type: 'flag', id: 'a' }] },
    weight_b_down: { text: 'weight_b_down', do: [{ type: 'objective', id: 'weights', add: 1 }, { type: 'flag', id: 'b' }] },
    cold_seal: { text: 'cold_seal', do: [{ type: 'goal', id: 'seal' }, { type: 'flag', id: 'cold' }] },
    found_miner: { text: 'found_miner', do: [{ type: 'give', item: 'healing_potion' }] },
    found_duct: { text: 'found_duct', do: [{ type: 'give', item: 'healing_potion' }] },
  },
  goals: [{ id: 'seal', text: 'goal_seal' }],
  points: { chimneys: [{ x: 5, y: 12 }, { x: 11, y: 5 }, { x: 25, y: 4 }, { x: 34, y: 20 }, { x: 26, y: 23 }, { x: 16, y: 13 }] },
  triggers: [
    { id: 'opening', on: { type: 'start' }, do: [...['sima', 'sima_norte', 'sima_sur', 'sima_este'].map((area) => ({ type: 'reveal' as const, area })), say('opening')] },
    { id: 'yard', on: { type: 'enters', area: 'patio' }, do: [say('yard')] },
    { id: 'duct', on: { type: 'enters', area: 'conducto' }, do: [say('duct')] },
    // either weight may go first: the lift needs both, and whichever comes last opens it
    { id: 'power_ab', on: { type: 'flag', id: 'b' }, when: [{ type: 'flag', id: 'a' }], do: [{ type: 'flag', id: 'lift' }] },
    { id: 'power_ba', on: { type: 'flag', id: 'a' }, when: [{ type: 'flag', id: 'b' }], do: [{ type: 'flag', id: 'lift' }] },
    { id: 'lift', on: { type: 'flag', id: 'lift' }, do: [say('lift_ready', 'system'), { type: 'open', object: LIFT_GATE }] },
    // the ledge gives a round's notice before part of it comes down; there is always room to pass
    { id: 'ledge', on: { type: 'enters', area: 'cornisa' }, do: [say('ledge_creaks', 'danger'), { type: 'later', rounds: 1, do: [say('ledge_falls', 'danger'), { type: 'block', cells: LEDGE_FALL }] }] },
    { id: 'wave_1', on: { type: 'round' }, when: [{ type: 'round', from: 4 }], do: [say('wave_1', 'danger'), { type: 'spawn', defId: 'ember_crow', at: 'chimneys', n: 1, perHero: 1, unseen: true }] },
    { id: 'wave_2', on: { type: 'round' }, when: [{ type: 'round', from: 8 }], do: [say('wave_2', 'danger'), { type: 'spawn', defId: 'ember_crow', at: 'chimneys', n: 1, unseen: true }, { type: 'spawn', defId: 'obsidian_pilgrim', at: 'chimneys', n: 1, unseen: true }] },
    { id: 'late', on: { type: 'round' }, when: [{ type: 'clock', share: 0.75 }], do: [say('late', 'danger')] },
    { id: 'up_cold', on: { type: 'enters', area: 'elevador', all: true }, when: [{ type: 'flag', id: 'cold' }], do: [say('up_cold', 'system'), { type: 'end', by: 'heroes', outcome: 'cooled' }] },
    { id: 'up', on: { type: 'enters', area: 'elevador', all: true }, do: [say('up', 'system'), { type: 'end', by: 'heroes', outcome: 'open' }] },
    { id: 'risen', on: { type: 'clock' }, do: [say('risen', 'danger'), { type: 'end', by: 'hollow', outcome: 'setback' }] },
  ],
  outcomes: {
    cooled: { title: 'end_cooled', text: 'end_cooled_told', scene: 'descent', at: LIFT_GATE }, open: { title: 'end_open', text: 'end_open_told', scene: 'descent', at: LIFT_GATE },
    setback: { title: 'end_setback', text: 'end_setback_told', scene: 'buried' }, hollow: { title: 'end_fallen', text: 'end_fallen_told', scene: 'dark' },
  },
  texts: {
    weight_a: { es: 'Contrapeso del puente', en: 'Bridge counterweight' }, weight_b: { es: 'Contrapeso del elevador', en: 'Lift counterweight' },
    valve: { es: 'Válvula de refrigeración', en: 'Cooling valve' }, miner_coffer: { es: 'Arcón de los canteros', en: 'Quarrymen\'s coffer' }, duct_coffer: { es: 'Arcón del conducto', en: 'Duct coffer' },
    goal_seal: { es: 'Abrid la válvula del conducto', en: 'Open the valve in the duct' },
    opening: { es: 'La escalera del faro sigue bajando mucho después de acabarse el faro. Al final no hay suelo: hay una cantera, y en el fondo de la cantera, luz.', en: 'The lighthouse stair goes on down long after the lighthouse has ended. At the bottom there is no floor: there is a quarry, and at the bottom of the quarry, light.' },
    yard: { es: 'Los raíles del patio llegan hasta el borde y siguen un palmo más, en el aire.', en: 'The rails in the yard run up to the edge and go on a hand\'s breadth further, over nothing.' },
    duct: { es: 'Aquí abajo el agua ha pasado hace poco. Quedan charcos, y los charcos humean.', en: 'Water has been through here not long ago. It has left puddles, and the puddles steam.' },
    weight_a_down: { es: 'La piedra baja y las cadenas suben. El puente deja de columpiarse, y la reja del mirador se levanta.', en: 'The stone goes down and the chains go up. The bridge stops swinging, and the gate of the overlook lifts.' },
    weight_b_down: { es: 'El segundo contrapeso cae a plomo. Se oye tocar fondo mucho después.', en: 'The second weight drops straight down. It is a long time before you hear it land.' },
    lift_ready: { es: 'Con las dos piedras abajo, la jaula del elevador se queda quieta y abre.', en: 'With both stones down, the cage of the lift comes to rest and opens.' },
    cold_seal: { es: 'La válvula cede. El agua corre por dentro del muro, hacia arriba, y en algún sitio por encima de vosotros algo caliente protesta.', en: 'The valve gives. Water runs up inside the wall, and somewhere above you something hot complains.' },
    found_miner: { es: 'Un almuerzo de hace trece generaciones, intacto. Debajo, un frasco.', en: 'A lunch thirteen generations old, untouched. Under it, a flask.' },
    found_duct: { es: 'Trapos mojados, para respirar. Y un frasco que alguien pensaba volver a buscar.', en: 'Wet rags, for breathing through. And a flask that someone meant to come back for.' },
    ledge_creaks: { es: 'La cornisa cruje bajo el primero que la pisa. Cae un puñado de grava, y no se la oye llegar.', en: 'The ledge creaks under the first foot on it. A handful of gravel falls, and you do not hear it land.' },
    ledge_falls: { es: 'Media cornisa se descuelga de la pared. Queda la otra media.', en: 'Half of the ledge lets go of the wall. The other half is left.' },
    wave_1: { es: 'Por las chimeneas baja algo que no es humo.', en: 'Something comes down the chimneys that is not smoke.' },
    wave_2: { es: 'La ceniza del patio se pone en pie.', en: 'The ash in the yard gets to its feet.' },
    late: { es: 'La lava ha subido un escalón. Ya no se ve el de abajo.', en: 'The lava has come up a step. You can no longer see the one below.' },
    up_cold: { es: 'La jaula sube despacio. Por la rendija entra aire frío, y huele a papel.', en: 'The cage goes up slowly. Cold air comes in at the crack, and it smells of paper.' },
    up: { es: 'La jaula sube despacio. Por la rendija entra calor, y huele a papel.', en: 'The cage goes up slowly. Heat comes in at the crack, and it smells of paper.' },
    risen: { es: 'La lava llega al patio, se extiende por los raíles y los sigue, como un tren.', en: 'The lava reaches the yard, spreads along the rails and follows them, like a train.' },
    end_cooled: { es: 'Agua por las paredes', en: 'Water in the walls' },
    end_cooled_told: { es: 'El elevador se abre a un atrio con las lámparas encendidas. Detrás de los muros se oye correr el agua. Alguien, al fondo, ha dejado de pasar páginas para escucharla.', en: 'The lift opens on an atrium with its lamps lit. Behind the walls you can hear water running. Someone at the far end has stopped turning pages to listen to it.' },
    end_open: { es: 'Huele a papel', en: 'It smells of paper' },
    end_open_told: { es: 'El elevador se abre a un atrio con las lámparas encendidas. Hace calor de panadería. Alguien, al fondo, pasa páginas.', en: 'The lift opens on an atrium with its lamps lit. It is as warm as a bakery. Someone at the far end is turning pages.' },
    end_setback: { es: 'La escalera de servicio', en: 'The service stair' },
    end_setback_told: { es: 'Subís por un hueco de la pared, con la lava pisándoos los talones. Da al sótano del archivo. Una campana lleva un rato sonando, y es por vosotros.', en: 'You climb through a gap in the wall with the lava at your heels. It comes out in the cellar of the archive. A bell has been ringing for some time, and it is ringing for you.' },
    end_fallen: { es: 'Os suben con el carbón', en: 'Sent up with the coal' },
    end_fallen_told: { es: 'Despertáis en el sótano del archivo, en fila, cada uno con una etiqueta atada al dedo. En las etiquetas está vuestro nombre, y al lado pone: «Duplicado».', en: 'You wake in the cellar of the archive, in a row, each with a label tied to a finger. The labels have your names on them, and beside each name: “Duplicate”.' },
  },
};

const HALL_FIRE = [{ x: 13, y: 17 }, { x: 14, y: 17 }, { x: 13, y: 18 }], HALL_FIRE_2 = [{ x: 14, y: 18 }, { x: 15, y: 18 }, { x: 15, y: 17 }], STORE_FIRE = [{ x: 30, y: 13 }, { x: 31, y: 13 }, { x: 31, y: 14 }];
const PASSAGE = [{ x: 24, y: 16 }, { x: 24, y: 17 }], STAIR_FOOT = [{ x: 31, y: 11 }, { x: 32, y: 11 }];

/** In Act II a party of two or three has fewer hands for the same tougher enemies: the heat climbs one and two less a round. */
const slower: TriggerDef[] = (['start', 'round'] as const).flatMap((on) => [2, 3].map((n) => ({
  id: `slower_${on}_${n}`, on: { type: on }, when: [{ type: 'act', act: 2 }, { type: 'party', min: n, max: n }], repeat: true, do: [{ type: 'gauge', id: 'heat', n: 0, ease: n - 1 }],
})));

/** A brazier is an ordinary prop: closed while it burns, open once it is out, and closed again when he relights it. */
const RESCUE: EncounterDef = {
  props: [
    { id: 'ark', look: 'ark', x: 14, y: 29, name: 'ark', solid: true, repeat: true },
    { id: 'hoist', look: 'ark', x: 3, y: 25, name: 'hoist', solid: true, repeat: true },
    { id: 'brazier_hall', look: 'brazier', x: 16, y: 13, name: 'brazier_hall', holds: 'hall_out', solid: true },
    { id: 'brazier_store', look: 'brazier', x: 30, y: 16, name: 'brazier_store', holds: 'store_out', solid: true },
    { id: 'brazier_copies', look: 'brazier', x: 30, y: 5, name: 'brazier_copies', holds: 'copies_out', solid: true },
    { id: 'valve', look: 'cooling', x: 3, y: 16, name: 'valve', holds: 'cooled', solid: true, repeat: true, rests: 3 },
    { id: 'desk', look: 'coffer', x: 10, y: 24, name: 'desk', holds: 'found_desk', solid: true },
    { id: 'press', look: 'press', x: 33, y: 3, name: 'press', test: 'knowledge', holds: 'found_press', fail: [{ type: 'tire', n: 1 }], solid: true },
  ],
  contents: {
    hall_out: { text: 'hall_out', do: [{ type: 'burn', cells: [...HALL_FIRE, ...HALL_FIRE_2], out: true }, { type: 'flag', id: 'quenched' }] },
    store_out: { text: 'store_out', do: [{ type: 'burn', cells: STORE_FIRE, out: true }, { type: 'flag', id: 'quenched' }] },
    copies_out: { text: 'copies_out', do: [{ type: 'flag', id: 'quenched' }] },
    cooled: { text: 'cooled', do: [{ type: 'gauge', id: 'heat', n: -14 }] },
    found_desk: { text: 'found_desk', do: [{ type: 'give', item: 'healing_potion' }] },
    found_press: { text: 'found_press', do: [{ type: 'give', item: 'healing_potion' }] },
  },
  cargo: {
    id: 'record', name: 'record', look: 'record', stations: [], terminal: 'ark', exits: ['hoist'],
    at: [
      [{ x: 11, y: 22 }, { x: 23, y: 24 }, { x: 22, y: 22 }],
      [{ x: 14, y: 12 }, { x: 19, y: 12 }, { x: 19, y: 17 }],
      [{ x: 33, y: 13 }, { x: 28, y: 19 }],
      [{ x: 33, y: 18 }, { x: 27, y: 12 }],
      [{ x: 32, y: 3 }, { x: 28, y: 3 }],
    ],
  },
  gauges: [{ id: 'heat', name: 'heat', max: 100, start: 14, entered: { cooled: 0, open: 14, setback: 28, hollow: 28 }, perRound: 4, perHero: 1, warn: { at: 72, below: 50 }, grace: 1 }],
  goals: [{ id: 'all', text: 'goal_all', total: 5 }, { id: 'keeper', text: 'goal_keeper' }],
  points: {
    service: [{ x: 4, y: 27 }, { x: 5, y: 26 }, { x: 3, y: 28 }, { x: 5, y: 28 }],
    stacks: [{ x: 24, y: 24 }, { x: 33, y: 19 }, { x: 33, y: 6 }, { x: 6, y: 14 }, { x: 10, y: 14 }, { x: 19, y: 30 }],
  },
  entries: { setback: 'service', hollow: 'service' },
  triggers: [
    { id: 'came_cooled', on: { type: 'start' }, when: [{ type: 'entered', by: ['cooled'] }], do: [say('came_cooled')] },
    { id: 'came_setback', on: { type: 'start' }, when: [{ type: 'entered', by: ['setback', 'hollow'] }], do: [say('came_setback', 'danger')] },
    { id: 'opening', on: { type: 'start' }, do: [say('opening')] },
    // each brazier reaches for what lies in its room every four rounds, the nearest to the door first: a warning, and the flames the next time
    ...([['hall', 'rotonda', 5], ['store', 'almacen', 7], ['copies', 'copias', 9]] as const).map(([id, area, from]) => ({
      id: `eats_${id}`, on: { type: 'round' as const }, when: [{ type: 'round' as const, from, every: 4 }, { type: 'opened' as const, prop: `brazier_${id}`, not: true }], repeat: true, do: [{ type: 'scorch' as const, area }],
    })),
    // the furniture goes a stretch at a time, and only from a brazier that still burns beside it
    { id: 'hall_burns', on: { type: 'gauge', id: 'heat', at: 36 }, when: [{ type: 'opened', prop: 'brazier_hall', not: true }], do: [say('hall_burns', 'danger'), { type: 'burn', cells: HALL_FIRE }] },
    { id: 'hall_spreads', on: { type: 'gauge', id: 'heat', at: 57 }, when: [{ type: 'opened', prop: 'brazier_hall', not: true }], do: [{ type: 'burn', cells: HALL_FIRE_2 }] },
    { id: 'store_burns', on: { type: 'gauge', id: 'heat', at: 50 }, when: [{ type: 'opened', prop: 'brazier_store', not: true }], do: [say('store_burns', 'danger'), { type: 'burn', cells: STORE_FIRE }] },
    { id: 'keeper_out', on: { type: 'flag', id: 'quenched' }, do: [say('keeper_out', 'danger'), ...KEEPER_GATES.map((object) => ({ type: 'open' as const, object })), { type: 'wake', defId: 'veyr' }, { type: 'role', defId: 'veyr', role: { kind: 'hunter' } }] },
    // while he stands he shuts a way with ash, a round after saying so, and never the last one there is
    { id: 'seal_passage', on: { type: 'round' }, when: [{ type: 'flag', id: 'quenched' }, { type: 'alive', defId: 'veyr' }, { type: 'round', from: 5, every: 6 }], repeat: true, do: [say('seal_passage', 'danger'), { type: 'later', rounds: 1, do: [{ type: 'block', cells: PASSAGE }] }, { type: 'later', rounds: 3, do: [{ type: 'clear', cells: PASSAGE }] }] },
    { id: 'seal_stair', on: { type: 'round' }, when: [{ type: 'flag', id: 'quenched' }, { type: 'alive', defId: 'veyr' }, { type: 'round', from: 8, every: 6 }], repeat: true, do: [say('seal_stair', 'danger'), { type: 'later', rounds: 1, do: [{ type: 'block', cells: STAIR_FOOT }] }, { type: 'later', rounds: 3, do: [{ type: 'clear', cells: STAIR_FOOT }] }] },
    { id: 'relit', on: { type: 'round' }, when: [{ type: 'round', from: 9 }, { type: 'alive', defId: 'veyr' }, { type: 'opened', prop: 'brazier_store' }], do: [say('relit', 'danger'), { type: 'close', object: 'brazier_store' }] },
    { id: 'wave', on: { type: 'gauge', id: 'heat', at: 43 }, do: [say('wave', 'danger'), { type: 'spawn', defId: 'ember_crow', at: 'stacks', n: 1, unseen: true }] },
    { id: 'wave_owl', on: { type: 'gauge', id: 'heat', at: 43 }, when: [{ type: 'party', min: 4 }], do: [{ type: 'spawn', defId: 'mausoleum_owl', at: 'stacks', n: 1, unseen: true }] },
    ...slower,
    { id: 'half', on: { type: 'hurt', defId: 'veyr', below: 0.5 }, do: [{ type: 'turn', defId: 'veyr' }, say('half', 'danger'), { type: 'spawn', defId: 'last_taper', at: 'stacks', n: 1, unseen: true }] },
    { id: 'felled', on: { type: 'killed', defId: 'veyr' }, do: [say('felled', 'system'), { type: 'goal', id: 'keeper' }, { type: 'gauge', id: 'heat', n: -20 }] },
    { id: 'counted', on: { type: 'delivered', pool: 'record', lost: false }, repeat: true, do: [{ type: 'objective', id: 'records', add: 1 }, { type: 'goal', id: 'all' }] },
    { id: 'warned', on: { type: 'gauge', id: 'heat', is: 'warned' }, repeat: true, do: [say('warned', 'danger')] },
    { id: 'brim', on: { type: 'gauge', id: 'heat', at: 100 }, repeat: true, do: [say('brim', 'danger')] },
    // out with what is in the arks, once a brazier is out: by the door they came in by, or by the other one
    { id: 'out_whole', on: { type: 'enters', area: ['atrio', 'servicio'], all: true }, when: [{ type: 'flag', id: 'quenched' }, { type: 'cargo', is: 'out', min: 5 }], do: [say('out', 'system'), { type: 'end', by: 'heroes', outcome: 'whole' }] },
    { id: 'out_saved', on: { type: 'enters', area: ['atrio', 'servicio'], all: true }, when: [{ type: 'flag', id: 'quenched' }, { type: 'cargo', is: 'out', min: 3 }], do: [say('out', 'system'), { type: 'end', by: 'heroes', outcome: 'saved' }] },
    // no more to be had, or no more time
    { id: 'no_more', on: { type: 'delivered', pool: 'record' }, repeat: true, when: [{ type: 'cargo', is: 'left', max: 0 }, { type: 'cargo', is: 'out', max: 2 }], do: [{ type: 'flag', id: 'closing' }] },
    { id: 'burst', on: { type: 'gauge', id: 'heat', is: 'broken' }, do: [say('burst', 'danger'), { type: 'flag', id: 'closing' }] },
    { id: 'just_in_time', on: { type: 'flag', id: 'closing' }, when: [{ type: 'flag', id: 'quenched' }, { type: 'cargo', is: 'out', min: 3 }], do: [{ type: 'end', by: 'heroes', outcome: 'saved' }] },
    { id: 'partial', on: { type: 'flag', id: 'closing' }, when: [{ type: 'cargo', is: 'out', min: 1 }], do: [{ type: 'end', by: 'hollow', outcome: 'partial' }] },
    { id: 'burnt', on: { type: 'flag', id: 'closing' }, do: [{ type: 'end', by: 'hollow', outcome: 'burnt' }] },
  ],
  outcomes: {
    whole: { title: 'end_whole', text: 'end_whole_told', scene: 'light' }, saved: { title: 'end_saved', text: 'end_saved_told', scene: 'flight' },
    partial: { title: 'end_partial', text: 'end_partial_told', scene: 'flight' }, burnt: { title: 'end_burnt', text: 'end_burnt_told', scene: 'buried' }, hollow: { title: 'end_taken', text: 'end_taken_told', scene: 'dark' },
  },
  texts: {
    record: { es: 'un registro', en: 'a register' }, heat: { es: 'El calor', en: 'The heat' },
    ark: { es: 'Arca de evacuación', en: 'Evacuation ark' }, hoist: { es: 'Arca del montaplatos', en: 'Dumb waiter ark' },
    brazier_hall: { es: 'Brasero de la rotonda', en: 'Rotunda brazier' }, brazier_store: { es: 'Brasero del almacén', en: 'Store brazier' }, brazier_copies: { es: 'Brasero de las copias', en: 'Copies brazier' },
    valve: { es: 'Válvula de ventilación', en: 'Ventilation valve' }, desk: { es: 'Cajón del catalogador', en: 'Cataloguer\'s drawer' }, press: { es: 'Prensa de copias', en: 'Copying press' },
    goal_all: { es: 'Sacad los cinco registros', en: 'Bring out all five registers' }, goal_keeper: { es: 'Derribad a Veyr', en: 'Bring down Veyr' },
    came_cooled: { es: 'Los muros gotean. El agua que soltasteis abajo ha llegado antes que vosotros.', en: 'The walls are dripping. The water you let go below has got here before you.' },
    came_setback: { es: 'La campana no para. Los braseros llevan rato encendidos, y el aire del sótano ya quema al tragarlo.', en: 'The bell does not stop. The braziers have been lit for some time, and the cellar air already burns going down.' },
    opening: { es: 'Son estantes hasta donde alcanza la luz. Junto a cada pasillo hay un brasero, y junto a cada brasero, una silla. Alguien ha estado leyendo cada página antes de quemarla.', en: 'There are shelves as far as the light goes. By every aisle stands a brazier, and by every brazier a chair. Someone has been reading each page before burning it.' },
    hall_out: { es: 'El brasero de la rotonda se apaga con un suspiro largo. En la ceniza se lee todavía media frase.', en: 'The rotunda brazier goes out with a long sigh. In the ash you can still read half a sentence.' },
    store_out: { es: 'Tapáis el brasero del almacén con su propia tapa. Estaba al lado, limpia, sin estrenar.', en: 'You cover the store brazier with its own lid. It was right there beside it, clean, never used.' },
    copies_out: { es: 'El brasero de las copias se ahoga. Debajo hay una lista de lo quemado, con muy buena letra.', en: 'The copies brazier chokes. Under it there is a list of what has been burnt, in a very fine hand.' },
    cooled: { es: 'La válvula gira y el aire del sótano sube por los conductos. Arriba, las llamas se agachan.', en: 'The valve turns and the cellar air goes up the ducts. Above, the flames duck.' },
    found_desk: { es: 'Plumas, lacre, un frasco. Y una nota: «No le digáis que falta el trece».', en: 'Pens, sealing wax, a flask. And a note: “Do not tell him that thirteen is missing.”' },
    found_press: { es: 'La última copia sigue en la prensa, en blanco. Detrás hay un frasco.', en: 'The last copy is still in the press, blank. Behind it there is a flask.' },
    hall_burns: { es: 'Prende la primera mesa de la rotonda. Los libros de encima se abren solos con el calor, como si quisieran que alguien los acabase.', en: 'The first table in the rotunda catches. The books on it open by themselves in the heat, as if they wanted someone to finish them.' },
    store_burns: { es: 'El fuego entra en el almacén por los estantes de abajo, donde nadie mira.', en: 'The fire gets into the stores by the bottom shelves, where nobody looks.' },
    keeper_out: { es: 'Se alzan dos rejas. Sale un hombre muy alto con el pecho encendido y un libro bajo el brazo. Marca la página antes de dejarlo.', en: 'Two gates go up. A very tall man comes out, with his chest alight and a book under his arm. He marks the page before he puts it down.' },
    seal_passage: { es: 'Veyr sopla sobre la palma de la mano. La ceniza empieza a juntarse en el paso del almacén.', en: 'Veyr blows across the palm of his hand. Ash begins to gather in the way to the stores.' },
    seal_stair: { es: 'La ceniza cae ahora sobre la escalera de las copias. Al principio parece nieve.', en: 'Now the ash is falling on the stair to the copies. At first it looks like snow.' },
    relit: { es: 'Veyr pasa junto al brasero del almacén y lo enciende con un dedo, sin detenerse, como quien enciende la luz al entrar.', en: 'Veyr walks past the store brazier and lights it with one finger, without stopping, like someone turning up a lamp on the way in.' },
    wave: { es: 'En lo alto de los estantes se abren unos ojos. Luego, otros.', en: 'High on the shelves a pair of eyes opens. Then another.' },
    half: { es: 'La máscara de Veyr se raja. «Los he leído todos», dice. «No queréis llevároslos».', en: 'Veyr\'s mask cracks. “I have read them all,” he says. “You do not want to take them.”' },
    felled: { es: 'Veyr se arrodilla y se apaga despacio, de fuera adentro. El libro que llevaba no tiene ni una quemadura.', en: 'Veyr kneels and goes out slowly, from the outside in. The book he was carrying has not a single burn.' },
    warned: { es: 'El aire tiembla. Los lomos de los libros empiezan a sudar cola.', en: 'The air is shaking. The spines of the books begin to sweat glue.' },
    brim: { es: 'El techo se pone rojo. Queda una ronda.', en: 'The ceiling turns red. One round remains.' },
    out: { es: 'Las arcas se cierran y suben solas. La última golpea en cada piso, como contando.', en: 'The arks shut and go up by themselves. The last one knocks at every floor, as if counting.' },
    burst: { es: 'El archivo arde entero y a la vez, sin ruido, como una idea.', en: 'The whole archive burns at once, without a sound, like an idea.' },
    end_whole: { es: 'Los cinco', en: 'All five' },
    end_whole_told: { es: 'Arriba, en el faro, abrís las arcas. Son cinco registros de la misma noche, contada por cinco manos. No coinciden en nada, salvo en un nombre.', en: 'Up in the lighthouse you open the arks. They are five registers of the same night, told by five hands. They agree on nothing but one name.' },
    end_saved: { es: 'Lo bastante', en: 'Enough' },
    end_saved_told: { es: 'Arriba, en el faro, abrís las arcas. Falta el final y falta el principio. Lo de en medio se entiende demasiado bien.', en: 'Up in the lighthouse you open the arks. The end is missing, and so is the beginning. The middle is all too clear.' },
    end_partial: { es: 'Hojas sueltas', en: 'Loose leaves' },
    end_partial_told: { es: 'Salís con lo que cabía debajo del abrigo. Son hojas sueltas, sin numerar. Alguien tendrá que decidir en qué orden pasaron las cosas.', en: 'You come out with what would fit under a coat. They are loose leaves, unnumbered. Someone will have to decide in what order things happened.' },
    end_burnt: { es: 'Ceniza legible', en: 'Legible ash' },
    end_burnt_told: { es: 'Durante tres días cae ceniza sobre el valle. Si se coge un copo con cuidado, se lee una palabra. Los niños las coleccionan.', en: 'For three days ash falls on the valley. If you catch a flake with care, you can read a word on it. The children collect them.' },
    end_taken: { es: 'Consulta en sala', en: 'For consultation only' },
    end_taken_told: { es: 'Despertáis en la orilla, con las manos vacías y manchadas de tinta. En la palma de cada uno hay una signatura. Corresponde a un estante que ya no existe.', en: 'You wake on the shore, with your hands empty and stained with ink. On each palm there is a shelf mark. It belongs to a shelf that no longer exists.' },
  },
};

export const CALDERA_THRESHOLD: MapDef = {
  id: 'caldera_threshold', name: 'El Umbral de Obsidiana', environment: CALDERA_LIGHT, ...THRESHOLD,
  intro: 'Debajo del faro hay una cantera. Debajo de la cantera, lo que la cantera estaba tapando.',
  startArea: 'vestibulo', keyArea: 'patio', bossArea: 'ascenso',
  areas: [
    { id: 'vestibulo', name: 'El vestíbulo de ceniza', rect: { x0: 2, y0: 18, x1: 10, y1: 27 } },
    { id: 'patio', name: 'El patio de extracción', rect: { x0: 3, y0: 8, x1: 17, y1: 17 } },
    { id: 'contrapesos', name: 'Los contrapesos', rect: { x0: 9, y0: 2, x1: 23, y1: 7 } },
    { id: 'mirador', name: 'El mirador oriental', rect: { x0: 24, y0: 2, x1: 32, y1: 8 } },
    { id: 'puente', name: 'El puente suspendido', rect: { x0: 28, y0: 9, x1: 29, y1: 17 }, floor: 1 },
    { id: 'conducto', name: 'El conducto de refrigeración', rect: { x0: 18, y0: 9, x1: 22, y1: 17 } },
    { id: 'valvula', name: 'La cámara de la válvula', rect: { x0: 23, y0: 12, x1: 31, y1: 14 }, floor: 0 },
    { id: 'sima_norte', name: 'La sima', rect: { x0: 23, y0: 9, x1: 31, y1: 11 }, floor: 0 },
    { id: 'sima_sur', name: 'La sima', rect: { x0: 23, y0: 15, x1: 31, y1: 17 }, floor: 0 },
    { id: 'pie_escala', name: 'El pie de la escala', rect: { x0: 18, y0: 8, x1: 23, y1: 8 } },
    { id: 'cornisa_norte', name: 'El arranque de la cornisa', rect: { x0: 33, y0: 3, x1: 37, y1: 4 } },
    { id: 'cornisa', name: 'La cornisa exterior', rect: { x0: 38, y0: 3, x1: 39, y1: 17 } },
    { id: 'sima_este', name: 'La sima', rect: { x0: 32, y0: 9, x1: 37, y1: 17 } },
    { id: 'sima', name: 'La sima', rect: { x0: 11, y0: 18, x1: 23, y1: 27 } },
    { id: 'ascenso', name: 'La sala de ascenso', rect: { x0: 24, y0: 18, x1: 36, y1: 26 } },
    { id: 'rellano', name: 'El rellano del elevador', rect: { x0: 37, y0: 18, x1: 39, y1: 21 } },
    { id: 'elevador', name: 'El elevador', rect: { x0: 37, y0: 22, x1: 39, y1: 24 } },
  ],
  heroSpawns: [{ x: 6, y: 23 }, { x: 5, y: 22 }, { x: 5, y: 24 }, { x: 4, y: 23 }],
  links: [{ kind: 'ladder', cells: [{ x: 20, y: 8 }, { x: 20, y: 7 }], cost: 2 }],
  rules: { falls: true, fallLevels: 3, highGroundRange: 1 },
  enemies: [
    { defId: 'obsidian_pilgrim', x: 12, y: 12 }, { defId: 'cauldron_mastiff', x: 9, y: 11 }, { defId: 'obsidian_pilgrim', x: 15, y: 13, party: 3 },
    { defId: 'ember_crow', x: 26, y: 5 }, { defId: 'obsidian_pilgrim', x: 29, y: 5 }, { defId: 'ember_crow', x: 30, y: 3, party: 4 },
    { defId: 'ember_crow', x: 24, y: 13 },
    { defId: 'obsidian_pilgrim', x: 30, y: 21, role: { kind: 'guard', area: 'ascenso' } }, { defId: 'cauldron_mastiff', x: 27, y: 23, role: { kind: 'guard', area: 'ascenso' }, party: 3 },
  ],
  reinforcementSpawns: [], loot: {}, clock: { rule: 'round', limit: 18 }, decor: [
    // the rock: columns standing in the lava and along what is left of the banks
    { kind: 'basalt_a', x: 19, y: 10, face: 'S', scale: 1.5 }, { kind: 'basalt_a', x: 24, y: 9, face: 'S', scale: 1.7 }, { kind: 'basalt_b', x: 26, y: 10, face: 'E', scale: 1.6 }, { kind: 'basalt_a', x: 33, y: 9, face: 'S', scale: 1.6 }, { kind: 'basalt_b', x: 36, y: 11, face: 'W', scale: 1.7 }, { kind: 'basalt_a', x: 37, y: 15, face: 'W', scale: 1.5 },
    { kind: 'basalt_b', x: 34, y: 17, face: 'N', scale: 1.4 },
    { kind: 'basalt_a', x: 24, y: 16, face: 'N', scale: 1.4 }, { kind: 'basalt_b', x: 32, y: 16, face: 'E', scale: 1.5 }, { kind: 'basalt_c', x: 26, y: 16, face: 'S', scale: 1.4 }, { kind: 'basalt_c', x: 34, y: 13, face: 'E', scale: 1.5 }, { kind: 'basalt_a', x: 22, y: 22, face: 'W', scale: 1.9 }, { kind: 'basalt_a', x: 22, y: 25, face: 'W', scale: 1.6 },
    { kind: 'basalt_b', x: 21, y: 19, face: 'S', scale: 1.8 }, { kind: 'basalt_a', x: 19, y: 26, face: 'N', scale: 1.5 },
    { kind: 'basalt_b', x: 14, y: 26, face: 'N', scale: 1.5 }, { kind: 'basalt_a', x: 12, y: 20, face: 'E', scale: 1.3 }, { kind: 'basalt_c', x: 16, y: 22, face: 'S', scale: 1.6 }, { kind: 'basalt_b', x: 18, y: 18, face: 'S', scale: 1.5 }, { kind: 'basalt_c', x: 20, y: 23, face: 'W', scale: 1.3 }, { kind: 'basalt_b', x: 21, y: 16, face: 'S' },
    { kind: 'basalt_b', x: 25, y: 12, face: 'S' }, { kind: 'basalt_c', x: 4, y: 22, face: 'E' }, { kind: 'basalt_b', x: 26, y: 25, face: 'N' }, { kind: 'basalt_c', x: 34, y: 25, face: 'W' },
    // what hangs over it, and the cold light that finds its way down to the high floors
    { kind: 'bridge_chains', x: 29, y: 8, face: 'N' }, { kind: 'light_shaft', x: 26, y: 4, face: 'S' }, { kind: 'light_shaft', x: 30, y: 5, face: 'S' }, { kind: 'light_shaft', x: 27, y: 21, face: 'S' }, { kind: 'light_shaft', x: 33, y: 23, face: 'S' }, { kind: 'light_shaft', x: 38, y: 6, face: 'S' },
    { kind: 'light_shaft', x: 13, y: 5, face: 'S' },
    // the quarry: a line of rails across the yard, and what they left on it
    { kind: 'mine_rails', x: 5, y: 14, face: 'E' }, { kind: 'mine_rails', x: 6, y: 14, face: 'E' }, { kind: 'mine_rails', x: 7, y: 14, face: 'E' }, { kind: 'mine_rails', x: 8, y: 14, face: 'E' }, { kind: 'mine_rails', x: 9, y: 14, face: 'E' }, { kind: 'mine_rails', x: 10, y: 14, face: 'E' },
    { kind: 'mine_rails', x: 11, y: 14, face: 'E' }, { kind: 'mine_rails', x: 12, y: 14, face: 'E' }, { kind: 'mine_rails', x: 13, y: 14, face: 'E' }, { kind: 'mine_rails', x: 14, y: 14, face: 'E' }, { kind: 'mine_rails', x: 15, y: 14, face: 'E' }, { kind: 'mine_cart', x: 9, y: 14, face: 'E' },
    { kind: 'coal_heap', x: 10, y: 14, face: 'S' }, { kind: 'mine_cart', x: 6, y: 10, face: 'S' }, { kind: 'crates', x: 7, y: 10, face: 'S' }, { kind: 'barrel_group', x: 14, y: 11, face: 'S' }, { kind: 'fire_basket', x: 15, y: 11, face: 'S' }, { kind: 'fire_basket', x: 5, y: 15, face: 'S' },
    { kind: 'workbench', x: 16, y: 16, face: 'N' },
    { kind: 'crane', x: 11, y: 2, face: 'S' }, { kind: 'store_shelf', x: 19, y: 2, face: 'S' }, { kind: 'coal_heap', x: 10, y: 6, face: 'E' }, { kind: 'fire_basket', x: 25, y: 7, face: 'S' }, { kind: 'crates', x: 31, y: 2, face: 'S' }, { kind: 'fire_basket', x: 30, y: 25, face: 'N' },
    { kind: 'barrel_group', x: 9, y: 25, face: 'W' }, { kind: 'fire_basket', x: 5, y: 26, face: 'N' }, { kind: 'arms_spilt', x: 8, y: 21, face: 'S' }, { kind: 'rubble_heap', x: 12, y: 16, face: 'S' },
    { kind: 'bay_chains', x: 13, y: 2, face: 'S' }, { kind: 'bay_pipes', x: 16, y: 2, face: 'S' }, { kind: 'bay_chains', x: 28, y: 2, face: 'S' }, { kind: 'bay_hearth', x: 5, y: 9, face: 'S' }, { kind: 'bay_pipes', x: 3, y: 13, face: 'E' }, { kind: 'bay_chains', x: 2, y: 24, face: 'E' },
    { kind: 'bay_pipes', x: 9, y: 5, face: 'E' }, { kind: 'bay_banner', x: 26, y: 2, face: 'S' }, { kind: 'bay_chains', x: 37, y: 23, face: 'E' }, { kind: 'bay_pipes', x: 34, y: 3, face: 'S' },
  ],
  objectives: [{ id: 'weights', text: 'Baja los dos contrapesos', total: 2 }, { id: 'lift', text: 'Subid todos al elevador', total: 1 }],
  mission: { next: { mapId: 'caldera_archive' }, encounter: DESCENT },
};

export const CALDERA_ARCHIVE: MapDef = {
  id: 'caldera_archive', name: 'La Última Memoria', environment: ARCHIVE_LIGHT, ...MEMORY,
  intro: 'Arrizon guardó aquí todo lo que no quería olvidar. Luego dejó a alguien encargado de recordarlo por él.',
  startArea: 'atrio', keyArea: 'rotonda', bossArea: 'custodio',
  areas: [
    { id: 'atrio', name: 'El atrio de custodia', rect: { x0: 12, y0: 26, x1: 21, y1: 32 } },
    { id: 'catalogos', name: 'La sala de catálogos', rect: { x0: 9, y0: 21, x1: 24, y1: 25 } },
    { id: 'galeria', name: 'La galería aérea', rect: { x0: 10, y0: 7, x1: 25, y1: 18 }, floor: 1 },
    { id: 'rotonda', name: 'La rotonda de lectura', rect: { x0: 10, y0: 9, x1: 23, y1: 20 }, floor: 0 },
    { id: 'rotonda_norte', name: 'El fondo de la rotonda', rect: { x0: 13, y0: 7, x1: 20, y1: 8 }, floor: 0 },
    { id: 'pasarela', name: 'El paso de la galería', rect: { x0: 21, y0: 7, x1: 23, y1: 8 }, floor: 0 },
    { id: 'escalera_custodio', name: 'La escalera del custodio', rect: { x0: 10, y0: 7, x1: 12, y1: 8 }, floor: 0 },
    { id: 'custodio', name: 'La cámara del custodio', rect: { x0: 2, y0: 2, x1: 9, y1: 10 } },
    { id: 'antecamara', name: 'La antecámara', rect: { x0: 10, y0: 2, x1: 13, y1: 6 } },
    { id: 'pasadizo', name: 'El pasadizo del custodio', rect: { x0: 14, y0: 2, x1: 23, y1: 4 } },
    { id: 'pasadizo_este', name: 'El pasadizo del almacén', rect: { x0: 24, y0: 2, x1: 25, y1: 11 }, floor: 0 },
    { id: 'copias', name: 'La cámara de copias', rect: { x0: 26, y0: 2, x1: 34, y1: 10 } },
    { id: 'paso_almacen', name: 'El paso del almacén', rect: { x0: 24, y0: 12, x1: 25, y1: 20 }, floor: 0 },
    { id: 'almacen', name: 'El almacén de registros', rect: { x0: 26, y0: 11, x1: 34, y1: 20 } },
    { id: 'ventilacion', name: 'El cuarto de ventilación', rect: { x0: 2, y0: 12, x1: 9, y1: 19 } },
    { id: 'servicio', name: 'El acceso de servicio', rect: { x0: 2, y0: 20, x1: 7, y1: 30 } },
  ],
  heroSpawns: [{ x: 16, y: 30 }, { x: 17, y: 31 }, { x: 15, y: 31 }, { x: 18, y: 30 }],
  links: [{ kind: 'tunnel', cells: [{ x: 6, y: 18 }, { x: 33, y: 19 }], cost: 4 }],
  rules: { falls: true, fallLevels: 3, highGroundRange: 1 },
  enemies: [
    { defId: 'veyr', x: 4, y: 4, role: { kind: 'guard', area: 'custodio' } },
    { defId: 'last_taper', x: 16, y: 10, party: 3 }, { defId: 'last_taper', x: 29, y: 12, party: 4 }, { defId: 'mausoleum_owl', x: 20, y: 15, party: 4 }, { defId: 'obsidian_pilgrim', x: 6, y: 15 },
    { defId: 'obsidian_pilgrim', x: 27, y: 18, party: 3 }, { defId: 'last_taper', x: 31, y: 4, party: 4 }, { defId: 'mausoleum_owl', x: 13, y: 15, party: 4 },
  ],
  // nobody else comes in: what presses here is the heat, and the Hollow's cards would double the fight
  reinforcementSpawns: [], loot: {}, decor: [
    // the round shelves, in an arc about the middle of the reading room
    { kind: 'stacks_curve', x: 11.61, y: 14.26, face: 'S', turn: 93 }, { kind: 'stacks_curve', x: 13.55, y: 10.09, face: 'S', turn: 37 }, { kind: 'stacks_curve', x: 19.45, y: 10.09, face: 'S', turn: -37 },
    { kind: 'candelabrum', x: 13.35, y: 11.35, face: 'S' }, { kind: 'candelabrum', x: 19.65, y: 11.35, face: 'S' }, { kind: 'candelabrum', x: 12.35, y: 16.35, face: 'S' }, { kind: 'candelabrum', x: 20, y: 18, face: 'S' }, { kind: 'candelabrum', x: 14, y: 20, face: 'S' }, { kind: 'light_shaft', x: 17, y: 14, face: 'S' },
    { kind: 'study_table', x: 18, y: 15, face: 'S' }, { kind: 'study_table', x: 15, y: 15, face: 'S' }, { kind: 'armillary', x: 18, y: 12, face: 'S' }, { kind: 'carpet', x: 16, y: 14, face: 'S' }, { kind: 'loose_leaves', x: 13, y: 17, face: 'S' }, { kind: 'loose_leaves', x: 15, y: 17, face: 'E' },
    { kind: 'loose_leaves', x: 14, y: 18, face: 'N' }, { kind: 'loose_leaves', x: 17, y: 11, face: 'W' }, { kind: 'loose_leaves', x: 20, y: 13, face: 'S' }, { kind: 'loose_leaves', x: 30, y: 13, face: 'E' }, { kind: 'loose_leaves', x: 31, y: 14, face: 'S' }, { kind: 'loose_leaves', x: 29, y: 5, face: 'N' },
    { kind: 'loose_leaves', x: 4, y: 6, face: 'E' }, { kind: 'loose_leaves', x: 16, y: 28, face: 'W' },
    // catalogues and atrium
    { kind: 'study_table', x: 12, y: 22, face: 'S' }, { kind: 'reading_desk', x: 15, y: 23, face: 'S' }, { kind: 'bookcase', x: 21, y: 24, face: 'N' }, { kind: 'candelabrum', x: 18, y: 22, face: 'S' }, { kind: 'bookcase', x: 12, y: 24, face: 'N' }, { kind: 'crates', x: 20, y: 31, face: 'N' },
    { kind: 'barrel_group', x: 13, y: 31, face: 'N' }, { kind: 'tomes', x: 20, y: 28, face: 'W' }, { kind: 'carpet', x: 16, y: 31, face: 'S' }, { kind: 'bookcase', x: 18, y: 24, face: 'E' }, { kind: 'bookcase', x: 15, y: 25, face: 'N' },
    { kind: 'bay_shelf', x: 9, y: 21, face: 'S' }, { kind: 'bay_shelf', x: 22, y: 21, face: 'S' }, { kind: 'bay_shelf', x: 9, y: 22, face: 'E' }, { kind: 'bay_shelf', x: 9, y: 24, face: 'E' }, { kind: 'bay_shelf', x: 10, y: 25, face: 'N' }, { kind: 'bay_shelf', x: 12, y: 25, face: 'N' },
    { kind: 'bay_shelf', x: 21, y: 25, face: 'N' }, { kind: 'bay_shelf', x: 23, y: 25, face: 'N' }, { kind: 'bay_banner', x: 12, y: 27, face: 'S' }, { kind: 'bay_banner', x: 20, y: 27, face: 'S' }, { kind: 'bay_window', x: 12, y: 29, face: 'E' }, { kind: 'bay_shelf', x: 12, y: 31, face: 'E' },
    { kind: 'bay_shelf', x: 15, y: 32, face: 'N' }, { kind: 'bay_shelf', x: 18, y: 32, face: 'N' },
    // stores and copies
    { kind: 'store_shelf', x: 34, y: 13, face: 'W' }, { kind: 'store_shelf', x: 34, y: 16, face: 'W' }, { kind: 'store_shelf', x: 34, y: 18, face: 'W' }, { kind: 'store_shelf', x: 27, y: 15, face: 'E' }, { kind: 'store_shelf', x: 27, y: 16, face: 'E' }, { kind: 'store_shelf', x: 30, y: 18, face: 'S' },
    { kind: 'store_shelf', x: 31, y: 18, face: 'S' }, { kind: 'crates', x: 33, y: 20, face: 'N' }, { kind: 'bookcase', x: 32, y: 16, face: 'S' }, { kind: 'crates', x: 32, y: 19, face: 'N' }, { kind: 'barrel_group', x: 27, y: 20, face: 'N' }, { kind: 'candelabrum', x: 28, y: 13, face: 'S' },
    { kind: 'bay_shelf', x: 27, y: 11, face: 'S' }, { kind: 'bay_shelf', x: 26, y: 14, face: 'E' }, { kind: 'bay_shelf', x: 29, y: 20, face: 'N' }, { kind: 'bay_shelf', x: 31, y: 20, face: 'N' },
    { kind: 'reading_desk', x: 29, y: 3, face: 'S' }, { kind: 'study_table', x: 32, y: 6, face: 'N' }, { kind: 'tomes', x: 29, y: 7, face: 'N' }, { kind: 'candelabrum', x: 34, y: 5, face: 'S' }, { kind: 'bay_window', x: 29, y: 2, face: 'S' }, { kind: 'bay_shelf', x: 27, y: 2, face: 'S' },
    { kind: 'bay_shelf', x: 31, y: 2, face: 'S' }, { kind: 'bay_shelf', x: 27, y: 4, face: 'E' },
    // the keeper: his hearth, his table, and the way round to him
    { kind: 'bay_hearth', x: 5, y: 2, face: 'S' }, { kind: 'bay_shelf', x: 3, y: 2, face: 'S' }, { kind: 'bay_shelf', x: 7, y: 2, face: 'S' }, { kind: 'bay_shelf', x: 9, y: 2, face: 'S' }, { kind: 'bay_window', x: 11, y: 2, face: 'S' }, { kind: 'bay_shelf', x: 2, y: 4, face: 'E' },
    { kind: 'bay_shelf', x: 2, y: 6, face: 'E' }, { kind: 'bay_shelf', x: 2, y: 8, face: 'E' }, { kind: 'study_table', x: 8, y: 3, face: 'S' }, { kind: 'candelabrum', x: 3, y: 7, face: 'S' }, { kind: 'tomes', x: 6, y: 9, face: 'W' }, { kind: 'tomes', x: 11, y: 3, face: 'S' },
    { kind: 'candelabrum', x: 12, y: 5, face: 'S' }, { kind: 'tomes', x: 19, y: 4, face: 'N' }, { kind: 'bay_shelf', x: 16, y: 3, face: 'S' }, { kind: 'bay_shelf', x: 20, y: 3, face: 'S' },
    // vents and service way
    { kind: 'bay_pipes', x: 3, y: 13, face: 'S' }, { kind: 'bay_pipes', x: 5, y: 13, face: 'S' }, { kind: 'bay_pipes', x: 2, y: 16, face: 'E' }, { kind: 'bay_chains', x: 2, y: 18, face: 'E' }, { kind: 'floor_pipes', x: 5, y: 14, face: 'S' }, { kind: 'coal_heap', x: 7, y: 19, face: 'W' },
    { kind: 'fire_basket', x: 6, y: 24, face: 'S' }, { kind: 'crates', x: 6, y: 29, face: 'W' }, { kind: 'bay_chains', x: 2, y: 24, face: 'E' }, { kind: 'bay_pipes', x: 2, y: 27, face: 'E' },
  ],
  objectives: [{ id: 'records', text: 'Lleva tres registros a las arcas y apaga un brasero', total: 3 }, { id: 'out', text: 'Salid todos por el atrio o por el acceso de servicio', total: 1 }],
  mission: { encounter: RESCUE },
};
