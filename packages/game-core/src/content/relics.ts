import type { DieType } from '../types';

/**
 * Relics (REGLAMENTO §20.5): only mission rewards, never bought or sold. Two faces: the heroes' face is an item
 * (`ITEMS`, worn as a trinket); the Hollow's face works only while a herald carries it, one per herald.
 */
export interface RelicDef {
  id: string;
  name: string;
  /** The Hollow's face, on the herald that carries it. */
  hollow: { description: string; maxHp?: number; defense?: DieType; dice?: DieType; movement?: number };
}

const r = (d: RelicDef) => d;

export const RELICS: Record<string, RelicDef> = {
  last_flame_hammer: r({ id: 'last_flame_hammer', name: 'Martillo de la Última Llama', hollow: { description: 'El heraldo añade 1 dado carmesí a sus ataques.', dice: 'crimson' } }),
  anvil_chain: r({ id: 'anvil_chain', name: 'Cadena del Yunque', hollow: { description: 'El heraldo añade 1 dado de acero a su defensa.', defense: 'steel' } }),
  choir_lamp: r({ id: 'choir_lamp', name: 'Lámpara del Coro', hollow: { description: 'El heraldo tiene 4 de Vida más.', maxHp: 4 } }),
  seradyn_veil: r({ id: 'seradyn_veil', name: 'Velo de Seradyn', hollow: { description: 'El heraldo tiene +1 de Velocidad y 2 de Vida más.', movement: 1, maxHp: 2 } }),
  first_ember: r({ id: 'first_ember', name: 'Ascua Primera', hollow: { description: 'El heraldo añade 1 dado carmesí a sus ataques y tiene 4 de Vida más.', dice: 'crimson', maxHp: 4 } }),
  pocket_anvil: r({ id: 'pocket_anvil', name: 'Yunque de Bolsillo', hollow: { description: 'El heraldo añade 1 dado de acero a su defensa y tiene 2 de Vida más.', defense: 'steel', maxHp: 2 } }),
  slag_heart: r({ id: 'slag_heart', name: 'Corazón de Escoria', hollow: { description: 'El heraldo tiene 6 de Vida más.', maxHp: 6 } }),
  veiled_mirror: r({ id: 'veiled_mirror', name: 'Espejo Velado', hollow: { description: 'El heraldo añade 1 dado ámbar a sus ataques.', dice: 'amber' } }),
  watcher_eye: r({ id: 'watcher_eye', name: 'Ojo de la Vigía', hollow: { description: 'El heraldo añade 1 dado ámbar a sus ataques y tiene +1 de Velocidad.', dice: 'amber', movement: 1 } }),
  ash_quill: r({ id: 'ash_quill', name: 'Pluma de Ceniza', hollow: { description: 'El heraldo tiene +1 de Velocidad y 2 de Vida más.', movement: 1, maxHp: 2 } }),
  white_ash_seed: r({ id: 'white_ash_seed', name: 'Semilla de Fresno Blanco', hollow: { description: 'El heraldo tiene 4 de Vida más.', maxHp: 4 } }),
  rellegar_lantern: r({ id: 'rellegar_lantern', name: 'Farol de Rellegar', hollow: { description: 'El heraldo añade 1 dado ámbar a sus ataques y tiene 2 de Vida más.', dice: 'amber', maxHp: 2 } }),
  farrow_seal: r({ id: 'farrow_seal', name: 'Sello de los Farrow', hollow: { description: 'El heraldo añade 1 dado de acero a su defensa.', defense: 'steel' } }),
  ivenna_chalice: r({ id: 'ivenna_chalice', name: 'Cáliz de Ivenna', hollow: { description: 'El heraldo añade 1 dado carmesí a sus ataques y tiene 2 de Vida más.', dice: 'crimson', maxHp: 2 } }),
  morvane_sickle: r({ id: 'morvane_sickle', name: 'Hoz de Morvane', hollow: { description: 'El heraldo añade 1 dado carmesí a sus ataques y tiene +1 de Velocidad.', dice: 'crimson', movement: 1 } }),
};
