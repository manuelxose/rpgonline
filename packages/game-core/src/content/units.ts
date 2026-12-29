import type { DieType } from '../types';
import { BEAST_UNITS, type EmberIf, type EmberThen } from './beasts';

export type Attribute = 'strength' | 'knowledge' | 'will' | 'instinct';

/** Standing capacities of a monster sheet (§15). */
export type Trait = 'night_hunter' | 'craven' | 'slippery';
/** Standing capacity of a hero sheet (§2). */
export type Capacity = 'ember_hush' | 'war_litany' | 'borrowed_cover' | 'storm_ward' | 'shake_off' | 'crow_eyes' | 'field_surgeon'
  | 'river_calm' | 'blood_rush' | 'second_reading' | 'steady_guard' | 'sidestep' | 'belly_laugh' | 'captains_debt';
/** What a hero is trained as (§19): decides the two classes on offer. */
export type Archetype = 'warrior' | 'scout' | 'mage' | 'healer';
/** One side of a monster sheet: the values of a common or a captain in one act (§15). */
export interface MonsterTier {
  hp: number;
  defense: DieType[];
  /** Power dice of its attacks, on top of the ivory die. */
  dice: DieType[];
  /** What one ✦ buys: more damage, or reach when the shot falls short. */
  ember?: { damage?: number; range?: number; pierce?: number; if?: EmberIf; then?: EmberThen };
  traits?: Trait[];
}

export interface UnitDef {
  id: string;
  name: string;
  title: string;
  side: 'hero' | 'enemy' | 'npc';
  role: string;
  maxHp: number;
  movement: number;
  /** Defence dice (ash, steel, obsidian). */
  defense: DieType[];
  /** Heroes: Aliento (most fatigue held). Heroes and heralds have attributes for tests; other monsters fail every test. */
  stamina?: number;
  attributes?: Record<Attribute, number>;
  capacity?: Capacity;
  archetype?: Archetype;
  defenseLabel?: string;
  ap: number;
  abilities: string[];
  /** Basic attack used by the "Ataque" button / AI default. */
  basic: string;
  color: string;
  boss?: boolean;
  /** Flies: ignores terrain and figures while moving, and still ends on a free floor cell. */
  flying?: boolean;
  /** Water costs it nothing extra. */
  swims?: boolean;
  /** Walks through closed doors and gates (Ilvar, MISIONES INT-A). */
  phasing?: boolean;
  /** Living Slag: the cells it leaves burn whoever steps in until its next activation. */
  trail?: boolean;
  /** Monster group size by number of heroes: [commons, captains] (§15). Bosses form a group of their own. */
  group?: Record<2 | 3 | 4, [number, number]>;
  /** Own sheet (§15): [common, captain] for Act I and Act II. Without it the general captain and Act II bonuses apply. */
  sheet?: Record<1 | 2, [MonsterTier, MonsterTier]>;
  /** Heralds (§17): health is `maxHp` plus this much per hero. */
  hpPerHero?: number;
  /** Bosses of the expansion: a quarter more health for the third hero and another for the fourth, rounded up. */
  grows?: boolean;
  /** Covers two cells (1×2) and re-places itself after moving (§15). */
  large?: boolean;
  /** Large monsters bigger than 1×2: the short and the long side of the block they cover, 2×2 or 2×3. */
  size?: [number, number];
  /** Bosses: unit summoned by the defensive phase, the periodic call and 'summon' abilities. */
  summon?: string;
  /** Bosses: chronicle lines for intro, phase changes and defeat. */
  bossText?: { intro: string; defensive: string; enraged: string; defeated: string };
  lore: string;
}

export const HEROES: Record<string, UnitDef> = {
  kael: {
    id: 'kael', name: 'Kael', title: 'El Guardián de Hierro', side: 'hero', archetype: 'warrior', role: 'Tanque y combate cuerpo a cuerpo',
    maxHp: 14, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 4, knowledge: 2, will: 3, instinct: 2 },
    abilities: ['sword_strike', 'shield_bash', 'guard_formation', 'firm_footing', 'iron_escort', 'walking_wall', 'unbreakable'], basic: 'sword_strike',
    color: '#8c2a34', lore: 'Último centinela de la Orden del Umbral. Su escudo lleva las muescas de cien asedios.',
  },
  sylra: {
    id: 'sylra', name: 'Sylra', title: 'La Cazadora Nocturna', side: 'hero', archetype: 'scout', role: 'Daño a distancia y movilidad',
    maxHp: 10, movement: 5, defense: ['ash'], defenseLabel: 'Ceniza', ap: 2, stamina: 5,
    attributes: { strength: 2, knowledge: 3, will: 2, instinct: 4 },
    abilities: ['precise_shot', 'read_trail', 'high_post', 'containing_shot', 'terrain_mastery', 'rain_of_arrows'], basic: 'precise_shot',
    color: '#3f6a4a', lore: 'Rastreadora de los bosques de Velmorra. Ninguna sombra le es ajena.',
  },
  eldric: {
    id: 'eldric', name: 'Eldric', title: 'El Sabio de las Brasas', side: 'hero', archetype: 'mage', role: 'Daño en área y control',
    maxHp: 8, movement: 4, defense: ['ash'], defenseLabel: 'Ceniza', ap: 2, stamina: 5,
    attributes: { strength: 1, knowledge: 5, will: 3, instinct: 2 }, capacity: 'ember_hush',
    abilities: ['arcane_bolt', 'trace_seal', 'latent_resonance', 'threshold_closing', 'convergence', 'arcane_cataclysm'], basic: 'arcane_bolt',
    color: '#3b6fb6', lore: 'Archivista exiliado que aprendió a leer el fuego dormido bajo la piedra.',
  },
  maelis: {
    id: 'maelis', name: 'Maelis', title: 'La Guardiana del Alba', side: 'hero', archetype: 'healer', role: 'Curación y apoyo',
    maxHp: 12, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 2, knowledge: 3, will: 4, instinct: 2 },
    abilities: ['sacred_strike', 'healing_light', 'shelter_light', 'vigil', 'steady_hand', 'moving_sanctuary', 'second_dawn'], basic: 'sacred_strike',
    color: '#d8b46a', lore: 'Portadora de la Reliquia Solar. Donde camina, la ceniza vuelve a ser tierra.',
  },
  // ---------------- roster (docs/HEROES.md): numbers and mechanics of the supplied sheets, characters of this world
  orsen: {
    id: 'orsen', name: 'Orsen', title: 'El Capellán del Asedio', side: 'hero', archetype: 'healer', role: 'Curación en grupo y primera línea',
    maxHp: 12, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 2, knowledge: 3, will: 4, instinct: 2 }, capacity: 'war_litany',
    abilities: ['mace_blow', 'marching_beat', 'motif_answer', 'cadence_change', 'ember_chorus', 'bell_of_mercy'], basic: 'mace_blow',
    color: '#c98a1e', lore: 'Tocó la campana durante los noventa días del cerco de Halden. Cuando cayó la torre, siguió tocándola a pie.',
  },
  ismere: {
    id: 'ismere', name: 'Ismere', title: 'La Archivista Púrpura', side: 'hero', archetype: 'mage', role: 'Daño en área a corta distancia',
    maxHp: 8, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 5,
    attributes: { strength: 1, knowledge: 5, will: 2, instinct: 3 }, capacity: 'ember_hush',
    abilities: ['arcane_bolt', 'anchor_point', 'position_echo', 'space_fold', 'impossible_chamber', 'open_page'], basic: 'arcane_bolt',
    color: '#6d2450', lore: 'Lleva encima los rollos que no se atreve a dejar en ningún estante. Algunos todavía hablan.',
  },
  nilo: {
    id: 'nilo', name: 'Nilo', title: 'El Ladrón de Tejados', side: 'hero', archetype: 'scout', role: 'Emboscada y evasión',
    maxHp: 8, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 5,
    attributes: { strength: 1, knowledge: 2, will: 3, instinct: 5 }, capacity: 'borrowed_cover',
    abilities: ['dagger_flurry', 'quick_hands', 'step_trap', 'favorable_angle', 'calculated_haul', 'vanish'], basic: 'dagger_flurry',
    color: '#b8862b', lore: 'Conoce cada chimenea de Brasal. Sostiene que nunca ha robado nada que estuviera bien vigilado.',
  },
  vesna: {
    id: 'vesna', name: 'Vesna', title: 'La Llamatormentas', side: 'hero', archetype: 'mage', role: 'Daño a distancia y defensa propia',
    maxHp: 8, movement: 4, defense: ['obsidian'], defenseLabel: 'Obsidiana', ap: 2, stamina: 5,
    attributes: { strength: 1, knowledge: 4, will: 2, instinct: 4 }, capacity: 'storm_ward',
    abilities: ['storm_lash', 'anchor_point', 'position_echo', 'space_fold', 'impossible_chamber', 'eye_of_storm'], basic: 'storm_lash',
    color: '#1f6f73', lore: 'Un rayo la alcanzó a los nueve años y no terminó de irse. El aire huele a lluvia cuando se enfada.',
  },
  torvald: {
    id: 'torvald', name: 'Torvald', title: 'El Leñador del Norte', side: 'hero', archetype: 'warrior', role: 'Daño sostenido y aguante',
    maxHp: 14, movement: 3, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 5, knowledge: 2, will: 3, instinct: 1 }, capacity: 'shake_off',
    abilities: ['brutal_cleave', 'savage_pulse', 'hardened_hide', 'rupture_blow', 'last_gasp_flash', 'one_more_tree'], basic: 'brutal_cleave',
    color: '#7a5230', lore: 'Bajó del bosque para devolver un hacha prestada. El dueño había muerto, así que se quedó con la deuda.',
  },
  runa: {
    id: 'runa', name: 'Runa', title: 'La Pastora de Cuervos', side: 'hero', archetype: 'healer', role: 'Control de grupos y curación',
    maxHp: 10, movement: 5, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 2, knowledge: 2, will: 3, instinct: 4 }, capacity: 'crow_eyes',
    abilities: ['crook_sweep', 'ember_signal', 'memory_of_living', 'threshold_guide', 'memory_circle', 'murder_of_crows'], basic: 'crook_sweep',
    color: '#a33a2c', lore: 'Los cuervos del paso bajan cuando silba. Dice que ella no los manda, que solo les pide las cosas por favor.',
  },
  aldous: {
    id: 'aldous', name: 'Aldous', title: 'El Cirujano de Campaña', side: 'hero', archetype: 'healer', role: 'Reanimación y curación',
    maxHp: 10, movement: 5, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 2, knowledge: 3, will: 5, instinct: 1 }, capacity: 'field_surgeon',
    abilities: ['votive_smash', 'shelter_light', 'vigil', 'steady_hand', 'moving_sanctuary', 'last_stitch'], basic: 'votive_smash',
    color: '#2f6b43', lore: 'Ha cosido a los dos bandos de tres guerras. Nunca pregunta el nombre hasta que el paciente despierta.',
  },
  liss: {
    id: 'liss', name: 'Liss', title: 'La Guardiana del Vado', side: 'hero', archetype: 'scout', role: 'Disparo a distancia y movilidad',
    maxHp: 8, movement: 5, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 5,
    attributes: { strength: 2, knowledge: 3, will: 2, instinct: 4 }, capacity: 'river_calm',
    abilities: ['precise_shot', 'read_trail', 'high_post', 'containing_shot', 'terrain_mastery', 'river_run'], basic: 'precise_shot',
    color: '#33507a', lore: 'Vigila el vado de Kethiri desde hace quince inviernos. El río le enseñó a ceder sin romperse.',
  },
  kerra: {
    id: 'kerra', name: 'Kerra', title: 'La Forajida del Camino', side: 'hero', archetype: 'scout', role: 'Cuerpo a cuerpo y persecución',
    maxHp: 12, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 3, knowledge: 2, will: 3, instinct: 3 }, capacity: 'blood_rush',
    abilities: ['hatchet_chop', 'veiled_trail', 'shade_edge', 'veil_slip', 'tactical_eclipse', 'between_steps'], basic: 'hatchet_chop',
    color: '#8f2f2a', lore: 'Tiene cartel en cuatro ciudades. En el quinto camino la esperan con pan caliente.',
  },
  sabeth: {
    id: 'sabeth', name: 'Sabeth', title: 'La Viuda del Cenagal', side: 'hero', archetype: 'mage', role: 'Control y repetición de tiradas',
    maxHp: 10, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 2, knowledge: 4, will: 3, instinct: 2 }, capacity: 'second_reading',
    abilities: ['frost_bolt', 'gather_vestiges', 'soot_servant', 'veil_of_remains', 'ember_pact', 'two_names'], basic: 'frost_bolt',
    color: '#5b5a2a', lore: 'Enterró a tres maridos en la turba y los tres le contestan. Lee dos veces cada presagio, por si el primero mentía.',
  },
  ingrith: {
    id: 'ingrith', name: 'Ingrith', title: 'La Sargento del Puente', side: 'hero', archetype: 'warrior', role: 'Defensa y maniobra del grupo',
    maxHp: 12, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 4, knowledge: 3, will: 2, instinct: 2 }, capacity: 'steady_guard',
    abilities: ['sword_strike', 'shield_bash', 'guard_formation', 'firm_footing', 'iron_escort', 'walking_wall', 'hold_the_line'], basic: 'sword_strike',
    color: '#b03038', lore: 'Defendió el puente de Tamilir con once hombres y volvió con once. Todavía les pasa revista por carta.',
  },
  jarek: {
    id: 'jarek', name: 'Jarek', title: 'El Corredor de Almenas', side: 'hero', archetype: 'warrior', role: 'Movilidad y ataque en área',
    maxHp: 10, movement: 5, defense: ['ash'], defenseLabel: 'Ceniza', ap: 2, stamina: 5,
    attributes: { strength: 4, knowledge: 1, will: 2, instinct: 4 }, capacity: 'sidestep',
    abilities: ['saber_cut', 'dirk_lunge', 'steel_step', 'iron_rhythm', 'ashen_feint', 'breach_dance'], basic: 'saber_cut',
    color: '#c65a1e', lore: 'Llevaba mensajes por lo alto de la muralla mientras la batían. Ninguna piedra acertó dos veces.',
  },
  dorrin: {
    id: 'dorrin', name: 'Dorrin', title: 'El Forjasoles', side: 'hero', archetype: 'healer', role: 'Martillo sagrado y protección',
    maxHp: 14, movement: 3, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 4, knowledge: 3, will: 3, instinct: 1 }, capacity: 'steady_guard',
    abilities: ['votive_smash', 'healing_light', 'divine_shield', 'holy_fire', 'second_dawn'], basic: 'votive_smash',
    color: '#c2451e', lore: 'Maestro enano de las forjas hondas. Miró dentro del horno donde se templa el sol, y desde entonces no se quita las lentes ahumadas.',
  },
  silvia: {
    id: 'silvia', name: 'Silvia', title: 'La Hija de la Marea', side: 'hero', archetype: 'mage', role: 'Control y magia de marea',
    maxHp: 9, movement: 4, defense: ['ash'], defenseLabel: 'Ceniza', ap: 2, stamina: 5,
    attributes: { strength: 2, knowledge: 4, will: 3, instinct: 2 },
    abilities: ['tide_lash', 'undertow', 'tide_break', 'living_water', 'dragon_unbound'], basic: 'tide_lash',
    color: '#1fb5b0', lore: 'El mar la devolvió con un dragón tatuado en los brazos. Cuando lo llama, la tinta se vuelve agua.',
  },
  inigo: {
    id: 'inigo', name: 'Íñigo', title: 'El Segador', side: 'hero', archetype: 'warrior', role: 'Hacha en área y provocación',
    maxHp: 12, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 4, knowledge: 2, will: 3, instinct: 2 },
    abilities: ['brutal_cleave', 'whirling_axe', 'rending_blow', 'challenge', 'unbreakable'], basic: 'brutal_cleave',
    color: '#d9a520', lore: 'Vino de tierras de sol para una sola cosecha. No se quita el sombrero ni bajo tierra: dice que la cinta le recuerda por dónde se vuelve a casa.',
  },
  manveth: {
    id: 'manveth', name: 'Manveth', title: 'El Último en Irse', side: 'hero', archetype: 'scout', role: 'Dagas y ánimo del grupo',
    maxHp: 10, movement: 5, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 2, knowledge: 2, will: 3, instinct: 4 }, capacity: 'belly_laugh',
    abilities: ['dagger_flurry', 'throwing_knives', 'venom_blade', 'disengage', 'last_round'], basic: 'dagger_flurry',
    color: '#3f8fc4', lore: 'Ha cerrado todas las tabernas de Brasal y dos de sus murallas. Se ríe antes de la pelea, porque después nunca se sabe.',
  },
  martino: {
    id: 'martino', name: 'Martiño', title: 'El Último Capitán', side: 'hero', archetype: 'warrior', role: 'Aguante y contraataque',
    maxHp: 12, movement: 4, defense: ['steel'], defenseLabel: 'Acero', ap: 2, stamina: 4,
    attributes: { strength: 4, knowledge: 2, will: 4, instinct: 1 }, capacity: 'captains_debt',
    abilities: ['sword_strike', 'shield_bash', 'protective_stance', 'challenge', 'to_the_last'], basic: 'sword_strike',
    color: '#d8ccb0', lore: 'De su compañía solo volvió él, con las placas de todos colgadas al pecho. No levanta la voz: dice que ya le oyen los que tienen que oírle.',
  },
};

export const ENEMIES: Record<string, UnitDef> = {
  hollow_guard: {
    id: 'hollow_guard', name: 'Guardia Hueco', title: 'Guerrero esquelético', side: 'enemy', role: 'Cuerpo a cuerpo',
    maxHp: 5, movement: 4, defense: ['steel'], ap: 1, abilities: ['rusty_blade'], basic: 'rusty_blade', color: '#bfb49a',
    group: { 2: [2, 1], 3: [3, 1], 4: [4, 1] },
    lore: 'Huesos atados por juramentos rotos. Avanzan hacia el más débil.',
  },
  grave_archer: {
    id: 'grave_archer', name: 'Arquero de Tumba', title: 'Tirador esquelético', side: 'enemy', role: 'A distancia',
    maxHp: 4, movement: 4, defense: ['steel'], ap: 1, abilities: ['bone_arrow'], basic: 'bone_arrow', color: '#9a8f7a',
    group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    lore: 'Busca cobertura y mantiene la distancia.',
  },
  ashen_cultist: {
    id: 'ashen_cultist', name: 'Cultista Ceniciento', title: 'Hechicero del culto', side: 'enemy', role: 'Lanzador de maleficios',
    maxHp: 5, movement: 4, defense: ['steel'], ap: 1, abilities: ['ash_hex', 'ember_curse', 'dark_mending'], basic: 'ash_hex', color: '#6e1f2a',
    group: { 2: [1, 1], 3: [2, 1], 4: [2, 1] },
    lore: 'Siervo de Varkhul. Maldice a los héroes y remienda a sus aliados.',
  },
  crypt_brute: {
    id: 'crypt_brute', name: 'Bruto de la Cripta', title: 'Coloso no muerto', side: 'enemy', role: 'Pesado, ataques en área',
    maxHp: 12, movement: 3, defense: ['obsidian'], ap: 1, abilities: ['crushing_maul', 'sweeping_blow'], basic: 'crushing_maul', color: '#5a5048', large: true,
    group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    lore: 'Cosido con huesos de muchos. Golpea hasta que nada queda en pie.',
  },
  varkhul: {
    id: 'varkhul', name: 'Varkhul', title: 'Señor de las Cenizas', side: 'enemy', role: 'Jefe final',
    maxHp: 12, hpPerHero: 5, attributes: { strength: 4, knowledge: 2, will: 3, instinct: 2 }, movement: 3, defense: ['obsidian'], ap: 1, abilities: ['ash_blade', 'ash_eruption', 'summon_hollow'], basic: 'ash_blade', color: '#d86a2a',
    boss: true, summon: 'hollow_guard', lore: 'Rey caído que ardió sin consumirse. Su trono es la cripta entera.',
    bossText: {
      intro: 'Del trono roto se alza VARKHUL, SEÑOR DE LAS CENIZAS.',
      defensive: 'Varkhul se envuelve en una coraza de ceniza y llama a sus huecos.',
      enraged: '¡Varkhul entra en cólera! Actúa dos veces por ronda y golpea con más fuerza.',
      defeated: 'Varkhul, Señor de las Cenizas, se derrumba. La cripta queda en silencio.',
    },
  },
  brannoc: {
    id: 'brannoc', name: 'Brannoc', title: 'El Herrero de Cadenas', side: 'enemy', role: 'Jefe de las Forjas',
    maxHp: 16, hpPerHero: 7, attributes: { strength: 5, knowledge: 3, will: 2, instinct: 1 }, movement: 3, defense: ['obsidian'], ap: 1, abilities: ['chain_lash', 'molten_pour', 'summon_hollow'], basic: 'chain_lash', color: '#c8782a',
    boss: true, summon: 'hollow_guard', lore: 'Forjó las cadenas que atan a los huecos. Ahora se las ciñe a sí mismo.',
    bossText: {
      intro: 'Entre chispas y vapor se yergue BRANNOC, EL HERRERO DE CADENAS.',
      defensive: 'Brannoc se cubre de hierro al rojo y golpea el yunque: los huecos acuden.',
      enraged: '¡Brannoc suelta todas sus cadenas! Actúa dos veces por ronda.',
      defeated: 'Brannoc cae sobre su propio yunque. Las forjas se apagan una a una.',
    },
  },
  seradyn: {
    id: 'seradyn', name: 'Seradyn', title: 'La Voz del Vacío', side: 'enemy', role: 'Jefe final de la campaña',
    maxHp: 20, hpPerHero: 8, attributes: { strength: 1, knowledge: 4, will: 5, instinct: 3 }, movement: 4, defense: ['obsidian', 'ash'], ap: 1, abilities: ['void_lance', 'void_collapse', 'summon_acolytes'], basic: 'void_lance', color: '#7a5ac8',
    boss: true, summon: 'ashen_cultist', lore: 'Fue la primera en escuchar al vacío. Ahora es lo único que habla por él.',
    bossText: {
      intro: 'El silencio se rompe: SERADYN, LA VOZ DEL VACÍO, pronuncia vuestros nombres.',
      defensive: 'Seradyn se envuelve en un velo de sombra y llama a su coro.',
      enraged: '¡La voz de Seradyn se quiebra en mil ecos! Actúa dos veces por ronda.',
      defeated: 'La voz se apaga. Por primera vez en siglos, el santuario está en paz.',
    },
  },

  // ---------------- El Bosque de Ceniza Fría (MISIONES §5.1–5.3, I-3)
  goblin_archer: {
    id: 'goblin_archer', name: 'Arquero Goblin', title: 'Saqueador del bosque', side: 'enemy', role: 'A distancia, saquea',
    maxHp: 2, movement: 5, defense: ['steel'], ap: 1, abilities: ['goblin_arrow'], basic: 'goblin_arrow', color: '#6f8a3c',
    group: { 2: [2, 1], 3: [3, 1], 4: [4, 1] },
    sheet: {
      1: [{ hp: 2, defense: ['steel'], dice: ['amber'], ember: { range: 1, damage: 1 }, traits: ['slippery', 'craven'] },
        { hp: 4, defense: ['steel'], dice: ['amber'], ember: { range: 2, damage: 2 }, traits: ['slippery'] }],
      2: [{ hp: 4, defense: ['steel'], dice: ['amber'], ember: { range: 2, damage: 2 }, traits: ['slippery', 'craven'] },
        { hp: 6, defense: ['steel'], dice: ['amber', 'amber'], ember: { range: 3, damage: 2 }, traits: ['slippery'] }],
    },
    lore: 'Dispara desde la espesura y corre hacia lo que pueda llevarse.',
  },
  goblin_cutter: {
    id: 'goblin_cutter', name: 'Tajador Goblin', title: 'Ratero de Rellegar', side: 'enemy', role: 'Ligero, carga con el botín',
    maxHp: 3, movement: 5, defense: ['steel'], ap: 1, abilities: ['goblin_cut'], basic: 'goblin_cut', color: '#8a6a3a',
    group: { 2: [3, 0], 3: [3, 1], 4: [4, 1] },
    lore: 'Pelea lo justo para que no le quiten lo que lleva.',
  },
  merick: {
    id: 'merick', name: 'Lord Merick Farrow', title: 'El Mago de Kastellion', side: 'enemy', role: 'Señor de los Farrow. Fuego, escarcha y piedra rota',
    maxHp: 10, hpPerHero: 3, attributes: { strength: 2, knowledge: 5, will: 4, instinct: 3 }, movement: 4, defense: ['steel'], ap: 1,
    abilities: ['merick_flame', 'merick_rend'], basic: 'merick_flame', color: '#8e2f2a', boss: true,
    lore: 'Desde niño oye voces. Solo callaban junto a la cuna de su hermano Alric. Ahora callan también cuando trescientas personas duermen a la vez.',
    bossText: {
      intro: 'LORD MERICK FARROW arranca una hoja del Registro y la guarda junto al pecho. «Bajad la voz. Están durmiendo».',
      defensive: 'La escarcha le trepa por el brazo izquierdo y se cierra sobre él como una cota.',
      enraged: '«¡Callaos todos!» No os lo dice a vosotros. Las paredes se abren.',
      defeated: 'Merick apaga una llama con la mano helada. «Mi señora ya sabe lo que quería saber». El fuego se cierra a su alrededor y, cuando se abre, no hay nadie.',
    },
  },
  // La liturgia carmesí (docs/art/LITURGIA-CARMESI.md)
  chalice_priestess: {
    id: 'chalice_priestess', name: 'Ivenna', title: 'La Sacerdotisa del Cáliz', side: 'enemy', role: 'Heraldo. Paga con su sangre el rito que la rodea',
    maxHp: 20, hpPerHero: 5, attributes: { strength: 2, knowledge: 4, will: 4, instinct: 3 }, movement: 3, defense: ['steel'], ap: 1,
    abilities: ['blood_thread', 'blood_offering', 'crimson_invocation'], basic: 'blood_thread', color: '#a32949', boss: true, summon: 'risen_penitent',
    lore: 'Enterró a su hermano dos veces. La segunda no pesaba nada. Desde entonces canta para que se lo devuelvan, y paga por adelantado.',
    bossText: {
      intro: 'IVENNA no se vuelve. Acaba el verso, deja caer una gota en el cáliz y solo entonces os mira. «Llegáis tarde al ofertorio».',
      defensive: 'Ivenna cierra los dedos sobre el cáliz. Los guardianes dan un paso hacia ella.',
      enraged: 'Ivenna deja de medir las gotas y vuelca la mano entera.',
      defeated: 'Ivenna busca con la mano el borde del cáliz, no lo encuentra, y se sienta en el escalón como quien ha terminado el turno.',
    },
  },
  chalice_warden: {
    id: 'chalice_warden', name: 'Custodio del Cáliz', title: 'Armadura sin nadie dentro', side: 'enemy', role: 'Recibe parte de los golpes de quien celebra a su lado',
    maxHp: 8, movement: 3, defense: ['obsidian'], ap: 1, abilities: ['censer_blow'], basic: 'censer_blow', color: '#4d4f58',
    group: { 2: [2, 0], 3: [2, 1], 4: [2, 1] },
    lore: 'Se vaciaron por dentro para que cupiera lo que ella les pidió guardar.',
  },
  risen_penitent: {
    id: 'risen_penitent', name: 'Renacido', title: 'Llamado antes de tiempo', side: 'enemy', role: 'Sale de la sangre que nadie borra',
    maxHp: 3, movement: 3, defense: ['ash'], ap: 1, abilities: ['shroud_grasp'], basic: 'shroud_grasp', color: '#7d6a5c',
    group: { 2: [2, 0], 3: [3, 0], 4: [4, 0] },
    lore: 'Lleva la mortaja con la que lo enterraron y contesta a los rezos con medio compás de retraso.',
  },
  // ---------------- the Order of the Crucible
  ash_watch: {
    id: 'ash_watch', name: 'Vigía de Ceniza', title: 'Farolero de la Orden', side: 'enemy', role: 'Guarda las estaciones y dispara desde lejos',
    maxHp: 5, movement: 3, defense: ['steel'], ap: 1, abilities: ['cinder_lantern'], basic: 'cinder_lantern', color: '#8a7a64',
    group: { 2: [1, 0], 3: [2, 0], 4: [3, 1] },
    lore: 'Apunta en una libreta quién entra y quién sale. La primera columna tiene once páginas. La segunda, tres líneas.',
  },
  slag_hound: {
    id: 'slag_hound', name: 'Sabueso de Escoria', title: 'Lo que rebosó del molde', side: 'enemy', role: 'Rápido, va a por quien lleva la carga',
    maxHp: 4, movement: 6, defense: ['ash'], ap: 1, abilities: ['slag_bite'], basic: 'slag_bite', color: '#a8502a',
    group: { 2: [2, 0], 3: [3, 0], 4: [3, 1] },
    lore: 'Los fundieron para que oliesen el vidrio caliente. Duermen junto al horno, y por la mañana hay que despegarlos del suelo.',
  },
  soot_automaton: {
    id: 'soot_automaton', name: 'Autómata de Hollín', title: 'El fogonero que no se cansa', side: 'enemy', role: 'Se cierra, marca el suelo y luego embiste',
    maxHp: 10, movement: 3, defense: ['obsidian'], ap: 1, abilities: ['piston_fist', 'furnace_vent'], basic: 'piston_fist', color: '#4a4540',
    group: { 2: [1, 0], 3: [0, 1], 4: [0, 1] },
    lore: 'El primero lo construyeron para sustituir a un hombre. Al hombre lo pusieron dentro, para que le enseñara.',
  },
  vhar: {
    id: 'vhar', name: 'Vhar', title: 'Custodio del Crisol', side: 'enemy', role: 'Heraldo. Alimenta la presión y, si lo sorprenden haciéndolo, se agrieta',
    maxHp: 10, hpPerHero: 5, attributes: { strength: 4, knowledge: 3, will: 4, instinct: 2 }, movement: 3, defense: ['steel'], ap: 1,
    abilities: ['crucible_staff', 'molten_ladle', 'ceramic_rain', 'crucible_draught'], basic: 'crucible_staff', color: '#b3542e', boss: true, summon: 'ash_watch',
    lore: 'Entró de aprendiz con las manos enteras. La Orden le fue cambiando lo que se quemaba por cerámica, pieza a pieza, y él nunca preguntó cuántas quedaban.',
    bossText: {
      intro: 'VHAR no se aparta del borde. Escucha el crisol como se escucha a un enfermo. «Vais a tener que esperar», dice. «Todavía no ha roto a hervir».',
      defensive: 'A Vhar se le cae una placa del hombro. Debajo no hay hombro.',
      enraged: 'Vhar deja de mirar el crisol. Es la primera vez en años.',
      defeated: 'Vhar se sienta en el borde, con cuidado, como si algo pudiera romperse todavía. Luego se enfría.',
    },
  },
  veyr: {
    id: 'veyr', name: 'Veyr', title: 'Custodio de las Brasas', side: 'enemy', role: 'Heraldo. Arrastra con sus cadenas, marca el suelo con brasas y cierra pasos con ceniza',
    maxHp: 10, hpPerHero: 4, attributes: { strength: 4, knowledge: 5, will: 4, instinct: 2 }, movement: 3, defense: ['steel'], ap: 1,
    abilities: ['chain_lash', 'ash_eruption'], basic: 'chain_lash', color: '#f47724', boss: true, summon: 'last_taper',
    lore: 'Arrizon le encargó que recordase por él. Leyó el archivo entero, trece veces, y a la decimotercera entendió por qué se lo habían encargado a otro.',
    bossText: {
      intro: 'VEYR cierra el libro con un dedo dentro. «Está permitido consultar», dice. «Llevárselo, no».',
      defensive: 'A Veyr se le apaga un sello del cinturón. Lo toca, como quien busca unas gafas.',
      enraged: 'Veyr deja caer el libro. Es el primero que deja caer.',
      defeated: 'Veyr se sienta en el suelo y se queda en ascuas. Mueve los labios. Está recitando un índice.',
    },
  },
  barghest: {
    id: 'barghest', name: 'Barghest', title: 'Bestia de la guarida', side: 'enemy', role: 'Fuerte, guía a la partida',
    maxHp: 4, movement: 4, defense: ['steel'], ap: 1, abilities: ['barghest_bite', 'howl'], basic: 'barghest_bite', color: '#3b3440',
    group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    sheet: {
      1: [{ hp: 4, defense: ['steel'], dice: ['crimson'], ember: { damage: 1 } },
        { hp: 6, defense: ['steel'], dice: ['crimson'], ember: { damage: 2 }, traits: ['night_hunter'] }],
      2: [{ hp: 6, defense: ['obsidian'], dice: ['crimson'], ember: { damage: 2 } },
        { hp: 8, defense: ['obsidian'], dice: ['crimson', 'amber'], ember: { damage: 2 }, traits: ['night_hunter'] }],
    },
    lore: 'Los goblins lo siguen mientras viva. Sin él, huyen.',
  },
  ash_hound: {
    id: 'ash_hound', name: 'Sabueso de Ceniza', title: 'Bestia de la manada', side: 'enemy', role: 'Rápido, caza en grupo',
    maxHp: 3, movement: 6, defense: ['ash'], ap: 1, abilities: ['hound_bite'], basic: 'hound_bite', color: '#7a6a5a',
    group: { 2: [2, 1], 3: [3, 1], 4: [3, 2] },
    lore: 'Perros de caza de Brasal que la ceniza no dejó morir. Siguen oliendo a sus amos.',
  },
  ember_crow: {
    id: 'ember_crow', name: 'Cuervo de Brasa', title: 'Ave de rescoldo', side: 'enemy', role: 'Volador, prende fuego',
    maxHp: 2, movement: 5, defense: [], ap: 1, abilities: ['crow_talons'], basic: 'crow_talons', color: '#3a2a26', flying: true,
    group: { 2: [2, 1], 3: [3, 1], 4: [4, 1] },
    lore: 'Anidan en los árboles quemados y llevan brasas en las plumas.',
  },
  cave_spider: {
    id: 'cave_spider', name: 'Araña de las cavernas', title: 'Cazadora del nido', side: 'enemy', role: 'Trepa por los túneles, atrapa',
    maxHp: 4, movement: 5, defense: ['steel'], ap: 1, abilities: ['spider_web', 'spider_bite'], basic: 'spider_bite', color: '#4a4038',
    group: { 2: [2, 0], 3: [2, 1], 4: [3, 1] },
    lore: 'Vive bajo la armería, donde nadie ha bajado con luz en treinta años. Hay más de las que caben.',
  },
  alric: {
    id: 'alric', name: 'Sir Alric Farrow', title: 'El caballero mudo', side: 'enemy', role: 'Comandante de tierra: busca la salida y no se detiene',
    maxHp: 14, hpPerHero: 5, attributes: { strength: 5, knowledge: 1, will: 5, instinct: 1 }, movement: 3, defense: ['obsidian'], ap: 1,
    abilities: ['alric_shield'], basic: 'alric_shield', color: '#6b5a4a', boss: true, summon: 'hollow_guard',
    lore: 'Nadie le ha oído una palabra ni le ha visto sin yelmo. Camina hacia lo que le mandan tomar, y lo que haya en medio lo aparta con el escudo.',
    bossText: {
      intro: 'La hierba del prado se dobla. SIR ALRIC FARROW echa a andar hacia la torre sin apretar el paso.',
      defensive: 'La armadura de Alric se abre por un costado. No sale sangre, sale humo rojo, y él sigue andando.',
      enraged: 'Alric levanta el escudo y carga.',
      defeated: 'El yelmo rueda por las losas. Dentro de la armadura no queda nadie.',
    },
  },
  belthir: {
    id: 'belthir', name: 'Belthir', title: 'El híbrido de dragón', side: 'enemy', role: 'Comandante alado: lleva soldados por el aire',
    maxHp: 8, hpPerHero: 3, attributes: { strength: 2, knowledge: 3, will: 3, instinct: 5 }, movement: 5, defense: ['steel'], ap: 1,
    abilities: ['belthir_glaive'], basic: 'belthir_glaive', color: '#7c6a78', boss: true, flying: true, summon: 'hollow_guard',
    lore: 'Medio hombre, medio dragón y del todo vanidoso. Le ofende más que no recuerden su nombre que una lanza en el costado.',
    bossText: {
      intro: 'Algo grande abre las alas en lo alto de la cascada: BELTHIR ha venido a que lo miren.',
      defensive: 'A Belthir le cuelga un ala rasgada. Ya no sonríe.',
      enraged: 'Belthir ruge y se lanza en picado una y otra vez.',
      defeated: 'Belthir cierra las alas y se deja caer por el salto. Nadie ve dónde termina.',
    },
  },
  splig: {
    id: 'splig', name: 'Splig', title: 'Rey de todos los goblins', side: 'enemy', role: 'Jefe de Rellegar',
    maxHp: 10, hpPerHero: 3, attributes: { strength: 3, knowledge: 2, will: 3, instinct: 5 }, movement: 4, defense: ['steel'], ap: 1,
    abilities: ['splig_chop'], basic: 'splig_chop', color: '#b35227', boss: true, summon: 'ash_hound',
    lore: 'Cobra peaje por las dos calzadas de Rellegar. Lo que no sabe abrir lo tira al río.',
    bossText: {
      intro: 'Splig se cala el casco. «¡Un peaje por cabeza! Y otro por cada espada».',
      defensive: 'Splig silba entre los colmillos. Los sabuesos acuden a proteger a su rey.',
      enraged: '«¡Se acabaron las rebajas!» Splig ataca dos veces por ronda.',
      defeated: 'Splig pierde el casco, empuja contra vosotros al primero que encuentra y sale corriendo.',
    },
  },
  morvane: {
    id: 'morvane', name: 'Morvane', title: 'La Cosechadora', side: 'enemy', role: 'Heraldo del Bosque',
    maxHp: 10, hpPerHero: 3, attributes: { strength: 3, knowledge: 3, will: 4, instinct: 4 }, movement: 4, defense: ['steel'], ap: 1,
    abilities: ['morvane_scythe', 'morvane_sap'], basic: 'morvane_scythe', color: '#5b6b3a', large: true,
    boss: true, summon: 'ember_crow', lore: 'Segaba el trigo de Vallegrís. Ahora siega lo que crece del Árbol Hueco.',
  },
  ilvar: {
    id: 'ilvar', name: 'Ilvar', title: 'El Custodio Caído', side: 'enemy', role: 'Heraldo del Relicario',
    maxHp: 8, hpPerHero: 3, attributes: { strength: 3, knowledge: 4, will: 3, instinct: 4 }, movement: 5, defense: ['steel'], ap: 1,
    abilities: ['ilvar_blade'], basic: 'ilvar_blade', color: '#8a8f9c', boss: true, phasing: true,
    lore: 'Guardó el Ascua durante tres siglos. Una noche dejó de guardarla para el pueblo y empezó a guardarla para el Hueco.',
  },
  eliza: {
    id: 'eliza', name: 'Lady Eliza Farrow', title: 'La Señora de Kastellion', side: 'enemy', role: 'Vampira. Atraviesa a quien se le ponga delante',
    maxHp: 8, hpPerHero: 3, attributes: { strength: 3, knowledge: 4, will: 3, instinct: 4 }, movement: 5, defense: ['steel'], ap: 1,
    abilities: ['eliza_blade'], basic: 'eliza_blade', color: '#8c1f33', boss: true, phasing: true,
    lore: 'Se casó de rojo y no se ha vuelto a cambiar. El corazón se le paró aquella misma noche; el hambre, no.',
  },
  // the same lady out hunting (De entre los restos): slower, harder to bring down and with a longer arm
  lady_eliza: {
    id: 'lady_eliza', name: 'Lady Eliza Farrow', title: 'La Dama de la Niebla', side: 'enemy', role: 'Vampira. Sujeta desde lejos',
    maxHp: 10, hpPerHero: 3, attributes: { strength: 3, knowledge: 3, will: 4, instinct: 4 }, movement: 4, defense: ['steel'], ap: 1,
    abilities: ['mist_lash'], basic: 'mist_lash', color: '#8c1f33', large: true, boss: true, summon: 'ember_crow',
    lore: 'Sale de caza con los guantes puestos. Dice que la sangre se quita mal del encaje.',
  },
  living_slag: {
    id: 'living_slag', name: 'Escoria Viva', title: 'Masa de la fundición', side: 'enemy', role: 'Grande, deja un rastro ardiente',
    maxHp: 8, movement: 3, defense: ['obsidian'], ap: 1, abilities: ['slag_fist'], basic: 'slag_fist', color: '#3a2a22', large: true, trail: true,
    group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    lore: 'Escoria que no se enfrió nunca. Donde pisa, el suelo sigue quemando un rato.',
  },
  chain_jailer: {
    id: 'chain_jailer', name: 'Carcelero de Cadenas', title: 'Guardián de la fundición', side: 'enemy', role: 'Largo alcance, arrastra',
    maxHp: 5, movement: 4, defense: ['steel'], ap: 1, abilities: ['chain_hook'], basic: 'chain_hook', color: '#5c5a58',
    group: { 2: [1, 1], 3: [2, 1], 4: [2, 1] },
    lore: 'Ató a los forjadores a sus yunques. Todavía lleva las cadenas, y todavía busca a quién atar.',
  },
  crucible: {
    id: 'crucible', name: 'El Crisol', title: 'Corazón de la fundición', side: 'enemy', role: 'Objetivo: no se mueve ni ataca',
    maxHp: 10, hpPerHero: 3, movement: 0, defense: ['obsidian', 'obsidian'], ap: 0, abilities: [], basic: '', color: '#a0461e',
    lore: 'Una olla de hierro del tamaño de una casa. Lo que hierve dentro ya no es metal.',
  },
  ash_root: {
    id: 'ash_root', name: 'Raíz Hueca', title: 'Raíz del Árbol Hueco', side: 'enemy', role: 'Objetivo: no se mueve ni ataca',
    maxHp: 6, hpPerHero: 2, movement: 0, defense: [], ap: 0, abilities: [], basic: '', color: '#4a3a2a',
    lore: 'Venas del Árbol Hueco que beben la ceniza del bosque.',
  },
  drowned: {
    id: 'drowned', name: 'Ahogado', title: 'Minero de la veta inundada', side: 'enemy', role: 'Arrastra con sus brazos largos',
    maxHp: 5, movement: 3, swims: true, defense: ['steel'], ap: 1, abilities: ['drowned_drag'], basic: 'drowned_drag', color: '#4a5a56',
    group: { 2: [2, 1], 3: [2, 1], 4: [3, 1] },
    lore: 'Bajaron a la veta madre cuando el agua subía. Siguen allí abajo, tirando de quien pasa.',
  },
  seradyn_echo: {
    id: 'seradyn_echo', name: 'Seradyn', title: 'El Eco', side: 'enemy', role: 'Heraldo del Scriptorium',
    maxHp: 10, hpPerHero: 4, attributes: { strength: 1, knowledge: 4, will: 5, instinct: 3 }, movement: 4, defense: ['steel', 'ash'], ap: 1,
    abilities: ['echo_lance', 'void_collapse'], basic: 'echo_lance', color: '#7a5ac8', boss: true, summon: 'ashen_cultist',
    lore: 'Lo que queda de Seradyn en el scriptorium no es ella: es su voz, repetida por el agua hasta tener cuerpo.',
  },
  echo_mirror: {
    id: 'echo_mirror', name: 'Espejo del Eco', title: 'Guarda un reflejo', side: 'enemy', role: 'Objetivo: no se mueve ni ataca',
    maxHp: 5, movement: 0, defense: [], ap: 0, abilities: [], basic: '', color: '#9a90c8',
    lore: 'Plata vieja bajo una capa de agua quieta. En uno de los tres, Seradyn respira.',
  },
  // LA PROCESIÓN DE LOS HUECOS (MISIONES II-2b)
  seradyn_herald: {
    id: 'seradyn_herald', name: 'Seradyn', title: 'La Voz del Vacío', side: 'enemy', role: 'Heraldo de la Procesión',
    maxHp: 10, hpPerHero: 4, attributes: { strength: 1, knowledge: 4, will: 5, instinct: 3 }, movement: 4, defense: ['steel', 'ash'], ap: 1,
    abilities: ['echo_lance', 'void_collapse'], basic: 'echo_lance', color: '#7a5ac8', boss: true,
    lore: 'Los Huecos la llevaron en andas hasta la fosa. Allí canta, y cada verso es un nombre que el Hueco se queda.',
  },
  palanquin: {
    id: 'palanquin', name: 'El Palanquín', title: 'Las andas de Seradyn', side: 'enemy', role: 'Objetivo: avanza por la calzada',
    maxHp: 6, hpPerHero: 3, movement: 0, defense: [], ap: 0, abilities: [], basic: '', color: '#5a3a6a',
    lore: 'Ébano, velos negros y doce Huecos debajo. Lo que lleva dentro no ha tocado el suelo desde el Santuario.',
  },
  bridge_root: {
    id: 'bridge_root', name: 'Raíz del Puente', title: 'Raíz de Morvane', side: 'enemy', role: 'Cierra el puente: no se mueve ni ataca',
    maxHp: 4, movement: 0, defense: [], ap: 0, abilities: [], basic: '', color: '#4a3a2a',
    lore: 'Crece de este a oeste, nudo a nudo, al ritmo del canto de Morvane.',
  },
  sap_heart: {
    id: 'sap_heart', name: 'Corazón de Savia', title: 'Latido del Árbol Hueco', side: 'enemy', role: 'Mientras lata, Morvane no recibe daño',
    maxHp: 5, movement: 0, defense: [], ap: 0, abilities: [], basic: '', color: '#6a8a3a',
    lore: 'Un nudo de savia que late. Si un monstruo lo toca, vuelve a latir.',
  },
  hollow_maw: {
    id: 'hollow_maw', name: 'La Boca del Hueco', title: 'El hambre sin cuerpo', side: 'enemy', role: 'Heraldo final, grande',
    maxHp: 20, hpPerHero: 6, attributes: { strength: 5, knowledge: 5, will: 5, instinct: 2 }, movement: 2, defense: ['obsidian', 'ash'], ap: 1,
    abilities: ['maw_bite', 'sweeping_blow'], basic: 'maw_bite', color: '#2a2230', boss: true, large: true,
    lore: 'Un anillo de dientes de obsidiana alrededor de un pozo de nada. Lo que se acerca demasiado se queda sin fuerzas.',
  },
  hollow_throne: {
    id: 'hollow_throne', name: 'El Trono de Brasal', title: 'Asiento del Hueco', side: 'enemy', role: 'Mientras siga en pie, cura a la Boca',
    maxHp: 10, movement: 0, defense: [], ap: 0, abilities: [], basic: '', color: '#5a4a3a',
    lore: 'Los reyes de Brasal se sentaron aquí sobre el Ascua. Ahora el Hueco bebe de él.',
  },
  ...BEAST_UNITS,
  mourning_root: {
    id: 'mourning_root', name: 'Raíz de Luto', title: 'Lo que la sostiene', side: 'enemy', role: 'Objetivo: no se mueve ni ataca',
    maxHp: 4, movement: 0, defense: [], ap: 1, abilities: [], basic: '', color: '#4e463a',
    lore: 'Por aquí respira la Viuda. Cortadla y tendréis un respiro vosotros.',
  },
  // ---------------- Bestiario (docs/art/bestiary): criaturas para el creador de mundos; su tamaño y sus cifras dicen allí si son dato o propuesta
  sootling: {
    id: 'sootling', name: 'Tiznado', title: 'Ratero de las chimeneas', side: 'enemy', role: 'Rápido, apuñala por la espalda',
    maxHp: 3, movement: 6, defense: ['ash'], ap: 1, abilities: ['soot_knife'], basic: 'soot_knife', color: '#3c3835',
    group: { 2: [2, 1], 3: [3, 1], 4: [4, 1] },
    lore: 'Limpiaban las chimeneas de Vallegrís y siguieron limpiando después del incendio. Roban en cuadrilla y se cuentan el plan a golpes en la piedra.',
  },
  brood_strider: {
    id: 'brood_strider', name: 'Zancuda de Puesta', title: 'Madre paciente', side: 'enemy', role: 'Veloz, envenena',
    maxHp: 5, movement: 5, defense: ['ash'], ap: 1, abilities: ['brood_sting'], basic: 'brood_sting', color: '#8a7f5e',
    group: { 2: [1, 1], 3: [2, 1], 4: [2, 1] },
    lore: 'Lleva toda la puesta colgada debajo, tibia y encendida por dentro. Donde alguien cae, ella la deja.',
  },
  veil_spider: {
    id: 'veil_spider', name: 'Tejedora Ciega', title: 'Araña de los velos', side: 'enemy', role: 'Inmoviliza a distancia',
    maxHp: 4, movement: 5, defense: ['steel'], ap: 1, abilities: ['web_snare', 'brood_sting'], basic: 'web_snare', color: '#b9b2a4',
    group: { 2: [1, 1], 3: [2, 1], 4: [3, 1] },
    lore: 'Se le cerraron los ojos y aprendió a tejer al tacto. Su último invitado todavía empuja la seda desde dentro.',
  },
  borrowed_face: {
    id: 'borrowed_face', name: 'Rostro Prestado', title: 'Coleccionista de caras', side: 'enemy', role: 'Debilita cuerpo a cuerpo',
    maxHp: 5, movement: 5, defense: ['steel'], ap: 1, abilities: ['borrowed_hand'], basic: 'borrowed_hand', color: '#b08a78',
    group: { 2: [1, 1], 3: [2, 1], 4: [2, 1] },
    lore: 'No tiene cara, así que lleva las que ha pedido prestadas. Entra en las compañías como ese al que nadie recuerda haber contado.',
  },
  rat_tide: {
    id: 'rat_tide', name: 'Marea de Ratas', title: 'Enjambre de las bodegas', side: 'enemy', role: 'Grande, se lanza en manada',
    maxHp: 6, movement: 5, defense: [], ap: 1, abilities: ['tide_gnaw'], basic: 'tide_gnaw', color: '#5a4a40', large: true,
    group: { 2: [1, 0], 3: [1, 1], 4: [2, 1] },
    lore: 'No es una manada: es una sola hambre. Lleva encima al enterrador que les daba de comer.',
  },
  ossuary: {
    id: 'ossuary', name: 'Osario Andante', title: 'Lo que guardaba la fosa', side: 'enemy', role: 'Grande, lanza esquirlas',
    maxHp: 9, movement: 3, defense: ['steel'], ap: 1, abilities: ['charnel_fist', 'bone_splinters'], basic: 'charnel_fist', color: '#c2b79c', large: true,
    group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    lore: 'Una noche el osario de Vallegrís se levantó. Anda con los huesos que llegan al suelo, y nada en él se pone de acuerdo.',
  },
  bell_golem: {
    id: 'bell_golem', name: 'Gólem de Campana', title: 'Bronce que aún toca', side: 'enemy', role: 'Grande, empuja y resiste',
    maxHp: 10, movement: 2, defense: ['obsidian'], ap: 1, abilities: ['bell_blow'], basic: 'bell_blow', color: '#4f7a68', large: true,
    group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    lore: 'La campana mayor de Vallegrís, descolgada y con piernas. No tiene voz propia: cada golpe que recibe da la hora.',
  },
  mire_mother: {
    id: 'mire_mother', name: 'Légamo Viejo', title: 'Lo que hay bajo la poza', side: 'enemy', role: 'Enorme, azota y atrapa',
    maxHp: 12, movement: 3, swims: true, defense: ['steel'], ap: 1, abilities: ['mire_lash', 'sweeping_blow'], basic: 'mire_lash', color: '#4c5a44', large: true, size: [2, 2],
    group: { 2: [1, 0], 3: [0, 1], 4: [1, 1] },
    lore: 'Es más viejo que la riada que le abrió la cueva. Se arrastra con dos manos y con el resto sujeta lo que atrapa.',
  },
  pit_behemoth: {
    id: 'pit_behemoth', name: 'Mole del Rescoldo', title: 'Bestia de la caldera', side: 'enemy', role: 'Enorme, aplasta y abrasa',
    maxHp: 16, movement: 3, defense: ['obsidian', 'ash'], ap: 1, abilities: ['cinder_stomp', 'ash_eruption'], basic: 'cinder_stomp', color: '#7a3a22', large: true, size: [2, 2],
    group: { 2: [1, 0], 3: [0, 1], 4: [0, 1] },
    lore: 'El buey que movía la rueda de la forja honda. Cerraron el pozo y nadie se acordó de él; siguió dando vueltas.',
  },
  umbral_wyrm: {
    id: 'umbral_wyrm', name: 'Sierpe de Penumbra', title: 'Dragón sin sol', side: 'enemy', role: 'Colosal, fuego y sombra',
    maxHp: 18, movement: 4, defense: ['obsidian', 'ash'], ap: 1, abilities: ['wyrm_bite', 'shadow_fire'], basic: 'wyrm_bite', color: '#2b2734', large: true, size: [2, 3],
    group: { 2: [1, 0], 3: [1, 0], 4: [0, 1] },
    lore: 'Creció en una mina sin luz y nunca aprendió los colores. Guarda el fuego tras las costillas porque es lo único que ve.',
  },
  odrana: {
    id: 'odrana', name: 'Odrana', title: 'La Genealogista', side: 'enemy', role: 'Lugarteniente, llama a su estirpe',
    maxHp: 8, hpPerHero: 3, attributes: { strength: 2, knowledge: 5, will: 4, instinct: 2 }, movement: 4, defense: ['steel'], ap: 1,
    abilities: ['bone_splinters', 'ash_hex', 'summon_hollow'], basic: 'bone_splinters', color: '#8c7a5a', boss: true, summon: 'hollow_guard',
    lore: 'Guarda la línea de su casa llevándola puesta: cada antepasado dio un hueso para el vestido. Cuando lee un nombre, alguien contesta.',
  },
  ulvane: {
    id: 'ulvane', name: 'Ulvane', title: 'El Campanero Alado', side: 'enemy', role: 'Lugarteniente, vuela y envenena',
    maxHp: 7, hpPerHero: 3, attributes: { strength: 4, knowledge: 2, will: 3, instinct: 4 }, movement: 5, flying: true, defense: ['steel'], ap: 1,
    abilities: ['verdigris_spear', 'sweeping_blow'], basic: 'verdigris_spear', color: '#4f7a68', boss: true,
    lore: 'Dobló por los muertos de Vallegrís hasta que no quedó nadie para enterrarlo a él. Se cosió las alas con las mortajas que le debían.',
  },
  hathar: {
    id: 'hathar', name: 'Hathar', title: 'El Capitán sin Compañía', side: 'enemy', role: 'Lugarteniente, flanquea y perfora',
    maxHp: 9, hpPerHero: 3, attributes: { strength: 4, knowledge: 2, will: 3, instinct: 4 }, movement: 5, defense: ['steel'], ap: 1,
    abilities: ['company_blade', 'sweeping_blow'], basic: 'company_blade', color: '#7a5a48', boss: true,
    lore: 'El último de cuarenta. Lleva a la espalda los estandartes rotos de los demás y lucha como si aún le cubrieran el flanco.',
  },
  edrec: {
    id: 'edrec', name: 'Edrec', title: 'El Boticario Pálido', side: 'enemy', role: 'Lugarteniente, a distancia',
    maxHp: 6, hpPerHero: 2, attributes: { strength: 2, knowledge: 4, will: 4, instinct: 2 }, movement: 4, defense: ['steel'], ap: 1,
    abilities: ['green_ether'], basic: 'green_ether', color: '#7fae7a', boss: true,
    lore: 'Curó la peste de Vallegrís con una pócima suya, y la probó antes que nadie. Lo que le brilla en las venas sigue trabajando.',
  },
  townsfolk: {
    id: 'townsfolk', name: 'Vecino de Brasal', title: 'Atrapado en el incendio', side: 'npc', role: 'Hay que sacarlo por la salida',
    maxHp: 4, movement: 3, defense: [], ap: 0, abilities: [], basic: '', color: '#8a7a60',
    lore: 'Se quedaron en casa porque nadie creyó que el fuego llegaría tan arriba.',
  },
  // EL CRUCE DE CALADEN: whoever got out of the village and picks up a crossbow on the bridge
  caladen_guard: {
    id: 'caladen_guard', name: 'Guardia de Caladen', title: 'Esta mañana era panadero', side: 'npc', role: 'Dispara cuando se lo mandáis',
    maxHp: 6, movement: 4, defense: ['steel'], ap: 1, abilities: ['guard_bolt'], basic: 'guard_bolt', color: '#8a7a60',
    lore: 'El casco le baila y la ballesta es de su cuñado. Ha pedido quedarse.',
  },
  ennis: {
    id: 'ennis', name: 'Ennis la Vigía', title: 'Guardiana de la linterna', side: 'npc', role: 'Si cae, gana el Hueco',
    maxHp: 10, movement: 0, defense: ['steel'], ap: 0, abilities: [], basic: '', color: '#6a5a48',
    lore: 'Lleva treinta inviernos sin dejar que la linterna de la cresta se apague. Esta noche no piensa empezar.',
  },
  votary: {
    id: 'votary', name: 'Prisionero del Voto', title: 'Ofrenda al Hueco', side: 'npc', role: 'Hay que liberarlo y sacarlo',
    maxHp: 4, movement: 3, defense: [], ap: 0, abilities: [], basic: '', color: '#8a7a60',
    lore: 'Peregrinos del Santuario. Los encadenaron al borde de la fosa para que oyeran el cántico entero.',
  },
  // CAPÍTULO I (docs/narrative): the skirmishes
  tiso: {
    id: 'tiso', name: 'Tiso Barral', title: 'El que tenía los perros', side: 'npc', role: 'Si cae, gana el Hueco',
    maxHp: 8, movement: 0, defense: ['ash'], ap: 0, abilities: [], basic: '', color: '#7a6a58',
    lore: 'Sabe el nombre de todos. No ha pedido que lo defiendan; ha pedido que no les tiren a la cabeza.',
  },
  miner: {
    id: 'miner', name: 'Minero', title: 'De la Cuadrilla del Siete', side: 'npc', role: 'Hay que liberarlo y sacarlo',
    maxHp: 4, movement: 3, defense: [], ap: 0, abilities: [], basic: '', color: '#6a5c4c',
    lore: 'Cuatro bajaron y cuatro cuentan en voz alta, para que arriba sepan que siguen siendo cuatro.',
  },
  tavia: {
    id: 'tavia', name: 'Tavia la Fundidora', title: 'Guía de las minas', side: 'npc', role: 'Guía: lee las vetas',
    maxHp: 8, movement: 4, defense: ['ash'], ap: 0, abilities: [], basic: '', color: '#7a5a3a',
    lore: 'Fundió el primer lingote de estas minas. Conoce cada galería por el ruido que hace al ceder.',
  },
  brasal_cart: {
    id: 'brasal_cart', name: 'El Carro de Brasal', title: 'Carro de suministros', side: 'npc', role: 'Hay que escoltarlo',
    maxHp: 12, movement: 0, defense: ['steel'], ap: 0, abilities: [], basic: '', color: '#6b4a2a', large: true,
    lore: 'Lleva grano, aceite y medicinas a Vallegrís. Si no llega, el pueblo no pasa el invierno.',
  },
};

export const UNIT_DEFS: Record<string, UnitDef> = { ...HEROES, ...ENEMIES };
/** The default party. */
export const HERO_IDS = ['kael', 'sylra', 'eldric', 'maelis'] as const;
/** Every playable hero; HERO_IDS stays the party a game starts with when nobody picks one. */
export const ROSTER = [...HERO_IDS, 'orsen', 'ismere', 'nilo', 'vesna', 'torvald', 'runa', 'aldous', 'liss', 'kerra', 'sabeth', 'ingrith', 'jarek', 'dorrin', 'silvia', 'inigo', 'manveth', 'martino'] as const;
export type HeroId = (typeof ROSTER)[number];
export const isHeroId = (id: unknown): id is HeroId => (ROSTER as readonly unknown[]).includes(id);
/** Party composition: 1 to 4 different heroes, no more than two of an archetype (each has two classes and no class is played twice). */
export function validParty(ids: readonly unknown[]): ids is HeroId[] {
  return ids.length > 0 && ids.length <= 4 && new Set(ids).size === ids.length && ids.every(isHeroId)
    && ids.every((id) => ids.filter((x) => HEROES[x as string]!.archetype === HEROES[id as string]!.archetype).length <= 2);
}
/** A party completed to four with the default heroes first, then anyone who fits, in roster order. */
export function fillParty(ids: readonly HeroId[]): HeroId[] {
  const party = [...ids];
  for (const h of ROSTER) if (party.length < 4 && validParty([...party, h])) party.push(h);
  return ROSTER.filter((h) => party.includes(h));
}
