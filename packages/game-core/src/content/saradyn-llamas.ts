import type { EnvironmentDef, MapDef } from '../map';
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

/**
 * Saradyn in flames: the floors fall behind Alric, who comes in after the party. shortcut: not in any campaign yet; the hidden tokens, the
 * key and his getting up again are still to come: docs/art/saradyn/PLANO.md.
 */
export const SARADYN_BURNING: MapDef = {
  id: 'saradyn_monastery', name: 'Saradyn en llamas', environment: BURNING_LIGHT, ...MONASTERY,
  intro: 'El monasterio arde desde el campanario hasta la cripta. Alguien ha encendido las lámparas de abajo antes de prender lo de arriba.',
  startArea: 'entrada', keyArea: 'cruce', bossArea: 'profundidades', areas: MONASTERY_AREAS,
  heroSpawns: [{ x: 35, y: 4 }, { x: 36, y: 4 }, { x: 35, y: 5 }, { x: 36, y: 5 }],
  // the smoke of the hole parts the ring (8 and up) from the crypt (0 and 1)
  rules: { falls: true, fallLevels: 3, highGroundRange: 1, verticalRange: true, haze: 5 },
  names: { ilvar: 'Lady Eliza Farrow', drowned: 'Zombie', veil_spider: 'Cave Spider', hollow_guard: 'Reanimate', ashen_cultist: 'Flesh Moulder' },
  enemies: [
    { defId: 'ilvar', x: 28, y: 30 },
    { defId: 'drowned', x: 14, y: 4 }, { defId: 'drowned', x: 18, y: 5 }, { defId: 'drowned', x: 15, y: 6, party: 3 },
    { defId: 'veil_spider', x: 17, y: 25 }, { defId: 'veil_spider', x: 15, y: 27 }, { defId: 'veil_spider', x: 19, y: 25, party: 3 },
    { defId: 'hollow_guard', x: 25, y: 26 }, { defId: 'hollow_guard', x: 30, y: 26 }, { defId: 'ashen_cultist', x: 26, y: 22 }, { defId: 'ashen_cultist', x: 29, y: 23 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [], objectives: [{ id: 'out', text: 'Saca a Tyrus por la puerta roja', total: 1 }],
  mission: { encounter: {
    points: { door: [36, 35, 34, 37].flatMap((x) => [5, 4, 3, 6].map((y) => ({ x, y }))) /* by the door first; the whole room, or whoever stays there keeps him out */, crosses: [{ x: 27, y: 25 }, { x: 28, y: 25 }, { x: 27, y: 26 }, { x: 28, y: 26 }] },
    sinking: { by: 'alric', safe: ['profundidades', 'salida'], landing: 'crosses', harm: 2 },
    triggers: [{ id: 'alric', on: { type: 'hollow' }, when: [{ type: 'round', from: 2 }], do: [{ type: 'say', text: 'alric', tone: 'danger' }, { type: 'spawn', defId: 'alric', at: 'door', n: 1 }] }],
    texts: { alric: { es: 'Sir Alric Farrow cruza el umbral. A su espalda, el suelo empieza a caer.', en: 'Sir Alric Farrow crosses the threshold. Behind him, the floor begins to fall.' } },
  } },
};
