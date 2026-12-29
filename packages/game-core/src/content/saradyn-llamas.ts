import type { EnvironmentDef, MapDef } from '../map';
import type { ActionDef } from '../encounter';
import { MONASTERY, MONASTERY_AREAS } from './saradyn-plans';

/** A monastery on a crag, on fire before dawn: cold sky from the north-west, everything else lit by what burns. */
export const BURNING_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 5,
  sun: { azimuth: 300, elevation: 50, intensity: 1.5, color: '#8fa9d6' }, ambient: { sky: '#5d6f92', ground: '#8a4422', intensity: 1.35 },
  water: { shallow: '#3fb891', deep: '#0f3f36' }, fires: { color: '#ff8a34', power: 1.1 },
  sky: { zenith: '#10131c', horizon: '#3a2018' }, fog: { color: '#241815', density: 0.004 },
  stone: '#b8aea0', heightFog: { color: '#4a2c24', height: -2.4, density: 0.2, falloff: 1 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false }, grading: { exposure: 1.14 },
  post: { bloom: 0.6, saturation: 1.06, contrast: 1.1, vignette: 0.42, lift: [0.004, 0.005, 0.01], gain: [1.04, 1, 0.97], dof: 0.22 },
};

const say = (text: string, tone: 'info' | 'danger' | 'system' | 'loot' = 'info'): ActionDef => ({ type: 'say', text, tone });
/** The red door gives way once both are true, whichever comes last. */
const RED_DOOR: ActionDef[] = [say('door_open', 'system'), { type: 'open', object: 'gate_27_19' }, { type: 'open', object: 'gate_28_19' }];

/**
 * Saradyn in flames: the floors fall behind Alric, who comes in after the party and cannot be put down; the monks' hoods hide Helena and
 * Tyrus, and the red door asks for a key and for Eliza's fall. Last mission of Herederos de Sangre (blood-books.ts): docs/art/saradyn/PLANO.md.
 */
export const SARADYN_BURNING: MapDef = {
  id: 'saradyn_monastery', name: 'Saradyn en llamas', environment: BURNING_LIGHT, ...MONASTERY,
  intro: 'El monasterio arde desde el campanario hasta la cripta. Alguien ha encendido las lámparas de abajo antes de prender lo de arriba.',
  startArea: 'entrada', keyArea: 'cruce', bossArea: 'profundidades', areas: MONASTERY_AREAS,
  heroSpawns: [{ x: 35, y: 4 }, { x: 36, y: 4 }, { x: 35, y: 5 }, { x: 36, y: 5 }],
  // the smoke of the hole parts the ring (8 and up) from the crypt (0 and 1)
  rules: { falls: true, fallLevels: 3, highGroundRange: 1, verticalRange: true, haze: 5 },
  names: { drowned: 'Zombie', veil_spider: 'Cave Spider', hollow_guard: 'Reanimate', ashen_cultist: 'Flesh Moulder' },
  enemies: [
    { defId: 'eliza', x: 28, y: 30, extraHp: [0, 9, 12] }, // her sheet's, but for two heroes
    { defId: 'drowned', x: 14, y: 4 }, { defId: 'drowned', x: 18, y: 5 }, { defId: 'drowned', x: 15, y: 6, party: 3 },
    { defId: 'veil_spider', x: 17, y: 25 }, { defId: 'veil_spider', x: 15, y: 27 }, { defId: 'veil_spider', x: 19, y: 25, party: 3 },
    // two find Eliza alone down there, three with half her guard
    { defId: 'hollow_guard', x: 25, y: 26, party: 3 }, { defId: 'hollow_guard', x: 30, y: 26, party: 4 }, { defId: 'ashen_cultist', x: 26, y: 22, party: 3 }, { defId: 'ashen_cultist', x: 29, y: 23, party: 4 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [], objectives: [{ id: 'out', text: 'Saca a Tyrus por la puerta roja', total: 1 }],
  mission: { encounter: {
    points: { door: [36, 35, 34, 37].flatMap((x) => [5, 4, 3, 6].map((y) => ({ x, y }))) /* by the door first; the whole room, or whoever stays there keeps him out */, crosses: [{ x: 27, y: 25 }, { x: 28, y: 25 }, { x: 27, y: 26 }, { x: 28, y: 26 }] },
    sinking: { by: 'alric', safe: ['profundidades', 'salida'], landing: 'crosses', harm: 2 },
    undying: { by: 'alric', perHero: 3, immune: ['immobilized'] },
    tokens: {
      name: 'hood', figure: 'saradyn_monk', most: 5, lying: ['red', 'red', 'red', 'red', 'blue', 'blue', 'blue', 'blue'], carried: ['green', 'white'],
      at: [[12, 4], [3, 14], [14, 18], [35, 12], [37, 24], [20, 24], [7, 38], [14, 40]].map(([x, y]) => ({ x: x!, y: y! })),
      shown: {
        red: { text: 'monk', figure: 'saradyn_monk' }, blue: { text: 'monk', figure: 'saradyn_monk' },
        green: { text: 'helena', figure: 'saradyn_helena', do: [say('helena_light', 'system'), { type: 'burst', reach: 3, harm: 2, heal: 2, rest: 2 }] },
        white: { text: 'tyrus', figure: 'saradyn_boy', do: [say('tyrus_taken', 'danger'), { type: 'end', by: 'hollow', outcome: 'taken' }] },
      },
    },
    sealed: 'door_shut',
    props: [
      { id: 'search_reliquary', look: 'coffer', x: 18, y: 7, name: 'reliquary', pool: 'search', solid: true },
      { id: 'search_bones', look: 'satchel', x: 4, y: 8, name: 'satchel', pool: 'search' },
      { id: 'search_font', look: 'bundle', x: 39, y: 33, name: 'bundle', pool: 'search', party: 3 },
      { id: 'search_kitchen', look: 'coffer', x: 21, y: 41, name: 'chest', pool: 'search', solid: true, party: 4 },
      { id: 'search_crypt_west', look: 'coffer', x: 23, y: 20, name: 'reliquary', pool: 'search', solid: true },
      { id: 'search_crypt_east', look: 'satchel', x: 32, y: 20, name: 'satchel', pool: 'search' },
      { id: 'search_crypt_south', look: 'coffer', x: 32, y: 31, name: 'chest', pool: 'search', solid: true },
    ],
    pools: { search: ['key', 'draught', 'draught', 'water', 'water', 'ash', 'ash'] },
    contents: {
      key: { text: 'found_key', do: [{ type: 'goal', id: 'key' }, { type: 'flag', id: 'key' }] },
      draught: { text: 'found_draught', do: [{ type: 'give', item: 'healing_potion' }] },
      water: { text: 'found_water', do: [{ type: 'give', item: 'water_skin' }] },
      ash: { text: 'found_ash' },
    },
    goals: [{ id: 'key', text: 'goal_key' }, { id: 'eliza', text: 'goal_eliza' }],
    triggers: [
      { id: 'opening', on: { type: 'start' }, do: [say('opening')] },
      // the book brings him in on the second round; at that pace the automatic party loses Tyrus up there by the eleventh (tools/hunted.ts)
      { id: 'alric', on: { type: 'hollow' }, when: [{ type: 'round', from: 4 }], do: [say('alric', 'danger'), { type: 'spawn', defId: 'alric', at: 'door', n: 1 }] },
      { id: 'eliza', on: { type: 'killed', defId: 'eliza' }, do: [say('eliza_falls', 'system'), { type: 'goal', id: 'eliza' }] },
      { id: 'door_by_key', on: { type: 'flag', id: 'key' }, when: [{ type: 'alive', defId: 'eliza', not: true }], do: RED_DOOR },
      { id: 'door_by_eliza', on: { type: 'killed', defId: 'eliza' }, when: [{ type: 'flag', id: 'key' }], do: RED_DOOR },
      { id: 'out', on: { type: 'enters', area: 'salida' }, when: [{ type: 'token', colour: 'white', self: true }], do: [say('tyrus_out', 'system'), { type: 'objective', id: 'out', n: 1 }, { type: 'end', by: 'heroes', outcome: 'saved' }] },
    ],
    outcomes: {
      saved: { title: 'saved_title', text: 'saved', scene: 'light' },
      taken: { title: 'taken_title', text: 'taken', scene: 'dark' },
      hollow: { title: 'hollow_title', text: 'hollow', scene: 'dark' },
    },
    texts: {
      hood: { es: 'un monje encapuchado', en: 'a hooded monk' }, monk: { es: 'un monje de Saradyn', en: 'a monk of Saradyn' }, helena: { es: 'Helena', en: 'Helena' }, tyrus: { es: 'Tyrus', en: 'Tyrus' },
      reliquary: { es: 'Relicario chamuscado', en: 'Scorched reliquary' }, satchel: { es: 'Zurrón abandonado', en: 'Abandoned satchel' }, bundle: { es: 'Fardo de la despensa', en: 'Bundle from the pantry' }, chest: { es: 'Arcón de los monjes', en: 'The monks\' chest' },
      opening: { es: 'Los monjes han repartido sus hábitos: bajo las capuchas, Helena y el pequeño Tyrus son dos más. Que nadie sepa con quién van.', en: 'The monks have shared out their habits: under the hoods, Helena and little Tyrus are just two more. Let nobody know who they walk with.' },
      goal_key: { es: 'Encuentra la llave de la puerta roja', en: 'Find the key to the red door' }, goal_eliza: { es: 'Derrota a Lady Eliza Farrow', en: 'Defeat Lady Eliza Farrow' },
      found_key: { es: 'Entre la ceniza asoma una llave con el esmalte rojo saltado. Solo puede ser de una puerta.', en: 'A key shows through the ash, its red enamel chipped. It can only belong to one door.' },
      found_draught: { es: 'Un frasco entero entre los rotos. Aún huele a romero.', en: 'One whole flask among the broken ones. It still smells of rosemary.' },
      found_water: { es: 'Un odre lleno, colgado lejos del fuego por alguien que pensó en volver.', en: 'A full waterskin, hung away from the fire by somebody who meant to come back.' },
      found_ash: { es: 'Papel quemado y cera. Aquí ya no queda nada.', en: 'Burnt paper and wax. There is nothing left here.' },
      door_shut: { es: 'La puerta roja no cede: hace falta su llave, y Eliza no dejará que nadie se acerque mientras siga en pie.', en: 'The red door will not give: it wants its key, and Eliza lets nobody near while she stands.' },
      door_open: { es: 'La llave gira dos veces y la puerta roja se abre a la noche.', en: 'The key turns twice, and the red door opens onto the night.' },
      eliza_falls: { es: 'Lady Eliza cae sin un reproche. Mira hacia arriba, hacia los pasos de Alric.', en: 'Lady Eliza falls without a word of reproach. She looks up, towards Alric\'s footsteps.' },
      helena_light: { es: 'La capucha cae y es Helena. No grita: se enciende. Cuando la luz se apaga, en su sitio no hay nadie.', en: 'The hood falls, and it is Helena. She does not cry out: she catches light. When it fades, there is nobody where she stood.' },
      tyrus_taken: { es: 'La capucha cae y es el niño. Tyrus no llora mientras se lo llevan.', en: 'The hood falls, and it is the boy. Tyrus does not cry as they take him away.' },
      tyrus_out: { es: 'El más pequeño de los monjes se quita la capucha al aire frío. Es Tyrus, y respira.', en: 'The smallest of the monks throws back his hood in the cold air. It is Tyrus, and he is breathing.' },
      saved_title: { es: 'Tyrus está a salvo', en: 'Tyrus is safe' }, saved: { es: 'Detrás, Saradyn se hunde piso a piso. Delante, el niño aprieta una mano y no la suelta hasta que amanece.', en: 'Behind them Saradyn goes down floor by floor. Ahead, the boy holds on to a hand and does not let go until dawn.' },
      taken_title: { es: 'Se han llevado a Tyrus', en: 'They have taken Tyrus' }, taken: { es: 'Bajo la última capucha estaba el niño. El humo se cierra tras los pasos de Alric, y ya no hay a quién seguir.', en: 'The boy was under the last hood. The smoke closes behind Alric\'s steps, and there is nobody left to follow.' },
      hollow_title: { es: 'Saradyn arde hasta la cripta', en: 'Saradyn burns down to the crypt' }, hollow: { es: 'Nadie queda en pie. Entre las brasas, alguien va levantando capuchas una a una.', en: 'Nobody is left standing. Among the embers, somebody lifts the hoods one by one.' },
      alric: { es: 'Sir Alric Farrow cruza el umbral. A su espalda, el suelo empieza a caer.', en: 'Sir Alric Farrow crosses the threshold. Behind him, the floor begins to fall.' },
    },
  } },
};
