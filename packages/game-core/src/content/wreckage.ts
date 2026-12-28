import type { ActionDef, ConditionDef, EncounterDef, TriggerDef } from '../encounter';
import type { EnvironmentDef, MapDef } from '../map';
import { WRECKAGE_AREAS, WRECKAGE_PLAN } from './wreckage-plan';

/** After sunset: the last cold light from behind the hill, and every fire that somebody has lit on purpose. */
export const WRECK_LIGHT: EnvironmentDef = {
  preset: 'dungeon', look: 'vault', timeOfDay: 5,
  sun: { azimuth: 300, elevation: 46, intensity: 2.3, color: '#9db8ee' }, ambient: { sky: '#6880a8', ground: '#3f4a48', intensity: 1.55 },
  water: { shallow: '#46c4a4', deep: '#0d3b3a' }, fires: { color: '#ff9440', power: 1.1 },
  sky: { zenith: '#0e1420', horizon: '#22303f' }, fog: { color: '#1a2430', density: 0.004 },
  stone: '#b9b3a6', heightFog: { color: '#34495a', height: -1.6, density: 0.16, falloff: 1 }, particles: ['dust', 'mist'],
  surroundings: { terrain: 'none', trees: 0, mountains: false, ruins: false }, grading: { exposure: 1.2 },
  post: { bloom: 0.55, saturation: 1.08, contrast: 1.08, vignette: 0.36, lift: [0.004, 0.006, 0.010], gain: [1.03, 1, 0.98], dof: 0.22 },
};

const say = (text: string, tone: 'info' | 'danger' | 'system' | 'loot' = 'info'): ActionDef => ({ type: 'say', text, tone });
/** The stratagem lasts until she finds the decoy or is brought down; the lair begins. */
const LAIR: ConditionDef = { type: 'flag', id: 'lair' }, RUSE: ConditionDef = { type: 'flag', id: 'lair', not: true }, CALLING: ConditionDef = { type: 'flag', id: 'calling' };
const under = (id: string) => /^(puerta|sala|cueva|abismo|cornisa)/.test(id), UNDER = WRECKAGE_AREAS.map((a) => a.id).filter(under), VALE = WRECKAGE_AREAS.map((a) => a.id).filter((id) => !under(id));
/** The red gate, and the wicket to the river ledge: the only way that is not in the book. */
const LOCKED = ['gate_32_22', 'gate_32_23', 'gate_32_24', 'gate_18_29'], CAVE_DOORS = ['door_40_13', 'door_41_13'], CHASM_DOORS = ['door_34_31', 'door_35_31'];
const open = (objects: string[]) => objects.map((object): ActionDef => ({ type: 'open', object }));
/** Two heroes in Act II: no giants, and more time before the call is heard. */
const NOT_PAIR: ConditionDef = { type: 'flag', id: 'pair', not: true };
/** They have what they came for: the heroes will have to go in after them. */
const KEEPS = { kind: 'guard', area: 'sala' } as const;

/** She is gone to her hall, and everything the hill was keeping comes out. */
const intoTheLair = (id: string, on: TriggerDef['on'], when: ConditionDef[], told: string, back: Pick<Extract<ActionDef, { type: 'recall' }>, 'whole' | 'heal'>): TriggerDef => ({
  id, on, when: [RUSE, ...when], do: [
    say(told, 'danger'), { type: 'open', object: 'decoy' }, { type: 'role', defId: 'morvane', role: KEEPS }, { type: 'recall', defId: 'morvane', at: 'special', ...back }, { type: 'flag', id: 'lair' },
  ],
});

/**
 * De entre los restos (Herederos de Sangre, interludio I). A carriage for bait: Lady Eliza comes for the boy she believes inside and,
 * found out or brought down, is gone under the hill, where she has to be beaten again before help reaches her.
 */
const RUSE_AND_LAIR: EncounterDef = {
  props: [
    { id: 'decoy', look: 'carriage', x: 9, y: 24, name: 'decoy', solid: true, mark: true },
    { id: 'trunk_glade', look: 'bundle', x: 14, y: 27, name: 'luggage', pool: 'luggage', party: 2 },
    { id: 'trunk_bridge', look: 'bundle', x: 11, y: 36, name: 'luggage', pool: 'luggage', party: 3 },
    { id: 'coffer_hall', look: 'coffer', x: 34, y: 28, name: 'coffer', pool: 'luggage', party: 2 },
    { id: 'coffer_dais', look: 'coffer', x: 50, y: 22, name: 'coffer', pool: 'luggage', party: 4 },
    { id: 'satchel_cave', look: 'satchel', x: 48, y: 8, name: 'satchel', pool: 'luggage', party: 3 },
    { id: 'satchel_chasm', look: 'satchel', x: 27, y: 42, name: 'satchel', pool: 'luggage', party: 2 },
  ],
  contents: {
    potion: { text: 'found_potion', do: [{ type: 'give', item: 'healing_potion' }] },
    potion_too: { text: 'found_flask', do: [{ type: 'give', item: 'healing_potion' }] },
    water: { text: 'found_water', do: [{ type: 'give', item: 'water_skin' }] },
    antidote: { text: 'found_antidote', do: [{ type: 'give', item: 'antidote' }] },
    blessing: { text: 'found_blessing', do: [{ type: 'status', status: 'blessed', rounds: 2, all: true }] },
    nothing: { text: 'found_nothing' },
  },
  pools: { luggage: ['potion', 'potion_too', 'water', 'antidote', 'blessing', 'nothing'] },
  points: {
    entrance: [{ x: 10, y: 45 }], behind: [{ x: 9, y: 43 }, { x: 11, y: 43 }, { x: 9, y: 45 }, { x: 11, y: 45 }],
    crossroads: [{ x: 9, y: 14 }, { x: 13, y: 14 }, { x: 10, y: 17 }, { x: 16, y: 15 }], hillside: [{ x: 10, y: 7 }, { x: 15, y: 7 }, { x: 14, y: 3 }, { x: 17, y: 3 }],
    decoy: [{ x: 9, y: 24 }], special: [{ x: 48, y: 23 }, { x: 47, y: 21 }, { x: 47, y: 26 }], cave_door: [{ x: 40, y: 13 }, { x: 41, y: 13 }], chasm_door: [{ x: 34, y: 31 }, { x: 35, y: 31 }],
    hall: [{ x: 38, y: 21 }, { x: 37, y: 26 }, { x: 42, y: 20 }, { x: 42, y: 25 }], cave: [{ x: 44, y: 10 }, { x: 41, y: 9 }, { x: 46, y: 8 }, { x: 42, y: 5 }], chasm: [{ x: 34, y: 39 }, { x: 27, y: 40 }, { x: 26, y: 43 }],
    dark: [{ x: 47, y: 15 }], ledge: [{ x: 47, y: 41 }],
  },
  gauges: [{ id: 'call', name: 'call', max: 10, warn: { at: 7, below: 7 } }],
  gifts: [
    { defId: 'morvane', when: [RUSE], cover: 1 },
    // in Act II her mist is too much for fewer than four
    ...([[{ type: 'act', act: 1 }], [{ type: 'act', act: 2 }, { type: 'party', min: 4 }]] as ConditionDef[][]).map((when) => ({ defId: 'morvane', when: [LAIR, ...when], dodge: ['ash' as const], blink: ['steel' as const, 'ash' as const], text: 'mist' })),
  ],
  flees: { merick: 'dark', morvane: 'dark' },
  triggers: [
    { id: 'pair', on: { type: 'start' }, when: [{ type: 'act', act: 2 }, { type: 'party', max: 2 }], do: [{ type: 'flag', id: 'pair' }] },
    // where the carriage threw each of them: both tests, the glade; one, the crossroads; none, the hillside
    { id: 'thrown', on: { type: 'start' }, do: [
      { type: 'spawn', defId: 'morvane', at: 'entrance', n: 1, role: { kind: 'seeker', at: 'decoy' }, relic: 'trueshot' },
      { type: 'reveal', area: VALE, quiet: true }, say('thrown'),
      { type: 'each', do: [{ type: 'test', attribute: 'strength',
        pass: [{ type: 'test', attribute: 'instinct', fail: [{ type: 'sweep', at: 'crossroads' }] }],
        fail: [{ type: 'test', attribute: 'instinct', pass: [{ type: 'sweep', at: 'crossroads' }], fail: [{ type: 'sweep', at: 'hillside' }] }] }] },
      say('she_comes', 'danger'),
    ] },
    { id: 'more_water', on: { type: 'hollow' }, when: [RUSE], repeat: true, do: [{ type: 'spawn', defId: 'mire_mother', at: 'behind', n: 1 }] },
    intoTheLair('found_out', { type: 'hollow' }, [{ type: 'near', defId: 'morvane', at: 'decoy' }], 'found_out', { whole: true }),
    intoTheLair('brought_down', { type: 'felled', defId: 'morvane' }, [], 'brought_down', { heal: ['crimson', 'crimson'] }),
    { id: 'lair_opens', on: { type: 'flag', id: 'lair' }, do: [
      { type: 'reveal', area: UNDER, quiet: true },
      { type: 'spawn', defId: 'barghest', at: 'hall', n: 1, perHero: 1, role: KEEPS }, { type: 'spawn', defId: 'veil_spider', at: 'cave', n: 1, perHero: 1 },
      ...open(LOCKED), { type: 'role', defId: 'merick', role: { kind: 'seeker', at: 'cave_door' } },
      { type: 'objective', id: 'decoy', n: 1 }, say('she_calls', 'danger'),
    ] },
    { id: 'giants', on: { type: 'flag', id: 'lair' }, when: [NOT_PAIR], do: [{ type: 'spawn', defId: 'crypt_brute', at: 'chasm', n: 1, perHero: 1, role: { kind: 'guard', area: 'abismo' } }] },
    // the way to the hall is more than twice as long as the book's: she counts from the moment somebody sets foot in it, or from the seventh round; with two heroes, only from the ninth
    { id: 'counts', on: { type: 'flag', id: 'lair' }, when: [{ type: 'party', min: 3 }], do: [{ type: 'later', rounds: 7, do: [{ type: 'flag', id: 'calling' }] }] },
    { id: 'pair_counts', on: { type: 'flag', id: 'lair' }, when: [{ type: 'party', max: 2 }], do: [{ type: 'later', rounds: 9, do: [{ type: 'flag', id: 'calling' }] }] },
    { id: 'heard', on: { type: 'enters', area: 'sala' }, when: [{ type: 'party', min: 3 }], do: [{ type: 'flag', id: 'calling' }] },
    { id: 'call_climbs', on: { type: 'hollow' }, when: [CALLING], repeat: true, do: [{ type: 'gauge', id: 'call', n: 1 }] },
    { id: 'call_fallen', on: { type: 'round' }, when: [CALLING, { type: 'act', act: 1 }], repeat: true, do: [{ type: 'each', downed: true, do: [{ type: 'gauge', id: 'call', n: 1 }] }] },
    // only heroes and lieutenants open doors: Merick goes to let the cave out, and then the chasm
    { id: 'merick_opens', on: { type: 'hollow' }, when: [LAIR, { type: 'near', defId: 'merick', at: 'cave_door' }], do: [say('merick_opens', 'danger'), ...open(CAVE_DOORS), { type: 'role', defId: 'merick', role: { kind: 'seeker', at: 'chasm_door' } }] },
    { id: 'merick_again', on: { type: 'hollow' }, when: [LAIR, { type: 'near', defId: 'merick', at: 'chasm_door' }], do: [...open(CHASM_DOORS), { type: 'flag', id: 'opened' }] },
    { id: 'giants_loose', on: { type: 'flag', id: 'opened' }, when: [NOT_PAIR], do: [say('merick_again', 'danger'), { type: 'role', defId: 'crypt_brute' }] },
    { id: 'merick_stays', on: { type: 'flag', id: 'opened' }, when: [{ type: 'act', act: 1 }, { type: 'party', min: 4 }], do: [{ type: 'flag', id: 'merick_stays' }, { type: 'role', defId: 'merick', role: KEEPS }] },
    { id: 'merick_waits', on: { type: 'flag', id: 'opened' }, when: [{ type: 'flag', id: 'merick_stays', not: true }], do: [say('merick_waits'), { type: 'role', defId: 'merick', role: { kind: 'seeker', at: 'ledge' } }] },
    { id: 'call_near', on: { type: 'gauge', id: 'call', is: 'warned' }, do: [say('call_near', 'danger')] },
    { id: 'eliza_bleeds', on: { type: 'hurt', defId: 'morvane', below: 0.5 }, when: [LAIR], do: [{ type: 'turn', defId: 'morvane' }, say('eliza_bleeds', 'danger')] },
    { id: 'merick_leaves', on: { type: 'killed', defId: 'merick' }, do: [say('merick_leaves')] },
    { id: 'eliza_beaten', on: { type: 'killed', defId: 'morvane' }, do: [{ type: 'objective', id: 'eliza', n: 1 }, { type: 'end', by: 'heroes', outcome: 'unmasked' }] },
    { id: 'overrun', on: { type: 'gauge', id: 'call', at: 10 }, do: [{ type: 'end', by: 'hollow', outcome: 'overrun' }] },
  ],
  outcomes: {
    unmasked: { title: 'end_unmasked', text: 'end_unmasked_told', scene: 'light' },
    overrun: { title: 'end_overrun', text: 'end_overrun_told', scene: 'flight' },
    hollow: { title: 'end_hollow', text: 'end_hollow_told', scene: 'dark' },
  },
  texts: {
    decoy: { es: 'Restos del carruaje', en: 'Wreck of the carriage' }, luggage: { es: 'Equipaje', en: 'Luggage' }, coffer: { es: 'Cofre', en: 'Coffer' }, satchel: { es: 'Zurrón', en: 'Satchel' },
    call: { es: 'La llamada de Eliza', en: 'Eliza\'s call' },
    thrown: { es: 'El carruaje sale del puente dando vueltas. Cuando el suelo deja de girar, cada uno está donde lo ha soltado.', en: 'The carriage leaves the bridge end over end. When the ground stops turning, each of you is wherever it let you go.' },
    she_comes: { es: 'Lady Eliza Farrow baja por el camino sin prisa. Lleva una manta doblada en el brazo, de tamaño de niño.', en: 'Lady Eliza Farrow comes down the road in no hurry. Over her arm she carries a folded blanket, child-sized.' },
    found_out: { es: 'Eliza abre la portezuela y aparta la manta. Debajo hay un saco de paja con botas. Lo mira un buen rato, le ata bien un cordón y se deshace en niebla roja.', en: 'Eliza opens the door and draws back the blanket. Under it is a sack of straw in a pair of boots. She looks at it for a good while, ties one lace properly, and comes apart into red mist.' },
    brought_down: { es: 'Eliza cae de rodillas. Una niebla roja la recoge antes de que toque el suelo y se la lleva colina adentro, goteando.', en: 'Eliza drops to her knees. A red mist gathers her up before she touches the ground and carries her into the hill, dripping.' },
    she_calls: { es: '«¡Traedlos a todos!». La voz sale de debajo de la hierba. La puerta que nadie podía abrir está abierta. La verja de la cornisa, también.', en: '"Bring them all!" The voice comes from under the grass. The door nobody could open is open. So is the gate to the river ledge.' },
    call_near: { es: 'El polvo cae del techo a compás. Lo que ha oído la llamada ya viene por el camino.', en: 'Dust falls from the ceiling in time. Whatever heard the call is already on the road.' },
    merick_opens: { es: 'Lord Merick abre la puerta de la cueva y se aparta con educación. «Ellas primero».', en: 'Lord Merick opens the door to the cave and politely steps aside. "Ladies first."' },
    merick_again: { es: 'Merick abre la puerta del abismo y la sujeta mientras algo enorme agacha la cabeza para pasar.', en: 'The chasm door opens. Merick holds it while something enormous ducks its head to come through.' },
    merick_waits: { es: 'Merick os cuenta con la mirada, no le salís a nada y se va a esperar a la repisa del abismo.', en: 'Merick counts you, finds you are not worth the trouble, and goes to wait on the ledge over the chasm.' },
    merick_leaves: { es: 'Merick se sujeta el costado y retrocede hasta donde no llega la luz. «Querida, a este paso no cenamos».', en: 'Merick holds his side and backs away to where the light does not reach. "My dear, at this rate we shall miss supper."' },
    mist: { es: 'El golpe atraviesa a Eliza y no encuentra a nadie. Está unos pasos más allá, alisándose la manga.', en: 'The blow goes through Eliza and finds nobody. She is a few steps away, smoothing her sleeve.' },
    eliza_bleeds: { es: 'Eliza se mira los dedos. Esta vez la sangre es suya.', en: 'Eliza looks at her fingers. This time the blood is hers.' },
    found_potion: { es: 'Entre camisas dobladas hay un frasco sin romper. Es lo único del carruaje que ha llegado entero.', en: 'Among folded shirts there is an unbroken flask. It is the only thing in the carriage to arrive in one piece.' },
    found_flask: { es: 'Un frasco con una etiqueta a mano: «Para la tos». No es para la tos.', en: 'A flask with a handwritten label: "For the cough". It is not for the cough.' },
    found_water: { es: 'El odre del cochero, lleno. Había prometido no beber hasta llegar.', en: 'The coachman\'s waterskin, full. He had promised not to drink until you got there.' },
    found_antidote: { es: 'Un botiquín con sitio para seis viales. Queda uno.', en: 'A medicine case with room for six vials. One is left.' },
    found_blessing: { es: 'Una estampa de la Sacerdotisa Helena con una frase por detrás: «Volved todos». Se la leéis a los demás.', en: 'A holy card of the Priestess Helena with a line on the back: "All of you come back". You read it out to the others.' },
    found_nothing: { es: 'Pañuelos. Cuarenta y tres pañuelos bordados con la misma inicial, que no es de ninguno.', en: 'Handkerchiefs. Forty-three of them, embroidered with one initial that belongs to none of you.' },
    end_unmasked: { es: 'Esta vez sangra', en: 'This time she bleeds' },
    end_unmasked_told: { es: 'Eliza cae de costado y no viene ninguna niebla a recogerla. Mientras decidís qué preguntar primero, abre el puño. Lo que guardaba dentro se traga la luz de la sala. Cuando vuelve, en la alfombra solo quedan una mancha y una manta de niño, doblada.', en: 'Eliza falls on her side and no mist comes for her. While you decide what to ask first, she opens her fist. Whatever was in it swallows the light of the hall. When it comes back there is only a stain on the carpet, and a child\'s blanket, folded.' },
    end_overrun: { es: 'La llamada tiene respuesta', en: 'The call is answered' },
    end_overrun_told: { es: 'La puerta se llena de espaldas anchas y deja de entrar luz. Salís por donde podéis. En el camino os alcanzan unos jinetes de Saradyn. Os dan sus caballos y se quedan a pie, mirando hacia la colina.', en: 'The doorway fills with broad backs and the light stops coming in. You leave however you can. Riders from Saradyn catch up with you on the road. They give you their horses and stay behind on foot, facing the hill.' },
    end_hollow: { es: 'Entre los restos', en: 'From the wreckage' },
    end_hollow_told: { es: 'Despertáis junto al carruaje, tapados con una manta demasiado corta. Falta el saco de paja. Alguien se ha llevado también las botas.', en: 'You wake beside the carriage, under a blanket that is too short. The sack of straw is gone. Someone has taken the boots as well.' },
  },
};

export const WRECKAGE: MapDef = {
  id: 'wreckage', name: 'De entre los restos', environment: WRECK_LIGHT, ...WRECKAGE_PLAN, areas: WRECKAGE_AREAS,
  intro: 'Un carruaje vacío cruza un puente viejo a toda velocidad. Alguien ha dejado una manta en el asiento para que parezca que no.',
  startArea: 'emboscada', keyArea: 'sala', bossArea: 'sala',
  rules: { falls: true, fallLevels: 3, highGroundRange: 1 },
  names: { morvane: 'Lady Eliza Farrow', merick: 'Lord Merick Farrow', mire_mother: 'Merriod', veil_spider: 'Cave Spider', crypt_brute: 'Ettin' },
  figures: { morvane: 'eliza' }, // her own sheet is made for Saradyn: smaller, quicker, with no reach
  heroSpawns: [{ x: 11, y: 24 }, { x: 12, y: 22 }, { x: 14, y: 24 }, { x: 13, y: 26 }],
  enemies: [
    { defId: 'goblin_archer', x: 22, y: 26 },
    { defId: 'goblin_archer', x: 20, y: 24 },
    { defId: 'goblin_archer', x: 22, y: 24, party: 3 },
    { defId: 'goblin_archer', x: 24, y: 25, party: 3 },
    { defId: 'goblin_archer', x: 25, y: 24, party: 4 },
    { defId: 'mire_mother', x: 10, y: 33 },
    { defId: 'mire_mother', x: 10, y: 38, party: 4 },
    { defId: 'merick', x: 47, y: 22 },
  ],
  reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [
    { id: 'decoy', text: 'Derribad a Eliza antes de que abra el carruaje', total: 1 },
    { id: 'eliza', text: 'Derrotad a Lady Eliza Farrow en su cubil', total: 1 },
  ],
  mission: { encounter: RUSE_AND_LAIR },
};
