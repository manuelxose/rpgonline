import type { ActionDef, EncounterDef } from '../encounter';
import type { MapDef } from '../map';
import VILLAGE from './caladen-1.json';
import BRIDGE from './caladen-2.json';

// EL CRUCE DE CALADEN — a village on fire, then the bridge its people run to. One mission in two maps.
// Layout by docs/art/cruce/planos/plano.py (change it there); rules, numbers and pictures in docs/art/cruce/PROMPT-MAESTRO.md.
// The village has its rules in blaze.ts; the bridge, in bulwark.ts (its gate, the ravine and the reserves) and levy.ts (its guards).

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

/** The first hero through either door meets what the fire had already let in, and it strikes at once. */
const ambush = (house: string) => ({
  id: `ambush_${house}`, on: { type: 'enters' as const, area: house }, when: [{ type: 'flag' as const, id: 'ambush', not: true }],
  do: [{ type: 'flag', id: 'ambush' }, { type: 'say', text: 'ambush', tone: 'danger' }, { type: 'spawn', defId: 'slag_hound', at: `in_${house}`, n: 1, perHero: 1, enter: 'flame', acts: true }] satisfies ActionDef[],
});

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
    { defId: 'hollow_guard', x: 19, y: 13 }, { defId: 'hollow_guard', x: 22, y: 10, party: 3 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'people', text: 'Apagad las dos casas y sacad a quien siga dentro', total: 4 }],
  mission: {
    next: { mapId: 'cruce_2' }, open: true,
    encounter: {
      ...village,
      blaze: {
        sites: [{ id: 'cabana', name: 'cottage', area: 'cabana', tokens: 2, limit: 7 }, { id: 'casa', name: 'house', area: 'casa', tokens: 2, limit: 12 }], // twice as far from the road as the cottage: with 7 as well, nobody ever got there in time
        by: 'goblin_archer', from: 'roja', buckets: [{ x: 9, y: 22 }, { x: 11, y: 22 }, { x: 21, y: 23 }, { x: 27, y: 22 }], help: { name: 'tyrus', less: 3, stands: { figure: 'osric', x: 7, y: 24, yaw: 0 } },
      },
      points: {
        road: [{ x: 3, y: 31 }, { x: 5, y: 32 }, { x: 4, y: 32 }, { x: 6, y: 31 }, { x: 3, y: 30 }],
        in_cabana: [{ x: 8, y: 6 }, { x: 10, y: 7 }, { x: 6, y: 5 }, { x: 11, y: 5 }], in_casa: [{ x: 35, y: 6 }, { x: 38, y: 8 }, { x: 33, y: 5 }, { x: 40, y: 6 }],
      },
      triggers: [
        // the doors stand open, or nobody could carry the fire in; and the whole raid is awake from the first arrow
        { id: 'raid', on: { type: 'start' }, do: [...['door_5_11', 'door_6_11', 'door_33_12', 'door_34_12'].map((object): ActionDef => ({ type: 'open', object })), { type: 'wake', defId: 'goblin_archer' }, { type: 'wake', defId: 'hollow_guard' }] },
        { id: 'more', on: { type: 'hollow' }, repeat: true, do: [{ type: 'spawn', defId: 'goblin_archer', at: 'road', n: 5, enter: 'road' }] },
        ambush('cabana'), ambush('casa'),
      ],
      outcomes: {
        saved: { title: 'saved_title', text: 'saved_text' }, burnt: { title: 'burnt_title', text: 'burnt_text' }, hollow: { title: 'fallen_title', text: 'fallen_text' },
      },
      texts: {
        ...village.texts,
        cottage: { es: 'la Cabaña', en: 'the Cottage' }, house: { es: 'la Casa', en: 'the House' }, tyrus: { es: 'Sir Osric', en: 'Sir Osric' },
        ambush: { es: 'Algo se levanta de entre las vigas encendidas. No ha venido a apagar nada.', en: 'Something gets up from among the burning beams. It has not come to put anything out.' },
        saved_title: { es: 'Los que salieron', en: 'Those who got out' },
        saved_text: { es: 'No dan las gracias. Preguntan por dónde queda el puente, y si va a venir alguien más.', en: 'They do not say thank you. They ask which way the bridge is, and whether anyone else is coming.' },
        burnt_title: { es: 'Nadie más', en: 'No one else' },
        burnt_text: { es: 'El fuego se apaga solo cuando ya no tiene a quién quemar. Queda el puente.', en: 'The fire goes out by itself once it has nobody left to burn. There is still the bridge.' },
        fallen_title: { es: 'A rastras', en: 'Dragged out' },
        fallen_text: { es: 'Alguien os saca del barro tirando de las correas. No llegáis a ver quién.', en: 'Somebody drags you out of the mud by your straps. You never see who.' },
      },
    },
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
    { defId: 'hollow_guard', x: 29, y: 6 }, { defId: 'hollow_guard', x: 32, y: 7 }, { defId: 'hollow_guard', x: 31, y: 11, party: 3 }, { defId: 'hollow_guard', x: 30, y: 8, party: 4 },
    { defId: 'goblin_archer', x: 40, y: 6 }, { defId: 'goblin_archer', x: 40, y: 8 }, { defId: 'goblin_archer', x: 40, y: 10, party: 3 }, { defId: 'goblin_archer', x: 39, y: 12, party: 4 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [], clock: { rule: 'round', limit: 14 },
  objectives: [{ id: 'hold', text: 'Aguantad la barbacana', total: 1 }],
  // a push does not clear the parapet; and off the broken stretch one only leaps, down to the ground beside the slab
  parapets: ['puente'],
  links: [[14, 11], [13, 12], [14, 12]].map(([x, y]) => ({ kind: 'drop' as const, cells: [{ x: 12, y: 9 }, { x: x!, y: y! }], cost: 1, oneWay: true, fall: 3 })),
  mission: {
    open: true,
    encounter: {
      ...bridge,
      bulwark: {
        name: 'gate', gates: ['gate_21_6', 'gate_21_7'], hp: 10, perHero: 3, shields: 3,
        behind: ['barbacana_dentro', 'puente', 'ciudad'], goal: { area: 'ciudad', outcome: 'broken' }, flank: { area: 'salida', harm: 3 }, perch: { x: 13, y: 11, from: 'puente' },
        reserves: { marks: [3, 7, 10], groups: ['barghest', 'slag_hound', 'goblin_cutter'], at: ['trail', 'camp'], leaders: ['splig', 'belthir', 'ilvar'], leaderAt: 'trail' },
      },
      levy: { defId: 'caladen_guard', from: 'cruce_1', otherwise: 2, at: 'guards' },
      points: {
        guards: [{ x: 17, y: 5 }, { x: 17, y: 8 }, { x: 16, y: 7 }, { x: 15, y: 8 }],
        trail: [{ x: 39, y: 7 }, { x: 40, y: 9 }, { x: 39, y: 11 }, { x: 41, y: 7 }, { x: 40, y: 5 }, { x: 39, y: 13 }, { x: 41, y: 11 }, { x: 40, y: 14 }],
        camp: [{ x: 35, y: 20 }, { x: 37, y: 20 }, { x: 36, y: 22 }, { x: 34, y: 23 }, { x: 39, y: 22 }, { x: 38, y: 25 }],
      },
      triggers: [
        { id: 'raid', on: { type: 'start' }, do: [{ type: 'wake', defId: 'goblin_archer' }, { type: 'wake', defId: 'hollow_guard' }] },
        { id: 'held', on: { type: 'clock' }, do: [{ type: 'end', by: 'heroes', outcome: 'held' }] },
        ...['splig', 'belthir', 'ilvar'].map((defId) => ({ id: `felled_${defId}`, on: { type: 'killed' as const, defId }, do: [{ type: 'end', by: 'heroes', outcome: 'felled' }] satisfies ActionDef[] })),
      ],
      outcomes: {
        held: { title: 'held_title', text: 'held_text' }, felled: { title: 'felled_title', text: 'felled_text' }, broken: { title: 'broken_title', text: 'broken_text' }, hollow: { title: 'lost_title', text: 'lost_text' },
      },
      texts: {
        ...bridge.texts,
        gate: { es: 'la barbacana', en: 'the barbican' },
        held_title: { es: 'Amanece por el lado bueno', en: 'Dawn on the right side' },
        held_text: { es: 'Al otro lado de la puerta dejan de golpear. Nadie se atreve a abrir para mirar hasta que ha salido el sol.', en: 'On the far side of the gate the blows stop. Nobody dares open it to look until the sun is up.' },
        felled_title: { es: 'Sin quien mande', en: 'Nobody left to give orders' },
        felled_text: { es: 'Cae, y los demás se quedan mirando el cuerpo como si esperasen instrucciones. Luego echan a correr.', en: 'Down goes the leader, and the rest stand looking at the body as if waiting for instructions. Then they run.' },
        broken_title: { es: 'Las campanas, tarde', en: 'The bells, too late' },
        broken_text: { es: 'Alguien toca a rebato en la ciudad. Ya no avisa a nadie: cuenta lo que está pasando.', en: 'Somebody in the city rings the alarm. It no longer warns anyone: it tells what is already happening.' },
        lost_title: { es: 'El puente es suyo', en: 'The bridge is theirs' },
        lost_text: { es: 'Pasan por encima de vosotros sin prisa. Uno se para a recoger una ballesta.', en: 'They walk over you in no hurry. One of them stops to pick up a crossbow.' },
      },
    },
  },
};
