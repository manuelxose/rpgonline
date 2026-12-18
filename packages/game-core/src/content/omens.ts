import type { Attribute } from './units';

/** Hueste strengthens monsters, Insidia lays traps a hero dodges with a test, Maleficio wears heroes down (§16). */
export type OmenKind = 'host' | 'snare' | 'hex';
/** When the card may be played. Each card says its own moment and costs nothing. */
export type OmenWhen = 'hollowStart' | 'monsterActivation' | 'monsterAttack' | 'monsterMissed' | 'monsterDefend' | 'heroTurnStart' | 'heroMoved' | 'heroInteract' | 'heroHit';

export interface OmenDef {
  id: string;
  name: string;
  kind: OmenKind;
  when: OmenWhen;
  description: string;
  /** Snares and some hexes: the hero avoids the card with this test (§9). */
  test?: Attribute;
}

const o = (d: OmenDef) => d;

/** The 15 basic omens every Hollow deck starts with. Names and texts are this game's own (§0). */
export const OMENS: Record<string, OmenDef> = {
  ash_tide: o({ id: 'ash_tide', name: 'Marea de ceniza', kind: 'host', when: 'monsterActivation', description: 'Al empezar la activación de un monstruo: +3 de Velocidad en esta activación.' }),
  bone_chorus: o({ id: 'bone_chorus', name: 'Coro de huesos', kind: 'host', when: 'monsterAttack', description: 'Cuando un monstruo ataca: añade 1 dado carmesí a la tirada.' }),
  hollow_call: o({ id: 'hollow_call', name: 'Llamada del Hueco', kind: 'host', when: 'hollowStart', description: 'Al empezar el turno del Hueco: entra 1 monstruo de un grupo despierto que no esté completo.' }),
  black_mending: o({ id: 'black_mending', name: 'Remiendo negro', kind: 'host', when: 'hollowStart', description: 'Al empezar el turno del Hueco: un monstruo herido recupera 3 de Vida.' }),
  gravestone_skin: o({ id: 'gravestone_skin', name: 'Piel de lápida', kind: 'host', when: 'monsterDefend', description: 'Cuando un héroe ataca a un monstruo: el monstruo añade 1 dado de acero a su defensa.' }),
  grasping_ash: o({ id: 'grasping_ash', name: 'Ceniza que agarra', kind: 'snare', when: 'heroMoved', test: 'instinct', description: 'Cuando un héroe termina de moverse: prueba de Instinto o queda Inmovilizado.' }),
  needle_flagstones: o({ id: 'needle_flagstones', name: 'Losas de agujas', kind: 'snare', when: 'heroMoved', test: 'instinct', description: 'Cuando un héroe termina de moverse: prueba de Instinto o sufre 2 de daño.' }),
  ember_snare: o({ id: 'ember_snare', name: 'Lazo de brasas', kind: 'snare', when: 'heroMoved', test: 'knowledge', description: 'Cuando un héroe termina de moverse: prueba de Saber o queda Ardiendo.' }),
  tomb_spores: o({ id: 'tomb_spores', name: 'Esporas de tumba', kind: 'snare', when: 'heroInteract', test: 'strength', description: 'Cuando un héroe abre, registra o acciona algo: prueba de Fuerza o queda Envenenado.' }),
  false_glyph: o({ id: 'false_glyph', name: 'Glifo falso', kind: 'snare', when: 'heroInteract', test: 'knowledge', description: 'Cuando un héroe abre, registra o acciona algo: prueba de Saber o sufre 2 de daño.' }),
  leaden_limbs: o({ id: 'leaden_limbs', name: 'Miembros de plomo', kind: 'hex', when: 'heroTurnStart', description: 'Al empezar el turno de un héroe: gana 2 de fatiga.' }),
  rotting_whisper: o({ id: 'rotting_whisper', name: 'Susurro podrido', kind: 'hex', when: 'heroTurnStart', test: 'will', description: 'Al empezar el turno de un héroe: prueba de Voluntad o queda Debilitado.' }),
  dread: o({ id: 'dread', name: 'Pavor', kind: 'hex', when: 'heroTurnStart', test: 'will', description: 'Al empezar el turno de un héroe: prueba de Voluntad o pierde 1 acción.' }),
  doubt: o({ id: 'doubt', name: 'Duda', kind: 'hex', when: 'heroHit', description: 'Cuando un héroe acierta un ataque: repite su dado de marfil.' }),
  grudge: o({ id: 'grudge', name: 'Rencor', kind: 'hex', when: 'monsterMissed', description: 'Cuando el ataque de un monstruo falla: repite la tirada entera.' }),
};

export const BASIC_OMENS = Object.keys(OMENS);
