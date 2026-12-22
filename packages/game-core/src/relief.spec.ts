import { describe, expect, it } from 'vitest';
import { applyCommand, createGame, howl, migrateState, turnBlock, woundedBeside } from './engine';
import { chebyshev, getMap } from './map';
import { attackDiceOf, defenseDiceOf, maxHpOf, movementOf } from './stats';
import { ABILITIES } from './content/abilities';
import { UNIT_DEFS } from './content/units';
import { computeReach, hasLineOfSight, reachableCells } from './pathfinding';
import { RESCUE_GOLD, bookStep, missionReport, restoreBook, startBook } from './campaign-book';
import { reliefStatus } from './relief';
import { runEnemyTurn } from './ai';
import { BLOOD_BOOK } from './content/blood-books';
import { redactState } from './redact';
import { autoplay } from './bot';
import { validateMapDef } from './validate-map';
import { ESCORT } from './content/acolyte-road';
import type { Cell, GameCommand, GameState, Unit } from './types';

const relief = ESCORT.mission!.relief!, map = getMap(ESCORT.id);
/** Every cell a figure can stand on in an area. */
const cellsIn = (id: string): Cell[] => map.def.rows.flatMap((row, y) => [...row].map((_, x) => ({ x, y }))).filter((c) => map.terrainAt(c.x, c.y).walk && map.areaAt(c.x, c.y) === id);
const board = (heroes: ('kael' | 'sylra' | 'eldric' | 'maelis')[] = ['kael', 'sylra']) => createGame({ seed: 3, owners: { kael: 'p', sylra: 'p', eldric: 'p', maelis: 'p' }, mapId: ESCORT.id, heroes });
const kind = (s: GameState, defId: string) => Object.values(s.units).filter((u) => u.defId === defId && !u.dead);
/** Free cells a figure can walk to from `at` in `n` steps. */
const around = (s: GameState, at: Cell, n = 1) => { const u = { ...s.units['kael']!, x: at.x, y: at.y }; return reachableCells(s, map, u, computeReach(s, map, u, n)).map(({ x, y }) => ({ x, y })); };
/** No monster able to walk, so only what a test puts on the board counts. */
const still = (s: GameState) => { for (const u of Object.values(s.units)) if (u.side === 'enemy') u.rooted = true; return s; };
const act = (s: GameState, e: Unit) => runEnemyTurn({ s, map, events: [], debug: false }, e);

const play = (s: GameState, command: GameCommand) => { const r = applyCommand(s, 'p', command, { debug: true }); expect(r.ok, JSON.stringify(r)).toBe(true); return r.state; };
const pass = (s: GameState) => { for (const h of Object.values(s.units).filter((u) => u.side === 'hero' && !u.activated && s.phase === 'heroes')) s = play(s, { type: 'endActivation', heroId: h.id }); return s; };

describe('escort and rescue (MissionDef.relief)', () => {
  it('is a valid map', () => expect(validateMapDef(ESCORT)).toEqual([]));

  it('sets the board: wounded per hero, tougher hounds, everyone awake, the token on the first hero', () => {
    const s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    expect(Object.values(s.objects).filter((o) => o.kind === 'wounded')).toHaveLength(2);
    expect(Object.values(s.objects).filter((o) => o.kind === 'chest')).toHaveLength(2);
    expect(Object.values(redactState(s).units).filter((u) => u.side === 'enemy').length).toBeGreaterThan(0); // seen from the start
    const all = Object.values(s.units).filter((u) => u.side === 'enemy');
    expect(all.every((u) => u.awake)).toBe(true);
    expect(all.filter((u) => u.defId === 'barghest' && !u.captain).every((u) => u.bonusHp === 2)).toBe(true);
    const free = createGame({ seed: 3, owners: {}, mapId: 'crypt_of_ashes', heroes: ['kael', 'sylra'] });
    expect(s.units['kael']!.inventory).toContain('ward_token');
    expect(movementOf(s.units['kael']!, s)).toBe(movementOf(free.units['kael']!, free) - 1);
  });

  it('hands the token to an adjacent hero as an action, who then lifts a wounded at turn end', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    const w = Object.values(s.objects).find((o) => o.kind === 'wounded')!;
    Object.assign(s.units['sylra']!, { x: w.x, y: w.y });
    Object.assign(s.units['kael']!, around(s, w)[0]);
    s = play(s, { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' });
    expect(s.units['kael']!.inventory).not.toContain('ward_token');
    expect(s.units['sylra']!.inventory).toContain('ward_token');
    s = play(s, { type: 'endActivation', heroId: 'kael' });
    expect(s.flags['rescued']).toBeUndefined(); // only the carrier lifts
    s = play(s, { type: 'endActivation', heroId: 'sylra' });
    expect(s.flags['rescued']).toBe(1);
    expect(Object.values(s.objects).filter((o) => o.kind === 'wounded')).toHaveLength(1);
  });

  it('lets the first hero choose who escorts for free in round 1', () => {
    let s = board();
    const ap = s.units['kael']!.ap;
    s = play(s, { type: 'useItem', heroId: 'kael', itemId: 'ward_token', targetId: 'sylra' });
    expect(s.units['kael']!.ap).toBe(ap);
  });

  describe('choosing the wounded', () => {
    /** The escort on the first wounded with the second at arm's length. */
    const between = () => { const s = board(), a = s.objects['wounded_0']!; Object.assign(s.objects['wounded_1']!, around(s, a)[0]); Object.assign(s.units['kael']!, { x: a.x, y: a.y }); return s; };

    it('lists those in reach of the escort, and only of the escort', () => {
      const s = between();
      expect(woundedBeside(s, 'kael').map((o) => o.id)).toEqual(['wounded_0', 'wounded_1']);
      Object.assign(s.units['sylra']!, around(s, s.units['kael']!)[0]);
      expect(woundedBeside(s, 'sylra')).toEqual([]);
      s.units['kael']!.downed = true;
      expect(woundedBeside(s, 'kael')).toEqual([]);
    });

    it('lifts the chosen one, and writes down which and in what order', () => {
      let s = play(between(), { type: 'endActivation', heroId: 'kael', woundedId: 'wounded_1' });
      expect([s.rescuedIds, s.flags['rescued'], Object.keys(s.objects).filter((id) => id.startsWith('wounded'))]).toEqual([['wounded_1'], 1, ['wounded_0']]);
      s.units['kael']!.activated = false;
      s = play(s, { type: 'endActivation', heroId: 'kael' }); // a single one needs no choice
      expect([s.rescuedIds, s.flags['rescued']]).toEqual([['wounded_1', 'wounded_0'], 2]);
    });

    it('comes up in play: some cell of the board reaches two of them', () => {
      const s = board(['kael', 'sylra', 'eldric', 'maelis']), k = s.units['kael']!;
      expect(around(s, s.objects['wounded_2']!, 4).some((c) => { Object.assign(k, c); return woundedBeside(s, 'kael').length >= 2; })).toBe(true);
    });

    it('refuses one that is not there, is far, is no wounded, was lifted already or is not the escort\'s to lift', () => {
      const s = between(), end = (st: GameState, woundedId: string, heroId = 'kael') => applyCommand(st, 'p', { type: 'endActivation', heroId, woundedId });
      expect(end(s, 'nobody').errorMsg?.key).toBe('mustBeByWounded');
      expect(end(s, 'search_0').ok).toBe(false);
      expect(end(s, 'wounded_0', 'sylra').ok).toBe(false);
      const far = structuredClone(s);
      Object.assign(far.objects['wounded_1']!, ESCORT.heroSpawns[0]);
      const refused = end(far, 'wounded_1');
      expect([refused.ok, refused.state]).toEqual([false, far]); // and the turn goes on
      const after = play(s, { type: 'endActivation', heroId: 'kael', woundedId: 'wounded_1' });
      after.units['kael']!.activated = false;
      expect(end(after, 'wounded_1').ok).toBe(false);
    });

    it('takes the first by id when nobody chooses, whatever order they are kept in', () => {
      const s = between();
      s.objects = Object.fromEntries(Object.entries(s.objects).reverse());
      expect(play(s, { type: 'endActivation', heroId: 'kael' }).rescuedIds).toEqual(['wounded_0']);
      expect(play(s, { type: 'endRound' }).rescuedIds).toEqual(['wounded_0']);
    });

    it('waits for the choice instead of ending the turn by itself', () => {
      const s = between();
      Object.assign(s.units['kael']!, { ap: 1, usedThisActivation: ['turn'], heroicUsed: true });
      s.activeHeroId = 'kael';
      expect(play(s, { type: 'rest', heroId: 'kael' }).units['kael']!.activated).toBe(false);
      delete s.objects['wounded_1'];
      const alone = play(s, { type: 'rest', heroId: 'kael' });
      expect([alone.units['kael']!.activated, alone.rescuedIds]).toEqual([true, ['wounded_0']]);
    });

    it('carries them into the report and the book, and still reads what was saved without them', () => {
      let s = play(between(), { type: 'endActivation', heroId: 'kael', woundedId: 'wounded_1' });
      s = play(s, { type: 'debug', op: 'killEnemies' });
      const report = missionReport(s)!;
      expect([report.rescued, report.rescuedIds]).toEqual([1, ['wounded_1']]);
      const at = { ...startBook(BLOOD_BOOK, 5), phase: 'mission' as const, scene: undefined, target: 'acolito', run: { mission: 'acolito', seed: s.seed } } as ReturnType<typeof startBook>;
      const p = bookStep(BLOOD_BOOK, at, { type: 'resolve', report: { ...report, party: at.party } });
      expect(p.purse.gold - at.purse.gold).toBeGreaterThanOrEqual(RESCUE_GOLD);
      expect(restoreBook(BLOOD_BOOK, JSON.parse(JSON.stringify(p)))!.reports['acolito']).toMatchObject({ rescued: 1, rescuedIds: ['wounded_1'] });
      delete p.reports['acolito']!.rescuedIds;
      expect(restoreBook(BLOOD_BOOK, JSON.parse(JSON.stringify(p)))!.reports['acolito']!.rescued).toBe(1);
      delete s.rescuedIds;
      expect(missionReport(s)!.rescuedIds).toBeUndefined();
      expect(migrateState(s).rescuedIds).toEqual(['wounded_1']);
    });
  });

  describe('the raid', () => {
    /** One archer rooted at each cell given, every other out of play; the heroes stay on the road. */
    const raided = (...at: Cell[]) => { const s = still(board()); kind(s, relief.raider).forEach((u, i) => (at[i] ? Object.assign(u, at[i]) : (u.dead = true))); return s; };

    it('moves on one per check and not one per archer: at the start and at the end of the Hollow\'s turn', () => {
      const inside = cellsIn(relief.raid);
      expect(pass(raided(inside[0]!)).clock).toEqual({ progress: 2, limit: 7 });
      expect(pass(raided(...inside.slice(0, 3))).clock!.progress).toBe(2);
    });

    it('does not move with no archer in the area', () => expect(pass(raided(cellsIn('field')[0]!)).clock!.progress).toBe(0));

    it('looks at each check on its own: an archer that burns to death in between counts once', () => {
      const s = raided(cellsIn(relief.raid)[0]!), a = kind(s, relief.raider)[0]!;
      Object.assign(a, { hp: 1, statuses: [{ id: 'burning', rounds: 2 }] });
      expect(pass(s).clock!.progress).toBe(1);
    });
  });

  describe('reinforcements', () => {
    /** A board with `left` archers on it, none of them near a mouth. */
    const with_ = (left: number, heroes?: Parameters<typeof board>[0]) => { const s = still(board(heroes)); kind(s, relief.raider).slice(left).forEach((u) => (u.dead = true)); return s; };
    const came = (s: GameState) => { const n = kind(s, relief.raider).length, told = reliefStatus(s)!.reinforcements, after = pass(s); expect(kind(after, relief.raider).length - n).toBe(told); return told; };
    const mouths = ESCORT.reinforcementSpawns;

    it('brings two at most, and never past what the party\'s size allows', () => {
      expect([came(with_(0)), came(with_(1)), came(with_(2)), came(with_(3))]).toEqual([2, 2, 1, 0]);
      expect([came(with_(3, ['kael', 'sylra', 'eldric'])), came(with_(4, ['kael', 'sylra', 'eldric']))]).toEqual([1, 0]);
    });

    it('needs a free mouth: a figure or an obstacle on one leaves the other, and on both, none', () => {
      const s = with_(0), beast = kind(s, relief.tough)[0]!;
      Object.assign(beast, mouths[0]);
      expect(came(s)).toBe(1);
      s.objects['block'] = { id: 'block', kind: 'bramble', state: 'grown', ...mouths[1]! };
      expect(came(s)).toBe(0);
      Object.assign(beast, cellsIn('lair').find((c) => mouths.every((m) => chebyshev(c, m) > 1)));
      expect(came(s)).toBe(1);
    });
  });

  it('the call of the Hollow tops up the archers, never the hounds that have to die', () => {
    const s = still(board()), [hound] = kind(s, relief.tough);
    hound!.dead = true;
    kind(s, relief.raider).slice(1).forEach((u) => (u.dead = true));
    s.hollow!.hand = ['hollow_call'];
    const after = pass(s);
    expect(after.hollow!.discard).toContain('hollow_call');
    expect([kind(after, relief.tough).length, kind(after, relief.raider).length]).toEqual([1, 3]);
    // with the archers complete there is nobody to call
    const full = still(board());
    kind(full, relief.tough)[0]!.dead = true;
    full.hollow!.hand = ['hollow_call'];
    expect(pass(full).hollow!.discard).not.toContain('hollow_call');
  });

  // the order written over checkAllDown in engine.ts
  describe('how it ends, and only once', () => {
    const end = (s: GameState) => {
      const events: string[] = [];
      for (const h of Object.values(s.units).filter((u) => u.side === 'hero')) if (s.phase === 'heroes') { const r = applyCommand(s, 'p', { type: 'endActivation', heroId: h.id }); expect(r.ok).toBe(true); s = r.state; events.push(...r.events.map((e) => (e.type === 'log' ? e.entry.msg!.key : e.type))); }
      return { s, events, ends: events.filter((e) => e === 'gameOver').length };
    };
    /** One hound left, with 1 health, and one archer rooted where told. */
    const last = (at: Cell, progress: number) => {
      const s = still(board());
      kind(s, relief.raider).forEach((u, i) => (i ? (u.dead = true) : Object.assign(u, at)));
      kind(s, relief.tough).forEach((u, i) => (i ? (u.dead = true) : (u.hp = 1)));
      s.clock!.progress = progress;
      return s;
    };
    const burn = (s: GameState) => { kind(s, relief.tough)[0]!.statuses = [{ id: 'burning', rounds: 2 }]; return s; };
    const fall = (s: GameState) => { for (const u of Object.values(s.units)) if (u.side === 'hero') Object.assign(u, { downed: true, hp: 0 }); return s; };
    const inside = cellsIn(relief.raid)[0]!, outside = cellsIn('field')[0]!;

    it('on the heroes\' turn the last hound ends it there, one step from losing the raid', () => {
      const s = last(inside, 6), hound = kind(s, relief.tough)[0]!;
      Object.assign(s.units['kael']!, around(s, hound)[0]);
      let r = applyCommand(s, 'p', { type: 'activate', heroId: 'kael' });
      for (let roll = 1; roll < 60 && r.state.phase === 'heroes'; roll++) r = applyCommand({ ...s, rngState: roll }, 'p', { type: 'ability', heroId: 'kael', abilityId: 'sword_strike', target: { unitId: hound.id } });
      expect([r.state.phase, r.state.clock!.progress, r.events.filter((e) => e.type === 'gameOver').length]).toEqual(['victory', 6, 1]);
    });

    it('on the Hollow\'s turn a burning hound ends it before the closing check', () => {
      const r = end(burn(last(inside, 5)));
      expect([r.s.phase, r.s.clock!.progress, r.ends, r.events.includes('spawned')]).toEqual(['victory', 6, 1, false]);
    });

    it('the opening check comes before any monster plays', () => {
      const r = end(burn(last(inside, 6)));
      expect([r.s.phase, r.s.clock!.progress, r.ends, r.events.includes('statusDamage')]).toEqual(['defeat', 7, 1, false]);
    });

    it('the closing check comes before any reinforcement', () => {
      const s = last(outside, 6), a = kind(s, relief.raider)[0]!, door = cellsIn(relief.raid).flatMap((c) => around(s, c)).find((c) => map.areaAt(c.x, c.y) !== relief.raid)!;
      Object.assign(a, door, { rooted: false }); // one step away: it goes in on its turn
      const r = end(s);
      expect([r.s.phase, r.s.clock!.progress, r.ends, r.events.includes('spawned')]).toEqual(['defeat', 7, 1, false]);
    });

    it('with every hero down, the last hound still wins it, then the raid, then the fallen', () => {
      const won = end(fall(burn(last(outside, 0))));
      expect([won.s.phase, won.ends]).toEqual(['victory', 1]);
      const raid = end(fall(last(inside, 5)));
      expect([raid.s.phase, raid.ends, raid.events.includes('clockLost'), raid.events.includes('allFallen')]).toEqual(['defeat', 1, true, false]);
      const fallen = end(fall(last(outside, 0)));
      expect([fallen.s.phase, fallen.ends, fallen.events.includes('allFallen'), fallen.events.includes('spawned')]).toEqual(['defeat', 1, true, false]);
    });
  });

  describe('the monsters play for the mission', () => {
    /** An archer with a hero in its sights, one move from the caravan and outside it. */
    const torn = (progress: number) => {
      const s = board(), [a, ...rest] = kind(s, relief.raider);
      for (const u of rest) u.dead = true;
      const free = around(s, cellsIn(relief.raid)[0]!, 40), out = free.filter((c) => map.areaAt(c.x, c.y) !== relief.raid);
      s.clock!.progress = progress;
      for (const c of out) {
        Object.assign(a!, c);
        if (![...computeReach(s, map, a!, 5).keys()].some((k) => map.areaAt(k % map.width, Math.floor(k / map.width)) === relief.raid)) continue;
        // seen from here, never from inside
        const t = out.find((h) => chebyshev(h, c) === 4 && hasLineOfSight(s, map, c, h) && cellsIn(relief.raid).every((i) => chebyshev(i, h) > 6 || !hasLineOfSight(s, map, i, h)));
        if (t) { Object.assign(s.units['kael']!, t); return { s, a: a! }; }
      }
      throw new Error('no such spot on this map');
    };

    it('an archer shoots while the raid is young, and goes in to end it', () => {
      const early = torn(0), late = torn(6);
      act(early.s, early.a);
      act(late.s, late.a);
      expect([map.areaAt(early.a.x, early.a.y), map.areaAt(late.a.x, late.a.y)].map((x) => x === relief.raid)).toEqual([false, true]);
    });

    it('with nobody to shoot one goes in and the others cover it from outside', () => {
      const s = board(), archers = kind(s, relief.raider), near = around(s, cellsIn(relief.raid)[0]!, 6).filter((c) => map.areaAt(c.x, c.y) !== relief.raid);
      archers.forEach((u, i) => Object.assign(u, near[i]));
      for (const u of archers) act(s, u);
      expect(archers.map((u) => map.areaAt(u.x, u.y) === relief.raid)).toEqual([true, false, false]);
    });

    it('dares only beside its captain, and once the raid is well on with nobody guarding it', () => {
      const goes = (progress: number, captain: boolean) => {
        const s = board(), archers = kind(s, relief.raider), a = archers.find((u) => !u.captain)!, lead = archers.find((u) => u.captain)!;
        const near = around(s, cellsIn(relief.raid)[0]!, 6).filter((c) => map.areaAt(c.x, c.y) !== relief.raid);
        for (const u of archers) if (u !== a && u !== lead) u.dead = true;
        Object.assign(a, near[0]);
        if (captain) Object.assign(lead, near[1]);
        s.clock!.progress = progress;
        act(s, a);
        return map.areaAt(a.x, a.y) === relief.raid;
      };
      expect([goes(0, false), goes(0, true), goes(4, false)]).toEqual([false, true, true]);
    });

    it('one shut in by its own keeps going round them: nobody stands idle on the way', () => {
      const s = board(), [a, ...rest] = kind(s, relief.raider), from = { x: a!.x, y: a!.y };
      around(s, a!).slice(0, rest.length).forEach((c, i) => Object.assign(rest[i]!, c));
      for (const u of rest) Object.assign(u, { downed: false });
      act(s, a!);
      expect(chebyshev(a!, from)).toBeGreaterThan(3);
    });

    it('a hound goes for the escort before a nearer hero', () => {
      const s = board(), hound = kind(s, relief.tough).find((u) => !u.captain)!, ring = around(s, hound, 30);
      const at = (n: number) => ring.filter((c) => chebyshev(c, hound) === n);
      const [near, far] = at(10).flatMap((p) => at(12).filter((q) => chebyshev(p, q) > 6).map((q) => [p, q] as const))[0]!;
      Object.assign(s.units['sylra']!, near); Object.assign(s.units['kael']!, far); // Kael carries the token
      const before = chebyshev(hound, far);
      act(s, hound);
      expect(s.aiTrace.at(-1)).toContain('Kael');
      expect(chebyshev(hound, far)).toBeLessThan(before);
    });

    it('its leader keeps the den until somebody comes near or hurts it', () => {
      const s = board(), lead = kind(s, relief.tough).find((u) => u.captain)!, den = { x: lead.x, y: lead.y };
      act(s, lead);
      expect({ x: lead.x, y: lead.y }).toEqual(den);
      lead.hp--;
      act(s, lead);
      expect({ x: lead.x, y: lead.y }).not.toEqual(den);
      Object.assign(lead, den, { hp: maxHpOf(lead) });
      Object.assign(s.units['kael']!, around(s, den, 12).find((c) => chebyshev(c, den) === 7));
      act(s, lead);
      expect({ x: lead.x, y: lead.y }).not.toEqual(den);
    });
  });

  it('tells the HUD where the mission stands', () => {
    let s = still(board(['kael', 'sylra', 'eldric']));
    expect(reliefStatus(redactState(s))).toEqual({
      escortId: 'kael', movePenalty: 1, rescued: [], pending: ['wounded_0', 'wounded_1', 'wounded_2'], beasts: { left: 3, total: 3 },
      raid: { progress: 0, limit: 7, held: false }, reinforcements: 0, gold: { won: 0, lost: 0, most: 3 * RESCUE_GOLD },
    });
    const w = s.objects['wounded_1']!, [archer, dead] = kind(s, relief.raider);
    Object.assign(s.units['kael']!, { x: w.x, y: w.y });
    s = play(s, { type: 'endActivation', heroId: 'kael' });
    Object.assign(s.units[archer!.id]!, cellsIn(relief.raid)[0]);
    s.units[dead!.id]!.dead = s.units[kind(s, relief.tough)[0]!.id]!.dead = true;
    expect(reliefStatus(s)).toMatchObject({ rescued: ['wounded_1'], pending: ['wounded_0', 'wounded_2'], beasts: { left: 2, total: 3 }, raid: { held: true }, reinforcements: 1, gold: { won: RESCUE_GOLD, lost: RESCUE_GOLD, most: 3 * RESCUE_GOLD } });
    s.units['kael']!.inventory = [];
    expect(reliefStatus(s)).toMatchObject({ escortId: undefined, movePenalty: 0 });
    expect(reliefStatus(createGame({ seed: 1, owners: {} }))).toBeUndefined();
  });

  it('is played by the bot: the carrier reaches the wounded', () => {
    const { state } = autoplay(createGame({ seed: 2, owners: { kael: 'p', sylra: 'p', eldric: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra', 'eldric'] }), { maxCommands: 3000 });
    expect(state.phase).toBe('victory');
    expect(Number(state.flags['rescued'])).toBeGreaterThan(0);
  });

  it('plays monsters from their own sheets by act and rank (§15)', () => {
    const mk = (act?: 2) => createGame({ seed: 1, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'], act });
    const of = (s: ReturnType<typeof mk>, defId: string, captain: boolean) => Object.values(s.units).find((u) => u.defId === defId && !!u.captain === captain)!;
    const s1 = mk(), s2 = mk(2);
    expect(Object.values(s1.units).filter((u) => u.defId === 'goblin_archer').map((u) => !!u.captain).sort()).toEqual([false, false, true]);
    // the mission's own +2 on barghests rides on top of the sheet
    expect([of(s1, 'goblin_archer', false), of(s1, 'goblin_archer', true), of(s2, 'goblin_archer', false), of(s2, 'goblin_archer', true)].map(maxHpOf)).toEqual([2, 4, 4, 6]);
    expect([of(s1, 'barghest', false), of(s1, 'barghest', true), of(s2, 'barghest', false), of(s2, 'barghest', true)].map(maxHpOf)).toEqual([6, 8, 8, 10]);
    expect(attackDiceOf(of(s2, 'goblin_archer', true), ABILITIES['goblin_arrow']!, s2)).toEqual(['ivory', 'amber', 'amber']);
    expect(attackDiceOf(of(s2, 'barghest', false), ABILITIES['barghest_bite']!, s2)).toEqual(['ivory', 'crimson']);
    // night hunter: the captain rolls one more light die against a hero who is not beside it
    const lead = of(s1, 'barghest', true), kael = s1.units['kael']!;
    expect(defenseDiceOf(lead, kael)).toEqual(['steel', 'ash']);
    expect(defenseDiceOf(lead, { ...kael, x: lead.x + 1, y: lead.y })).toEqual(['steel']);
    expect(defenseDiceOf(of(s1, 'barghest', false), kael)).toEqual(['steel']);
  });

  it('howls: heroes within 3 who fail Will tire, and a full Aliento turns it into harm', () => {
    const s = createGame({ seed: 5, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    const b = Object.values(s.units).find((u) => u.defId === 'barghest')!, kael = s.units['kael']!, sylra = s.units['sylra']!;
    Object.assign(kael, { x: b.x + 2, y: b.y, fatigue: 0 }); Object.assign(sylra, { x: b.x + 9, y: b.y + 9, fatigue: 0 });
    const attrs = UNIT_DEFS['kael']!.attributes!, will = attrs.will;
    attrs.will = -1; // no roll can pass
    try { howl({ s, map: getMap(s.mapId), events: [] } as never, b); } finally { attrs.will = will; }
    expect([kael.fatigue, sylra.fatigue]).toEqual([1, 0]);
  });

  it('lets a slippery goblin run through a hero, never a barghest', () => {
    const s = board(), g = kind(s, relief.raider)[0]!, b = kind(s, relief.tough)[0]!;
    const from = cellsIn('field').find((c) => !Object.values(s.units).some((u) => chebyshev(u, c) <= 1) && around(s, c).length > 2)!, next = around(s, from)[0]!;
    Object.assign(s.units['kael']!, next);
    const enters = (m: Unit) => { const at = { x: m.x, y: m.y }; Object.assign(m, from); const ok = computeReach(s, map, m, 1).has(next.y * map.width + next.x); Object.assign(m, at); return ok; };
    expect([enters(g), enters(b)]).toEqual([true, false]);
  });

  it('plays in initiative order: heroes open the board, then everyone by roll, allies in a row sharing the turn (§5)', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    expect(s.order!.slice(0, 2).sort()).toEqual(['kael', 'sylra']); // round 1 is the party's
    expect(s.order!.length).toBe(Object.values(s.units).filter((u) => u.side === 'hero' || u.awake).length);
    s = pass(s);
    expect(s.round).toBe(2);
    const side = (id: string) => s.units[id]!.side, order = s.order!;
    // every monster group stands together, and the order is the same next round
    for (const k of ['goblin_archer', 'barghest']) { const at = order.map((id, i) => (s.units[id]!.defId === k ? i : -1)).filter((i) => i >= 0); expect(at[at.length - 1]! - at[0]!).toBe(at.length - 1); }
    const block = turnBlock(s);
    expect(block.length).toBeGreaterThan(0);
    // whoever is ahead of the block has already played; a hero behind a monster waits
    expect(order.slice(0, order.indexOf(block[0]!)).every((id) => side(id) === 'enemy')).toBe(true);
    const late = order.slice(order.indexOf(block[block.length - 1]!) + 1).find((id) => side(id) === 'hero');
    if (late) expect(applyCommand(s, 'p', { type: 'activate', heroId: late }).ok).toBe(false);
    const again = pass(s);
    expect(again.order!.filter((id) => s.units[id])).toEqual(order.filter((id) => !again.units[id]!.dead));
  });

  it('is won when no hound is left', () => {
    let s = createGame({ seed: 3, owners: { kael: 'p', sylra: 'p' }, mapId: 'saradyn_escort', heroes: ['kael', 'sylra'] });
    s = play(s, { type: 'debug', op: 'killEnemies' });
    expect(s.phase).toBe('victory');
    s.flags['rescued'] = 2;
    const r = missionReport(s)!;
    expect(r.rescued).toBe(2);
    expect(r.party['kael']!.inventory).not.toContain('ward_token');
    expect(r.npcs).toBeUndefined();
  });

  it('reports how the escorted ended: led out, dead or still there', () => {
    const s = createGame({ seed: 3, owners: { kael: 'p' }, mapId: 'saradyn_escort', heroes: ['kael'] }), npc = { ...s.units['kael']!, side: 'npc' as const, hp: 3, maxHp: 6 };
    s.phase = 'defeat';
    s.units['out'] = { ...npc, id: 'out', dead: true, escaped: true };
    s.units['fallen'] = { ...npc, id: 'fallen', dead: true };
    s.units['here'] = { ...npc, id: 'here' };
    expect(missionReport(s)!.npcs).toEqual({ out: { hp: 3, max: 6 }, fallen: { hp: 0, max: 6 }, here: { hp: 3, max: 6 } });
  });
});
