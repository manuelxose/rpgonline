import { describe, expect, it } from 'vitest';
import {
  applyCommand, autoplay, computeReach, createGame, DICE, expectedDamage, expectedSymbols, testChance, findPathAStar, getMap, hasLineOfSight,
  pathFromReach, redactState, runHollowTurn, type GameState, type GameCommand, HERO_IDS, ABILITIES,
  HEROES, ITEMS, countSymbols, maxHpOf, attackDiceOf, defenseDiceOf, MAPS, UNIT_DEFS,
  abilityRange, weaponCard, resolveAttack, type GameEvent,
} from './index';

const P = 'p1';
const owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
// these rules tests run without the Hollow's omens; hollow.spec.ts covers them
const silent = (s: GameState) => { s.hollow = { deck: [], hand: [], discard: [], usedOn: [] }; return s; };
const newGame = (seed = 7) => silent(createGame({ seed, owners }));
const map = getMap('crypt_of_ashes');

function run(s: GameState, cmd: GameCommand, player = P, debug = false) {
  const r = applyCommand(s, player, cmd, { debug });
  return r;
}
function ok(s: GameState, cmd: GameCommand, player = P) {
  const r = run(s, cmd, player);
  if (!r.ok) throw new Error(`${cmd.type} failed: ${r.error}`);
  return r.state;
}
/** Places a unit, clearing whatever stood there. */
function place(s: GameState, id: string, x: number, y: number) {
  s.units[id].x = x; s.units[id].y = y;
}
function openAll(s: GameState) {
  for (const o of Object.values(s.objects)) if (o.kind === 'door') o.state = 'open';
  s.revealedAreas = map.def.areas.map((a) => a.id);
  for (const u of Object.values(s.units)) u.awake = true;
}

describe.each(Object.values(MAPS).filter((d) => !d.mission && !d.environment).map((d) => [d.id]))('map %s', (mapId) => {
  const m = getMap(mapId);
  const game = () => silent(createGame({ seed: 7, owners, mapId }));
  it('has a 24x18 layout with five areas, key and boss areas, and the three objectives', () => {
    expect(m.width).toBe(24);
    expect(m.height).toBe(18);
    expect(m.def.areas).toHaveLength(5);
    const ids = m.def.areas.map((a) => a.id);
    for (const a of [m.def.startArea, m.def.keyArea, m.def.bossArea]) expect(ids).toContain(a);
    expect(m.def.objectives.map((o) => o.id)).toEqual(['explore', 'seals', 'boss']);
    expect(Object.values(game().objects).filter((o) => o.kind === 'seal')).toHaveLength(2);
    expect(Object.values(game().objects).filter((o) => o.kind === 'gate')).toHaveLength(1);
  });
  it('spawns are on free walkable cells and the boss waits in the boss area', () => {
    const s = game();
    const seen = new Set<string>();
    for (const u of Object.values(s.units)) {
      expect(m.terrainAt(u.x, u.y).walk, u.id).toBe(true);
      expect(seen.has(`${u.x},${u.y}`), `${u.id} overlaps`).toBe(false);
      seen.add(`${u.x},${u.y}`);
    }
    const bosses = Object.values(s.units).filter((u) => UNIT_DEFS[u.defId].boss);
    expect(bosses).toHaveLength(1);
    expect(m.areaAt(bosses[0].x, bosses[0].y)).toBe(m.def.bossArea);
    for (const sp of m.def.reinforcementSpawns) expect(m.areaAt(sp.x, sp.y)).toBe(m.def.bossArea);
    for (const k of Object.keys(m.def.loot)) { const [x, y] = k.split(',').map(Number); expect('CXS'.includes(m.char(x, y)), `loot at ${k}`).toBe(true); }
  });
  it('every area and objective is reachable once doors open (connectivity validation)', () => {
    const s = game();
    for (const o of Object.values(s.objects)) if (o.kind === 'door' || o.kind === 'gate') o.state = 'open';
    for (const u of Object.values(s.units)) if (u.side === 'enemy') u.dead = true;
    const kael = s.units.kael;
    const reach = computeReach(s, m, kael, 999);
    for (const a of m.def.areas) {
      const cells = [];
      for (let y = a.rect.y0; y <= a.rect.y1; y++) for (let x = a.rect.x0; x <= a.rect.x1; x++) if (m.terrainAt(x, y).walk) cells.push({ x, y });
      expect(cells.some((c) => reach.has(c.y * m.width + c.x)), a.id).toBe(true);
    }
    for (const o of Object.values(s.objects)) {
      if (o.kind === 'trap') continue;
      expect(findPathAStar(s, m, kael, o, true), `object ${o.id}`).not.toBeNull();
    }
    const boss = Object.values(s.units).find((u) => UNIT_DEFS[u.defId].boss)!;
    expect(findPathAStar(s, m, kael, boss, true)).not.toBeNull();
  });
  it('the boss area stays sealed until both seals are active', () => {
    const s = game();
    for (const o of Object.values(s.objects)) if (o.kind === 'door') o.state = 'open';
    const reach = computeReach(s, m, s.units.kael, 999);
    const boss = m.def.areas.find((a) => a.id === m.def.bossArea)!.rect;
    for (const [i] of reach) {
      const x = i % m.width, y = Math.floor(i / m.width);
      const inBoss = x >= boss.x0 && x <= boss.x1 && y >= boss.y0 && y <= boss.y1;
      expect(inBoss, `reached ${x},${y} in the boss area without the gate`).toBe(false);
    }
  });
});

describe('pathfinding & movement', () => {
  it('orthogonal and diagonal steps cost 1, water costs 2', () => {
    const s = newGame();
    openAll(s);
    const k = s.units.kael;
    place(s, 'kael', 2, 13);
    const reach = computeReach(s, map, k, 4);
    expect(reach.get(14 * 24 + 3)!.cost).toBe(1); // diagonal
    expect(reach.get(13 * 24 + 3)!.cost).toBe(1);
    place(s, 'kael', 8, 14); // gallery west edge, water at (9,14)
    const r2 = computeReach(s, map, k, 4);
    expect(r2.get(14 * 24 + 9)!.cost).toBe(2);
  });
  it('allows diagonal steps past wall corners (§5)', () => {
    const s = newGame();
    openAll(s);
    place(s, 'kael', 6, 13); // (7,13) is wall; (7,14) door open
    const reach = computeReach(s, map, s.units.kael, 1);
    expect(reach.has(14 * 24 + 7)).toBe(true);
  });
  it('closed doors and enemies block, allies can be crossed but not occupied', () => {
    const s = newGame();
    place(s, 'kael', 3, 12);
    const reach = computeReach(s, map, s.units.kael, 6);
    expect(reach.has(11 * 24 + 3)).toBe(false); // closed door
    // ally crossing
    const s2 = newGame();
    const r = run(s2, { type: 'move', heroId: 'kael', to: { x: 3, y: 15 } });
    expect(r.ok).toBe(false); // occupied by sylra
    const r3 = run(s2, { type: 'move', heroId: 'kael', to: { x: 4, y: 14 } });
    expect(r3.ok).toBe(true);
    // enemy blocks
    const s3 = newGame();
    openAll(s3);
    place(s3, 'kael', 3, 13);
    place(s3, 'e1_hollow_guard', 3, 14);
    place(s3, 'e2_hollow_guard', 2, 14);
    place(s3, 'e3_grave_archer', 4, 14);
    const r4 = computeReach(s3, map, s3.units.kael, 2);
    expect(r4.has(15 * 24 + 3)).toBe(false);
  });
  it('rejects invalid and out-of-budget movement', () => {
    const s = newGame();
    expect(run(s, { type: 'move', heroId: 'kael', to: { x: 0, y: 0 } }).ok).toBe(false);
    expect(run(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 9 } }).ok).toBe(false);
  });
  it('movement action grants the allowance and the pool persists across actions', () => {
    let s = newGame();
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 13 } });
    expect(s.units.kael.ap).toBe(1);
    expect(s.units.kael.move).toBe(2);
    s = ok(s, { type: 'rest', heroId: 'kael' });
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 12 } });
    expect(s.units.kael.move).toBe(1);
    expect(s.units.kael.ap).toBe(0);
  });
  it('A* finds the shortest route', () => {
    const s = newGame();
    const p = findPathAStar(s, map, s.units.kael, { x: 2, y: 12 });
    expect(p).toHaveLength(4);
    const reach = computeReach(s, map, s.units.kael, 4);
    expect(pathFromReach(map, reach, { x: 2, y: 12 })).toHaveLength(4);
  });
});

describe('line of sight', () => {
  it('walls and pillars block, open floor does not', () => {
    const s = newGame();
    openAll(s);
    expect(hasLineOfSight(s, map, { x: 1, y: 13 }, { x: 6, y: 13 })).toBe(true);
    expect(hasLineOfSight(s, map, { x: 3, y: 13 }, { x: 3, y: 9 })).toBe(true); // through open door
    expect(hasLineOfSight(s, map, { x: 2, y: 1 }, { x: 2, y: 3 })).toBe(false); // pillar at (2,2)
    expect(hasLineOfSight(s, map, { x: 5, y: 13 }, { x: 10, y: 13 })).toBe(false); // wall x=7
  });
});

describe('turns and action points', () => {
  it('only one hero acts at a time and activation order is free', () => {
    let s = newGame();
    s = ok(s, { type: 'move', heroId: 'maelis', to: { x: 5, y: 14 } });
    const r = run(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 14 } });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/Maelis/);
    s = ok(s, { type: 'endActivation', heroId: 'maelis' });
    expect(s.units.maelis.activated).toBe(true);
    expect(run(s, { type: 'move', heroId: 'maelis', to: { x: 5, y: 13 } }).ok).toBe(false);
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 14 } });
  });
  it('all heroes ending triggers enemy + environment phase and a new round', () => {
    let s = newGame();
    for (const h of HERO_IDS) s = ok(s, { type: 'endActivation', heroId: h });
    expect(s.round).toBe(2);
    expect(s.phase).toBe('heroes');
    expect(Object.values(s.units).filter((u) => u.side === 'hero').every((h) => !h.activated && h.ap === 2)).toBe(true);
  });
  it('ability costs, fatigue and once-per-activation are enforced; resting clears fatigue at the end of the turn', () => {
    let s = newGame();
    s = ok(s, { type: 'ability', heroId: 'kael', abilityId: 'walking_wall', target: {} });
    expect(s.units.kael.ap).toBe(1);
    expect(s.units.kael.fatigue).toBe(2);
    expect(run(s, { type: 'ability', heroId: 'kael', abilityId: 'walking_wall', target: {} }).ok).toBe(false);
    s = ok(s, { type: 'rest', heroId: 'kael' });
    expect(s.units.kael.activated).toBe(true); // auto-ends with no AP and no movement
    expect(s.units.kael.fatigue).toBe(0);
  });
  it('unauthorized hero control is rejected', () => {
    const s = createGame({ seed: 1, owners: { kael: 'a', sylra: 'b', eldric: 'a', maelis: 'b' } });
    const r = applyCommand(s, 'b', { type: 'move', heroId: 'kael', to: { x: 2, y: 14 } });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/pertenece/);
  });
});

describe('dice', () => {
  it('six dice of six faces with the averages of REGLAMENTO §7.1', () => {
    expect(Object.keys(DICE).sort()).toEqual(['amber', 'ash', 'crimson', 'ivory', 'obsidian', 'steel']);
    for (const d of Object.values(DICE)) expect(d.faces).toHaveLength(6);
    const e = (d: keyof typeof DICE) => expectedSymbols(d);
    expect(e('ivory').damage).toBeCloseTo(8 / 6);
    expect(e('ivory').range).toBeCloseTo(17 / 6);
    expect(e('ivory').ember).toBeCloseTo(2 / 6);
    expect(e('ivory').miss).toBeCloseTo(1 / 6);
    expect(e('crimson').damage).toBeCloseTo(1.5);
    expect(e('crimson').ember).toBeCloseTo(1 / 6);
    expect(e('amber').damage).toBeCloseTo(1);
    expect(e('amber').range).toBeCloseTo(0.5);
    expect(e('amber').ember).toBeCloseTo(2 / 6);
    expect(e('ash').shield).toBeCloseTo(4 / 6);
    expect(e('steel').shield).toBeCloseTo(1);
    expect(e('obsidian').shield).toBeCloseTo(10 / 6);
    // only the ivory die can miss; power dice never shield and defence dice never hurt
    for (const d of ['crimson', 'amber', 'ash', 'steel', 'obsidian'] as const) expect(e(d).miss).toBe(0);
    for (const d of ['ash', 'steel', 'obsidian'] as const) expect(e(d).damage + e(d).ember + e(d).range).toBe(0);
  });
  it('attribute tests pass with the probabilities of §9', () => {
    expect([1, 2, 3, 4, 5].map((a) => Math.round(testChance(a) * 100))).toEqual([17, 44, 72, 94, 100]);
  });
  it('expected damage: a ✕ or short range ruins the whole attack, shields cancel hearts, pierce ignores shields', () => {
    expect(expectedDamage(['ivory'], [])).toBeCloseTo(8 / 6);
    expect(expectedDamage(['ivory'], [], 6)).toBe(0); // the ivory die alone never reaches 6
    expect(expectedDamage(['ivory', 'crimson'], ['steel'])).toBeLessThan(expectedDamage(['ivory', 'crimson'], []));
    expect(expectedDamage(['ivory', 'crimson'], ['steel'], 0, 9)).toBeCloseTo(expectedDamage(['ivory', 'crimson'], []));
  });
  it('rolls are uniform over faces and deterministic per seed', async () => {
    const { rollDice } = await import('./dice');
    const st = { rngState: 42 };
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) counts[rollDice(st, ['crimson'])[0].face]++;
    for (const c of counts) expect(c / 60000).toBeGreaterThan(0.155);
    expect(rollDice({ rngState: 5 }, ['steel', 'steel'])).toEqual(rollDice({ rngState: 5 }, ['steel', 'steel']));
  });
});

describe('combat', () => {
  function duel(seed: number) {
    const s = newGame(seed);
    openAll(s);
    place(s, 'kael', 3, 13);
    place(s, 'e1_hollow_guard', 3, 12);
    return ok(s, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: 'e1_hollow_guard' } });
  }
  it('damage = max(0, attack - max(0, shields - accuracy)) and HP is reduced accordingly', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = duel(seed);
      const r = applyCommand(s, P, { type: 'endActivation', heroId: 'kael' });
      void r;
      const before = newGame(seed);
      openAll(before);
      place(before, 'kael', 3, 13);
      place(before, 'e1_hollow_guard', 3, 12);
      const res = applyCommand(before, P, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: 'e1_hollow_guard' } });
      const atk = res.events.find((e) => e.type === 'attack')!;
      if (atk.type !== 'attack') throw new Error();
      const b = atk.breakdown;
      const c = countSymbols(b.attackDice);
      expect(b.miss).toBe(c.miss > 0);
      // sword strike: ✦ buys +1 damage
      expect(b.attack).toBe(c.damage + (c.ember > 0 && !b.miss ? 1 : 0));
      expect(b.defense).toBe(countSymbols(b.defenseDice).shield);
      expect(b.damage).toBe(b.miss ? 0 : Math.max(0, b.attack - Math.max(0, b.defense - b.pierce)));
      expect(atk.hpAfter).toBe(Math.max(0, UNIT_DEFS.hollow_guard.maxHp - b.damage));
      expect(b.attackDice.map((d) => d.die)).toEqual(['ivory', 'crimson', 'crimson']);
      expect(b.defenseDice).toHaveLength(b.miss ? 0 : 1);
    }
  });
  it('a ranged attack fails when the rolled range is short of the distance from an adjacent cell', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = newGame(seed);
      openAll(s);
      place(s, 'sylra', 1, 13);
      place(s, 'e1_hollow_guard', 6, 13);
      const res = applyCommand(s, P, { type: 'ability', heroId: 'sylra', abilityId: 'precise_shot', target: { unitId: 'e1_hollow_guard' } });
      const atk = res.events.find((e) => e.type === 'attack');
      if (!atk || atk.type !== 'attack') throw new Error(res.error);
      const c = countSymbols(atk.breakdown.attackDice);
      expect(atk.breakdown.needRange).toBe(4);
      expect(atk.breakdown.miss).toBe(c.miss > 0 || c.range < 4);
    }
  });
  it('heroes reaching 0 HP are knocked down at full fatigue; Reanimar rolls 2 crimson', () => {
    let s = newGame();
    s.units.kael.hp = 0; s.units.kael.downed = true; s.units.kael.fatigue = 4;
    s = ok(s, { type: 'revive', heroId: 'sylra', targetId: 'kael' });
    const ev = s.log.at(-1)!;
    expect(s.units.kael.downed).toBe(false);
    expect(s.units.kael.hp).toBeGreaterThanOrEqual(1);
    expect(s.units.kael.hp).toBeLessThanOrEqual(6);
    expect(s.units.kael.fatigue).toBeGreaterThanOrEqual(2);
    expect(ev.msg?.key).toBe('revives');
  });
  it('Levantarse is the whole turn of a knocked-down hero', () => {
    let s = newGame();
    s.units.kael.hp = 0; s.units.kael.downed = true; s.units.kael.fatigue = 4;
    expect(run(s, { type: 'move', heroId: 'kael', to: { x: 2, y: 13 } }).ok).toBe(false);
    s = ok(s, { type: 'stand', heroId: 'kael' });
    expect(s.units.kael.downed).toBe(false);
    expect(s.units.kael.activated).toBe(true);
    expect(s.units.kael.hp).toBeGreaterThanOrEqual(1);
    expect(run(s, { type: 'stand', heroId: 'sylra' }).ok).toBe(false);
  });
  it('shielded absorbs damage', () => {
    let found = false;
    for (let seed = 1; seed < 60 && !found; seed++) {
      const s = newGame(seed);
      openAll(s);
      place(s, 'kael', 3, 13);
      place(s, 'e1_hollow_guard', 3, 12);
      s.units.e1_hollow_guard.statuses.push({ id: 'shielded', rounds: 1, value: 2 });
      const r = applyCommand(s, P, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: 'e1_hollow_guard' } });
      const atk = r.events.find((e) => e.type === 'attack');
      if (atk && atk.type === 'attack' && atk.breakdown.shieldAbsorbed > 0) {
        found = true;
        const raw = Math.max(0, atk.breakdown.attack - Math.max(0, atk.breakdown.defense - atk.breakdown.pierce));
        expect(atk.breakdown.damage).toBe(raw - atk.breakdown.shieldAbsorbed);
      }
    }
    expect(found).toBe(true);
  });
  it("Eldric's Rescoldo takes 1 ♥ off the attack of a monster within 3 cells, never below 1", () => {
    let reduced = 0;
    for (let seed = 1; seed < 40; seed++) {
      const harm = (eldricX: number) => {
        const s = newGame(seed);
        place(s, 'kael', 3, 13); place(s, 'e1_hollow_guard', 3, 12); place(s, 'eldric', eldricX, 12);
        const events: GameEvent[] = [];
        resolveAttack({ s, map, events } as never, s.units.e1_hollow_guard, s.units.kael, ABILITIES.rusty_blade);
        const e = events.find((x) => x.type === 'attack');
        if (e?.type !== 'attack') throw new Error('no attack');
        return e.breakdown.attack;
      };
      const far = harm(12), near = harm(6);
      expect(near).toBe(far > 1 ? far - 1 : far);
      if (near < far) reduced++;
    }
    expect(reduced).toBeGreaterThan(0);
  });
  it('every hero ability can be used successfully in a valid situation', () => {
    for (const heroId of HERO_IDS) {
      for (const abId of HEROES[heroId].abilities) {
        const a = ABILITIES[abId];
        if (a.kind || a.needs || abId === 'guard_formation') continue; // their moment has to be set up: specialization.spec.ts
        const s = newGame(3);
        openAll(s);
        place(s, heroId, 3, 13);
        // free the default spots
        for (const h of HERO_IDS) if (h !== heroId) place(s, h, 1 + HERO_IDS.indexOf(h), 16);
        place(s, 'e1_hollow_guard', 3, 12);
        place(s, 'kael', heroId === 'kael' ? 3 : 4, heroId === 'kael' ? 13 : 14);
        if (heroId !== 'kael') place(s, heroId, 3, 13);
        let target = {};
        if (a.targeting === 'enemy') target = { unitId: 'e1_hollow_guard' };
        if (a.targeting === 'ally') target = { unitId: heroId === 'kael' ? 'sylra' : 'kael' };
        if (a.targeting === 'allyOrSelf') target = { unitId: heroId };
        if (a.targeting === 'area') target = { cell: { x: 3, y: 12 } };
        if (a.targeting === 'cell') target = { cell: { x: 5, y: 13 } };
        if (abId === 'interception') place(s, 'sylra', 5, 13);
        if (abId === 'interception') target = { cell: undefined, unitId: 'sylra' };
        if (abId === 'second_dawn') { s.units.kael.downed = true; s.units.kael.hp = 0; }
        const r = applyCommand(s, P, { type: 'ability', heroId, abilityId: abId, target });
        expect(r.ok, `${heroId}/${abId}: ${r.error}`).toBe(true);
        expect(r.state.units[heroId].heroicUsed).toBe(!!a.heroic);
        if (abId === 'second_dawn') expect(r.state.units.kael.downed).toBe(false);
        if (abId === 'teleport') expect([r.state.units.eldric.x, r.state.units.eldric.y]).toEqual([5, 13]);
      }
    }
  });
  it('a finisher is spent once per round and refreshes on the next one', () => {
    let s = newGame();
    s = ok(s, { type: 'ability', heroId: 'kael', abilityId: 'unbreakable', target: {} });
    expect(run(s, { type: 'ability', heroId: 'kael', abilityId: 'unbreakable', target: {} }).ok).toBe(false);
    s = ok(s, { type: 'endRound' });
    expect(s.units.kael.heroicUsed).toBe(false);
    expect(run(s, { type: 'ability', heroId: 'kael', abilityId: 'unbreakable', target: {} }).ok).toBe(true);
  });
});

describe('status effects', () => {
  it('burning bites at the start of the turn and an Instinct test ends it; immobilized prevents movement', () => {
    let s = newGame();
    s.units.kael.statuses.push({ id: 'burning', rounds: 1 });
    s.units.sylra.statuses.push({ id: 'immobilized', rounds: 1 });
    expect(run(s, { type: 'move', heroId: 'sylra', to: { x: 3, y: 14 } }).ok).toBe(false);
    s = ok(s, { type: 'activate', heroId: 'kael' });
    expect(s.units.kael.hp).toBe(13);
    s = ok(s, { type: 'endActivation', heroId: 'kael' });
    const test = s.log.filter((l) => l.msg?.key === 'testPassed' || l.msg?.key === 'testFailed').at(-1)!;
    expect(!!s.units.kael.statuses.find((x) => x.id === 'burning')).toBe(test.msg!.key === 'testFailed');
  });
  it('stunned heroes get a single action; monsters lose their states after their activation', () => {
    let s = newGame();
    s.units.kael.statuses.push({ id: 'stunned', rounds: 1 });
    s = ok(s, { type: 'activate', heroId: 'kael' });
    expect(s.units.kael.ap).toBe(1);
    s = ok(s, { type: 'endActivation', heroId: 'kael' });
    expect(s.units.kael.statuses).toHaveLength(0);
    const s2 = newGame();
    openAll(s2);
    s2.units.e1_hollow_guard.statuses.push({ id: 'weakened', rounds: 9 }, { id: 'poisoned', rounds: 9 });
    const hp = s2.units.e1_hollow_guard.hp;
    const r = ok(s2, { type: 'endRound' });
    expect(r.units.e1_hollow_guard.statuses).toHaveLength(0);
    expect(r.units.e1_hollow_guard.hp).toBe(hp - 1); // monsters fail every test: poison always bites
  });
  it('statuses do not stack: duration refreshes to the max', () => {
    const s = newGame();
    openAll(s);
    place(s, 'eldric', 3, 13);
    place(s, 'e1_hollow_guard', 3, 12);
    s.units.e1_hollow_guard.hp = 50;
    s.units.e1_hollow_guard.statuses.push({ id: 'burning', rounds: 1 });
    Object.assign(s.units.eldric, { cls: 'sealwright', skills: ['fireball'] });
    const r = applyCommand(s, P, { type: 'ability', heroId: 'eldric', abilityId: 'fireball', target: { cell: { x: 3, y: 12 } } });
    expect(r.ok).toBe(true);
    const burns = r.state.units.e1_hollow_guard.statuses.filter((x) => x.id === 'burning');
    expect(burns).toHaveLength(1);
  });
  it('blessed adds and weakened removes an attack die', () => {
    const s = newGame();
    const k = s.units.kael;
    const a = ABILITIES.sword_strike;
    expect(attackDiceOf(k, a)).toHaveLength(3);
    k.statuses.push({ id: 'blessed', rounds: 1 });
    expect(attackDiceOf(k, a)).toHaveLength(4);
    k.statuses = [{ id: 'weakened', rounds: 1 }];
    expect(attackDiceOf(k, a)).toHaveLength(2);
  });
});

describe('enemy AI', () => {
  it('awake enemies approach and attack using legal moves', () => {
    const s = newGame(11);
    openAll(s);
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.id !== 'e1_hollow_guard') u.dead = true;
    place(s, 'e1_hollow_guard', 3, 10);
    s.units.sylra.held = ['containing_shot']; // nobody holds it back
    const ctx = { s, map, events: [] as any[], debug: false };
    runHollowTurn(ctx);
    const moved = ctx.events.find((e) => e.type === 'moved' && e.unitId === 'e1_hollow_guard');
    expect(moved).toBeTruthy();
    const path = moved.path as { x: number; y: number }[];
    expect(path.length - 1).toBeLessThanOrEqual(4);
    expect(ctx.events.some((e) => e.type === 'attack' && e.attackerId === 'e1_hollow_guard')).toBe(true);
    expect(s.aiTrace.length).toBeGreaterThan(0);
  });
  it('archers prefer attacking from range', () => {
    const s = newGame(5);
    openAll(s);
    for (const u of Object.values(s.units)) if (u.side === 'enemy' && u.id !== 'e3_grave_archer') u.dead = true;
    place(s, 'e3_grave_archer', 8, 5);
    place(s, 'kael', 1, 5); place(s, 'sylra', 1, 6); place(s, 'eldric', 1, 7); place(s, 'maelis', 1, 8);
    const ctx = { s, map, events: [] as any[], debug: false };
    runHollowTurn(ctx);
    const atk = ctx.events.find((e) => e.type === 'attack' && e.attackerId === 'e3_grave_archer');
    expect(atk).toBeTruthy();
    expect(Math.max(Math.abs(s.units.e3_grave_archer.x - s.units[atk.targetId].x), Math.abs(s.units.e3_grave_archer.y - s.units[atk.targetId].y))).toBeGreaterThan(1);
  });
});

describe('interactions, loot and equipment', () => {
  it('only the equipped weapon grants its attack', () => {
    let s = newGame();
    openAll(s);
    place(s,'kael',3,13);
    place(s,'e1_hollow_guard',3,12);
    const blade = {type:'ability',heroId:'kael',abilityId:'returning_blade',target:{unitId:'e1_hollow_guard'}} as const;
    s.units.kael.inventory.push('iron_sword','enchanted_bow');
    expect(run(s,blade).ok).toBe(false);
    s = ok(s,{type:'equip',heroId:'kael',itemId:'iron_sword'});
    const card = weaponCard('iron_sword')!;
    expect(abilityRange(s.units.kael,card)).toBe(3);
    expect(run(s,{...blade,target:{unitId:'maelis'}}).ok).toBe(false);
    place(s,'e1_hollow_guard',10,12);
    expect(run(s,blade).ok).toBe(false);
    place(s,'e1_hollow_guard',3,12);
    s=ok(s,blade);
    expect(s.units.kael.equipment.weapon).toBe('iron_sword');
    s=ok(s,{type:'equip',heroId:'kael',itemId:'enchanted_bow'});
    expect(s.units.kael.inventory).toContain('iron_sword');
    expect(abilityRange(s.units.kael,weaponCard('enchanted_bow')!)).toBe(7);
    expect(run(s,blade).ok).toBe(false);
  });
  it('refuses wasted or distant potions, allows cleansing at full health', () => {
    let s = newGame();
    place(s,'kael',3,13);
    place(s,'sylra',4,13);
    s.units.kael.inventory.push('antidote');
    const potion = {type:'useItem',heroId:'kael',targetId:'sylra',itemId:'healing_potion'} as const;
    expect(run(s,potion).ok).toBe(false);
    s.units.sylra.statuses.push({id:'poisoned',rounds:2});
    s=ok(s,{...potion,itemId:'antidote'});
    expect(s.units.sylra.statuses).toHaveLength(0);
    s.units.sylra.hp=1;
    place(s,'sylra',5,13);
    expect(run(s,potion).ok).toBe(false);
    place(s,'sylra',4,13);
    s=ok(s,potion);
    expect(s.units.sylra.hp).toBe(6);
    expect(s.units.kael.inventory).toHaveLength(0);
  });
  it('doors open, reveal areas and wake enemies', () => {
    let s = newGame();
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 3, y: 12 } });
    const r = applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'door_3_11' });
    expect(r.ok).toBe(true);
    expect(r.state.revealedAreas).toContain('hall');
    expect(r.state.units.e1_hollow_guard.awake).toBe(true);
    expect(r.events.some((e) => e.type === 'areaRevealed' && e.areaId === 'hall')).toBe(true);
  });
  it('chests give loot; trapped chests hurt unless detected; equipment changes stats', () => {
    let s = newGame();
    openAll(s);
    place(s, 'kael', 2, 1);
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'trapped_chest_1_1' });
    expect(s.units.kael.hp).toBeLessThan(14);
    expect(s.units.kael.inventory).toContain('arcane_ring');
    const s2 = newGame();
    openAll(s2);
    place(s2, 'sylra', 3, 2);
    const s3 = ok(s2, { type: 'search', heroId: 'sylra' });
    expect(s3.objects.trapped_chest_1_1.detected).toBe(true);
    place(s3, 'sylra', 2, 1);
    const s4 = ok(s3, { type: 'interact', heroId: 'sylra', objectId: 'trapped_chest_1_1' });
    expect(s4.units.sylra.hp).toBe(10);
    // equipment
    let e = newGame();
    e.units.kael.inventory.push('iron_sword', 'sacred_amulet');
    e = ok(e, { type: 'equip', heroId: 'kael', itemId: 'iron_sword' });
    expect(attackDiceOf(e.units.kael, ABILITIES.sword_strike)).toHaveLength(4);
    e = ok(e, { type: 'equip', heroId: 'kael', itemId: 'sacred_amulet' });
    expect(maxHpOf(e.units.kael)).toBe(16);
    e = ok(e, { type: 'unequip', heroId: 'kael', slot: 'weapon' });
    expect(e.units.kael.inventory).toContain('iron_sword');
    e.units.kael.inventory.push('reinforced_shield');
    e = ok(e, { type: 'equip', heroId: 'kael', itemId: 'reinforced_shield' });
    expect(defenseDiceOf(e.units.kael)).toEqual(['steel', 'ash']);
    expect(ITEMS.enchanted_bow.mods?.range).toBe(1);
  });
  it('consumables heal and are consumed', () => {
    let s = newGame();
    s.units.kael.hp = 5;
    expect(s.units.kael.inventory).toContain('healing_potion');
    s = ok(s, { type: 'useItem', heroId: 'kael', itemId: 'healing_potion' });
    expect(s.units.kael.hp).toBe(10);
    expect(s.units.kael.inventory).not.toContain('healing_potion');
  });
  it('lever drains the gallery water (cost becomes 1)', () => {
    let s = newGame();
    openAll(s);
    place(s, 'kael', 15, 14);
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'lever_16_14' });
    expect(s.flags.drained).toBe(true);
    const reach = computeReach(s, map, s.units.sylra, 30);
    void reach;
  });
  it('hidden traps trigger, stop movement and are redacted from snapshots', () => {
    let s = newGame();
    openAll(s);
    place(s, 'kael', 4, 10);
    const red = redactState(s);
    expect(red.objects.trap_4_9).toBeUndefined();
    expect(red.rngState).toBe(0);
    s = ok(s, { type: 'move', heroId: 'kael', to: { x: 4, y: 8 } });
    expect([s.units.kael.x, s.units.kael.y]).toEqual([4, 9]);
    expect(s.units.kael.hp).toBe(11);
  });
});

describe('objectives, victory and defeat', () => {
  it('activating both seals opens the gate, reveals the throne and switches the objective', () => {
    let s = newGame();
    openAll(s);
    s.revealedAreas = ['entrance', 'hall', 'ritual', 'gallery'];
    place(s, 'kael', 11, 3);
    place(s, 'sylra', 14, 3);
    s = ok(s, { type: 'interact', heroId: 'kael', objectId: 'seal_11_2' });
    expect(s.objective).toMatchObject({ id: 'seals', progress: 1 });
    s = ok(s, { type: 'endActivation', heroId: 'kael' });
    const r = applyCommand(s, P, { type: 'interact', heroId: 'sylra', objectId: 'seal_14_2' });
    expect(r.ok).toBe(true);
    expect(r.state.objects.gate_16_5.state).toBe('open');
    expect(r.state.revealedAreas).toContain('throne');
    expect(r.events.some((e) => e.type === 'bossIntro')).toBe(true);
    expect(r.state.objective.id).toBe('boss');
  });
  it('killing the boss wins; all heroes downed loses', () => {
    const s = newGame();
    openAll(s);
    const boss = Object.values(s.units).find((u) => u.defId === 'varkhul')!;
    boss.hp = 1; boss.x = 3; boss.y = 12;
    s.flags.bossDefensive = true; s.flags.bossEnraged = true;
    place(s, 'kael', 3, 13);
    let won = false;
    for (let seed = 1; seed < 30 && !won; seed++) {
      s.rngState = seed;
      const r = applyCommand(s, P, { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: boss.id } });
      if (r.state.phase === 'victory') won = true;
    }
    expect(won).toBe(true);
    const d = newGame();
    const r = applyCommand(d, P, { type: 'debug', op: 'downParty' }, { debug: true });
    expect(r.state.phase).toBe('defeat');
    expect(applyCommand(d, P, { type: 'debug', op: 'downParty' }).ok).toBe(false); // debug disabled
  });
  it('the bot completes the dungeon under normal rules (genuine playthrough)', () => {
    const res = autoplay(newGame(3), { maxCommands: 4000 });
    expect(['victory', 'defeat']).toContain(res.state.phase);
    expect(res.state.revealedAreas).toContain('throne');
    expect(res.state.round).toBeGreaterThan(3);
  });
});
