import type { DiceProfileId, DieFace, DieId, DieRoll, DieSymbol, DieType, ReferenceDie } from './types';
import { randomInt } from './rng';

type Faces = [DieFace['symbols'], DieFace['symbols'], DieFace['symbols'], DieFace['symbols'], DieFace['symbols'], DieFace['symbols']];
/** attack: the one die that can miss · power: rolled beside it · defense: rolled by the target. */
export type DieKind = 'attack' | 'power' | 'defense';
export interface DieDef {
  name: string;
  kind: DieKind;
  /** `faces[i]` is face index i. Which side of the cube shows it is art, not rules: see `sideOf` in the web client. */
  faces: DieFace[];
  /** Physical dice seen in the research (reference dice only). Information, never a limit on a pool. */
  pieces?: number;
}

/** Every face keeps its own id (`ivory-01`…), also when two of them show the same. */
const die = (id: DieId, name: string, kind: DieKind, faces: Faces, pieces?: number): DieDef =>
  ({ name, kind, faces: faces.map((symbols, i) => ({ id: `${id}-0${i + 1}`, symbols })), ...(pieces ? { pieces } : {}) });

/** The dice of ASHES (REGLAMENTO §7.1): content names its pools with these six. */
export const DICE: Record<DieType, DieDef> = {
  ivory: die('ivory', 'Dado marfil de ataque', 'attack',
    [{ miss: 1 }, { damage: 2, range: 2 }, { damage: 1, ember: 1, range: 3 }, { damage: 2, range: 4 }, { damage: 1, range: 5 }, { damage: 2, ember: 1, range: 3 }]),
  crimson: die('crimson', 'Dado carmesí de potencia', 'power',
    [{}, { damage: 1 }, { damage: 1, ember: 1 }, { damage: 2 }, { damage: 2 }, { damage: 3 }]),
  amber: die('amber', 'Dado ámbar de potencia', 'power',
    [{ damage: 1 }, { damage: 1, range: 1 }, { damage: 2 }, { ember: 1 }, { damage: 1, ember: 1 }, { damage: 1, range: 2 }]),
  ash: die('ash', 'Dado de ceniza (defensa ligera)', 'defense', [{}, {}, {}, { shield: 1 }, { shield: 1 }, { shield: 2 }]),
  steel: die('steel', 'Dado de acero (defensa media)', 'defense', [{}, {}, { shield: 1 }, { shield: 1 }, { shield: 2 }, { shield: 2 }]),
  obsidian: die('obsidian', 'Dado de obsidiana (defensa pesada)', 'defense', [{}, { shield: 1 }, { shield: 2 }, { shield: 2 }, { shield: 2 }, { shield: 3 }]),
};

/**
 * Research dice (fixtures/dados-referencia.json, NOT approved for the campaign; docs/dados). Only a game created with the
 * reference profile rolls them; dice.spec.ts compares all 42 faces with the fixture, symbol by symbol.
 */
export const REFERENCE_DICE: Record<ReferenceDie, DieDef> = {
  rojo: die('rojo', 'Rojo de referencia', 'power', [{ damage: 3, ember: 1 }, { damage: 1 }, { damage: 2 }, { damage: 2 }, { damage: 1 }, { damage: 2 }], 2),
  azul: die('azul', 'Azul de referencia', 'attack',
    [{ miss: 1 }, { damage: 1, range: 5 }, { damage: 2, range: 4 }, { damage: 2, range: 3 }, { damage: 1, range: 6, ember: 1 }, { damage: 2, range: 2, ember: 1 }], 1),
  amarillo: die('amarillo', 'Amarillo de referencia', 'power',
    [{ damage: 2 }, { damage: 1, range: 2 }, { range: 1, ember: 1 }, { damage: 1, ember: 1 }, { damage: 2, ember: 1 }, { damage: 1, range: 1 }], 2),
  verde: die('verde', 'Verde de referencia', 'power',
    [{ damage: 1, ember: 1 }, { damage: 1 }, { damage: 1, range: 1, ember: 1 }, { ember: 1 }, { ember: 1 }, { damage: 1, range: 1 }], 2),
  marron: die('marron', 'Marrón de referencia', 'defense', [{ shield: 1 }, { shield: 1 }, {}, {}, {}, { shield: 2 }], 1),
  gris: die('gris', 'Gris de referencia', 'defense', [{ shield: 1 }, { shield: 1 }, {}, { shield: 1 }, { shield: 3 }, { shield: 2 }], 2),
  negro: die('negro', 'Negro de referencia', 'defense', [{ shield: 4 }, {}, { shield: 3 }, { shield: 2 }, { shield: 2 }, { shield: 2 }], 1),
};

/** The one catalogue: every die any profile can roll. */
export const ALL_DICE: Record<DieId, DieDef> = { ...DICE, ...REFERENCE_DICE };

export const DIE_TYPES = Object.keys(DICE) as DieType[];
export const REFERENCE_DIE_TYPES = Object.keys(REFERENCE_DICE) as ReferenceDie[];
export const DEFENSE_DICE: DieType[] = ['ash', 'steel', 'obsidian'];

export interface DiceProfile {
  name: string;
  /** Die thrown in place of each die of ASHES; what is not named stays. */
  swap: Partial<Record<DieType, DieId>>;
  /** Monsters and the bot weigh real odds (a miss, a kill, what ✦ buys) instead of the mean damage the campaign was balanced with. */
  exactAi?: boolean;
}
/** Dice rules a game can be played with. The id carries the version: other faces or another swap mean a new id. */
export const DICE_PROFILES: Record<DiceProfileId, DiceProfile> = {
  'ashes-1': { name: 'ASHES (campaña)', swap: {} },
  'reference-2026-12-22': {
    name: 'Referencia (experimental)', exactAi: true,
    // provisional, by function and not by colour (docs/dados/DECISIONES.md); verde has no counterpart
    swap: { ivory: 'azul', crimson: 'rojo', amber: 'amarillo', ash: 'marron', steel: 'gris', obsidian: 'negro' },
  },
};
type Rules = { dice?: DiceProfileId };
export const profileIdOf = (s: Rules): DiceProfileId => s.dice ?? 'ashes-1';
export const profileOf = (s: Rules): DiceProfile => DICE_PROFILES[profileIdOf(s)];
/** The dice this game really throws for a pool written with those of ASHES. */
export function diceOf(s: Rules, pool: readonly DieId[]): DieId[] {
  const { swap } = profileOf(s);
  return pool.map((d) => swap[d as DieType] ?? d);
}

const ALLOWED: Record<DieKind, DieSymbol[]> = { attack: ['damage', 'ember', 'range', 'miss'], power: ['damage', 'ember', 'range'], defense: ['shield'] };
/** What is wrong with a catalogue; empty when it can be played. */
export function validateDice(dice: Record<string, DieDef> = ALL_DICE, profiles: Record<string, DiceProfile> = DICE_PROFILES): string[] {
  const bad: string[] = [], ids = new Set<string>();
  for (const [id, d] of Object.entries(dice)) {
    if (d.faces.length !== 6) bad.push(`${id}: ${d.faces.length} faces`);
    for (const f of d.faces) {
      if (!f.id || ids.has(f.id)) bad.push(`${id}: face id ${f.id || '(empty)'} missing or repeated`);
      ids.add(f.id);
      for (const [k, n] of Object.entries(f.symbols) as [DieSymbol, number][]) {
        if (!ALLOWED[d.kind].includes(k)) bad.push(`${f.id}: ${k} on a ${d.kind} die`);
        if (!Number.isInteger(n) || n < 0) bad.push(`${f.id}: ${k} = ${n}`);
      }
      if (f.symbols.miss && Object.keys(f.symbols).length > 1) bad.push(`${f.id}: a miss carries nothing else`);
    }
  }
  for (const [id, p] of Object.entries(profiles)) for (const [from, to] of Object.entries(p.swap)) {
    if (!dice[from] || !dice[to]) bad.push(`${id}: ${from} → ${to} is not in the catalogue`);
    else if (dice[from]!.kind !== dice[to]!.kind) bad.push(`${id}: ${from} → ${to} changes from ${dice[from]!.kind} to ${dice[to]!.kind}`);
  }
  return bad;
}
{ // a broken catalogue stops client, server and tests as they start
  const bad = validateDice();
  if (bad.length) throw new Error(`Dice catalogue: ${bad.join('; ')}`);
}

/** Throws a pool with the dice of this game's profile. The only place where a face is decided. */
export function rollDice(state: { rngState: number } & Rules, dice: readonly DieId[]): DieRoll[] {
  return diceOf(state, dice).map((d) => ({ die: d, face: randomInt(state, 6) }));
}

export function faceOf(roll: DieRoll): DieFace {
  return ALL_DICE[roll.die].faces[roll.face]!;
}
export const isAttackDie = (r: DieRoll): boolean => ALL_DICE[r.die].kind === 'attack';

export type Symbols = Record<DieSymbol, number>;
const zero = (): Symbols => ({ damage: 0, ember: 0, range: 0, shield: 0, miss: 0 });

export function countSymbols(rolls: DieRoll[]): Symbols {
  const out = zero();
  for (const r of rolls) {
    const s = faceOf(r).symbols;
    for (const k of Object.keys(s) as DieSymbol[]) out[k] += s[k] ?? 0;
  }
  return out;
}

/** Expected value of each symbol for a die (used by AI and the rules panel). */
export function expectedSymbols(d: DieId): Symbols {
  const out = zero();
  for (const f of ALL_DICE[d].faces) for (const k of Object.keys(f.symbols) as DieSymbol[]) out[k] += (f.symbols[k] ?? 0) / 6;
  return out;
}

/** Attribute test (§9): roll steel + obsidian, pass when the ▲ are no more than the attribute. */
export const TEST_DICE: DieType[] = ['steel', 'obsidian'];

/** Exact distribution of one symbol over a dice pool: index = total, value = probability. */
export function symbolDistribution(dice: readonly DieId[], sym: DieSymbol): number[] {
  let dist = [1];
  for (const d of dice) {
    const next: number[] = [];
    for (const f of ALL_DICE[d].faces) {
      const v = f.symbols[sym] ?? 0;
      dist.forEach((p, i) => { next[i + v] = (next[i + v] ?? 0) + p / 6; });
    }
    dist = Array.from(next, (p) => p ?? 0);
  }
  return dist;
}

/** Chance of passing an attribute test with this attribute value. */
export function testChance(attribute: number, rules: Rules = {}): number {
  return symbolDistribution(diceOf(rules, TEST_DICE), 'shield').slice(0, Math.max(0, attribute) + 1).reduce((a, b) => a + b, 0);
}

// ---------------------------------------------------------------- what ✦ buys

/** What a ✦ may buy on an attack: each effect once, each ✦ once (REGLAMENTO §7.2). `mute`: this attacker spends none. */
export interface EmberPrices { damage?: number; pierce?: number; heal?: number; range?: number; mute?: boolean }
/** The part of a card the dice need to know. */
export interface EmberCard { pierce?: number; ember?: EmberPrices; applies?: { ember?: boolean } }

/** ✦ effects paid in order damage, pierce, status, heal; returns what is bought and the embers left. */
export function spendEmbers(a: EmberCard, embers: number, em: EmberPrices | undefined = a.ember) {
  let left = embers;
  const buy = (want: boolean) => (want && left > 0 ? (left--, true) : false);
  const damage = buy(!!em?.damage) ? em!.damage! : 0;
  const pierce = buy(!!em?.pierce) ? em!.pierce! : 0;
  const status = a.applies?.ember ? buy(true) : true;
  const heal = buy(!!em?.heal) ? em!.heal! : 0;
  return { damage, pierce, status, heal, left };
}
/** Reach bought with one ✦ when the shot would fall short and that ✦ makes it arrive. */
export function stretch(em: EmberPrices | undefined, c: Pick<Symbols, 'ember' | 'range'>, need: number): number {
  const r = em?.range ?? 0;
  return r && c.ember > 0 && c.range < need && c.range + r >= need ? r : 0;
}

// ---------------------------------------------------------------- odds: exact, before any die is thrown

export interface AttackOdds {
  /** Chance of a ✕, and of a roll without ✕ that falls short. */
  miss: number;
  short: number;
  /** Mean harm after ▲, piercing, ✦ and the target's ward. */
  harm: number;
  /** Chance of taking all of `hp`. */
  kill: number;
  /** Chance that the card's state lands on a target still standing. */
  status: number;
}
export interface Aim {
  /** Range the attack needs. */
  need?: number;
  /** Health of the target, and harm its `shielded` state swallows first. */
  hp?: number;
  ward?: number;
  /** Harm added to a roll that hits, whatever its faces. */
  bonus?: number;
  card?: EmberCard;
  /** What this attacker's ✦ buy, when it is not what the card says (monster sheets). */
  embers?: EmberPrices;
}
const oddsCache = new Map<string, AttackOdds>();
/**
 * Every outcome of an attack, enumerated with the same ✦ rules the engine resolves with. It never sees the generator, so
 * whoever plans with it (AI, previews, the lab) knows the odds and not the result.
 */
export function attackOdds(attack: readonly DieId[], defense: readonly DieId[], aim: Aim = {}): AttackOdds {
  const { need = 0, hp = Infinity, ward = 0, bonus = 0, card = {}, embers = card.ember } = aim;
  const key = [attack, defense, need, hp, ward, bonus, card.pierce, !!card.applies, card.applies?.ember, JSON.stringify(embers)].join('|');
  const known = oddsCache.get(key);
  if (known) return known;
  let joint = new Map<string, { c: Pick<Symbols, 'damage' | 'range' | 'ember'>; p: number }>([['', { c: { damage: 0, range: 0, ember: 0 }, p: 1 }]]);
  for (const d of attack) {
    const next: typeof joint = new Map();
    for (const { symbols: f } of ALL_DICE[d].faces) {
      if (f.miss) continue;
      for (const { c, p } of joint.values()) {
        const n = { damage: c.damage + (f.damage ?? 0), range: c.range + (f.range ?? 0), ember: c.ember + (f.ember ?? 0) };
        const k = `${n.damage},${n.range},${n.ember}`, seen = next.get(k);
        if (seen) seen.p += p / 6; else next.set(k, { c: n, p: p / 6 });
      }
    }
    joint = next;
  }
  const shields = symbolDistribution(defense, 'shield');
  const out: AttackOdds = { miss: 1, short: 0, harm: 0, kill: 0, status: 0 };
  for (const { c, p } of joint.values()) {
    out.miss -= p;
    const far = stretch(embers, c, need);
    if (c.range + far < need) { out.short += p; continue; }
    const fx = spendEmbers(card, embers?.mute ? 0 : c.ember - (far ? 1 : 0), embers);
    shields.forEach((q, up) => {
      const harm = Math.max(0, c.damage + fx.damage + bonus - Math.max(0, up - (card.pierce ?? 0) - fx.pierce) - ward);
      out.harm += p * q * harm;
      if (harm >= hp) out.kill += p * q;
      else if (harm > 0 && card.applies && fx.status) out.status += p * q;
    });
  }
  out.miss = Math.max(0, out.miss);
  oddsCache.set(key, out);
  return out;
}

const damageCache = new Map<string, number>();

/**
 * Expected damage the campaign's AI plans with: no ✕, range at least `needRange`, then ♥ minus the defender's ▲ after
 * `pierce`. Embers are not counted. Kept apart from `attackOdds` so that monsters of the campaign decide exactly as before.
 */
export function expectedDamage(attack: readonly DieId[], defense: readonly DieId[], needRange = 0, pierce = 0): number {
  const key = `${attack.join()}|${defense.join()}|${needRange}|${pierce}`;
  const hit = damageCache.get(key);
  if (hit !== undefined) return hit;
  // joint distribution of (♥, range) over attacks without ✕, keyed "damage,range"
  let joint = new Map<string, number>([['0,0', 1]]);
  for (const d of attack) {
    const next = new Map<string, number>();
    for (const f of ALL_DICE[d].faces) {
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
