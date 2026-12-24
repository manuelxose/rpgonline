// Hito 04: the Hollow's clock and the end-of-round defeat (MISIONES §1 and §6).
import { afterAll, describe, expect, it } from 'vitest';
import { ABILITIES, applyCommand, attributeTest, BASIC_OMENS, CAMPAIGN_OMENS, OMENS, cellsOf, chebyshev, createGame, defenseDiceOf, getMap, hasLineOfSight, HERO_IDS, isWalkable, maxHpOf, redactState, registerMap, summon, tailFor, UNIT_DEFS, unitAt, unregisterMap, validateAbility, walkPath, type GameCommand, type GameState, type MapDef } from './index';

const base = (id: string, clock: MapDef['clock'], enemies: MapDef['enemies']): MapDef => ({
  id, name: id, intro: '',
  rows: ['############', '#..........#', '#..........#', '#......R...#', '#..........#', '############'],
  areas: [{ id: 'all', name: 'All', rect: { x0: 1, y0: 1, x1: 10, y1: 4 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all',
  heroSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 2, y: 2 }],
  enemies, reinforcementSpawns: [], loot: {}, decor: [],
  objectives: [{ id: 'explore', text: '', total: 1 }, { id: 'seals', text: '', total: 2 }, { id: 'boss', text: '', total: 1 }],
  clock,
});
const MAPS = [
  base('clock_round', { rule: 'round', limit: 2 }, [{ defId: 'hollow_guard', x: 10, y: 4 }]),
  base('clock_ritual', { rule: 'ritual', limit: 3 }, [{ defId: 'ashen_cultist', x: 7, y: 3 }]),
  base('clock_boss', { rule: 'bossFree', limit: 3 }, [{ defId: 'varkhul', x: 9, y: 3 }]),
];
MAPS.forEach(registerMap);
afterAll(() => MAPS.forEach((m) => unregisterMap(m.id)));

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
const game = (mapId: string) => createGame({ seed: 5, owners, mapId });
function ok(s: GameState, cmd: GameCommand) {
  const r = applyCommand(s, P, cmd, { debug: true });
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
const endRound = (s: GameState) => ok(s, { type: 'endRound' });

describe("the Hollow's clock", () => {
  it('starts at 0 with the map limit and wins the mission for the Hollow when it fills', () => {
    let s = game('clock_round');
    expect(s.clock).toEqual({ progress: 0, limit: 2 });
    s = endRound(s);
    expect(s.clock!.progress).toBe(1);
    expect(s.phase).toBe('heroes');
    s = endRound(s);
    expect(s.phase).toBe('defeat');
    expect(s.log.some((l) => l.msg?.key === 'clockLost')).toBe(true);
  });

  it('ritual: ticks at the start of a Hollow turn that finds a cultist on a rune', () => {
    let s = game('clock_ritual');
    s.units[Object.keys(s.units).find((k) => k.includes('cultist'))!].awake = true;
    s = endRound(s);
    expect(s.clock!.progress).toBe(1);
    const off = game('clock_ritual');
    const c = Object.values(off.units).find((u) => u.defId === 'ashen_cultist')!;
    c.x = 9; c.y = 1;
    expect(endRound(off).clock!.progress).toBe(0);
  });

  it('bossFree: ticks when no hero stands next to the awake boss, not while one holds it', () => {
    let s = game('clock_boss');
    const boss = Object.values(s.units).find((u) => u.defId === 'varkhul')!;
    boss.awake = true;
    s = endRound(s);
    expect(s.clock!.progress).toBe(1);

    const held = game('clock_boss');
    const b = Object.values(held.units).find((u) => u.defId === 'varkhul')!;
    b.awake = true;
    b.statuses.push({ id: 'immobilized', rounds: 1 });
    const kael = held.units.kael;
    kael.x = 8; kael.y = 3; kael.hp = kael.maxHp = 99;
    expect(endRound(held).clock!.progress).toBe(0);
  });

  it('the crypt runs on a 16-round clock', () => {
    expect(createGame({ seed: 1, owners, mapId: 'crypt_of_ashes' }).clock).toEqual({ progress: 0, limit: 16 });
  });
});

describe('defeat at the end of the round', () => {
  const downAll = (s: GameState) => { for (const h of HERO_IDS) { s.units[h].hp = 0; s.units[h].downed = true; } };

  it('every hero down mid-round is not yet a defeat: a hero may still stand up on their turn', () => {
    let s = game('clock_round');
    downAll(s);
    s = ok(s, { type: 'stand', heroId: 'kael' });
    expect(s.phase).toBe('heroes');
    expect(s.units.kael.downed).toBe(false);
    s = endRound(s);
    expect(s.phase).not.toBe('defeat');
  });

  it('every hero still down when the round ends: the Hollow wins', () => {
    let s = game('clock_round');
    downAll(s);
    s = endRound(s);
    expect(s.phase).toBe('defeat');
    expect(s.log.some((l) => l.msg?.key === 'allFallen')).toBe(true);
  });

  it('debug clockNear leaves the clock one step from the end', () => {
    let s = game('clock_round');
    s = ok(s, { type: 'debug', op: 'clockNear' });
    expect(s.clock!.progress).toBe(1);
    expect(endRound(s).phase).toBe('defeat');
  });
});

describe('monster groups (§15)', () => {
  const count = (s: GameState) => {
    const out: Record<string, [number, number]> = {};
    for (const u of Object.values(s.units)) if (u.side === 'enemy') { const c = (out[u.defId] ??= [0, 0]); c[u.captain ? 1 : 0]++; }
    return out;
  };
  const party = (n: number) => createGame({ seed: 1, owners, mapId: 'crypt_of_ashes', heroes: HERO_IDS.slice(0, n) });

  it('size each group by the number of heroes, as [commons, captains]', () => {
    expect(count(party(2))).toEqual({ hollow_guard: [2, 1], grave_archer: [1, 1], ashen_cultist: [1, 1], crypt_brute: [1, 0], varkhul: [1, 0] });
    expect(count(party(3))).toEqual({ hollow_guard: [3, 1], grave_archer: [2, 1], ashen_cultist: [1, 1], crypt_brute: [0, 1], varkhul: [1, 0] });
    expect(count(party(4))).toEqual({ hollow_guard: [4, 1], grave_archer: [2, 1], ashen_cultist: [1, 1], crypt_brute: [0, 1], varkhul: [1, 0] });
    expect(Object.values(party(2).units).filter((u) => u.side === 'hero')).toHaveLength(2);
  });

  it('a captain has +2 health and a stronger first defence die; obsidian gains an ash die', () => {
    const s = party(4);
    const guard = Object.values(s.units).find((u) => u.defId === 'hollow_guard' && u.captain)!;
    expect([guard.hp, guard.maxHp, maxHpOf(guard)]).toEqual([7, 7, 7]);
    expect(defenseDiceOf(guard)).toEqual(['obsidian']);
    const brute = Object.values(s.units).find((u) => u.defId === 'crypt_brute')!;
    expect(defenseDiceOf(brute)).toEqual(['obsidian', 'ash']);
    // the deepest figure of the group leads it
    expect(guard.id).toBe('e12_hollow_guard');
  });

  it('reinforcements never take a group past its size', () => {
    const s = party(2);
    const boss = Object.values(s.units).find((u) => u.defId === 'varkhul')!;
    const ctx = { s, map: getMap(s.mapId), events: [], debug: false };
    expect(summon(ctx, boss, 4)).toBe(0); // 3 guards already: the group is full
    Object.values(s.units).find((u) => u.defId === 'hollow_guard')!.dead = true;
    expect(summon(ctx, boss, 4)).toBe(1);
  });
});

describe("the Hollow's omens (§16)", () => {
  const rig = (s: GameState, hand: string[], deck: string[] = []) => { s.hollow = { deck, hand, discard: [], usedOn: [] }; return s; };
  const calm = () => { const s = game('clock_round'); for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true; return s; };

  it('starts with the 15 basic omens: one card in hand per hero, the rest in the deck', () => {
    for (const n of [2, 3, 4] as const) {
      const s = createGame({ seed: 9, owners, mapId: 'crypt_of_ashes', heroes: HERO_IDS.slice(0, n) });
      expect(s.hollow!.hand).toHaveLength(n);
      expect(new Set([...s.hollow!.hand, ...s.hollow!.deck])).toEqual(new Set(BASIC_OMENS));
      expect(BASIC_OMENS).toHaveLength(15);
    }
  });

  it('players only see how many cards the Hollow holds', () => {
    const s = createGame({ seed: 9, owners, mapId: 'crypt_of_ashes' });
    const seen = redactState(s);
    expect(seen.hollow).toMatchObject({ hand: [], deck: [], handCount: 4 });
    expect(redactState(s, { debug: true }).hollow!.hand).toHaveLength(4);
  });

  it('draws one card when its turn starts and reshuffles the discard when the deck runs out', () => {
    let s = rig(calm(), ['doubt'], ['grudge']);
    s = endRound(s);
    expect(s.hollow!.hand.sort()).toEqual(['doubt', 'grudge']);
    s.hollow!.discard = ['dread'];
    s = endRound(s);
    expect(s.hollow!.hand).toContain('dread');
    expect(s.hollow!.discard).toEqual([]);
  });

  it('draws one card for every hero it knocks down', () => {
    const s = rig(calm(), [], ['doubt', 'doubt', 'doubt', 'doubt', 'doubt']);
    expect(ok(s, { type: 'debug', op: 'downParty' }).hollow!.hand).toHaveLength(4);
  });

  it('a hex at the start of a hero turn: Leaden Limbs adds 2 fatigue and goes to the discard', () => {
    const s = ok(rig(calm(), ['leaden_limbs']), { type: 'activate', heroId: 'kael' });
    expect(s.units.kael.fatigue).toBe(2);
    expect(s.hollow!.hand).toEqual([]);
    expect(s.hollow!.discard).toEqual(['leaden_limbs']);
    expect(s.log.some((l) => l.msg?.key === 'omenPlayedOn')).toBe(true);
  });

  it('campaign cards join the deck in place of basic ones of their type: it stays at 15', () => {
    const s = createGame({ seed: 9, owners, mapId: 'crypt_of_ashes', omens: ['bone_storm', 'weariness', 'dark_tidings'] });
    const all = [...s.hollow!.hand, ...s.hollow!.deck];
    expect(all).toHaveLength(15);
    expect(all).toEqual(expect.arrayContaining(['bone_storm', 'weariness', 'dark_tidings']));
    expect(all.filter((id) => OMENS[id]!.kind === 'host')).toHaveLength(5);
    expect(CAMPAIGN_OMENS.every((id) => OMENS[id]!.level! >= 1 && OMENS[id]!.level! <= 3)).toBe(true);
  });

  it('a campaign card beats a basic one at the same moment, and universal cards push the clock', () => {
    let s = ok(rig(calm(), ['leaden_limbs', 'weariness']), { type: 'activate', heroId: 'kael' });
    expect([s.units.kael.fatigue, s.hollow!.hand]).toEqual([3, ['leaden_limbs']]);
    s = rig(calm(), ['hour_of_ash'], ['grudge']);
    s = ok(s, { type: 'endRound' });
    expect(s.clock!.progress).toBe(2); // one for the round, one for the omen
  });

  it('a snare after a move asks for a test, and only one omen hits the same moment and hero per round', () => {
    let s = ok(rig(calm(), ['needle_flagstones', 'ember_snare']), { type: 'move', heroId: 'kael', to: { x: 3, y: 1 } });
    expect(s.hollow!.hand).toEqual(['ember_snare']);
    expect(s.log.some((l) => l.msg?.key === 'testPassed' || l.msg?.key === 'testFailed')).toBe(true);
    s.units.kael.statuses = [];
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 4, y: 1 } });
    expect(s.hollow!.hand).toEqual(['ember_snare']);
  });

  it('Bone Chorus adds a crimson die to a monster attack on a hero it could fell', () => {
    const s = rig(game('clock_round'), ['bone_chorus']);
    const guard = Object.values(s.units).find((u) => u.defId === 'hollow_guard')!;
    for (const h of HERO_IDS) { s.units[h].x = 1 + HERO_IDS.indexOf(h) * 3; s.units[h].y = 4; }
    guard.x = 2; guard.y = 3; guard.awake = true;
    s.units.kael.hp = 3;
    const r = applyCommand(s, P, { type: 'endRound' });
    const hit = r.events.find((e) => e.type === 'attack' && e.attackerId === guard.id);
    expect(hit && hit.type === 'attack' && hit.breakdown.attackDice.map((d) => d.die)).toEqual(['ivory', 'crimson', 'crimson', 'crimson']);
    expect(r.events.some((e) => e.type === 'omen' && e.omenId === 'bone_chorus' && e.targetId === guard.id)).toBe(true);
  });
});

describe('large monsters (§15)', () => {
  const LARGE: MapDef = {
    ...base('large_test', undefined, [{ defId: 'crypt_brute', x: 6, y: 2 }]),
    rows: ['############', '#..........#', '#..........#', '#....__....#', '#..........#', '############'],
  };
  registerMap(LARGE);
  afterAll(() => unregisterMap(LARGE.id));
  const setup = () => {
    const s = createGame({ seed: 2, owners, mapId: LARGE.id });
    s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
    const brute = Object.values(s.units).find((u) => u.defId === 'crypt_brute')!;
    return { s, brute };
  };

  it('covers two cells: both hold it, and distance counts from the nearest one', () => {
    const { s, brute } = setup();
    expect(brute.tail).toEqual({ x: 1, y: 0 });
    expect(unitAt(s, 6, 2)?.id).toBe(brute.id);
    expect(unitAt(s, 7, 2)?.id).toBe(brute.id);
    expect(chebyshev({ x: 9, y: 2 }, brute)).toBe(2);
  });

  it('a hero cannot step onto its second cell but can strike it from beside that cell', () => {
    const { s, brute } = setup();
    s.units.kael.x = 8; s.units.kael.y = 1;
    const r = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 7, y: 2 } });
    expect(r.ok).toBe(false);
    expect(() => validateAbility(s, getMap(s.mapId), s.units.kael, ABILITIES.sword_strike!, { unitId: brute.id })).not.toThrow();
  });

  it('is seen through either of its cells', () => {
    const { s, brute } = setup();
    const map = getMap(s.mapId);
    // a figure right below the second cell hides it from (7,4); the first cell stays in view, so the brute is seen
    s.units.sylra.x = 7; s.units.sylra.y = 3;
    expect(hasLineOfSight(s, map, { x: 7, y: 4 }, { x: 7, y: 2 })).toBe(false);
    expect(hasLineOfSight(s, map, { x: 7, y: 4 }, brute)).toBe(true);
  });

  it('suffers a pit only when both its cells are pit, and a push moves its whole body', () => {
    const { s, brute } = setup();
    const ctx = { s, map: getMap(s.mapId), events: [], debug: false };
    const hp = brute.hp;
    brute.tail = { x: 1, y: 0 };
    walkPath(ctx, brute, [{ x: 6, y: 2 }, { x: 5, y: 3 }], 'walk');
    expect(brute.hp).toBe(hp - 2); // (5,3) and (6,3) are both pit
    const s2 = setup();
    const ctx2 = { s: s2.s, map: getMap(s2.s.mapId), events: [], debug: false };
    walkPath(ctx2, s2.brute, [{ x: 6, y: 2 }, { x: 4, y: 3 }], 'walk');
    expect(cellsOf(s2.brute).every((c) => getMap(LARGE.id).terrainAt(c.x, c.y).kind === 'pit')).toBe(false);
    expect(s2.brute.hp).toBe(hp);
  });
});

describe('heralds (§17)', () => {
  it('health grows with the party, and heralds take attribute tests', () => {
    const two = createGame({ seed: 1, owners, mapId: 'crypt_of_ashes', heroes: HERO_IDS.slice(0, 2) });
    const four = createGame({ seed: 1, owners, mapId: 'crypt_of_ashes' });
    const hp = (s: GameState) => Object.values(s.units).find((u) => u.defId === 'varkhul')!.maxHp;
    expect([hp(two), hp(four)]).toEqual([22, 32]);
    const ctx = { s: four, map: getMap(four.mapId), events: [], debug: false };
    const varkhul = Object.values(four.units).find((u) => u.defId === 'varkhul')!;
    const guard = Object.values(four.units).find((u) => u.defId === 'hollow_guard')!;
    const passes = Array.from({ length: 60 }, () => attributeTest(ctx, varkhul, 'strength')).filter(Boolean).length;
    expect(passes).toBeGreaterThan(45); // Strength 4: 94 %
    expect(Array.from({ length: 20 }, () => attributeTest(ctx, guard, 'strength')).some(Boolean)).toBe(false);
  });
});

describe('monsters of 2×2 and 2×3', () => {
  const FIELD: MapDef = {
    ...base('block_test', undefined, [{ defId: 'block_beast', x: 6, y: 2 }]),
    rows: ['############', '#..........#', '#..........#', '#..........#', '#..........#', '#####.######', '#####.######', '############'],
    areas: [{ id: 'all', name: 'All', rect: { x0: 1, y0: 1, x1: 10, y1: 6 } }],
  };
  registerMap(FIELD);
  afterAll(() => { unregisterMap(FIELD.id); delete UNIT_DEFS.block_beast; });
  const setup = (size: [number, number]) => {
    UNIT_DEFS.block_beast = { ...UNIT_DEFS.crypt_brute!, id: 'block_beast', large: undefined, size, group: undefined };
    const s = createGame({ seed: 2, owners, mapId: FIELD.id });
    s.hollow = { deck: [], hand: [], discard: [], usedOn: [] };
    return { s, beast: Object.values(s.units).find((u) => u.defId === 'block_beast')! };
  };

  it.each([[[2, 2], 4], [[2, 3], 6]] as [[number, number], number][])('a %j block holds every one of its cells', (size, n) => {
    const { s, beast } = setup(size);
    const cells = cellsOf(beast);
    expect(new Set(cells.map((c) => `${c.x},${c.y}`)).size).toBe(n);
    for (const c of cells) expect(unitAt(s, c.x, c.y)?.id).toBe(beast.id);
    s.units.kael.x = 5; s.units.kael.y = 2;
    for (const c of cells) expect(applyCommand(s, P, { type: 'move', heroId: 'kael', to: c }).ok).toBe(false);
  });

  it('turns to fit and never ends where part of its body would be in a wall or on someone', () => {
    const { s, beast } = setup([2, 3]);
    const map = getMap(s.mapId);
    expect(tailFor(s, map, beast, { x: 5, y: 6 })).toBeNull(); // a corridor one cell wide
    const corner = tailFor(s, map, beast, { x: 10, y: 4 })!;
    expect(cellsOf({ x: 10, y: 4, tail: corner }).every((c) => isWalkable(s, map, c.x, c.y))).toBe(true);
    expect([corner.x, corner.y].every((v) => v < 0)).toBe(true);
    s.units.kael.x = 9; s.units.kael.y = 3; // in the way of every turn from that corner
    expect(tailFor(s, map, beast, { x: 10, y: 4 })).toBeNull();
  });

  it('its reach and the distance to it count from the nearest cell', () => {
    const { beast } = setup([2, 3]);
    beast.tail = { x: 1, y: 2 };
    expect(chebyshev({ x: 9, y: 4 }, beast)).toBe(2);
    expect(chebyshev({ x: 5, y: 1 }, beast)).toBe(1);
  });
});
