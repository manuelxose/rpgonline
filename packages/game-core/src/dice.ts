import type { DieFace, DieRoll, DieSymbol, DieType } from './types';
import { randomInt } from './rng';

const F = (symbols: DieFace['symbols']): DieFace => ({ symbols });
const BLANK = F({});

/**
 * Face distributions (REGLAMENTO §7.1, provisional). Index i is the cube face i in the renderer
 * (0:+X 1:-X 2:+Y 3:-Y 4:+Z 5:-Z).
 */
export const DICE: Record<DieType, { name: string; faces: DieFace[] }> = {
  ivory: {
    name: 'Dado marfil de ataque',
    faces: [
      F({ miss: 1 }),
      F({ damage: 2, range: 2 }),
      F({ damage: 1, ember: 1, range: 3 }),
      F({ damage: 2, range: 4 }),
      F({ damage: 1, range: 5 }),
      F({ damage: 2, ember: 1, range: 3 }),
    ],
  },
  crimson: {
    name: 'Dado carmesí de potencia',
    faces: [BLANK, F({ damage: 1 }), F({ damage: 1, ember: 1 }), F({ damage: 2 }), F({ damage: 2 }), F({ damage: 3 })],
  },
  amber: {
    name: 'Dado ámbar de potencia',
    faces: [
      F({ damage: 1 }), F({ damage: 1, range: 1 }), F({ damage: 2 }),
      F({ ember: 1 }), F({ damage: 1, ember: 1 }), F({ damage: 1, range: 2 }),
    ],
  },
  ash: {
    name: 'Dado de ceniza (defensa ligera)',
    faces: [BLANK, BLANK, BLANK, F({ shield: 1 }), F({ shield: 1 }), F({ shield: 2 })],
  },
  steel: {
    name: 'Dado de acero (defensa media)',
    faces: [BLANK, BLANK, F({ shield: 1 }), F({ shield: 1 }), F({ shield: 2 }), F({ shield: 2 })],
  },
  obsidian: {
    name: 'Dado de obsidiana (defensa pesada)',
    faces: [BLANK, F({ shield: 1 }), F({ shield: 2 }), F({ shield: 2 }), F({ shield: 2 }), F({ shield: 3 })],
  },
};

export const DIE_TYPES = Object.keys(DICE) as DieType[];
export const DEFENSE_DICE: DieType[] = ['ash', 'steel', 'obsidian'];

export function rollDice(state: { rngState: number }, dice: DieType[]): DieRoll[] {
  return dice.map((die) => ({ die, face: randomInt(state, 6) }));
}

export function faceOf(roll: DieRoll): DieFace {
  return DICE[roll.die].faces[roll.face];
}

const zero = (): Record<DieSymbol, number> => ({ damage: 0, ember: 0, range: 0, shield: 0, miss: 0 });

export function countSymbols(rolls: DieRoll[]): Record<DieSymbol, number> {
  const out = zero();
  for (const r of rolls) {
    const s = faceOf(r).symbols;
    for (const k of Object.keys(s) as DieSymbol[]) out[k] += s[k] ?? 0;
  }
  return out;
}

/** Expected value of each symbol for a die (used by AI and the rules panel). */
export function expectedSymbols(die: DieType): Record<DieSymbol, number> {
  const out = zero();
  for (const f of DICE[die].faces) for (const k of Object.keys(f.symbols) as DieSymbol[]) out[k] += (f.symbols[k] ?? 0) / 6;
  return out;
}

/** Attribute test (§9): roll steel + obsidian, pass when the ▲ are no more than the attribute. */
export const TEST_DICE: DieType[] = ['steel', 'obsidian'];

/** Exact distribution of one symbol over a dice pool: index = total, value = probability. */
function symbolDistribution(dice: DieType[], sym: DieSymbol): number[] {
  let dist = [1];
  for (const d of dice) {
    const next: number[] = [];
    for (const f of DICE[d].faces) {
      const v = f.symbols[sym] ?? 0;
      dist.forEach((p, i) => { next[i + v] = (next[i + v] ?? 0) + p / 6; });
    }
    dist = Array.from(next, (p) => p ?? 0);
  }
  return dist;
}

/** Chance of passing an attribute test with this attribute value. */
export function testChance(attribute: number): number {
  return symbolDistribution(TEST_DICE, 'shield').slice(0, Math.max(0, attribute) + 1).reduce((a, b) => a + b, 0);
}

const damageCache = new Map<string, number>();

/**
 * Exact expected damage of an attack (AI, previews): no ✕, range at least `needRange`,
 * then ♥ minus the defender's ▲ after `pierce`. Embers are not counted.
 */
export function expectedDamage(attack: DieType[], defense: DieType[], needRange = 0, pierce = 0): number {
  const key = `${attack.join()}|${defense.join()}|${needRange}|${pierce}`;
  const hit = damageCache.get(key);
  if (hit !== undefined) return hit;
  // joint distribution of (♥, range) over attacks without ✕, keyed "damage,range"
  let joint = new Map<string, number>([['0,0', 1]]);
  for (const d of attack) {
    const next = new Map<string, number>();
    for (const f of DICE[d].faces) {
      if (f.symbols.miss) continue;
      for (const [k, p] of joint) {
        const [dm, rg] = k.split(',').map(Number);
        const nk = `${dm + (f.symbols.damage ?? 0)},${rg + (f.symbols.range ?? 0)}`;
        next.set(nk, (next.get(nk) ?? 0) + p / 6);
      }
    }
    joint = next;
  }
  const shields = symbolDistribution(defense, 'shield');
  let e = 0;
  for (const [k, p] of joint) {
    const [dm, rg] = k.split(',').map(Number);
    if (rg < needRange) continue;
    shields.forEach((q, sh) => { e += p * q * Math.max(0, dm - Math.max(0, sh - pierce)); });
  }
  damageCache.set(key, e);
  return e;
}
