import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ABILITIES, ALL_DICE, DICE, DICE_PROFILES, REFERENCE_DICE, applyCommand, attackDiceOf, attackOdds, autoplay, countSymbols, createGame, defenseDiceOf, diceOf,
  expectedDamage, expectedSymbols, faceOf, migrateState, redactEvents, redactState, rollDice, spendEmbers, stretch, testChance, UNIT_DEFS, validateDice,
  type AttackBreakdown, type DieDef, type DieId, type DieSymbol, type GameEvent, type GameState, type NewGameOptions, type Unit,
} from './index';
import { runEnemyTurn } from './ai';
import { getMap } from './map';
import { attributeTest, resolveAttack, type Ctx } from './engine';

const REF = 'reference-2026-12-22' as const;
interface FixtureFace { id: string; corazones?: number; alcance?: number; incrementos?: number; fallo?: boolean; escudos?: number }
interface FixtureDie { color: string; cantidad: number; tipo: 'ataque' | 'defensa'; caras_transcritas: FixtureFace[] }
const fixture = JSON.parse(readFileSync(new URL('../fixtures/dados-referencia.json', import.meta.url), 'utf8')) as { estado: string; dados: FixtureDie[] };
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '');

const HEROES = ['kael', 'sylra', 'eldric', 'maelis'] as const;
const owners = Object.fromEntries(HEROES.map((h) => [h, 'p']));
const game = (seed: number, extra: Partial<NewGameOptions> = {}) => createGame({ seed, owners, mapId: 'crypt_of_ashes', ...extra });
const ctxOf = (s: GameState): Ctx => ({ s, map: getMap(s.mapId), events: [], debug: false });

describe('dice catalogue', () => {
  it('is valid as shipped, and the validator catches each kind of mistake', () => {
    expect(validateDice()).toEqual([]);
    const face = (id: string, symbols = {}) => ({ id, symbols });
    const six = (f: (i: number) => { id: string; symbols: object }) => Array.from({ length: 6 }, (_, i) => f(i)) as DieDef['faces'];
    const bad = (d: DieDef, profiles = {}) => validateDice({ x: d, y: { name: '', kind: 'power', faces: six((i) => face(`y${i}`)) } }, profiles);
    expect(bad({ name: '', kind: 'power', faces: six((i) => face(`x${i}`)).slice(1) })).toHaveLength(1);
    expect(bad({ name: '', kind: 'power', faces: six(() => face('same')) })).toHaveLength(5);
    expect(bad({ name: '', kind: 'defense', faces: six((i) => face(`x${i}`, i ? {} : { damage: 1 })) })).toHaveLength(1);
    expect(bad({ name: '', kind: 'power', faces: six((i) => face(`x${i}`, i ? {} : { damage: -1 })) })).toHaveLength(1);
    expect(bad({ name: '', kind: 'power', faces: six((i) => face(`x${i}`, i ? {} : { damage: .5 })) })).toHaveLength(1);
    expect(bad({ name: '', kind: 'attack', faces: six((i) => face(`x${i}`, i ? {} : { miss: 1, damage: 1 })) })).toHaveLength(1);
    expect(bad({ name: '', kind: 'defense', faces: six((i) => face(`x${i}`)) }, { p: { name: '', swap: { x: 'y' } } })).toHaveLength(1);
    expect(bad({ name: '', kind: 'power', faces: six((i) => face(`x${i}`)) }, { p: { name: '', swap: { x: 'nowhere' } } })).toHaveLength(1);
  });

  it('holds the 7 reference dice, 11 pieces and 42 faces of the fixture, symbol by symbol', () => {
    expect(fixture.estado).toBe('PROVISIONAL_REFERENCE'); // never read as approved
    expect(fixture.dados).toHaveLength(7);
    const ids: string[] = [];
    let pieces = 0;
    for (const d of fixture.dados) {
      const def = REFERENCE_DICE[plain(d.color) as keyof typeof REFERENCE_DICE];
      expect(def.pieces).toBe(d.cantidad);
      pieces += def.pieces!;
      expect(def.kind === 'defense').toBe(d.tipo === 'defensa');
      expect(def.faces).toHaveLength(6);
      d.caras_transcritas.forEach((f, i) => {
        const want: Partial<Record<DieSymbol, number>> = {};
        for (const [k, n] of [['damage', f.corazones], ['range', f.alcance], ['ember', f.incrementos], ['shield', f.escudos], ['miss', Number(!!f.fallo)]] as const) if (n) want[k] = n;
        expect(def.faces[i], f.id).toEqual({ id: f.id, symbols: want });
        ids.push(f.id);
      });
    }
    expect(pieces).toBe(11);
    expect(new Set(ids).size).toBe(42);
  });

  it('keeps the corrections made to the transcription', () => {
    const face = (die: keyof typeof REFERENCE_DICE, n: number) => REFERENCE_DICE[die].faces[n - 1]!.symbols;
    expect(face('azul', 6)).toEqual({ damage: 2, range: 2, ember: 1 });
    expect(face('amarillo', 5)).toEqual({ damage: 2, ember: 1 });
    expect(face('negro', 6)).toEqual({ shield: 2 });
    expect(face('verde', 6)).toEqual({ damage: 1, range: 1 });
  });

  it('a miss is not the same as a face without shields', () => {
    const miss = countSymbols([{ die: 'azul', face: 0 }]), blank = countSymbols([{ die: 'gris', face: 2 }]);
    expect(miss.miss).toBe(1);
    expect(Object.values(blank).every((n) => n === 0)).toBe(true);
  });

  it('identical faces stay six different faces', () => {
    for (const d of Object.values(ALL_DICE)) expect(new Set(d.faces.map((f) => f.id)).size).toBe(6);
    expect(faceOf({ die: 'rojo', face: 2 }).symbols).toEqual(faceOf({ die: 'rojo', face: 3 }).symbols);
    expect(faceOf({ die: 'rojo', face: 2 }).id).not.toBe(faceOf({ die: 'rojo', face: 3 }).id);
  });
});

describe('dice odds', () => {
  const POOLS: [DieId[], DieId[]][] = [
    [['ivory', 'crimson'], ['steel']], [['ivory', 'amber', 'amber'], ['obsidian', 'ash']], [['azul', 'rojo'], ['gris']], [['azul', 'amarillo', 'verde'], ['negro', 'marron']],
  ];
  it('agrees with a seeded simulation of the same rules', () => {
    for (const [attack, defense] of POOLS) for (const need of [0, 4]) {
      const card = { pierce: 1, ember: { damage: 1 }, applies: { ember: true } }, hp = 3, N = 40_000;
      const odds = attackOdds(attack, defense, { need, hp, card });
      const seen = { miss: 0, short: 0, harm: 0, kill: 0, status: 0 }, rng = { rngState: 7 };
      for (let i = 0; i < N; i++) {
        const a = countSymbols(rollDice(rng, attack)), up = countSymbols(rollDice(rng, defense)).shield;
        if (a.miss) { seen.miss++; continue; }
        if (a.range < need) { seen.short++; continue; }
        const fx = spendEmbers(card, a.ember), harm = Math.max(0, a.damage + fx.damage - Math.max(0, up - 1));
        seen.harm += harm;
        if (harm >= hp) seen.kill++; else if (harm > 0 && fx.status) seen.status++;
      }
      // five standard deviations of a proportion; harm spreads more, so it gets a wider net
      for (const k of ['miss', 'short', 'kill', 'status'] as const) expect(Math.abs(seen[k] / N - odds[k]), `${attack} ${need} ${k}`).toBeLessThan(5 * .5 / Math.sqrt(N));
      expect(Math.abs(seen.harm / N - odds.harm)).toBeLessThan(5 * 2 / Math.sqrt(N));
    }
  });
  it('agrees with the estimate of the campaign when no ✦ is spent', () => {
    for (const [attack, defense] of POOLS) for (const need of [0, 3, 5]) for (const pierce of [0, 2]) {
      expect(attackOdds(attack, defense, { need, card: { pierce } }).harm).toBeCloseTo(expectedDamage(attack, defense, need, pierce), 12);
    }
  });
  it('never goes negative, never pays a ✦ twice and never rewards more defence', () => {
    for (const embers of [0, 1, 2, 3, 6]) {
      const fx = spendEmbers({ ember: { damage: 1, pierce: 1, heal: 1 }, applies: { ember: true } }, embers);
      const spent = [fx.damage, fx.pierce, fx.status, fx.heal].filter(Boolean).length;
      expect(spent).toBe(Math.min(4, embers));
      expect(spent + fx.left).toBe(embers);
    }
    for (const [attack, defense] of POOLS) {
      const o = attackOdds(attack, defense, { need: 3, hp: 4 }), more = attackOdds(attack, [...defense, 'steel'], { need: 3, hp: 4 });
      for (const n of Object.values(o)) expect(n).toBeGreaterThanOrEqual(0);
      expect(more.harm).toBeLessThanOrEqual(o.harm);
      expect(o.miss + o.short + o.kill).toBeLessThanOrEqual(1 + 1e-9);
    }
  });
  it('a ✦ that lengthens the shot is spent on that and nothing else', () => {
    expect(stretch({ range: 2 }, { ember: 1, range: 3 }, 5)).toBe(2);
    expect(stretch({ range: 2 }, { ember: 0, range: 3 }, 5)).toBe(0);
    expect(stretch({ range: 1 }, { ember: 1, range: 3 }, 5)).toBe(0);
    const reach = attackOdds(['azul'], [], { need: 4, embers: { range: 2, damage: 5 } }), plain = attackOdds(['azul'], [], { need: 4, embers: { damage: 5 } });
    expect(reach.short).toBeCloseTo(plain.short - 1 / 6); // azul-06: range 2 with one ✦ reaches 4…
    expect(reach.harm - plain.harm).toBeCloseTo(2 / 6);   // …and its 2 ♥ land, without the +5 that ✦ could have bought
  });
  it('measures the reference dice: means and test chances of the report', () => {
    const e = expectedSymbols;
    expect([e('azul').damage, e('azul').range, e('azul').ember, e('azul').miss].map((n) => +n.toFixed(2))).toEqual([1.33, 3.33, .33, .17]);
    expect([e('rojo').damage, e('rojo').ember].map((n) => +n.toFixed(2))).toEqual([1.83, .17]);
    expect([e('amarillo').damage, e('amarillo').range, e('amarillo').ember].map((n) => +n.toFixed(2))).toEqual([1.17, .67, .5]);
    expect([e('verde').damage, e('verde').range, e('verde').ember].map((n) => +n.toFixed(2))).toEqual([.67, .33, .67]);
    expect([e('marron'), e('gris'), e('negro')].map((n) => +n.shield.toFixed(2))).toEqual([.67, 1.33, 2.17]);
    expect([1, 2, 3, 4, 5].map((a) => Math.round(testChance(a, { dice: REF }) * 100))).toEqual([11, 22, 53, 72, 92]);
  });
});

describe('experimental dice profile', () => {
  it('stays out of every game that does not ask for it', () => {
    expect(game(1).dice).toBeUndefined();
    expect(game(1, { dice: 'ashes-1' }).dice).toBeUndefined();
    expect(diceOf({}, ['ivory', 'steel'])).toEqual(['ivory', 'steel']);
    const seen = new Set(autoplay(game(3), { maxCommands: 40 }).events.flatMap((e) => (e.type === 'attack' ? [...e.breakdown.attackDice, ...e.breakdown.defenseDice] : [])).map((r) => r.die));
    expect([...seen].every((d) => d in DICE)).toBe(true);
  });
  it('swaps dice of the same function and is played from start to finish with the same rules', () => {
    const s = game(3, { dice: REF });
    expect(redactState(s).dice).toBe(REF);
    const attacks = autoplay(s, { maxCommands: 60 }).events.flatMap((e) => (e.type === 'attack' ? [e.breakdown] : []));
    expect(attacks.length).toBeGreaterThan(5);
    for (const b of attacks) {
      expect(b.profile).toBe(REF);
      for (const r of [...b.attackDice, ...b.defenseDice]) expect(r.die in REFERENCE_DICE).toBe(true);
      expect(b.damage).toBeGreaterThanOrEqual(0);
    }
  });
  it('an old save has no profile and keeps its dice; an unknown one goes back to the campaign', () => {
    const old = JSON.parse(JSON.stringify(game(5))) as GameState;
    expect('dice' in old).toBe(false);
    expect(migrateState(old).dice).toBeUndefined();
    const lost = { ...game(5), dice: 'reference-1999' } as unknown as GameState;
    expect(migrateState(lost).dice).toBeUndefined();
    expect(migrateState(game(5, { dice: REF })).dice).toBe(REF);
  });
  it('no command changes the dice of a game', () => {
    const s = game(5);
    const r = applyCommand(s, 'p', { type: 'activate', heroId: 'kael', dice: REF, face: 5 } as never);
    expect(r.ok).toBe(true);
    expect(r.state.dice).toBeUndefined();
  });
});

describe('rerolls', () => {
  /** One attack per seed until `want` is seen enough times. */
  function rerolled(want: 'second_reading' | 'omen', hand: string[], strike: (ctx: Ctx, hero: Unit, foe: Unit) => void): AttackBreakdown[] {
    const out: AttackBreakdown[] = [];
    for (let seed = 1; seed < 400 && out.length < 8; seed++) {
      const s = createGame({ seed, owners: { sabeth: 'p', kael: 'p' }, heroes: ['sabeth', 'kael'], mapId: 'crypt_of_ashes', dice: seed % 2 ? REF : undefined });
      const ctx = ctxOf(s), foe = Object.values(s.units).find((u) => u.side === 'enemy')!;
      foe.awake = true;
      s.hollow!.hand = [...hand];
      strike(ctx, s.units['sabeth']!, foe);
      for (const e of ctx.events) if (e.type === 'attack' && e.breakdown.rerolls?.some((r) => r.by === want)) out.push(e.breakdown);
    }
    expect(out.length).toBe(8);
    return out;
  }
  /** Undoing the rerolls backwards gives the first throw; only the dice they name may differ from the last. */
  function check(b: AttackBreakdown) {
    const faces = b.attackDice.map((r) => r.face), named = new Set(b.rerolls!.map((r) => r.index));
    for (const r of [...b.rerolls!].reverse()) { expect(faces[r.index]).toBe(r.to); faces[r.index] = r.from; }
    b.attackDice.forEach((r, i) => { if (!named.has(i)) expect(faces[i]).toBe(r.face); });
    return b.attackDice.map((r, i) => ({ ...r, face: faces[i]! }));
  }
  const card = ABILITIES['sword_strike']!;
  it('second reading: one die, and the breakdown counts the face that stays', () => {
    for (const b of rerolled('second_reading', [], (ctx, h, foe) => resolveAttack(ctx, h, foe, card))) {
      check(b);
      expect(b.rerolls!.filter((r) => r.by === 'second_reading')).toHaveLength(1);
      expect(b.miss).toBe(countSymbols(b.attackDice).miss > 0);
    }
  });
  it('Doubt throws the attack die of a felling hit again, whatever die the profile uses', () => {
    for (const b of rerolled('omen', ['doubt'], (ctx, h, foe) => { foe.hp = 1; h.usedThisActivation.push('second_reading'); resolveAttack(ctx, h, foe, card); })) {
      expect(countSymbols(check(b)).miss).toBe(0); // it had hit
      expect(b.rerolls).toHaveLength(1);
      expect(ALL_DICE[b.attackDice[b.rerolls![0]!.index]!.die].kind).toBe('attack');
    }
  });
  it('Grudge throws a missed attack again, every die', () => {
    for (const b of rerolled('omen', ['grudge'], (ctx, h, foe) => resolveAttack(ctx, foe, h, card))) {
      expect(countSymbols(check(b)).miss).toBe(1); // it had missed
      expect(b.rerolls).toHaveLength(b.attackDice.length);
    }
  });
});

describe('AI with exact odds', () => {
  /** A guard beside two heroes, on open floor. */
  function table(dice?: typeof REF) {
    const s = game(9, { dice });
    const guard = Object.values(s.units).find((u) => u.defId === 'hollow_guard')!;
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && u !== guard) u.dead = true;
    const [a, b, ...rest] = Object.values(s.units).filter((u) => u.side === 'hero');
    for (const u of rest) u.downed = true;
    guard.awake = true;
    Object.assign(guard, { x: a!.x, y: a!.y - 1 });
    Object.assign(b!, { x: a!.x + 1, y: a!.y });
    a!.hp = b!.hp = 6;
    return { s, guard, a: a!, b: b! };
  }
  const struck = (s: GameState, guardId: string) => {
    const ctx = ctxOf(s);
    runEnemyTurn(ctx, s.units[guardId]!);
    return ctx.events.flatMap((e) => (e.type === 'attack' ? [e.targetId] : []))[0];
  };
  it('finishes the one it can fell, and leaves the one a ward protects', () => {
    const weak = table(REF);
    weak.b.hp = 1;
    expect(struck(weak.s, weak.guard.id)).toBe(weak.b.id);
    const warded = table(REF);
    warded.b.hp = 1;
    warded.b.statuses.push({ id: 'shielded', rounds: 2, value: 9 });
    expect(struck(warded.s, warded.guard.id)).toBe(warded.a.id);
  });
  it('plans with odds only: the generator moves by the dice thrown and no more', () => {
    const { s, guard } = table(REF);
    const before = s.rngState;
    attackOdds(diceOf(s, ['ivory', 'crimson']), diceOf(s, ['steel']), { hp: 3 });
    expect(s.rngState).toBe(before);
    // the same position with another future: same decision
    const other = structuredClone(s);
    other.rngState = 123456;
    const [one, two] = [ctxOf(s), ctxOf(other)];
    runEnemyTurn(one, s.units[guard.id]!);
    runEnemyTurn(two, other.units[guard.id]!);
    expect(two.s.aiTrace.at(-1)).toBe(one.s.aiTrace.at(-1));
  });
  it('out of range is no chance at all; a stronger defence lowers it; a ✦ nobody may spend adds nothing', () => {
    expect(attackOdds(['azul'], [], { need: 7, hp: 1 })).toMatchObject({ harm: 0, kill: 0 });
    expect(attackOdds(['azul', 'rojo'], ['negro'], { hp: 3 }).kill).toBeLessThan(attackOdds(['azul', 'rojo'], ['marron'], { hp: 3 }).kill);
    const card = { ember: { damage: 2 } };
    expect(attackOdds(['azul', 'verde'], [], { card, embers: { damage: 2, mute: true } }).harm).toBeCloseTo(attackOdds(['azul', 'verde'], [], {}).harm);
    expect(attackOdds(['azul', 'verde'], [], { card }).harm).toBeGreaterThan(attackOdds(['azul', 'verde'], [], {}).harm);
  });
  it('knows the same dice the engine throws', () => {
    const { s, guard, a } = table(REF);
    const card = ABILITIES[UNIT_DEFS[guard.defId]!.abilities[0]!]!;
    const ctx = ctxOf(s);
    resolveAttack(ctx, guard, a, card);
    const e = ctx.events.find((x) => x.type === 'attack');
    if (e?.type !== 'attack') throw new Error('no attack');
    expect(e.breakdown.attackDice.map((r) => r.die)).toEqual(diceOf(s, attackDiceOf(guard, card, s)));
    if (!e.breakdown.miss) expect(e.breakdown.defenseDice.map((r) => r.die)).toEqual(diceOf(s, defenseDiceOf(a, guard)));
  });
  it('an attribute test and standing up tell the very dice they threw, of the profile in play', () => {
    for (const extra of [{}, { dice: REF }] as Partial<NewGameOptions>[]) {
      const s = game(5, extra), ctx = ctxOf(s), kael = s.units.kael!, seen = new Set<boolean>();
      for (let i = 0; i < 60; i++) {
        ctx.events = [];
        const passed = attributeTest(ctx, kael, 'will'), e = ctx.events.find((x) => x.type === 'test');
        if (e?.type !== 'test') throw new Error('no test');
        expect(e).toMatchObject({ unitId: 'kael', attribute: 'will', passed, shields: countSymbols(e.dice).shield });
        expect(e.shields <= e.limit).toBe(passed);
        expect(e.dice.map((r) => r.die)).toEqual(diceOf(s, ['steel', 'obsidian']));
        expect(ctx.events.map((x) => x.type)).toEqual(['test', 'log']); // the dice first, then what they mean
        seen.add(passed);
      }
      expect(seen.size).toBe(2);
      Object.assign(kael, { hp: 0, downed: true });
      const up = applyCommand(s, 'p', { type: 'stand', heroId: 'kael' }).events.find((x) => x.type === 'revived');
      if (up?.type !== 'revived') throw new Error('still down');
      expect(up.dice!.map((r) => r.die)).toEqual(diceOf(s, ['crimson', 'crimson']));
      expect(up.hpAfter).toBe(Math.max(1, countSymbols(up.dice!).damage));
    }
  });
  it('a test thrown out of sight stays out of the players\' events', () => {
    const s = game(5), e: GameEvent = { type: 'test', unitId: 'ghost', attribute: 'will', dice: [], shields: 0, limit: 1, passed: true };
    expect(redactEvents([e, { ...e, unitId: 'kael' }], s, s)).toEqual([{ ...e, unitId: 'kael' }]);
  });
  it('profiles are named by version', () => { expect(Object.keys(DICE_PROFILES)).toEqual(['ashes-1', REF]); });
});
