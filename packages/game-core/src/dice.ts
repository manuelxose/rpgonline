import type { DieFace, DieRoll, DieSymbol, DieType } from './types';
import { randomInt } from './rng';

/**
 * Face distributions. Index i is the cube face i in the renderer
 * (0:+X 1:-X 2:+Y 3:-Y 4:+Z 5:-Z). 'crit' counts as 2 damage and marks a critical.
 */
export const DICE: Record<DieType, { name: string; faces: DieFace[] }> = {
  crimson: {
    name: 'Dado carmesí de ataque',
    faces: [
      { symbols: { miss: 1 } },
      { symbols: { damage: 1 } },
      { symbols: { damage: 1 } },
      { symbols: { damage: 2 } },
      { symbols: { damage: 1 } },
      { symbols: { crit: 1 } },
    ],
  },
  amber: {
    name: 'Dado ámbar de precisión',
    faces: [
      { symbols: { miss: 1 } },
      { symbols: { accuracy: 1 } },
      { symbols: { damage: 1 } },
      { symbols: { damage: 1, accuracy: 1 } },
      { symbols: { damage: 1 } },
      { symbols: { crit: 1 } },
    ],
  },
  azure: {
    name: 'Dado azur arcano',
    faces: [
      { symbols: { miss: 1 } },
      { symbols: { magic: 1 } },
      { symbols: { magic: 1 } },
      { symbols: { magic: 2 } },
      { symbols: { miss: 1 } },
      { symbols: { crit: 1 } },
    ],
  },
  steel: {
    name: 'Dado de acero defensivo',
    faces: [
      { symbols: { miss: 1 } },
      { symbols: { shield: 1 } },
      { symbols: { shield: 1 } },
      { symbols: { shield: 1 } },
      { symbols: { shield: 2 } },
      { symbols: { miss: 1 } },
    ],
  },
  ivory: {
    name: 'Dado marfil de apoyo',
    faces: [
      { symbols: { heal: 1 } },
      { symbols: { heal: 1 } },
      { symbols: { heal: 2 } },
      { symbols: { shield: 1 } },
      { symbols: { miss: 1 } },
      { symbols: { heal: 1, shield: 1 } },
    ],
  },
};

export function rollDice(state: { rngState: number }, dice: DieType[]): DieRoll[] {
  return dice.map((die) => ({ die, face: randomInt(state, 6) }));
}

export function faceOf(roll: DieRoll): DieFace {
  return DICE[roll.die].faces[roll.face];
}

export function countSymbols(rolls: DieRoll[]): Record<DieSymbol, number> {
  const out: Record<DieSymbol, number> = { damage: 0, crit: 0, shield: 0, accuracy: 0, magic: 0, heal: 0, miss: 0 };
  for (const r of rolls) {
    const s = faceOf(r).symbols;
    for (const k of Object.keys(s) as DieSymbol[]) out[k] += s[k] ?? 0;
  }
  return out;
}

/** Offensive value of a roll: damage + magic + 2 per critical. */
export function attackValue(rolls: DieRoll[]): number {
  const c = countSymbols(rolls);
  return c.damage + c.magic + 2 * c.crit;
}

/** Expected value of each symbol for a die (used by AI and docs). */
export function expectedSymbols(die: DieType): Record<DieSymbol, number> {
  const out: Record<DieSymbol, number> = { damage: 0, crit: 0, shield: 0, accuracy: 0, magic: 0, heal: 0, miss: 0 };
  for (const f of DICE[die].faces) for (const k of Object.keys(f.symbols) as DieSymbol[]) out[k] += (f.symbols[k] ?? 0) / 6;
  return out;
}

export function expectedAttack(dice: DieType[]): number {
  return dice.reduce((sum, d) => {
    const e = expectedSymbols(d);
    return sum + e.damage + e.magic + 2 * e.crit;
  }, 0);
}

export function expectedShields(n: number): number {
  return n * expectedSymbols('steel').shield;
}
