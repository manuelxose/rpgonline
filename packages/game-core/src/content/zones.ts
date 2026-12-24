import type { ZoneKind } from '../types';

/** What each lasting mark does while it stands (specialization.ts reads this; the board takes `color` and `glyph`). */
export interface ZoneDef {
  name: string;
  /** ▲ added to the defence of heroes inside. */
  armor?: number;
  /** ♥ added to the attacks of heroes inside; `once`: one attack a round for the whole party. */
  damage?: number;
  once?: boolean;
  /** Pierce for attacks on monsters inside. */
  exposes?: number;
  /** Movement every cell inside costs a monster on top of its own. */
  drag?: number;
  /** Moves with its owner. */
  follows?: boolean;
  /** For a hero who starts its turn inside, once a round each (`first`: only the first one). `mend`: ♥ on top of the rest. */
  start?: { move?: number; heal?: number; mend?: number; shield?: number; first?: boolean };
  color: number;
}

export const ZONES: Record<ZoneKind, ZoneDef> = {
  seal: { name: 'Sello', damage: 1, once: true, color: 0xff9a3c },
  convergence: { name: 'Convergencia', damage: 1, armor: 1, color: 0xffc46b },
  anchor: { name: 'Ancla', exposes: 1, color: 0x8fa8ff },
  chamber: { name: 'Cámara imposible', drag: 1, start: { move: 3, first: true }, color: 0x7a6cff },
  gloom: { name: 'Penumbra', color: 0x5a4a78 },
  snare: { name: 'Trampa', color: 0xd8b04a },
  wall: { name: 'Muralla', start: { move: 2, shield: 2 }, color: 0xb9c4d0 },
  sector: { name: 'Sector', drag: 1, start: { move: 2 }, color: 0x6fce7a },
  sanctuary: { name: 'Santuario', follows: true, start: { heal: 2, shield: 1 }, color: 0xffe2a0 },
  memory: { name: 'Círculo de memoria', start: { heal: 2 }, color: 0x7fd8c4 },
  motif: { name: 'Motivo', follows: true, start: { move: 2, mend: 1 }, color: 0xe0b354 },
  ash_veil: { name: 'Velo de restos', armor: 2, color: 0x9c958c },
  servant: { name: 'Servidor de hollín', exposes: 1, color: 0x4a4038 },
};
