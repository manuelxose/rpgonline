import type { EncounterDef } from '../encounter';
import type { MapDef } from '../map';
import VILLAGE from './caladen-1.json';
import BRIDGE from './caladen-2.json';

// EL CRUCE DE CALADEN — a village on fire, then the bridge its people run to. One mission in two maps.
// Layout by docs/art/cruce/planos/plano.py (change it there); rules, numbers and pictures in docs/art/cruce/PROMPT-MAESTRO.md.
// Phase 1: the ground can be walked and fought on. Fire, buckets, villagers, the gate's life and the lieutenants are phase 2.

/** What the search tokens hold, and who needs which: [x, y, party size]. */
const search = (at: [number, number, number][]): Pick<EncounterDef, 'props' | 'contents' | 'texts'> => ({
  props: at.map(([x, y, party], i) => ({ id: `search_${i + 1}`, look: 'satchel', x, y, name: 'bundle', holds: 'found', party })),
  contents: { found: { text: 'found', do: [{ type: 'give', item: 'healing_potion' }] } },
  texts: {
    bundle: { es: 'Fardo abandonado', en: 'Abandoned bundle' },
    found: { es: 'Alguien hizo el equipaje deprisa. Se dejó lo único que hacía falta.', en: 'Someone packed in a hurry. They left behind the one thing they needed.' },
  },
});
const village = search([[8, 1, 4], [17, 13, 2], [39, 14, 3], [11, 23, 2]]), bridge = search([[6, 8, 2], [4, 18, 4], [15, 13, 3], [28, 3, 2]]);

export const CALADEN_VILLAGE: MapDef = {
  id: 'cruce_1', name: 'El cruce de Caladen', ...VILLAGE,
  intro: 'Arde Caladen, y el río pasa justo por en medio. Agua hay de sobra. Lo que faltan son manos.',
  startArea: 'entrada', keyArea: 'cabana', bossArea: 'campamento',
  // the last of the sun comes in low from the west, under the smoke
  environment: {
    preset: 'forest', timeOfDay: 19,
    sun: { azimuth: 236, elevation: 28, intensity: 6.4, color: '#ffb068' }, ambient: { sky: '#7f93c8', ground: '#4c3c34', intensity: 1.35 },
    sky: { zenith: '#3a4668', horizon: '#d98a54' }, fog: { color: '#8a7468', density: 0.0035 },
    surroundings: { terrain: 'woodland', trees: 0.9, mountains: false, ruins: false }, particles: ['dust', 'mist'], grading: { exposure: 1.38 },
    post: { bloom: 0.5, saturation: 1.2, contrast: 1.14, vignette: 0.32, lift: [0.006, 0.004, 0.012], gain: [1.05, 1, 0.94], dof: 0.2 },
  },
  heroSpawns: [{ x: 4, y: 29 }, { x: 5, y: 29 }, { x: 4, y: 30 }, { x: 5, y: 30 }],
  rules: { falls: true, fallLevels: 3, highGroundRange: 1 },
  enemies: [
    { defId: 'goblin_archer', x: 33, y: 29 }, { defId: 'goblin_archer', x: 35, y: 29 }, { defId: 'goblin_archer', x: 33, y: 31 }, { defId: 'goblin_archer', x: 36, y: 31, party: 3 }, { defId: 'goblin_archer', x: 34, y: 32, party: 4 },
    { defId: 'hollow_guard', x: 19, y: 13 }, { defId: 'hollow_guard', x: 22, y: 10 }, { defId: 'hollow_guard', x: 25, y: 11, party: 3 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [], clock: { rule: 'round', limit: 16 },
  objectives: [{ id: 'camp', text: 'Echad a los arqueros de Caladen', total: 1 }],
  mission: {
    next: { mapId: 'cruce_2' },
    encounter: { ...village, triggers: [{ id: 'cleared', on: { type: 'killed', defId: 'goblin_archer' }, when: [{ type: 'alive', defId: 'goblin_archer', not: true }], do: [{ type: 'end', by: 'heroes', outcome: 'cleared' }] }] },
  },
};

export const CALADEN_BRIDGE: MapDef = {
  id: 'cruce_2', name: 'El puente de Caladen', ...BRIDGE,
  intro: 'El puente ha aguantado trescientos años de carros. Esta noche le toca aguantar algo peor.',
  startArea: 'puente', keyArea: 'batalla', bossArea: 'sendero',
  environment: {
    preset: 'forest', timeOfDay: 22,
    sun: { azimuth: 158, elevation: 42, intensity: 2.9, color: '#9fb6ea' }, ambient: { sky: '#6f86bc', ground: '#3a3d52', intensity: 0.92 },
    sky: { zenith: '#141c33', horizon: '#3a4670' }, fog: { color: '#2b3656', density: 0.0035 },
    surroundings: { terrain: 'woodland', trees: 0.9, mountains: false, ruins: false }, particles: ['dust', 'mist'], grading: { exposure: 1.3 },
    post: { bloom: 0.5, saturation: 1.15, contrast: 1.12, vignette: 0.32, lift: [0.004, 0.006, 0.016], gain: [0.98, 1, 1.05], dof: 0.2 },
  },
  heroSpawns: [{ x: 10, y: 6 }, { x: 13, y: 5 }, { x: 13, y: 8 }, { x: 15, y: 6 }],
  rules: { falls: true, fallLevels: 3, highGroundRange: 1 }, names: { ilvar: 'Barón Zachareth' }, features: { mist: 'arroyo' },
  enemies: [
    { defId: 'hollow_guard', x: 29, y: 6 }, { defId: 'hollow_guard', x: 32, y: 7 }, { defId: 'hollow_guard', x: 31, y: 11, party: 3 },
    { defId: 'goblin_archer', x: 40, y: 6 }, { defId: 'goblin_archer', x: 40, y: 8 }, { defId: 'goblin_archer', x: 40, y: 10, party: 3 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [], clock: { rule: 'round', limit: 14 },
  objectives: [{ id: 'hold', text: 'Aguantad la barbacana', total: 14 }],
  mission: {
    survive: true,
    // phase 1 only: the gate stands open so that the whole ground can be walked; phase 2 bars it and gives it its life
    encounter: { ...bridge, triggers: [{ id: 'unbarred', on: { type: 'start' }, do: [{ type: 'open', object: 'gate_21_6' }, { type: 'open', object: 'gate_21_7' }] }] },
  },
};
