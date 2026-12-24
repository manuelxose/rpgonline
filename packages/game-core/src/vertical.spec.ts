// Stacked floors, links, falls, cover, flight and changing ground; and the siege rules, on small maps made for each one.
import { afterAll, describe, expect, it } from 'vitest';
import {
  HERO_IDS, applyCommand, collapse, computeReach, createGame, fall, findPathAStar, getMap, hasCover, hasLineOfSight, isWalkable, levelChar, levelOf,
  neededRange, ABILITIES, reachKey, redactState, registerMap, resolveAttack, unitAt, unregisterMap, validateMapDef, type Cell, type Ctx, type GameState, type MapDef, type Unit,
} from './index';

const P = 'p1', owners = Object.fromEntries(HERO_IDS.map((h) => [h, P])), made: string[] = [];
const blank = (w: number, h: number, ch = '.') => Array.from({ length: h }, () => ch.repeat(w));
const base = (id: string, rows: string[], extra: Partial<MapDef>): MapDef => ({
  id, name: id, rows, intro: '', areas: [{ id: 'all', name: 'Todo', rect: { x0: 1, y0: 1, x1: rows[0]!.length - 2, y1: rows.length - 2 } }],
  startArea: 'all', keyArea: 'all', bossArea: 'all', heroSpawns: [{ x: 1, y: 1 }, { x: 1, y: 2 }, { x: 1, y: 3 }, { x: 2, y: 1 }],
  enemies: [{ defId: 'hollow_guard', x: 9, y: 3 }], reinforcementSpawns: [], loot: {}, decor: [], objectives: [{ id: 'kill', text: 'x', total: 1 }],
  mission: { destroy: 'hollow_guard' }, ...extra,
});
const ROOM = ['###########', '#.........#', '#.........#', '#.........#', '#.........#', '###########'];
const layer = (cells: Record<string, string>) => blank(11, 6).map((r, y) => [...r].map((_, x) => cells[`${x},${y}`] ?? '.').join(''));
/** Ground 0, a deck at 5 over (5–7, 2) and a storey at 10 over (6–7, 2); a ladder joins each to the next. */
const STACK = base('t_stack', ROOM, {
  deck: layer({ '5,2': '5', '6,2': '5', '7,2': '5' }), upper: [{ name: 'Azotea', level: 10, rows: layer({ '6,2': '+', '7,2': '+' }) }],
  links: [{ kind: 'ladder', cells: [{ x: 4, y: 2 }, { x: 5, y: 2, z: 1 }], cost: 2 }, { kind: 'ladder', cells: [{ x: 5, y: 2, z: 1 }, { x: 6, y: 2, z: 2 }] }],
  rules: { falls: true, verticalRange: true, flyers: 'all', highGroundLevels: 4, highGroundRange: 1, coverShields: 1 },
});
function game(def: MapDef): { s: GameState; ctx: Ctx } {
  registerMap(def); made.push(def.id);
  const s = createGame({ seed: 3, owners, mapId: def.id });
  return { s, ctx: { s, map: getMap(def.id), events: [], debug: false } };
}
const put = (u: Unit, x: number, y: number, z = 0) => { Object.assign(u, { x, y }); if (z) u.z = z; else delete u.z; return u; };
const foe = (s: GameState) => Object.values(s.units).find((u) => u.side === 'enemy')!;
afterAll(() => made.forEach(unregisterMap));

describe('stacked floors', () => {
  it('level characters go from -9 to 35 and back', () => { for (let l = -9; l <= 35; l++) expect(levelOf(levelChar(l))).toBe(l); });

  it('three figures stand on the same cell, each one on its own floor and each one found by it', () => {
    const { s } = game(STACK), m = getMap(STACK.id);
    expect(m.surfaces(6, 2)).toEqual([0, 1, 2]);
    expect(m.floors()).toEqual([2, 1, 0]);
    put(s.units.kael!, 6, 2); put(s.units.sylra!, 6, 2, 1); put(s.units.eldric!, 6, 2, 2);
    expect([0, 1, 2].map((z) => unitAt(s, 6, 2, z)!.id)).toEqual(['kael', 'sylra', 'eldric']);
    expect(validateMapDef(STACK)).toEqual([]);
  });

  it('ladders are the only way up; the path takes both and a real move climbs them', () => {
    const { s } = game(STACK), m = getMap(STACK.id), kael = put(s.units.kael!, 3, 2), top: Cell = { x: 7, y: 2, z: 2 };
    foe(s).dead = true;
    const reach = computeReach(s, m, kael, 9);
    expect(reach.get(reachKey(m, { x: 5, y: 2, z: 1 }))!.cost).toBe(3); // one step and a ladder of 2
    expect(findPathAStar(s, m, kael, top)!.map((c) => c.z ?? 0)).toEqual([0, 0, 1, 2, 2]);
    const r = applyCommand(s, P, { type: 'move', heroId: 'kael', to: { x: 5, y: 2, z: 1 } });
    expect(r.state.units.kael).toMatchObject({ x: 5, y: 2, z: 1 });
    expect(computeReach(s, m, put(foe(s), 3, 2), 0).size).toBe(1);
  });

  it('a floor hides what is under it, and height counts as distance', () => {
    const { s } = game(STACK), m = getMap(STACK.id);
    expect(hasLineOfSight(s, m, { x: 6, y: 2 }, { x: 7, y: 2, z: 2 })).toBe(false);
    expect(hasLineOfSight(s, m, { x: 5, y: 2 }, { x: 7, y: 2, z: 2 })).toBe(false); // the deck between them, two cells away too
    expect(hasLineOfSight(s, m, { x: 1, y: 4 }, { x: 5, y: 2, z: 1 })).toBe(true);
    const shot = ABILITIES['bone_arrow']!;
    expect(neededRange({ x: 1, y: 2 }, { x: 5, y: 2 }, shot, m)).toBe(3);
    expect(neededRange({ x: 5, y: 2, z: 1 }, { x: 1, y: 2 }, shot, m)).toBe(2); // the high ground saves one
  });

  it('a flyer rises beside a floor and never through it', () => {
    const { s } = game(STACK), m = getMap(STACK.id), crow = foe(s);
    crow.defId = 'ember_crow'; put(crow, 7, 3);
    expect(computeReach(s, m, crow, 1).has(reachKey(m, { x: 7, y: 2, z: 2 }))).toBe(true);
    put(crow, 6, 2);
    expect(computeReach(s, m, crow, 1).has(reachKey(m, { x: 7, y: 2, z: 2 }))).toBe(false); // the deck is overhead
  });
});

describe('falls and changing ground', () => {
  it('a figure falls to the highest floor under it, and the height hurts', () => {
    const { s, ctx } = game(STACK), kael = put(s.units.kael!, 6, 2, 2), hp = kael.hp;
    fall(ctx, kael, 5, 2);
    expect(kael).toMatchObject({ x: 5, y: 2, z: 1, hp: hp - 1 }); // 5 levels
    fall(ctx, kael, 5, 3);
    expect([kael.x, kael.y, kael.z]).toEqual([5, 3, undefined]);
  });

  it('a collapsed floor drops who stood on it, and nobody walks there again', () => {
    const { s, ctx } = game(STACK), m = getMap(STACK.id), kael = put(s.units.kael!, 7, 2, 2);
    collapse(ctx, [{ x: 7, y: 2, z: 2 }]);
    expect(kael.z).toBe(1);
    expect(isWalkable(s, m, 7, 2, 2)).toBe(false);
    expect(ctx.events.some((e) => e.type === 'terrain' && e.effect === 'collapse')).toBe(true);
  });

  it('a push over the edge is a fall only where the map says so', () => {
    for (const falls of [true, false]) {
      const { s, ctx } = game({ ...STACK, id: `t_push_${falls}`, rules: { falls } });
      const kael = put(s.units.kael!, 6, 2, 1), e = put(foe(s), 6, 3), a = Object.values(ABILITIES).find((x) => x.special === 'knockback' && x.style === 'melee')!;
      put(e, 6, 2, 2); put(kael, 7, 2, 2); kael.hp = kael.maxHp = 60;
      for (let i = 0; i < 12 && kael.z === 2; i++) resolveAttack(ctx, e, kael, a);
      expect(kael.z === 2).toBe(!falls);
    }
  });

  it('the edge covers whoever stands over it from shots below, not from shots level with it', () => {
    const { s } = game(STACK), m = getMap(STACK.id);
    expect(hasCover(s, m, { x: 6, y: 4 }, { x: 6, y: 2, z: 1 })).toBe(true);
    expect(hasCover(s, m, { x: 6, y: 2, z: 1 }, { x: 6, y: 4 })).toBe(false);
  });
});

/** A wall with two gates; the levers stand over it. Foes come from the west and get out by the east. */
const HOLD = base('t_hold', [
  '###########', '#....#....#', '#....G....#', '#....#....#', '#....G....Z', '###########',
], {
  heroSpawns: [{ x: 7, y: 1 }, { x: 7, y: 2 }, { x: 7, y: 3 }, { x: 8, y: 1 }], enemies: [{ defId: 'hollow_guard', x: 1, y: 3 }],
  deck: layer({ '5,1': '4', '5,3': '4', '6,1': '4', '6,3': '4' }), links: [{ kind: 'ladder', cells: [{ x: 7, y: 1 }, { x: 6, y: 1, z: 1 }] }, { kind: 'ladder', cells: [{ x: 7, y: 3 }, { x: 6, y: 3, z: 1 }] }],
  objects: [{ id: 'chain_a', kind: 'lever', x: 5, y: 1, z: 1 }, { id: 'chain_b', kind: 'lever', x: 5, y: 3, z: 1 }],
  clock: { rule: 'round', limit: 3 },
  mission: {
    open: true, survive: true,
    siege: {
      gates: { levers: ['chain_a', 'chain_b'], groups: [{ name: 'la puerta norte', objects: ['gate_5_2'] }, { name: 'la puerta sur', objects: ['gate_5_4'] }], hidden: true, exclusive: true, crush: true },
      breach: { limit: 3, common: 1, captain: 2, leaders: {}, runners: ['hollow_guard'] },
    },
    spawners: [{ id: 'oleada', kinds: ['grave_archer'], count: 1, points: [{ x: 1, y: 1 }], at: 'start', atClock: 1 }],
    events: [{ id: 'derrumbe', when: { clock: 2 }, text: 'Cede el muro.', effects: [{ type: 'terrain', cells: [{ x: 5, y: 1 }], char: '.' }] }],
  },
});
const pull = (s: GameState, hero: string, lever: string) => { s.units[hero]!.ap = 2; s.activeHeroId = hero; return applyCommand(s, P, { type: 'interact', heroId: hero, objectId: lever }).state; };

describe('siege', () => {
  it('gates start open; a lever shuts one and opens the other, and only then is it known which', () => {
    let { s } = game(HOLD);
    expect([s.objects.gate_5_2!.state, s.objects.gate_5_4!.state]).toEqual(['open', 'open']);
    expect(redactState(s).siege!.levers).toEqual({});
    put(s.units.kael!, 6, 1, 1); put(s.units.sylra!, 6, 3, 1);
    s = pull(s, 'kael', 'chain_a');
    const shut = ['gate_5_2', 'gate_5_4'].filter((id) => s.objects[id]!.state === 'closed');
    expect(shut).toHaveLength(1);
    expect(Object.keys(redactState(s).siege!.levers)).toEqual(['chain_a']);
    s = pull(s, 'sylra', 'chain_b');
    expect(['gate_5_2', 'gate_5_4'].filter((id) => s.objects[id]!.state === 'closed')).not.toEqual(shut);
    expect(['gate_5_2', 'gate_5_4'].filter((id) => s.objects[id]!.state === 'closed')).toHaveLength(1);
  });

  it('a shut gate turns the way round, and a large figure under it is crushed', () => {
    let { s } = game(HOLD);
    const m = getMap(HOLD.id), south = Object.entries(s.siege!.levers).find(([, g]) => g === 1)![0];
    const guard = foe(s), way = () => findPathAStar(s, m, guard, { x: 10, y: 4 })!;
    expect(way().some((c) => c.x === 5 && c.y === 4)).toBe(true);
    const brute: Unit = { ...structuredClone(guard), id: 'bruto', defId: 'crypt_brute', x: 5, y: 4, tail: { x: -1, y: 0 } };
    s.units['bruto'] = brute;
    put(s.units.kael!, 6, south === 'chain_a' ? 1 : 3, 1);
    s = pull(s, 'kael', south);
    expect(s.units['bruto']!.dead).toBe(true);
    expect(way().some((c) => c.x === 5 && c.y === 2)).toBe(true);
  });

  it('runners get out and score, the calendar and the events come once, and the last bell wins', () => {
    let { s } = game(HOLD);
    for (const h of HERO_IDS) { put(s.units[h]!, 7 + (HERO_IDS.indexOf(h) % 2), 1 + (HERO_IDS.indexOf(h) >> 1)); s.units[h]!.hp = s.units[h]!.maxHp = 80; }
    for (let i = 0; i < 3 && s.phase === 'heroes'; i++) s = applyCommand(s, P, { type: 'endRound' }).state;
    expect(s.escaped).toBeGreaterThanOrEqual(1);
    expect(s.fired).toEqual(expect.arrayContaining(['oleada', 'derrumbe']));
    expect(isWalkable(s, getMap(HOLD.id), 5, 1)).toBe(true);
    expect(s.phase).toBe('victory');
  });

  it('enough foes getting out lose it', () => {
    const { s } = game({ ...HOLD, id: 't_hold_1', mission: { ...HOLD.mission!, siege: { ...HOLD.mission!.siege!, breach: { limit: 1, common: 1, captain: 2, leaders: {}, runners: ['hollow_guard'] } } } });
    put(foe(s), 8, 4);
    expect(applyCommand(s, P, { type: 'endRound' }).state.phase).toBe('defeat');
  });
});
