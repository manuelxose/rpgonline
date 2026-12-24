// The siege of the Celestial Tower as data: rooms and figures where the sheet puts them, and each rule of the mission played.
import { describe, expect, it } from 'vitest';
import { boardEvents, breakThrough, holdsPost, runSpawners, siegeTurn } from './siege';
import { runEnemyTurn } from './ai';
import { HERO_IDS, MAPS, applyCommand, autoplay, chebyshev, createGame, findPathAStar, getMap, linkBetween, pathToExit, unitAt, validateMapDef, type Cell, type GameEvent, type GameState, type Unit } from './index';

const P = 'p1', ID = 'broken_tower', m = getMap(ID), siege = m.def.mission!.siege!;
const game = (seed = 1, n = 4) => createGame({ seed, owners: Object.fromEntries(HERO_IDS.slice(0, n).map((h) => [h, P])), heroes: HERO_IDS.slice(0, n), mapId: ID });
const put = (u: Unit, c: Cell) => { u.x = c.x; u.y = c.y; if (c.z) u.z = c.z; else delete u.z; return u; };
const all = (s: GameState, id: string) => Object.values(s.units).filter((u) => u.defId === id && !u.dead);
const ctxOf = (s: GameState) => ({ s, map: m, events: [] as GameEvent[] }) as unknown as Parameters<typeof boardEvents>[0];
const only = (s: GameState, ...keep: Unit[]) => { for (const u of Object.values(s.units)) if (u.side === 'enemy' && !keep.includes(u)) u.dead = true; };
const shut = (s: GameState, ...groups: number[]) => siege.gates!.groups.forEach((g, i) => g.objects.forEach((id) => (s.objects[id]!.state = groups.includes(i) ? 'closed' : 'open')));
const gates = (s: GameState) => siege.gates!.groups.map((g) => s.objects[g.objects[0]!]!.state);
const crosses = (s: GameState, path: Cell[]) => siege.gates!.groups.findIndex((g) => g.objects.some((id) => path.some((c, i) => (c.x === s.objects[id]!.x && c.y === s.objects[id]!.y) || (i > 0 && linkBetween(m, path[i - 1]!, c)?.gate === id))));
const area = (u: Cell) => m.areaAt(u.x, u.y);

describe('El asedio de la Torre Celestial', () => {
  it('the board is sound, and everyone starts in the room the sheet gives them', () => {
    expect(validateMapDef(JSON.parse(JSON.stringify(MAPS[ID])))).toEqual([]);
    expect(m.floors()).toEqual([3, 2, 1, 0, -1]);
    const s = game();
    for (const h of HERO_IDS.slice(0, 4)) expect(area(s.units[h]!)).toBe('armeria');
    expect([area(all(s, 'alric')[0]!), area(all(s, 'belthir')[0]!)]).toEqual(['prado', 'cascada']);
    expect(new Set(all(s, 'crypt_brute').map(area))).toEqual(new Set(['barbacana']));
    expect(new Set(all(s, 'cave_spider').map(area))).toEqual(new Set(['nido']));
    expect([...all(s, 'hollow_guard'), ...all(s, 'goblin_archer')]).toEqual([]); // the invaders are still on their way
    expect(gates(s)).toEqual(['open', 'open', 'open']);
    for (const id of siege.gates!.levers) expect(area(s.objects[id]!)).toBe('barbacana');
  });

  it('there is more to search the more heroes there are', () => {
    const chests = (n: number) => Object.values(game(1, n).objects).filter((o) => o.kind === 'chest').length;
    expect(chests(1)).toBeLessThan(chests(2));
    expect(chests(2)).toBeLessThan(chests(3));
    expect(chests(3)).toBeLessThan(chests(4));
  });

  it('three ways in, and with any of them shut the attack goes round by another', () => {
    const s = game(), alric = all(s, 'alric')[0]!, by = (...g: number[]) => { shut(s, ...g); return crosses(s, pathToExit(s, m, alric)!); };
    only(s, alric);
    expect(by()).toBe(1); // under the falls is the short way
    expect(by(1)).toBe(0);
    expect(by(0, 1)).toBe(2);
  });

  it('the falls let whoever pays two moves through, only while their gate is open', () => {
    const s = game(), guard = put(all(s, 'crypt_brute')[0]!, { x: 16, y: 27 });
    guard.defId = 'hollow_guard'; delete guard.tail;
    only(s, guard);
    const tunnel = () => findPathAStar(s, m, guard, { x: 19, y: 19 })?.some((c, i, p) => i > 0 && linkBetween(m, p[i - 1]!, c)?.kind === 'tunnel') ?? false;
    expect(linkBetween(m, { x: 15, y: 24 }, { x: 15, y: 21 })).toMatchObject({ kind: 'tunnel', cost: 2, gate: 'gate_15_22' });
    expect(tunnel()).toBe(true);
    // with both landings held it comes out beside them, not against the gate
    put(s.units['kael']!, { x: 15, y: 21 }); put(s.units['sylra']!, { x: 16, y: 21 });
    expect(tunnel()).toBe(true);
    shut(s, 1);
    expect(tunnel()).toBe(false);
  });

  it('pulling a lever shuts its gate and lifts the others; the same lever will not move twice', () => {
    let s = game(3);
    only(s);
    expect(s.siege!.known).toEqual([]);
    const pull = (hero: string, id: string) => { put(s.units[hero]!, { x: 10, y: 20 }); const r = applyCommand(s, P, { type: 'interact', heroId: hero, objectId: id }); if (r.ok) s = applyCommand(r.state, P, { type: 'endActivation', heroId: hero }).state; put(s.units[hero]!, { x: 21, y: 13 }); return r.ok; };
    s.turn = undefined;
    expect(pull('kael', 'palanca_a')).toBe(true);
    expect(gates(s).filter((x) => x === 'closed')).toHaveLength(1);
    expect(gates(s)[s.siege!.levers['palanca_a']!]).toBe('closed');
    expect(pull('sylra', 'palanca_a')).toBe(false);
    expect(pull('sylra', 'palanca_b')).toBe(true);
    expect(gates(s).map((x, i) => x === 'closed' ? i : -1).filter((i) => i >= 0)).toEqual([s.siege!.levers['palanca_b']]);
    expect(s.siege!.known).toEqual(['palanca_a', 'palanca_b']);
  });

  it('the brutes guard the levers: they stay in the barbican until a hero sets foot there', () => {
    const s = game(), brute = all(s, 'crypt_brute')[0]!, ctx = ctxOf(s);
    only(s, brute);
    for (let i = 0; i < 3; i++) runEnemyTurn(ctx, brute);
    expect(area(brute)).toBe('barbacana');
    put(s.units['kael']!, { x: 10, y: 20 });
    expect(holdsPost(ctx, brute)).toBeUndefined();
    put(s.units['kael']!, { x: 21, y: 13 });
    put(brute, { x: 11, y: 13 }); // reinforcements never knew that post
    expect(holdsPost(ctx, brute)).toBeUndefined();
  });

  it('only Alric and the invaders leave, and eight points lose the tower', () => {
    const s = game(), ctx = ctxOf(s), alric = put(all(s, 'alric')[0]!, { x: 23, y: 2 }), spider = put(all(s, 'cave_spider')[0]!, { x: 24, y: 2 });
    breakThrough(ctx, spider);
    expect([spider.dead ?? false, s.escaped ?? 0]).toEqual([false, 0]);
    breakThrough(ctx, alric);
    expect([alric.escaped, s.escaped]).toEqual([true, 3]);
    s.escaped = 7;
    const guard = put(all(s, 'crypt_brute')[0]!, { x: 23, y: 2 });
    guard.defId = 'hollow_guard'; delete guard.tail;
    breakThrough(ctx, guard);
    expect(s.phase).toBe('defeat');
  });

  it('as many invaders as heroes come in by the entrance, and Belthir flies one over the walls', () => {
    for (const n of [2, 4]) {
      const s = game(1, n);
      runSpawners(ctxOf(s), 'start');
      const come = [...all(s, 'hollow_guard'), ...all(s, 'goblin_archer')];
      expect(come).toHaveLength(n);
      expect(new Set(come.map(area))).toEqual(new Set(['entrada']));
    }
    const s = game(), ctx = ctxOf(s), belthir = all(s, 'belthir')[0]!;
    runSpawners(ctx, 'start');
    const rider = all(s, 'hollow_guard')[0]!;
    only(s, belthir, rider);
    put(rider, { x: 16, y: 29 });
    shut(s, 1); // the falls are shut: by the flank it is a long walk
    expect(siegeTurn(ctx, belthir, 5, false)).toBe(true);
    expect(siege.wings!.landings.slice(1).some((c) => chebyshev(c, belthir) <= 1)).toBe(true);
    expect(chebyshev(rider, belthir)).toBe(1);
    for (const u of [belthir, rider]) expect(u.statuses.some((x) => x.id === 'stunned')).toBe(true);
  });

  it('two figures share a cell, one in the hall and one on the gallery over it', () => {
    let s = game();
    only(s);
    s.turn = undefined;
    put(s.units['kael']!, { x: 19, y: 18 }); put(s.units['sylra']!, { x: 19, y: 17, z: 1 });
    s = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 20, y: 17 } }).state;
    s = applyCommand(s, P, { type: 'endActivation', heroId: 'kael' }).state;
    s = applyCommand(s, P, { type: 'move', heroId: 'sylra', to: { x: 20, y: 17, z: 1 } }).state;
    expect([unitAt(s, 20, 17, 0)!.id, unitAt(s, 20, 17, 1)!.id]).toEqual(['kael', 'sylra']);
  });

  it('on the third bell the gallery over the hall comes down with whoever stood on it, on the fifth the walled-up stair opens', () => {
    const s = game(), kael = put(s.units['kael']!, { x: 20, y: 17, z: 1 }), alric = put(all(s, 'alric')[0]!, { x: 23, y: 19 }), hp = kael.hp;
    only(s, alric);
    const steps = () => findPathAStar(s, m, alric, { x: 23, y: 14 })?.length ?? Infinity, before = steps();
    s.clock!.progress = 5;
    boardEvents(ctxOf(s));
    expect(s.fired).toEqual(expect.arrayContaining(['impacto', 'boquete']));
    expect(before - steps()).toBeGreaterThan(6);
    expect(s.gone).toEqual(['20,17,1', '21,17,1', '22,17,1', '23,17,1']); // the whole gallery, in two blows
    expect(s.terrain).toMatchObject({ '21,17': ',', '22,16': 's', '23,16': 's' });
    expect([kael.x, kael.y, kael.z ?? 0]).toEqual([20, 17, 0]);
    expect(kael.hp).toBeLessThan(hp);
  });

  it('the great bell on the crown can be reached; rung, nobody comes in the next turn, and only once', () => {
    let s = game();
    const bell = s.objects['campana']!, come = () => all(s, 'hollow_guard').length + all(s, 'goblin_archer').length + all(s, 'crypt_brute').length;
    expect(findPathAStar(s, m, s.units['kael']!, bell, true)).toBeTruthy();
    only(s);
    s.turn = undefined;
    put(s.units['kael']!, { x: 9, y: 12, z: 2 }); // right under it there is no reaching it
    expect(applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'campana' }).ok).toBe(false);
    put(s.units['kael']!, { x: 9, y: 11, z: 3 });
    const inside = put(all(s, 'crypt_brute')[0] ?? Object.values(s.units).find((u) => u.defId === 'crypt_brute')!, { x: 20, y: 19 });
    inside.dead = false; inside.defId = 'hollow_guard'; delete inside.tail;
    s = applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'campana' }).state;
    expect(s.units[inside.id]!.statuses.some((x) => x.id === 'stunned')).toBe(true); // those already in lose a turn
    s.units[inside.id]!.dead = true;
    expect([s.objects['campana']!.state, s.fired]).toEqual(['rung', ['campana']]);
    s.units['kael']!.ap = 2;
    expect(applyCommand(s, P, { type: 'interact', heroId: 'kael', objectId: 'campana' }).ok).toBe(false);
    s.clock!.progress = 4; // the brutes were due as well, and will not come later
    runSpawners(ctxOf(s), 'start');
    expect(come()).toBe(0);
    runSpawners(ctxOf(s), 'start');
    expect([come(), all(s, 'crypt_brute').length]).toEqual([4, 0]);
  });

  it('on the sixth bell the crown comes down, and the great bell with it', () => {
    const s = game();
    s.clock!.progress = 6;
    boardEvents(ctxOf(s));
    expect(s.objects['campana']).toBeUndefined();
  });

  it('bots play it to an end', () => {
    const r = autoplay(game(4), { maxCommands: 4000 });
    expect(['victory', 'defeat']).toContain(r.state.phase);
    expect(r.state.fired).toEqual(expect.arrayContaining(['apoyo', 'boquete']));
  }, 30000);
});
