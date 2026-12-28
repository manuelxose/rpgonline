// Floors that fall behind a figure (sinking.ts): on a small map made for it, three rooms over a cellar, and on the monastery itself.
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  HERO_IDS, applyCommand, createGame, getMap, hasLineOfSight, hasSunk, isBelow, isWalkable, knockback, onBrink, pushPreview, redactState, registerMap, runHollowTurn, sinkCells,
  unregisterMap, validateMapDef, walkPath, type Cell, type Ctx, type GameState, type MapDef, type Unit,
} from './index';
import { landFallen } from './sinking';

const P = 'p1', owners = Object.fromEntries(HERO_IDS.map((h) => [h, P]));
const ROWS = ['###############', '#....#....#...#', '#....D....D...#', '#....#....#...#', '###############', '#.............#', '#.............#', '###############'];
const area = (id: string, x0: number, y0: number, x1: number, y1: number, of?: string) => ({ id, name: id, rect: { x0, y0, x1, y1 }, ...(of ? { of } : {}) });
/** Rooms a, b and c at level 5, each door part of the room on its left; the cellar at level 0. */
const MAP: MapDef = {
  id: 't_sinking', name: 't', intro: '', rows: ROWS, elevation: ROWS.map((r, y) => (y < 5 ? '5' : '0').repeat(r.length)),
  areas: [area('a', 1, 1, 4, 3), area('a_2', 5, 2, 5, 2, 'a'), area('b', 6, 1, 9, 3), area('b_2', 10, 2, 10, 2, 'b'), area('c', 11, 1, 13, 3), area('cellar', 1, 5, 13, 6)],
  startArea: 'b', keyArea: 'b', bossArea: 'c', heroSpawns: [{ x: 6, y: 1 }, { x: 6, y: 3 }, { x: 7, y: 1 }, { x: 7, y: 3 }],
  enemies: [{ defId: 'alric', x: 13, y: 1 }, { defId: 'hollow_guard', x: 2, y: 1 }], reinforcementSpawns: [], loot: {}, decor: [], objectives: [{ id: 'kill', text: 'x', total: 1 }],
  rules: { falls: true, verticalRange: true, haze: 3 },
  mission: { encounter: { texts: {}, points: { pit: [{ x: 6, y: 5 }, { x: 7, y: 5 }, { x: 6, y: 6 }] }, sinking: { by: 'alric', safe: ['cellar'], landing: 'pit', harm: 2 } } },
};
afterAll(() => unregisterMap(MAP.id));

let s: GameState, ctx: Ctx, alric: Unit, guard: Unit, kael: Unit, sylra: Unit;
const put = (u: Unit, x: number, y: number) => Object.assign(u, { x, y });
const at = (u: Unit) => [u.x, u.y];
const walk = (...path: [number, number][]) => { put(alric, ...path[0]!); walkPath(ctx, alric, path.map(([x, y]): Cell => ({ x, y })), 'walk'); };
/** Alric goes from room a to room b. */
const leaveA = () => walk([4, 2], [5, 2], [6, 2]);
beforeEach(() => {
  registerMap(MAP);
  s = createGame({ seed: 3, owners, mapId: MAP.id });
  ctx = { s, map: getMap(MAP.id), events: [], debug: false };
  for (const o of Object.values(s.objects)) if (o.kind === 'door') o.state = 'open';
  const by = (id: string) => Object.values(s.units).find((u) => u.defId === id)!;
  [alric, guard] = [by('alric'), by('hollow_guard')];
  [kael, sylra] = [s.units['kael']!, s.units['sylra']!];
});

describe('a room comes down behind the figure that leaves it', () => {
  it('the map is valid: the landing makes the cellar a place one gets to', () => expect(validateMapDef(MAP)).toEqual([]));

  it('whole, with its door and its own walls, and nothing of the next room', () => {
    leaveA();
    expect(ROWS.map((r, y) => [...r].map((_, x) => (hasSunk(s, x, y) ? ' ' : r[x])).join(''))).toEqual([
      '     ##########', '     #....#...#', '      ....D...#', '     #....#...#', '     ##########', '#.............#', '#.............#', '###############',
    ].map((r, y) => (y === 4 ? '###############' : r))); // the cellar still leans on the wall of row 4
    expect(Object.values(s.objects).filter((o) => o.kind === 'door').map((o) => o.x)).toEqual([10]);
    expect(isWalkable(s, ctx.map, 3, 2)).toBe(false);
    expect(ctx.events.filter((e) => e.type === 'terrain')).toHaveLength(1);
  });

  it('only for that figure, only on leaving, and never a safe room', () => {
    put(guard, 4, 2); walkPath(ctx, guard, [{ x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }], 'walk');
    walk([1, 1], [2, 1], [3, 1]); walk([4, 2], [5, 2]);
    walk([8, 5], [9, 5]); walkPath(ctx, alric, [{ x: 9, y: 5 }, { x: 8, y: 2 }], 'leap');
    expect(s.terrain).toBeUndefined();
  });

  it('every room left on one long way, but not the one it ends in', () => {
    put(guard, 1, 5);
    walk([4, 2], [5, 2], [6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [11, 2]);
    expect([hasSunk(s, 1, 1), hasSunk(s, 8, 1), hasSunk(s, 12, 1)]).toEqual([true, true, false]);
    expect(hasSunk(s, 5, 1)).toBe(true); // the wall both rooms shared
    expect(sinkCells(s, ctx.map, 'b')).toEqual([]);
  });

  it('pushed out of a room it brings it down too', () => {
    put(kael, 4, 2); put(alric, 5, 2); knockback(ctx, kael, alric);
    expect(at(alric)).toEqual([6, 2]);
    expect(hasSunk(s, 1, 1)).toBe(true);
    expect(kael.falling).toBe(true);
  });
});

describe('those who fall', () => {
  it('are off the board, whole, until the round ends; then they land on the marks, heroes first, with 2 of harm', () => {
    for (const h of HERO_IDS) s.units[h]!.activated = true;
    put(kael, 1, 1); put(guard, 2, 2); guard.awake = true; alric.still = true;
    const hp = kael.hp, foe = guard.hp;
    leaveA();
    expect([kael.falling, guard.falling, sylra.falling]).toEqual([true, true, undefined]);
    expect(at(kael)).toEqual([-99, -99]);
    expect([kael.hp, guard.hp]).toEqual([hp, foe]);
    expect(redactState(s).units[guard.id]).toBeUndefined();
    runHollowTurn(ctx);
    expect([at(kael), at(guard)]).toEqual([[6, 5], [7, 5]]);
    expect([kael.hp, guard.hp]).toEqual([hp - 2, foe - 2]);
    expect([kael.falling, kael.hidden]).toEqual([undefined, undefined]);
    expect(s.revealedAreas).toContain('cellar');
  });

  it('take the nearest free square when theirs are taken', () => {
    for (const h of HERO_IDS) s.units[h]!.activated = true;
    alric.still = true; put(kael, 1, 1);
    for (const [i, c] of MAP.mission!.encounter!.points!['pit']!.entries()) put(s.units[HERO_IDS.filter((h) => h !== 'kael')[i]!]!, c.x, c.y);
    leaveA(); put(guard, 1, 6); runHollowTurn(ctx);
    expect(Math.max(Math.abs(kael.x - 6), Math.abs(kael.y - 5))).toBe(1);
  });

  it('land when their turn comes if they had not played, and keep it', () => {
    put(kael, 1, 1); s.round = 2; alric.still = true; guard.dead = true;
    s.order = ['sylra', alric.id, 'kael']; s.turn = 0;
    for (const h of HERO_IDS) s.units[h]!.activated = h !== 'kael' && h !== 'sylra';
    leaveA(); put(alric, 12, 2);
    const r = applyCommand(s, P, { type: 'endActivation', heroId: 'sylra' });
    expect(r.state.units['kael']).toMatchObject({ x: 6, y: 5, activated: false, hp: kael.hp - 2 });
    expect(applyCommand(r.state, P, { type: 'move', heroId: 'kael', to: { x: 8, y: 6 } }).ok).toBe(true);
  });

  it('one already knocked out lies below at once, unhurt', () => {
    Object.assign(kael, { x: 1, y: 1, downed: true, hp: 0 });
    leaveA();
    expect(kael).toMatchObject({ x: 6, y: 5, downed: true, hp: 0 });
    expect(kael.falling).toBeUndefined();
  });
});

describe('the broken edge', () => {
  it('a hero jumps from it for 1 of movement, and the turn ends; nowhere else, and not held fast', () => {
    guard.dead = true; put(alric, 12, 2); put(kael, 6, 2);
    const jump = (g: GameState) => applyCommand(g, P, { type: 'plunge', heroId: 'kael' });
    expect(jump(s).ok).toBe(false); // nothing has fallen yet
    leaveA(); put(alric, 12, 2);
    expect([kael, { x: 7, y: 2 }, { x: 6, y: 5 }].map((c) => onBrink(s, ctx.map, c))).toEqual([true, false, false]); // the cellar is under the edge, not on it
    expect(jump({ ...s, units: { ...s.units, kael: { ...kael, statuses: [{ id: 'immobilized', rounds: 1 }] } } }).ok).toBe(false);
    const r = jump(s);
    expect(r.state.units['kael']).toMatchObject({ activated: true, falling: true, hidden: { x: 6, y: 5 }, hp: kael.hp });
    expect(r.state.activeHeroId).toBeNull();
    expect(applyCommand(r.state, P, { type: 'move', heroId: 'kael', to: { x: 6, y: 6 } }).ok).toBe(false);
  });

  it('a push over it is a fall, and the preview says so', () => {
    leaveA(); put(alric, 12, 2); put(kael, 7, 2); put(guard, 6, 2); s.units[guard.id] = guard;
    expect(pushPreview(s, kael, guard)).toEqual({ to: { x: 5, y: 2 }, levels: 5, harm: 2, lava: false });
    knockback(ctx, kael, guard);
    expect(guard.falling).toBe(true);
  });

  it('nobody sees through the smoke, not even next door', () => {
    expect(hasLineOfSight(s, ctx.map, { x: 7, y: 3 }, { x: 7, y: 5 })).toBe(false);
    expect(hasLineOfSight(s, ctx.map, { x: 7, y: 5 }, { x: 9, y: 6 })).toBe(true);
    expect(hasLineOfSight(s, ctx.map, { x: 6, y: 3 }, { x: 9, y: 1 })).toBe(true);
  });
});

describe('what the Hollow does about it', () => {
  /** Every hero in the cellar or up in room c, having played. */
  const party = (y: 2 | 6) => { for (const [i, h] of HERO_IDS.entries()) { put(s.units[h]!, y === 6 ? 9 + i : 11 + (i % 3), y === 6 ? 6 : 1 + Math.floor(i / 3)); s.units[h]!.activated = true; } };

  it('a monster left up there with everybody below goes to the edge and jumps', () => {
    leaveA(); alric.still = true; put(alric, 9, 3); party(6); put(guard, 8, 1); guard.awake = true;
    runHollowTurn(ctx);
    expect(ctx.map.roomAt(guard.x, guard.y)).toBe('cellar');
  });

  it('the one who brings the floors down climbs back out to the heroes, and drops nothing by it', () => {
    leaveA(); guard.dead = true; put(alric, 7, 5); alric.awake = true; party(2);
    const before = structuredClone(s.terrain);
    runHollowTurn(ctx);
    expect(ctx.map.roomAt(alric.x, alric.y)).toBe('b');
    expect(s.terrain).toEqual(before);
  });
});

describe('the monastery', () => {
  it('Alric gets in even if nobody has left the squares by the door', () => {
    let g = createGame({ seed: 5, owners, mapId: 'saradyn_monastery' });
    for (let i = 0; i < 4; i++) g = applyCommand(g, P, { type: 'endRound' }).state;
    expect(Object.values(g.units).filter((u) => u.defId === 'alric')).toHaveLength(1);
  });

  it('two heroes find Eliza alone in the crypt and frailer, three with half her guard, four with all of it', () => {
    const map = getMap('saradyn_monastery');
    const below = (n: number) => Object.values(createGame({ seed: 5, owners, mapId: map.def.id, heroes: HERO_IDS.slice(0, n) }).units).filter((u) => u.side === 'enemy' && isBelow(map, u)).map((u) => u.defId).sort();
    expect([2, 3, 4].map(below)).toEqual([['ilvar'], ['ashen_cultist', 'hollow_guard', 'ilvar'], ['ashen_cultist', 'ashen_cultist', 'hollow_guard', 'hollow_guard', 'ilvar']]);
    expect([2, 3, 4].map((n) => Object.values(createGame({ seed: 5, owners, mapId: map.def.id, heroes: HERO_IDS.slice(0, n) }).units).find((u) => u.defId === 'ilvar')!.hp)).toEqual([8, 17, 20]);
  });

  it('the coffer with the key comes down with the last hero, for nobody can climb back for it', () => {
    const map = getMap('saradyn_monastery'), g = createGame({ seed: 5, owners, mapId: map.def.id }), c: Ctx = { s: g, map, events: [], debug: false };
    const props = Object.values(g.objects).filter((o) => o.pool), key = props.find((o) => o.holds === 'key')!, upstairs = g.objects['search_reliquary']!, other = g.objects['search_bones']!;
    [key.holds, upstairs.holds] = [upstairs.holds, key.holds]; // it lies up there
    const [last, ...rest] = HERO_IDS.map((h) => g.units[h]!), was = [other.x, other.y];
    const fall = (u: Unit) => { Object.assign(u, { falling: true, hidden: { x: u.x, y: u.y } }); landFallen(c); };
    for (const h of rest) fall(h);
    expect(isBelow(map, upstairs)).toBe(false);
    fall(last!);
    expect([isBelow(map, upstairs), upstairs.state, [other.x, other.y]]).toEqual([true, 'closed', was]);
  });

  it('Alric comes in on the fourth turn of the Hollow, and the entrance and the stair fall behind him', () => {
    const map = getMap('saradyn_monastery');
    let g = createGame({ seed: 5, owners, mapId: map.def.id });
    for (const [i, h] of HERO_IDS.entries()) Object.assign(g.units[h]!, { x: 14 + (i % 3), y: 12 + Math.floor(i / 3), maxHp: 500, hp: 500 }); // by the bonfire, on their way
    for (const o of Object.values(g.objects)) if (o.kind === 'door') o.state = 'open'; // as they left them
    const fallen = (room: string) => map.def.areas.filter((a) => (a.of ?? a.id) === room).every((a) => hasSunk(g, a.rect.x0, a.rect.y0));
    const seen: string[] = [];
    for (let i = 0; i < 12 && !fallen('escalera'); i++) {
      const alricIn = Object.values(g.units).some((u) => u.defId === 'alric');
      expect(alricIn).toBe(g.round > 4);
      const r = applyCommand(g, P, { type: 'endRound' });
      expect(r.ok).toBe(true);
      g = r.state;
      for (const e of r.events) if (e.type === 'terrain') seen.push(map.roomAt(e.cells.find((c) => map.roomAt(c.x, c.y))!.x, e.cells.find((c) => map.roomAt(c.x, c.y))!.y)!);
    }
    expect(seen.slice(0, 2)).toEqual(['entrada', 'escalera']);
    expect(fallen('cruce')).toBe(false);
  });
});
