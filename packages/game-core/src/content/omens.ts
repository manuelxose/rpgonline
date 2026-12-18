import type { DieType, StatusId } from '../types';
import type { Attribute } from './units';

/** Hueste strengthens monsters, Insidia lays traps a hero dodges with a test, Maleficio wears heroes down (§16). Universal cards have no type. */
export type OmenKind = 'host' | 'snare' | 'hex' | 'universal';
/** When the card may be played. Each card says its own moment and costs nothing. */
export type OmenWhen = 'hollowStart' | 'monsterActivation' | 'monsterAttack' | 'monsterMissed' | 'monsterDefend' | 'heroTurnStart' | 'heroMoved' | 'heroInteract' | 'heroHit';

/**
 * A Presagio. Its effect is data, read by the moment it is played at (omens.ts): no card needs code of its own.
 * Hexes and snares with `test` hurt only if the hero fails it; without `test` they always land.
 */
export interface OmenDef {
  id: string;
  name: string;
  kind: OmenKind;
  when: OmenWhen;
  description: string;
  /** Campaign cards cost as many XP as their level; the 15 basic ones have none (§16). */
  level?: 1 | 2 | 3;
  test?: Attribute;
  /** Monster's attack: power dice added. Monster's defence: dice added. */
  dice?: DieType[];
  defense?: DieType[];
  /** Hollow's turn: health given back to one monster, monsters brought in, cards drawn, clock advanced. */
  heal?: number;
  summon?: number;
  draw?: number;
  clock?: number;
  /** Monster's activation: extra speed. */
  surge?: number;
  /** A missed attack is rolled again ('all'); a hero's hit rerolls its ivory die ('ivory'). */
  reroll?: 'all' | 'ivory';
  /** On a hero: damage, a state, fatigue or lost actions. */
  damage?: number;
  status?: { id: StatusId; rounds: number };
  fatigue?: number;
  actions?: number;
}

const o = (d: OmenDef) => d;

/** The 15 basic omens every Hollow deck starts with, and the campaign cards it buys with XP. Names and texts are this game's own (§0). */
export const OMENS: Record<string, OmenDef> = {
  ash_tide: o({ id: 'ash_tide', name: 'Marea de ceniza', kind: 'host', when: 'monsterActivation', surge: 3, description: 'Al empezar la activación de un monstruo: +3 de Velocidad en esta activación.' }),
  bone_chorus: o({ id: 'bone_chorus', name: 'Coro de huesos', kind: 'host', when: 'monsterAttack', dice: ['crimson'], description: 'Cuando un monstruo ataca: añade 1 dado carmesí a la tirada.' }),
  hollow_call: o({ id: 'hollow_call', name: 'Llamada del Hueco', kind: 'host', when: 'hollowStart', summon: 1, description: 'Al empezar el turno del Hueco: entra 1 monstruo de un grupo despierto que no esté completo.' }),
  black_mending: o({ id: 'black_mending', name: 'Remiendo negro', kind: 'host', when: 'hollowStart', heal: 3, description: 'Al empezar el turno del Hueco: un monstruo herido recupera 3 de Vida.' }),
  gravestone_skin: o({ id: 'gravestone_skin', name: 'Piel de lápida', kind: 'host', when: 'monsterDefend', defense: ['steel'], description: 'Cuando un héroe ataca a un monstruo: el monstruo añade 1 dado de acero a su defensa.' }),
  grasping_ash: o({ id: 'grasping_ash', name: 'Ceniza que agarra', kind: 'snare', when: 'heroMoved', test: 'instinct', status: { id: 'immobilized', rounds: 1 }, description: 'Cuando un héroe termina de moverse: prueba de Instinto o queda Inmovilizado.' }),
  needle_flagstones: o({ id: 'needle_flagstones', name: 'Losas de agujas', kind: 'snare', when: 'heroMoved', test: 'instinct', damage: 2, description: 'Cuando un héroe termina de moverse: prueba de Instinto o sufre 2 de daño.' }),
  ember_snare: o({ id: 'ember_snare', name: 'Lazo de brasas', kind: 'snare', when: 'heroMoved', test: 'knowledge', status: { id: 'burning', rounds: 2 }, description: 'Cuando un héroe termina de moverse: prueba de Saber o queda Ardiendo.' }),
  tomb_spores: o({ id: 'tomb_spores', name: 'Esporas de tumba', kind: 'snare', when: 'heroInteract', test: 'strength', status: { id: 'poisoned', rounds: 2 }, description: 'Cuando un héroe abre, registra o acciona algo: prueba de Fuerza o queda Envenenado.' }),
  false_glyph: o({ id: 'false_glyph', name: 'Glifo falso', kind: 'snare', when: 'heroInteract', test: 'knowledge', damage: 2, description: 'Cuando un héroe abre, registra o acciona algo: prueba de Saber o sufre 2 de daño.' }),
  leaden_limbs: o({ id: 'leaden_limbs', name: 'Miembros de plomo', kind: 'hex', when: 'heroTurnStart', fatigue: 2, description: 'Al empezar el turno de un héroe: gana 2 de fatiga.' }),
  rotting_whisper: o({ id: 'rotting_whisper', name: 'Susurro podrido', kind: 'hex', when: 'heroTurnStart', test: 'will', status: { id: 'weakened', rounds: 2 }, description: 'Al empezar el turno de un héroe: prueba de Voluntad o queda Debilitado.' }),
  dread: o({ id: 'dread', name: 'Pavor', kind: 'hex', when: 'heroTurnStart', test: 'will', actions: 1, description: 'Al empezar el turno de un héroe: prueba de Voluntad o pierde 1 acción.' }),
  doubt: o({ id: 'doubt', name: 'Duda', kind: 'hex', when: 'heroHit', reroll: 'ivory', description: 'Cuando un héroe acierta un ataque: repite su dado de marfil.' }),
  grudge: o({ id: 'grudge', name: 'Rencor', kind: 'hex', when: 'monsterMissed', reroll: 'all', description: 'Cuando el ataque de un monstruo falla: repite la tirada entera.' }),

  // ---------------- campaign cards (Hito 05): level = XP; level 2 asks for two level-1 cards of its type, level 3 for three cards of its type
  bone_storm: o({ id: 'bone_storm', level: 1, name: 'Tormenta de huesos', kind: 'host', when: 'monsterAttack', dice: ['crimson', 'amber'], description: 'Cuando un monstruo ataca: añade 1 dado carmesí y 1 ámbar a la tirada.' }),
  ashen_gale: o({ id: 'ashen_gale', level: 1, name: 'Vendaval de ceniza', kind: 'host', when: 'monsterActivation', surge: 5, description: 'Al empezar la activación de un monstruo: +5 de Velocidad en esta activación.' }),
  grave_tide: o({ id: 'grave_tide', level: 2, name: 'Marea de tumbas', kind: 'host', when: 'hollowStart', summon: 2, description: 'Al empezar el turno del Hueco: entran 2 monstruos de un grupo despierto que no esté completo.' }),
  iron_bones: o({ id: 'iron_bones', level: 3, name: 'Huesos de hierro', kind: 'host', when: 'monsterDefend', defense: ['obsidian'], description: 'Cuando un héroe ataca a un monstruo: el monstruo añade 1 dado de obsidiana a su defensa.' }),
  cinder_pit: o({ id: 'cinder_pit', level: 1, name: 'Pozo de rescoldos', kind: 'snare', when: 'heroMoved', test: 'instinct', damage: 3, description: 'Cuando un héroe termina de moverse: prueba de Instinto o sufre 3 de daño.' }),
  chain_trap: o({ id: 'chain_trap', level: 1, name: 'Cepo de cadenas', kind: 'snare', when: 'heroInteract', test: 'strength', status: { id: 'immobilized', rounds: 2 }, description: 'Cuando un héroe abre, registra o acciona algo: prueba de Fuerza o queda Inmovilizado 2 rondas.' }),
  stunning_glyph: o({ id: 'stunning_glyph', level: 2, name: 'Glifo aturdidor', kind: 'snare', when: 'heroMoved', test: 'knowledge', status: { id: 'stunned', rounds: 1 }, description: 'Cuando un héroe termina de moverse: prueba de Saber o queda Aturdido.' }),
  jaws_of_ash: o({ id: 'jaws_of_ash', level: 3, name: 'Fauces de ceniza', kind: 'snare', when: 'heroMoved', test: 'instinct', damage: 5, description: 'Cuando un héroe termina de moverse: prueba de Instinto o sufre 5 de daño.' }),
  weariness: o({ id: 'weariness', level: 1, name: 'Cansancio', kind: 'hex', when: 'heroTurnStart', fatigue: 3, description: 'Al empezar el turno de un héroe: gana 3 de fatiga.' }),
  black_doubt: o({ id: 'black_doubt', level: 1, name: 'Duda negra', kind: 'hex', when: 'heroTurnStart', test: 'will', status: { id: 'weakened', rounds: 3 }, description: 'Al empezar el turno de un héroe: prueba de Voluntad o queda Debilitado 3 rondas.' }),
  stupor: o({ id: 'stupor', level: 2, name: 'Estupor', kind: 'hex', when: 'heroTurnStart', test: 'will', status: { id: 'stunned', rounds: 1 }, description: 'Al empezar el turno de un héroe: prueba de Voluntad o queda Aturdido.' }),
  despair: o({ id: 'despair', level: 3, name: 'Desesperanza', kind: 'hex', when: 'heroTurnStart', test: 'will', actions: 2, description: 'Al empezar el turno de un héroe: prueba de Voluntad o pierde sus 2 acciones.' }),
  dark_tidings: o({ id: 'dark_tidings', level: 1, name: 'Malos augurios', kind: 'universal', when: 'hollowStart', draw: 2, description: 'Al empezar el turno del Hueco: roba 2 Presagios.' }),
  hour_of_ash: o({ id: 'hour_of_ash', level: 2, name: 'La hora de la ceniza', kind: 'universal', when: 'hollowStart', clock: 1, description: 'Al empezar el turno del Hueco: el reloj de la misión avanza 1.' }),
};

export const BASIC_OMENS = Object.keys(OMENS).filter((id) => !OMENS[id]!.level);
/** Campaign cards the Hollow can buy with XP. */
export const CAMPAIGN_OMENS = Object.keys(OMENS).filter((id) => !!OMENS[id]!.level);
