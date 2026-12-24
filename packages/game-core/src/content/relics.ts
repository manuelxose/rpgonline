import type { DieType } from '../types';
import type { Effect } from './effects';
import { CATALOG_RELICS, type RelicRow, type RelicScope } from './catalog';

/**
 * Relics (REGLAMENTO §20.5): only mission rewards, never bought or sold. Two faces: the heroes' face is an item (`ITEMS`,
 * worn as an accessory); the Hollow's face serves a herald, a group of monsters or the whole encounter (arsenal.ts).
 */
export interface RelicDef {
  id: string;
  /** Name of the Hollow's face; the heroes' one is the item's. */
  name: string;
  role: RelicRow['role'];
  acts: (1 | 2)[];
  hollow: { scope: RelicScope; description: string; flavor: string; maxHp?: number; defense?: DieType; dice?: DieType; movement?: number; fx?: Effect[] };
}

export const RELICS: Record<string, RelicDef> = CATALOG_RELICS;
